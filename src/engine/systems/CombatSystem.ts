import type { PlayerState } from '../../types';
import type {
    CombatArtifact,
    CombatElement,
    CombatEntity,
    CombatSkill,
    CombatState,
    CombatTalismanSlot,
    DaoPathId,
    EnemyIntent,
} from '../../types/combat';
import { SKILLS } from '../../data/skills';
import {
    COMBAT_ARTIFACTS,
    DAO_PATHS,
    ELEMENT_META,
    doesElementCounter,
} from '../../data/combatBuild';
import { hexKey } from '../hex/HexMath';

type CombatBaseStats = Pick<CombatEntity, 'atk' | 'def' | 'spd' | 'crit' | 'critDamage' | 'maxHp' | 'maxMp'>;

interface CombatContext {
    playerBase: CombatBaseStats;
    enemyBase: CombatBaseStats;
}

const CORE_ELEMENTS: Array<Exclude<CombatElement, 'OMNI'>> = ['METAL', 'WOOD', 'WATER', 'FIRE', 'EARTH'];

export class CombatEngine {
    state: CombatState;

    constructor(
        playerState?: PlayerState,
        enemy?: Partial<CombatEntity>,
        type?: CombatState['type'],
        existingState?: CombatState,
    ) {
        if (existingState) {
            this.state = JSON.parse(JSON.stringify(existingState));
            return;
        }
        if (!playerState || !enemy || !type) {
            throw new Error('Missing args for CombatEngine init');
        }

        const daoPath: DaoPathId = playerState.activeDaoPath || 'SWORD';
        const daoDef = DAO_PATHS[daoPath];
        const artifact: CombatArtifact =
            COMBAT_ARTIFACTS.find((a) => a.id === playerState.activeArtifactId) || COMBAT_ARTIFACTS[0];

        const terrainElement = this.resolveTerrainElement(playerState);
        const playerSkills = this.buildPlayerSkills(playerState, daoDef.starterSkills);

        const defaultEnemySkill: CombatSkill = {
            id: 'enemy_basic',
            name: '猛扑',
            description: '凶狠的扑击。',
            type: 'ATTACK',
            costType: 'NONE',
            costAmount: 0,
            cooldown: 0,
            target: 'ENEMY',
            powerMultiplier: 1.0,
            damageType: 'PHYSICAL',
            currentCooldown: 0,
            element: 'EARTH',
        };

        const enemySkills: CombatSkill[] = (enemy.skills?.length ? enemy.skills : [defaultEnemySkill]).map((skill) => ({
            ...skill,
            currentCooldown: skill.currentCooldown || 0,
        }));

        const maxGuard =
            enemy.maxGuard
            ?? (type === 'TRIBULATION' || (enemy.maxHp || 100) >= 500 ? 4 : type === 'NPC' || type === 'SPARRING' ? 3 : 2);
        const weaknesses = enemy.weaknesses?.length
            ? enemy.weaknesses
            : this.pickEnemyWeaknesses(enemy.id || 'enemy', type);

        const playerEntity: CombatEntity = {
            id: 'player',
            name: playerState.name,
            isPlayer: true,
            levelStr: `${playerState.age}岁`,
            hp: Math.max(1, playerState.battleStats.HP || playerState.battleStats.MAX_HP || 100),
            maxHp: Math.max(1, playerState.battleStats.MAX_HP || 100),
            mp: playerState.battleStats.MP || 0,
            maxMp: Math.max(0, playerState.battleStats.MAX_MP || 0),
            shield: 0,
            atk: playerState.battleStats.ATK || 10,
            def: playerState.battleStats.DEF || 0,
            spd: playerState.battleStats.SPD || 10,
            crit: playerState.battleStats.CRIT || 0,
            critDamage: 1.5,
            guard: 99,
            maxGuard: 99,
            weaknesses: [],
            staggered: false,
            daoStacks: 0,
            burnPoisonStacks: 0,
            frostStacks: 0,
            skills: playerSkills,
            buffs: [],
        };

        const enemyEntity: CombatEntity = {
            id: enemy.id || 'enemy_1',
            name: enemy.name || '神秘强敌',
            isPlayer: false,
            levelStr: enemy.levelStr || '未知强敌',
            hp: enemy.hp || enemy.maxHp || 100,
            maxHp: enemy.maxHp || enemy.hp || 100,
            mp: enemy.mp || enemy.maxMp || 0,
            maxMp: enemy.maxMp || enemy.mp || 0,
            shield: enemy.shield || 0,
            atk: enemy.atk || 10,
            def: enemy.def || 5,
            spd: enemy.spd || 10,
            crit: enemy.crit || 5,
            critDamage: enemy.critDamage || 1.5,
            guard: enemy.guard ?? maxGuard,
            maxGuard,
            weaknesses,
            staggered: false,
            daoStacks: 0,
            burnPoisonStacks: 0,
            frostStacks: 0,
            skills: enemySkills,
            buffs: enemy.buffs || [],
        };

        const playerPower = playerEntity.maxHp + playerEntity.atk * 10 + playerEntity.def * 6;
        const enemyPower = enemyEntity.maxHp + enemyEntity.atk * 10 + enemyEntity.def * 6;
        const canSuppress = type === 'WILD' && playerPower >= enemyPower * 2.2;

        const talismans = this.buildTalismanBag(playerState);
        const initialQi = this.generateTurnQi(4, terrainElement, daoDef.primaryElement);

        this.state = {
            id: `combat_${Date.now()}`,
            type,
            player: playerEntity,
            enemy: enemyEntity,
            turn: 1,
            logs: [
                {
                    turn: 1,
                    actorName: '系统',
                    targetName: '系统',
                    skillName: '遭遇',
                    damage: 0,
                    isCrit: false,
                    heal: 0,
                    message: `战斗开始！你遭遇了 ${enemyEntity.name}。地形【${ELEMENT_META[terrainElement].label}】正在涌动灵气。`,
                },
            ],
            isPlayerTurn: true,
            status: 'ACTIVE',
            terrainElement,
            qiPool: initialQi,
            maxQiPool: 8,
            transmuteUsedThisTurn: false,
            talismanUsedThisTurn: false,
            daoPath,
            artifact,
            artifactCharge: 0,
            enemyIntent: { type: 'ATTACK', label: '伺机攻击', description: '准备发动常规攻击', estimatedDamage: 10 },
            chargingHeavy: false,
            talismans,
            canSuppress,
            context: {
                playerBase: this.snapshotBaseStats(playerEntity),
                enemyBase: this.snapshotBaseStats(enemyEntity),
            } as unknown as Record<string, unknown>,
        };

        this.state.enemyIntent = this.rollNextEnemyIntent(1);
    }

    static canAffordSkill(state: CombatState, skill: CombatSkill): boolean {
        if ((skill.currentCooldown || 0) > 0) return false;
        if (skill.costType === 'MP' && state.player.mp < skill.costAmount) return false;
        if (skill.costType === 'HP' && state.player.hp <= skill.costAmount) return false;

        const qiCost = skill.qiCost || 0;
        if (qiCost <= 0) return true;

        const el = skill.element || 'EARTH';
        if (el === 'OMNI') {
            return state.qiPool.length >= qiCost;
        }
        const matchCount = state.qiPool.filter((q) => q === el).length;
        const omniCount = state.qiPool.filter((q) => q === 'OMNI').length;
        return matchCount + omniCount >= qiCost;
    }

    static willBreakCounter(enemy: CombatEntity, element?: CombatElement): boolean {
        if (!element || enemy.guard <= 0) return false;
        if (element === 'OMNI') return true;
        if (enemy.weaknesses.includes(element)) return true;
        return enemy.weaknesses.some((w) => doesElementCounter(element, w));
    }

    /**
     * 玩家施放单次神通（不自动结束回合，支持同回合多招连携与破罡追击）
     */
    castSkill(skillId: string): CombatState {
        if (this.state.status !== 'ACTIVE' || !this.state.isPlayerTurn) return this.state;

        const skill = this.state.player.skills.find((s) => s.id === skillId) || this.state.player.skills[0];
        if (!skill) {
            this.addLog('系统', '系统', skillId, 0, false, 0, '没有可用的神通。');
            return this.state;
        }

        if (!CombatEngine.canAffordSkill(this.state, skill)) {
            this.addLog(this.state.player.name, this.state.player.name, skill.name, 0, false, 0, `灵力、气血或五行灵气珠不足，无法施展【${skill.name}】。`);
            return this.state;
        }

        // 扣除消耗
        if (skill.costType === 'MP') this.state.player.mp = Math.max(0, this.state.player.mp - skill.costAmount);
        if (skill.costType === 'HP') this.state.player.hp = Math.max(1, this.state.player.hp - skill.costAmount);
        this.consumeQiForSkill(skill);

        // 零灵气珠基础招式每次反哺 1 颗灵气珠
        if ((skill.qiCost || 0) === 0 && this.state.qiPool.length < this.state.maxQiPool) {
            const daoDef = DAO_PATHS[this.state.daoPath];
            const bonusQi = Math.random() < 0.5 ? daoDef.primaryElement : this.state.terrainElement;
            this.state.qiPool.push(bonusQi);
        }

        // 充能本命法宝
        const chargeGain = (skill.qiCost || 0) * 16 + 14;
        this.state.artifactCharge = Math.min(100, this.state.artifactCharge + chargeGain);

        this.performPlayerSkillEffect(skill);
        this.checkWinCondition();
        return this.state;
    }

    /**
     * 调息化气：每回合 1 次，将 2 颗普通灵气珠化为 1 颗万能混元珠
     */
    transmuteQi(): CombatState {
        if (this.state.status !== 'ACTIVE' || !this.state.isPlayerTurn || this.state.transmuteUsedThisTurn) {
            return this.state;
        }
        const nonOmniIndices: number[] = [];
        this.state.qiPool.forEach((el, idx) => {
            if (el !== 'OMNI') nonOmniIndices.push(idx);
        });
        if (nonOmniIndices.length < 2) return this.state;

        // 移除最后两颗非混元珠
        const idxA = nonOmniIndices[nonOmniIndices.length - 1];
        const idxB = nonOmniIndices[nonOmniIndices.length - 2];
        this.state.qiPool.splice(idxA, 1);
        this.state.qiPool.splice(idxB, 1);
        this.state.qiPool.push('OMNI');
        this.state.transmuteUsedThisTurn = true;

        this.addLog('系统', this.state.player.name, '调息化气', 0, false, 0, '运转周天，将两缕驳杂灵气凝成 1 颗【混元灵气】。');
        return this.state;
    }

    /**
     * 祭出本命法宝：灵韵满 100 时零灵气珠释放，必削 2 层灵罡
     */
    unleashArtifact(): CombatState {
        if (this.state.status !== 'ACTIVE' || !this.state.isPlayerTurn || this.state.artifactCharge < 100) {
            return this.state;
        }

        this.state.artifactCharge = 0;
        const art = this.state.artifact;
        const virtualSkill: CombatSkill = {
            id: art.id,
            name: `法宝·${art.name}`,
            description: art.description,
            type: 'ATTACK',
            costType: 'NONE',
            costAmount: 0,
            cooldown: 0,
            target: 'ENEMY',
            damageType: 'MAGICAL',
            powerMultiplier: art.powerMultiplier,
            flatDamage: 30,
            element: art.element,
            qiCost: 0,
            breakPower: art.breakPower,
        };

        this.performPlayerSkillEffect(virtualSkill, true);

        if (art.shieldGain) {
            this.state.player.shield += art.shieldGain;
            this.addLog('系统', this.state.player.name, art.name, 0, false, 0, `${art.name}垂落护身宝光，护盾 +${art.shieldGain}。`);
        }
        if (art.healRatio) {
            const healAmt = Math.max(10, Math.round(this.state.player.maxHp * art.healRatio));
            this.state.player.hp = Math.min(this.state.player.maxHp, this.state.player.hp + healAmt);
            this.addLog('系统', this.state.player.name, art.name, 0, false, healAmt, `${art.name}生机回流，回复气血 ${healAmt}。`);
        }

        this.checkWinCondition();
        return this.state;
    }

    /**
     * 使用快捷丹符（每回合限 1 次，不耗灵气珠）
     */
    useTalisman(itemId: string): CombatState {
        if (this.state.status !== 'ACTIVE' || !this.state.isPlayerTurn || this.state.talismanUsedThisTurn) {
            return this.state;
        }
        const slot = this.state.talismans.find((t) => t.itemId === itemId && t.count > 0);
        if (!slot) return this.state;

        slot.count -= 1;
        slot.consumedCount = (slot.consumedCount || 0) + 1;
        this.state.talismanUsedThisTurn = true;

        if (slot.kind === 'ESCAPE') {
            if (this.state.type === 'TRIBULATION') {
                this.addLog('系统', '系统', slot.name, 0, false, 0, '天劫锁定神魂，土遁符无法破空逃离！');
                return this.state;
            }
            this.state.status = 'FLED';
            this.addLog(this.state.player.name, '系统', slot.name, 0, false, 0, `撕碎【${slot.name}】，遁入地脉安然脱战！`);
            return this.state;
        }

        if (slot.kind === 'HEAL') {
            const healAmt = Math.max(25, Math.round(this.state.player.maxHp * 0.35));
            this.state.player.hp = Math.min(this.state.player.maxHp, this.state.player.hp + healAmt);
            this.addLog(this.state.player.name, this.state.player.name, slot.name, 0, false, healAmt, `服下【${slot.name}】，气血回复 ${healAmt}。`);
        } else if (slot.kind === 'SHIELD') {
            const shieldAmt = Math.max(30, Math.round(this.state.player.maxHp * 0.25 + this.state.player.def * 1.2));
            this.state.player.shield += shieldAmt;
            this.addLog(this.state.player.name, this.state.player.name, slot.name, 0, false, 0, `祭出【${slot.name}】，获得护盾 ${shieldAmt}。`);
        } else if (slot.kind === 'BREAK') {
            this.applyGuardDamage(2, slot.name);
        }

        return this.state;
    }

    /**
     * 结束玩家回合，结算敌方意图、状态并刷新下一回合五行灵气
     */
    endPlayerTurn(): CombatState {
        if (this.state.status !== 'ACTIVE') return this.state;

        this.endTurnEntity(this.state.player);
        this.state.isPlayerTurn = false;

        // 敌方回合
        if (this.state.enemy.staggered) {
            this.addLog('系统', this.state.enemy.name, '失衡', 0, false, 0, `${this.state.enemy.name} 灵罡碎裂尚未缓过气来，跳过本回合攻势并重聚护体灵罡！`);
            this.state.enemy.staggered = false;
            this.state.enemy.guard = this.state.enemy.maxGuard;
            this.state.chargingHeavy = false;
        } else {
            const interrupted = this.beginTurnEntity(this.state.enemy);
            if (!interrupted) {
                this.executeEnemyIntent();
            }
        }

        if (this.checkWinCondition()) return this.state;

        // 敌方灼毒回合末结算
        if (this.state.enemy.burnPoisonStacks > 0) {
            const dotDmg = Math.max(6, Math.round(this.state.player.atk * 0.24) * this.state.enemy.burnPoisonStacks);
            this.state.enemy.hp = Math.max(0, this.state.enemy.hp - dotDmg);
            this.state.enemy.burnPoisonStacks = Math.max(0, this.state.enemy.burnPoisonStacks - 1);
            this.addLog('系统', this.state.enemy.name, '丹火灼毒', dotDmg, false, 0, `${this.state.enemy.name} 体内灼毒发作，烧灼 ${dotDmg} 点气血。`);
            if (this.checkWinCondition()) return this.state;
        }

        this.endTurnEntity(this.state.enemy);

        // 推进至玩家新回合
        this.state.turn += 1;
        this.state.isPlayerTurn = true;
        this.state.transmuteUsedThisTurn = false;
        this.state.talismanUsedThisTurn = false;

        this.beginTurnEntity(this.state.player);
        if (this.checkWinCondition()) return this.state;

        // 刷新五行灵气珠（每回合补充 4 颗，最多 8 颗）
        const daoDef = DAO_PATHS[this.state.daoPath];
        const newOrbs = this.generateTurnQi(4, this.state.terrainElement, daoDef.primaryElement);
        for (const orb of newOrbs) {
            if (this.state.qiPool.length < this.state.maxQiPool) {
                this.state.qiPool.push(orb);
            }
        }

        this.state.enemyIntent = this.rollNextEnemyIntent(this.state.turn);
        return this.state;
    }

    /**
     * 弱敌护肝：神念威压直接镇压取胜
     */
    suppressWeakEnemy(): CombatState {
        if (this.state.status !== 'ACTIVE' || !this.state.canSuppress) return this.state;
        this.state.enemy.hp = 0;
        this.state.status = 'VICTORY';
        this.addLog('系统', this.state.enemy.name, '神念威压', 0, false, 0, `你散出一缕高阶神念威压，${this.state.enemy.name} 肝胆俱裂俯首溃退，直接清点战利品！`);
        return this.state;
    }

    /**
     * 演武托管：自动执行一轮合理的策略操作并结束回合
     */
    runAutoTurn(): CombatState {
        if (this.state.status !== 'ACTIVE' || !this.state.isPlayerTurn) return this.state;

        if (this.state.artifactCharge >= 100) {
            this.unleashArtifact();
            if (this.state.status !== 'ACTIVE') return this.state;
        }

        // 若血量低于 45%，优先用回血技能
        if (this.state.player.hp < this.state.player.maxHp * 0.45) {
            const healSkill = this.state.player.skills.find(
                (s) => s.type === 'HEAL' && CombatEngine.canAffordSkill(this.state, s),
            );
            if (healSkill) {
                this.castSkill(healSkill.id);
            }
        }

        // 最多连招 3 次：优先选能克制破罡的，其次高伤，最后普攻
        for (let step = 0; step < 3; step++) {
            if (this.state.status !== 'ACTIVE') break;
            const affordable = this.state.player.skills.filter((s) => CombatEngine.canAffordSkill(this.state, s));
            if (affordable.length === 0) break;

            const ranked = [...affordable].sort((a, b) => {
                const aCounter = a.type === 'ATTACK' && CombatEngine.willBreakCounter(this.state.enemy, a.element) ? 200 : 0;
                const bCounter = b.type === 'ATTACK' && CombatEngine.willBreakCounter(this.state.enemy, b.element) ? 200 : 0;
                return (bCounter + this.getSkillScore(b)) - (aCounter + this.getSkillScore(a));
            });

            const best = ranked[0];
            if (!best) break;
            this.castSkill(best.id);
            // 若只剩 0 费普攻不再死循环连发两次
            if ((best.qiCost || 0) === 0 && step >= 0) break;
        }

        if (this.state.status === 'ACTIVE' && this.state.isPlayerTurn) {
            this.endPlayerTurn();
        }
        return this.state;
    }

    /**
     * 向后兼容旧 API：单次技能后直接结算回合
     */
    executeAction(skillId: string): CombatState {
        if (this.state.status !== 'ACTIVE') return this.state;
        const prevLogs = this.state.logs.length;
        this.castSkill(skillId);
        if (this.state.status === 'ACTIVE' && this.state.isPlayerTurn && this.state.logs.length > prevLogs) {
            this.endPlayerTurn();
        }
        return this.state;
    }

    flee(): CombatState {
        if (this.state.type === 'TRIBULATION') {
            this.addLog('系统', '系统', '', 0, false, 0, '天劫将至，天道锁定，无法逃脱。');
            return this.state;
        }

        const chance = (this.state.player.spd / (this.state.enemy.spd + 1)) * 50;
        if (Math.random() * 100 < chance + 25) {
            this.state.status = 'FLED';
            this.addLog('系统', '系统', '', 0, false, 0, '你施展遁术，成功脱离了战斗。');
            return this.state;
        }

        this.addLog(this.state.player.name, '系统', '逃跑', 0, false, 0, '逃跑失败，被敌人拦了下来。');
        return this.endPlayerTurn();
    }

    private performPlayerSkillEffect(skill: CombatSkill, isArtifact = false): void {
        const actor = this.state.player;
        const target = this.state.enemy;
        const el = skill.element || 'EARTH';
        let logMsg = `${actor.name} 施展【${skill.name}】`;
        let damage = 0;
        let isCrit = false;
        let heal = 0;

        if (skill.type === 'ATTACK') {
            let rawDmg = actor.atk * (skill.powerMultiplier || 1) + (skill.flatDamage || 0);

            // 魔修低血爆发
            if (this.state.daoPath === 'DEMON' && actor.hp < actor.maxHp * 0.5) {
                rawDmg *= 1.25;
            }

            // 五行相克加成
            const isCounter = CombatEngine.willBreakCounter(target, el);
            if (isCounter) {
                rawDmg *= 1.25;
            }

            // 破罡失衡易伤 +50%
            if (target.staggered) {
                rawDmg *= 1.5;
            }

            const defReduc = skill.damageType === 'TRUE' ? 1 : 100 / (100 + target.def);
            damage = Math.max(1, Math.floor(rawDmg * defReduc));

            if (Math.random() * 100 < actor.crit) {
                isCrit = true;
                damage = Math.floor(damage * actor.critDamage);
            }

            // 丹火引爆额外真伤
            if (this.state.daoPath === 'ALCHEMY_POISON' && el === 'FIRE' && target.burnPoisonStacks > 0) {
                const burst = target.burnPoisonStacks * 14;
                damage += burst;
                logMsg += `，引爆灼毒追加 ${burst} 火伤`;
            }

            const blockedByShield = Math.min(target.shield, damage);
            if (blockedByShield > 0) {
                target.shield -= blockedByShield;
                damage -= blockedByShield;
                logMsg += `，击碎 ${blockedByShield} 点护盾`;
            }

            if (damage > 0) {
                target.hp = Math.max(0, target.hp - damage);
                logMsg += `，造成 ${damage} 点伤害`;
                if (isCrit) logMsg += '（暴击）';
                if (isCounter) logMsg += '（克制）';
            } else {
                logMsg += '，攻势被护盾挡下';
            }

            // 附加状态（灼毒 / 寒煞）
            if (skill.applyStatus?.id === 'BURN_POISON') {
                target.burnPoisonStacks = Math.min(6, target.burnPoisonStacks + skill.applyStatus.stacks);
            } else if (skill.applyStatus?.id === 'FROST') {
                target.frostStacks = Math.min(4, target.frostStacks + skill.applyStatus.stacks);
            }

            // 魔修/噬灵汲血
            if ((this.state.daoPath === 'DEMON' || skill.id === 'demon_soul_reap') && damage > 0) {
                const leech = Math.max(3, Math.round(damage * 0.2));
                actor.hp = Math.min(actor.maxHp, actor.hp + leech);
                heal += leech;
            }

            // 体修厚土招式附加护盾
            if (this.state.daoPath === 'BODY' && (el === 'EARTH' || skill.id === 'earth_mountain_seal')) {
                const shieldGain = Math.max(12, Math.round(actor.def * 0.8));
                actor.shield += shieldGain;
                actor.daoStacks = Math.min(5, actor.daoStacks + 1);
            }

            // 剑修叠剑意 & 3层追击
            if (!isArtifact && this.state.daoPath === 'SWORD' && (el === 'METAL' || skill.damageType === 'PHYSICAL')) {
                actor.daoStacks += 1;
                if (actor.daoStacks >= 3) {
                    actor.daoStacks = 0;
                    const extraSwordDmg = Math.max(10, Math.round(actor.atk * 1.1));
                    target.hp = Math.max(0, target.hp - extraSwordDmg);
                    logMsg += `；剑意圆满触发【万剑穿心】追加 ${extraSwordDmg} 穿甲伤害`;
                    this.applyGuardDamage(1, '万剑穿心');
                }
            }

            // 削减护体灵罡
            const guardHit = (skill.breakPower || 1) + (isCounter ? 1 : 0);
            if (!isArtifact) {
                skill.currentCooldown = skill.cooldown;
            }
            this.addLog(actor.name, target.name, skill.name, damage, isCrit, heal, `${logMsg}。`);
            this.applyGuardDamage(guardHit, skill.name);
            return;
        }

        if (skill.type === 'HEAL') {
            heal = Math.floor((actor.atk + actor.maxHp * 0.1) * (skill.healMultiplier || 1));
            actor.hp = Math.min(actor.maxHp, actor.hp + heal);
            logMsg += `，恢复 ${heal} 点生命`;
        } else if (skill.type === 'DEFENSE') {
            const shieldAmt = Math.floor(actor.def * 1.5 + actor.spd * 0.6 + actor.maxHp * 0.09);
            actor.shield += shieldAmt;
            if (this.state.daoPath === 'BODY') {
                actor.daoStacks = Math.min(5, actor.daoStacks + 1);
            }
            logMsg += `，获得 ${shieldAmt} 点护盾`;
        } else if (skill.type === 'BUFF' && skill.applyBuffs?.length) {
            const nextBuffs = skill.applyBuffs.map((buff) => ({ ...buff }));
            actor.buffs.push(...nextBuffs);
            this.recalculateDerivedStats(actor);
            actor.shield += Math.round(actor.def * 0.8);
            logMsg += `，获得 ${nextBuffs.map((buff) => `【${buff.name}】`).join('、')} 加持与护盾`;
        }

        skill.currentCooldown = skill.cooldown;
        this.addLog(actor.name, target.name, skill.name, damage, isCrit, heal, `${logMsg}。`);
    }

    private applyGuardDamage(layers: number, sourceName: string): void {
        const enemy = this.state.enemy;
        if (enemy.hp <= 0 || enemy.guard <= 0 || layers <= 0) return;

        enemy.guard = Math.max(0, enemy.guard - layers);
        if (enemy.guard === 0 && !enemy.staggered) {
            enemy.staggered = true;
            this.state.chargingHeavy = false;
            enemy.shield = 0;
            this.state.enemyIntent = {
                type: 'DEFEND',
                label: '灵罡碎裂 · 失衡晕眩',
                description: '护体灵罡已被击碎，将跳过下次出手且承受 +50% 伤害！',
            };

            let returned = 0;
            for (let i = 0; i < 2; i++) {
                if (this.state.qiPool.length < this.state.maxQiPool) {
                    this.state.qiPool.push('OMNI');
                    returned++;
                }
            }

            let iceMpMsg = '';
            if (this.state.daoPath === 'ARRAY_ICE') {
                const mpGain = Math.round(this.state.player.maxMp * 0.15);
                this.state.player.mp = Math.min(this.state.player.maxMp, this.state.player.mp + mpGain);
                iceMpMsg = `，寒阵回流灵力 +${mpGain}`;
            }

            this.addLog(
                '系统',
                enemy.name,
                sourceName,
                0,
                false,
                0,
                `【破罡失衡！】击碎 ${enemy.name} 护体灵罡，打断敌方蓄力并返还 ${returned} 颗混元灵气${iceMpMsg}！`,
            );
        }
    }

    private executeEnemyIntent(): void {
        const enemy = this.state.enemy;
        const player = this.state.player;
        const intent = this.state.enemyIntent;
        const frostPenalty = Math.max(0.65, 1 - enemy.frostStacks * 0.08);

        if (intent.type === 'DEFEND') {
            const shieldAmt = intent.shieldGain || Math.max(15, Math.round(enemy.def * 1.4 + enemy.maxHp * 0.06));
            enemy.shield += shieldAmt;
            enemy.guard = Math.min(enemy.maxGuard, enemy.guard + 1);
            this.addLog(enemy.name, enemy.name, intent.label, 0, false, 0, `${enemy.name} 运转灵元护体，获得 ${shieldAmt} 护盾并重凝 1 层灵罡。`);
            return;
        }

        if (intent.type === 'HEAVY_CHARGE' && !this.state.chargingHeavy) {
            this.state.chargingHeavy = true;
            this.addLog(enemy.name, player.name, intent.label, 0, false, 0, `${enemy.name} 周身灵气狂涌，正在蓄力毁灭绝招（下回合将爆发重击，快破除其灵罡打断）！`);
            return;
        }

        const mult = this.state.chargingHeavy ? 1.85 : 1.05;
        this.state.chargingHeavy = false;
        const rawDmg = enemy.atk * mult * frostPenalty;
        const defReduc = 100 / (100 + player.def);
        let dmg = Math.max(1, Math.floor(rawDmg * defReduc));

        const blocked = Math.min(player.shield, dmg);
        if (blocked > 0) {
            player.shield -= blocked;
            dmg -= blocked;
            // 体修玄甲反震
            if (this.state.daoPath === 'BODY') {
                const reflect = Math.max(6, Math.round(player.def * 0.45 + player.daoStacks * 6));
                enemy.hp = Math.max(0, enemy.hp - reflect);
                this.addLog('系统', enemy.name, '玄甲反震', reflect, false, 0, `${player.name} 护盾反震，对 ${enemy.name} 造成 ${reflect} 点反伤。`);
            }
        }

        if (dmg > 0) {
            player.hp = Math.max(0, player.hp - dmg);
        }

        this.addLog(
            enemy.name,
            player.name,
            intent.label,
            dmg,
            false,
            0,
            `${enemy.name} 发动【${intent.label}】${blocked > 0 ? `（护盾抵消 ${blocked}）` : ''}，对 ${player.name} 造成 ${dmg} 点伤害。`,
        );
    }

    private rollNextEnemyIntent(nextTurn: number): EnemyIntent {
        const enemy = this.state.enemy;
        const frostPenalty = Math.max(0.65, 1 - enemy.frostStacks * 0.08);
        const estBase = Math.max(4, Math.round(enemy.atk * 1.05 * frostPenalty * (100 / (100 + this.state.player.def))));

        if (this.state.chargingHeavy) {
            const heavyEst = Math.round(estBase * 1.8);
            return {
                type: 'ATTACK',
                label: '绝杀释放 · 必杀一击',
                description: `蓄力已完成，下回合将造成约 ${heavyEst} 点重伤！打破灵罡即可打断。`,
                estimatedDamage: heavyEst,
            };
        }

        if (nextTurn % 3 === 0) {
            return {
                type: 'HEAVY_CHARGE',
                label: '聚灵蓄势（准备绝招）',
                description: '本回合不会造成伤害，但下回合将打出 1.85 倍毁灭重击！',
                estimatedDamage: Math.round(estBase * 1.8),
            };
        }

        if (enemy.guard <= 1 && Math.random() < 0.4) {
            const sg = Math.max(15, Math.round(enemy.def * 1.4 + enemy.maxHp * 0.06));
            return {
                type: 'DEFEND',
                label: '凝罡护体',
                description: `预计获得 ${sg} 点护盾并恢复 1 层灵罡`,
                shieldGain: sg,
            };
        }

        const picked = this.state.enemy.skills[0];
        return {
            type: 'ATTACK',
            label: picked?.name || '猛烈攻势',
            description: `预计对玩家造成约 ${estBase} 点伤害`,
            estimatedDamage: estBase,
            skillId: picked?.id,
        };
    }

    private consumeQiForSkill(skill: CombatSkill): void {
        const cost = skill.qiCost || 0;
        if (cost <= 0) return;
        const targetEl = skill.element || 'EARTH';
        let remaining = cost;

        if (targetEl !== 'OMNI') {
            for (let i = this.state.qiPool.length - 1; i >= 0 && remaining > 0; i--) {
                if (this.state.qiPool[i] === targetEl) {
                    this.state.qiPool.splice(i, 1);
                    remaining--;
                }
            }
            for (let i = this.state.qiPool.length - 1; i >= 0 && remaining > 0; i--) {
                if (this.state.qiPool[i] === 'OMNI') {
                    this.state.qiPool.splice(i, 1);
                    remaining--;
                }
            }
        } else {
            for (let i = this.state.qiPool.length - 1; i >= 0 && remaining > 0; i--) {
                if (this.state.qiPool[i] !== 'OMNI') {
                    this.state.qiPool.splice(i, 1);
                    remaining--;
                }
            }
            for (let i = this.state.qiPool.length - 1; i >= 0 && remaining > 0; i--) {
                this.state.qiPool.splice(i, 1);
                remaining--;
            }
        }
    }

    private resolveTerrainElement(playerState: PlayerState): CombatElement {
        const hexWorld = playerState.world?.hexWorld;
        const pos = playerState.playerHex;
        if (hexWorld && pos && hexWorld.zhous[pos.zhouId]) {
            const tile = hexWorld.zhous[pos.zhouId].tiles[hexKey(pos.q, pos.r)];
            if (tile?.elementBias) return tile.elementBias;
        }
        return 'EARTH';
    }

    private buildPlayerSkills(playerState: PlayerState, starterIds: string[]): CombatSkill[] {
        const equippedIds = (playerState.equippedSkills || []).filter(Boolean) as string[];
        const mergedIds = [...equippedIds];

        // 保证无论何时开战都至少具备普攻与道途起手两招，新手立即感受完整策略博弈
        for (const id of starterIds) {
            if (!mergedIds.includes(id) && mergedIds.length < 6) {
                mergedIds.push(id);
            }
        }
        if (mergedIds.length === 0) {
            mergedIds.push('basic_attack');
        }

        return mergedIds
            .slice(0, 6)
            .map((id) => SKILLS[id])
            .filter(Boolean)
            .map((s) => ({ ...s, currentCooldown: 0 }));
    }

    private buildTalismanBag(playerState: PlayerState): CombatTalismanSlot[] {
        const bag: CombatTalismanSlot[] = [];
        const inv = playerState.inventory || [];
        const healSlot = inv.find((s) => ['major_heal_pill', 'minor_heal_pill', 'healing_pill_small'].includes(s.itemId));
        if (healSlot && healSlot.count > 0) {
            bag.push({
                itemId: healSlot.itemId,
                name: '疗伤灵丹',
                description: '不耗灵气珠，立刻回复 35% 最大气血',
                kind: 'HEAL',
                count: healSlot.count,
                consumedCount: 0,
            });
        }

        const armorSlot = inv.find((s) => s.itemId === 'talisman_armor');
        if (armorSlot && armorSlot.count > 0) {
            bag.push({
                itemId: 'talisman_armor',
                name: '玄甲护身符',
                description: '立刻加持高额真元护盾',
                kind: 'SHIELD',
                count: armorSlot.count,
                consumedCount: 0,
            });
        }

        const speedSlot = inv.find((s) => s.itemId === 'talisman_speed');
        bag.push({
            itemId: speedSlot && speedSlot.count > 0 ? 'talisman_speed' : 'builtin_break_talisman',
            name: '太乙破罡符',
            description: '不耗灵气直接击碎敌方 2 层护体灵罡',
            kind: 'BREAK',
            count: speedSlot && speedSlot.count > 0 ? speedSlot.count : 1,
            consumedCount: 0,
        });

        bag.push({
            itemId: 'builtin_escape_talisman',
            name: '千里土遁符',
            description: '非天劫战随时撕碎脱逃，保住性命',
            kind: 'ESCAPE',
            count: 1,
            consumedCount: 0,
        });

        return bag;
    }

    private generateTurnQi(
        count: number,
        terrainElement: CombatElement,
        daoElement: Exclude<CombatElement, 'OMNI'>,
    ): CombatElement[] {
        const pool: CombatElement[] = [];
        for (let i = 0; i < count; i++) {
            const roll = Math.random();
            if (roll < 0.32 && terrainElement !== 'OMNI') {
                pool.push(terrainElement);
            } else if (roll < 0.62) {
                pool.push(daoElement);
            } else {
                pool.push(CORE_ELEMENTS[Math.floor(Math.random() * CORE_ELEMENTS.length)]);
            }
        }
        return pool;
    }

    private pickEnemyWeaknesses(enemyId: string, type: CombatState['type']): CombatElement[] {
        if (type === 'TRIBULATION') return ['EARTH', 'WOOD'];
        let hash = 0;
        for (let i = 0; i < enemyId.length; i++) {
            hash = (hash * 31 + enemyId.charCodeAt(i)) | 0;
        }
        const firstIdx = Math.abs(hash) % CORE_ELEMENTS.length;
        const secondIdx = (firstIdx + 2) % CORE_ELEMENTS.length;
        return [CORE_ELEMENTS[firstIdx], CORE_ELEMENTS[secondIdx]];
    }

    private beginTurnEntity(actor: CombatEntity): boolean {
        this.tickCooldowns(actor);
        this.recalculateDerivedStats(actor);
        const buffMessage = this.applyBuffEffects(actor);
        if (buffMessage) {
            this.addLog(actor.name, actor.name, '状态', 0, false, 0, buffMessage);
        }
        return this.checkWinCondition();
    }

    private endTurnEntity(actor: CombatEntity) {
        this.tickBuffDurations(actor);
        this.recalculateDerivedStats(actor);
    }

    private getSkillScore(skill: CombatSkill): number {
        if (skill.type === 'ATTACK') return (skill.powerMultiplier || 1) * 100 + (skill.flatDamage || 0);
        if (skill.type === 'DEFENSE') return 90;
        if (skill.type === 'HEAL') return 80;
        if (skill.type === 'BUFF') return 70;
        return 0;
    }

    private applyBuffEffects(actor: CombatEntity): string | null {
        if (!actor.buffs.length) return null;
        const messages: string[] = [];
        for (const buff of actor.buffs) {
            if (buff.effect?.dot) {
                const damage = Math.min(actor.hp, buff.effect.dot);
                actor.hp = Math.max(0, actor.hp - damage);
                messages.push(`【${buff.name}】造成 ${damage} 点持续伤害`);
            }
            if (buff.effect?.hot) {
                const heal = Math.min(buff.effect.hot, actor.maxHp - actor.hp);
                actor.hp += heal;
                messages.push(`【${buff.name}】恢复 ${heal} 点生命`);
            }
        }
        return messages.length ? `${actor.name} 受到状态影响：${messages.join('，')}。` : null;
    }

    private tickCooldowns(actor: CombatEntity) {
        actor.skills.forEach((skill) => {
            skill.currentCooldown = Math.max(0, (skill.currentCooldown || 0) - 1);
        });
    }

    private tickBuffDurations(actor: CombatEntity) {
        actor.buffs = actor.buffs
            .map((buff) => ({ ...buff, duration: buff.duration - 1 }))
            .filter((buff) => buff.duration > 0);
    }

    private recalculateDerivedStats(actor: CombatEntity) {
        const base = this.getBaseStats(actor);
        const multipliers = actor.buffs.reduce(
            (acc, buff) => {
                const effect = buff.effect?.statMultiplier;
                if (effect?.ATK) acc.ATK *= effect.ATK;
                if (effect?.DEF) acc.DEF *= effect.DEF;
                if (effect?.SPD) acc.SPD *= effect.SPD;
                return acc;
            },
            { ATK: 1, DEF: 1, SPD: 1 },
        );

        actor.atk = Math.max(1, Math.floor(base.atk * multipliers.ATK));
        actor.def = Math.max(0, Math.floor(base.def * multipliers.DEF));
        actor.spd = Math.max(1, Math.floor(base.spd * multipliers.SPD));
        actor.crit = base.crit;
        actor.critDamage = base.critDamage;
        actor.maxHp = base.maxHp;
        actor.maxMp = base.maxMp;
        actor.hp = Math.min(actor.hp, actor.maxHp);
        actor.mp = Math.min(actor.mp, actor.maxMp);
    }

    private snapshotBaseStats(entity: CombatEntity): CombatBaseStats {
        return {
            atk: entity.atk,
            def: entity.def,
            spd: entity.spd,
            crit: entity.crit,
            critDamage: entity.critDamage,
            maxHp: entity.maxHp,
            maxMp: entity.maxMp,
        };
    }

    private getBaseStats(entity: CombatEntity): CombatBaseStats {
        const context = this.state.context as unknown as CombatContext;
        return entity.isPlayer ? context.playerBase : context.enemyBase;
    }

    private checkWinCondition(): boolean {
        if (this.state.enemy.hp <= 0) {
            this.state.enemy.hp = 0;
            this.state.status = 'VICTORY';
            this.addLog('系统', '系统', '', 0, false, 0, `战斗结束！你击败了 ${this.state.enemy.name}。`);
            return true;
        }
        if (this.state.player.hp <= 0) {
            this.state.player.hp = 0;
            this.state.status = 'DEFEAT';
            this.addLog('系统', '系统', '', 0, false, 0, '战斗结束！你重伤倒地。');
            return true;
        }
        return false;
    }

    private addLog(actor: string, target: string, skill: string, damage: number, crit: boolean, heal: number, message: string) {
        this.state.logs.push({
            turn: this.state.turn,
            actorName: actor,
            targetName: target,
            skillName: skill,
            damage,
            isCrit: crit,
            heal,
            message,
        });
    }
}
