import { GameEngine } from '../GameEngine';
import { CULTIVATION_REALMS, REALMS } from '../../types';
import { GAME_RULES } from '../../data/rules';
import { deriveBattleStats } from '../../utils/DataUtils';
import type { CombatEntity, CombatState } from '../../types/combat';
import type { TribulationPrepState } from '../../types/worldSimTypes';
import { ITEMS } from '../../data/items';
import type { BattleStats } from '../../types';
import { AbodeSystem } from './AbodeSystem';
import { CausalitySystem } from './CausalitySystem';

export class CultivationSystem {
    private static readonly REALM_EXP_CURVE = [100, 260, 720, 1800, 4200, 9200, 18800, 36000, 68000];

    static recalculateStats(engine: GameEngine, refillVitals: boolean = false) {
        const effectiveAttributes = { ...engine.state.attributes };
        const flatBattleStatsBonuses: Partial<BattleStats> = {};

        if (engine.state.equipment) {
            const equippedIds = [
                engine.state.equipment.weapon,
                engine.state.equipment.armor,
                engine.state.equipment.accessory,
            ].filter(Boolean) as string[];

            for (const itemId of equippedIds) {
                const item = ITEMS[itemId];
                if (!item?.statBonuses) continue;

                for (const [key, val] of Object.entries(item.statBonuses)) {
                    if (key in effectiveAttributes) {
                        effectiveAttributes[key as keyof typeof effectiveAttributes] += val as number;
                    } else {
                        flatBattleStatsBonuses[key as keyof BattleStats] =
                            (flatBattleStatsBonuses[key as keyof BattleStats] || 0) + (val as number);
                    }
                }
            }
        }

        const baseBattleStats = deriveBattleStats(effectiveAttributes, engine.state.realm_idx);

        for (const [key, val] of Object.entries(flatBattleStatsBonuses)) {
            if (val) {
                baseBattleStats[key as keyof BattleStats] += val;
            }
        }

        if (!refillVitals && engine.state.battleStats) {
            const prevHp = engine.state.battleStats.HP;
            const prevMp = engine.state.battleStats.MP;
            baseBattleStats.HP = Number.isFinite(prevHp)
                ? Math.max(0, Math.min(prevHp, baseBattleStats.MAX_HP))
                : baseBattleStats.MAX_HP;
            baseBattleStats.MP = Number.isFinite(prevMp)
                ? Math.max(0, Math.min(prevMp, baseBattleStats.MAX_MP))
                : baseBattleStats.MAX_MP;
        } else {
            baseBattleStats.HP = baseBattleStats.MAX_HP;
            baseBattleStats.MP = baseBattleStats.MAX_MP;
        }

        engine.state.battleStats = baseBattleStats;
    }

    static getLifespan(engine: GameEngine): number {
        return GAME_RULES.BASE_LIFESPAN + (GAME_RULES.LIFESPAN_BONUSES[engine.state.realm_idx] || 0);
    }

    static checkBreakthrough(engine: GameEngine): { message?: string; combat?: { enemy: Partial<CombatEntity>; type: CombatState['type'] } } | undefined {
        const idx = engine.state.realm_idx;
        if (idx >= REALMS.length - 1) return;

        if (idx === 0) {
            if (!engine.state.flags.includes('HAS_CULTIVATION_METHOD') || engine.state.age < 5) return;
            const power = (engine.state.attributes.ROOT || 0) * 2 + (engine.state.attributes.INT || 0) + (engine.state.attributes.STR || 0);
            if (power > GAME_RULES.REALM_THRESHOLDS[0]) {
                const msg = '你感应到了天地灵气，成功踏入【炼气一层】！';
                this.applyMajorBreakthrough(engine);
                return { message: msg };
            }
            return;
        }

        if (engine.state.exp >= engine.state.maxExp) {
            const currentRealmDef = CULTIVATION_REALMS[idx];
            const maxSubRealms = currentRealmDef.subRealms?.length || 1;

            if (engine.state.sub_realm_idx < maxSubRealms - 1) {
                this.applySubBreakthrough(engine);
                const subRealmName = currentRealmDef.subRealms![engine.state.sub_realm_idx];
                const message = `修为圆满，你已突破至【${currentRealmDef.name}·${subRealmName}】！`;
                engine.state.history.push(`${engine.getTimeStr()} ${message}`);
                return { message };
            }

            let message = '';
            if (idx === 1) {
                const hasPill = engine.removeItem('foundation_pill', 1);
                const baseRate = Math.min(0.6, (engine.state.attributes.LUCK || 0) * 0.01 + (engine.state.attributes.INT || 0) * 0.005 + (engine.state.attributes.CON || 0) * 0.005);
                const successRate = hasPill ? baseRate + 0.4 : baseRate;

                if (Math.random() > successRate) {
                    const damage = Math.floor(engine.state.battleStats.MAX_HP * 0.5);
                    engine.state.battleStats.HP -= damage;
                    engine.state.attributes.MOOD -= 20;
                    engine.state.exp = Math.floor(engine.state.maxExp * 0.8);
                    message = hasPill
                        ? '你冲击筑基失败，即便服用了筑基丹，依旧功败垂成，修为受损。'
                        : '你冲击筑基失败，没有筑基丹相助，突破难如登天。';
                    engine.state.history.push(`${engine.getTimeStr()} ${message}`);
                    return { message };
                }
            } else if (idx > 1) {
                return this.buildTribulationCombat(engine);
            }

            this.applyMajorBreakthrough(engine);
            const nextRealmDef = CULTIVATION_REALMS[engine.state.realm_idx];
            const subRealmName = nextRealmDef.subRealms ? nextRealmDef.subRealms[0] : '';
            message = `突破成功！你已晋升为【${nextRealmDef.name}${subRealmName ? `·${subRealmName}` : ''}】！`;
            engine.state.history.push(`${engine.getTimeStr()} ${message}`);
            return { message };
        }
    }

    static applySubBreakthrough(engine: GameEngine) {
        engine.state.sub_realm_idx++;
        engine.state.exp = 0;
        engine.state.maxExp = this.calculateMaxExp(engine.state.realm_idx, engine.state.sub_realm_idx);

        const bonus = 2;
        for (const k in engine.state.attributes) {
            engine.state.attributes[k] += bonus;
        }
        this.recalculateStats(engine);
    }

    static applyMajorBreakthrough(engine: GameEngine) {
        const idx = engine.state.realm_idx;
        engine.state.realm_idx++;
        engine.state.sub_realm_idx = 0;
        engine.state.exp = 0;
        engine.state.maxExp = this.calculateMaxExp(engine.state.realm_idx, 0);

        const bonus = (idx + 1) * GAME_RULES.REALM_BONUS_MULTIPLIER * 2;
        for (const k in engine.state.attributes) {
            engine.state.attributes[k] += bonus;
        }

        engine.state.battleStats.MAX_HP = Math.floor(engine.state.battleStats.MAX_HP * 1.5);
        engine.state.battleStats.HP = engine.state.battleStats.MAX_HP;
        engine.state.battleStats.MP = engine.state.battleStats.MAX_MP;
        engine.state.tribulationPrep = null;

        this.recalculateStats(engine);
        CausalitySystem.record(engine, {
            tag: `breakthrough_realm_${engine.state.realm_idx}`,
            title: `晋升${CULTIVATION_REALMS[engine.state.realm_idx]?.name || ''}境`,
            detail: `你成功跨越天地桎梏踏入新境界，声威远播九州。`,
            category: 'TRIBULATION',
            weight: 3,
        });
    }

    static getTribulationPrep(engine: GameEngine): TribulationPrepState {
        const targetRealm = Math.min(CULTIVATION_REALMS.length - 1, (engine.state.realm_idx || 0) + 1);
        if (!engine.state.tribulationPrep || engine.state.tribulationPrep.targetRealmIdx !== targetRealm) {
            engine.state.tribulationPrep = {
                targetRealmIdx: targetRealm,
                readiness: 0,
                usedPill: false,
                usedArray: false,
                usedArtifact: false,
                completedRituals: [],
            };
        }
        return engine.state.tribulationPrep;
    }

    static prepareTribulationRitual(
        engine: GameEngine,
        kind: 'PILL' | 'ARRAY' | 'ARTIFACT',
    ): { success: boolean; message: string } {
        const prep = this.getTribulationPrep(engine);
        if ((engine.state.realm_idx || 0) < 2) {
            return { success: false, message: '金丹期及以上大境界突破才需举行抗劫仪式（当前筑基期前无雷劫）。' };
        }

        if (kind === 'PILL') {
            if (prep.usedPill) return { success: false, message: '护心抗劫丹药力已在体内运转，无需重复服食。' };
            if (!engine.removeItem('tribulation_pill', 1)) {
                return { success: false, message: '行囊中缺少【护心抗劫丹】（可在炼丹房炼制或坊市寻觅）。' };
            }
            prep.usedPill = true;
            prep.readiness = Math.min(100, prep.readiness + 35);
            prep.completedRituals.push('含服护心抗劫丹');
            const msg = `服下【护心抗劫丹】，心神稳固，抗劫底蕴升至 ${prep.readiness}%。`;
            engine.state.history.push(`${engine.getTimeStr()}【渡劫筹备】${msg}`);
            return { success: true, message: msg };
        }

        if (kind === 'ARRAY') {
            if (prep.usedArray) return { success: false, message: '洞府护山大阵已共鸣蓄势完毕。' };
            const def = AbodeSystem.getTribulationDefense(engine);
            if (def.atkReduction <= 0) {
                return { success: false, message: '洞府尚未修筑【护山大阵】（请先在洞府中升级护山大阵）。' };
            }
            prep.usedArray = true;
            prep.readiness = Math.min(100, prep.readiness + 35);
            prep.completedRituals.push('引动护山大阵');
            const msg = `引动洞府护山大阵镇压地脉，抗劫底蕴升至 ${prep.readiness}%（雷劫威力将大幅削弱）。`;
            engine.state.history.push(`${engine.getTimeStr()}【渡劫筹备】${msg}`);
            return { success: true, message: msg };
        }

        if (prep.usedArtifact) return { success: false, message: '本命法宝已温养至灵机巅峰。' };
        if ((engine.state.battleStats.MP || 0) < 30) {
            return { success: false, message: '灵力不足 30 点，无法温养本命法宝护主。' };
        }
        engine.state.battleStats.MP -= 30;
        prep.usedArtifact = true;
        prep.readiness = Math.min(100, prep.readiness + 30);
        prep.completedRituals.push('温养本命法宝');
        const msg = `以真元温养本命法宝，器灵轻鸣应召，抗劫底蕴升至 ${prep.readiness}%。`;
        engine.state.history.push(`${engine.getTimeStr()}【渡劫筹备】${msg}`);
        return { success: true, message: msg };
    }

    static buildTribulationCombat(engine: GameEngine): {
        message: string;
        combat: { enemy: Partial<CombatEntity>; type: CombatState['type'] };
    } {
        const idx = Math.max(2, engine.state.realm_idx || 2);
        const prep = this.getTribulationPrep(engine);
        const abodeDef = AbodeSystem.getTribulationDefense(engine);
        const totalMitigation = Math.min(0.55, prep.readiness * 0.0035 + abodeDef.atkReduction);

        const baseAtk = 50 * idx;
        const mitigatedAtk = Math.max(15, Math.round(baseAtk * (1 - totalMitigation)));
        const maxGuard = prep.readiness >= 60 ? 3 : 4;
        const bonusPlayerShield = abodeDef.bonusShield + prep.readiness * 2;
        if (bonusPlayerShield > 0 && engine.state.battleStats) {
            engine.state.battleStats.HP = Math.min(engine.state.battleStats.MAX_HP, engine.state.battleStats.HP + Math.round(bonusPlayerShield * 0.25));
        }

        return {
            message: prep.readiness > 0
                ? `天威难测，九天雷劫降临！（渡劫筹备 ${prep.readiness}% 已生效，削弱劫雷 ${Math.round(totalMitigation * 100)}%）`
                : '天威难测，雷劫将至！',
            combat: {
                enemy: {
                    id: `tribulation_${idx}`,
                    name: '九天雷劫',
                    levelStr: `第${idx}重雷劫`,
                    maxHp: Math.round(2000 * idx * (1 - totalMitigation * 0.25)),
                    hp: Math.round(2000 * idx * (1 - totalMitigation * 0.25)),
                    maxMp: 9999,
                    mp: 9999,
                    atk: mitigatedAtk,
                    def: 50 * idx,
                    spd: 80 + idx * 5,
                    crit: 10 + idx,
                    critDamage: 1.5,
                    shield: bonusPlayerShield > 0 ? 0 : 40 * idx,
                    maxGuard,
                    guard: maxGuard,
                    weaknesses: ['METAL', 'EARTH'],
                    buffs: [],
                    skills: [
                        { id: 'thunder_strike', name: '狂雷天威', type: 'ATTACK', costType: 'NONE', costAmount: 0, powerMultiplier: 1.5, description: '', cooldown: 0, target: 'ENEMY' },
                        { id: 'thunder_defense', name: '劫云蔽日', type: 'DEFENSE', costType: 'NONE', costAmount: 0, description: '', cooldown: 0, target: 'SELF' },
                    ],
                },
                type: 'TRIBULATION',
            },
        };
    }

    static calculateMaxExp(realmIdx: number, subRealmIdx: number): number {
        const base = this.REALM_EXP_CURVE[realmIdx] || Math.floor(68000 * Math.pow(1.75, Math.max(0, realmIdx - 8)));
        return Math.floor(base * Math.pow(1.18, subRealmIdx));
    }

    static applyBreakthroughSuccess(engine: GameEngine) {
        this.applyMajorBreakthrough(engine);
    }

    static applyBreakthroughFailure(engine: GameEngine) {
        const damage = Math.floor(engine.state.battleStats.MAX_HP * 0.8);
        engine.state.battleStats.HP -= damage;
        engine.state.attributes.MOOD -= 50;
        engine.state.exp = Math.floor(engine.state.maxExp * 0.5);
        const message = '雷劫之下，你虽保住性命，却修为大损，根基受创，需要长时间调养。';
        engine.state.history.push(`${engine.getTimeStr()} ${message}`);
    }
}
