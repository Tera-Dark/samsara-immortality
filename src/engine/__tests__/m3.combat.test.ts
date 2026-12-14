import { describe, it, expect } from 'vitest';
import { GameEngine } from '../GameEngine';
import { CombatEngine } from '../systems/CombatSystem';
import { SKILLS } from '../../data/skills';
import { XianxiaConfig } from '../../modules/xianxia/config';
import { EVENTS } from '../../modules/xianxia/data/events';
import { TALENTS } from '../../modules/xianxia/data/talents';

function createConfiguredEngine() {
    const engine = new GameEngine(XianxiaConfig, EVENTS, TALENTS);
    engine.init([], { STR: 10, MND: 10, INT: 12, POT: 10, LUCK: 10 });
    engine.initLife();
    return engine;
}

describe('M3 五行灵韵·意图破罡回合制战斗验证', () => {
    it('开战自动生成地脉五行灵气池，调息化气可将两枚灵珠化为混元珠且每回合限一次', () => {
        const engine = createConfiguredEngine();
        const combat = new CombatEngine(
            engine.state,
            { id: 'wolf_test', name: '荒原妖狼', maxHp: 180, hp: 180, atk: 12, def: 4, spd: 8 },
            'WILD',
        );

        expect(combat.state.qiPool.length).toBeGreaterThanOrEqual(4);
        expect(combat.state.enemyIntent).toBeDefined();

        combat.state.qiPool = ['FIRE', 'WOOD', 'METAL'];
        combat.transmuteQi();

        expect(combat.state.transmuteUsedThisTurn).toBe(true);
        expect(combat.state.qiPool).toContain('OMNI');
        expect(combat.state.qiPool.length).toBe(2);

        // 本回合内不可二次调息化气
        combat.state.qiPool.push('EARTH', 'WATER');
        const beforeLen = combat.state.qiPool.length;
        combat.transmuteQi();
        expect(combat.state.qiPool.length).toBe(beforeLen);
    });

    it('支持同回合多招连携与零珠普攻回气，结束回合后敌方按意图明牌行动并推进蓄力循环', () => {
        const engine = createConfiguredEngine();
        const combat = new CombatEngine(
            engine.state,
            {
                id: 'beast_cycle',
                name: '赤甲凶兽',
                maxHp: 300,
                hp: 300,
                atk: 16,
                def: 6,
                spd: 8,
                weaknesses: ['WATER'],
                maxGuard: 3,
                guard: 3,
            },
            'WILD',
        );

        combat.state.qiPool = ['METAL'];
        const firstTurn = combat.state.turn;

        // 零灵珠基础招式后灵珠池应增多，且仍在我方回合
        combat.castSkill('basic_attack');
        expect(combat.state.isPlayerTurn).toBe(true);
        expect(combat.state.turn).toBe(firstTurn);
        expect(combat.state.qiPool.length).toBe(2);

        // 第二次连携施放，然后主动结束回合
        combat.castSkill('basic_attack');
        combat.endPlayerTurn();

        expect(combat.state.turn).toBe(firstTurn + 1);
        expect(combat.state.isPlayerTurn).toBe(true);
        expect(combat.state.transmuteUsedThisTurn).toBe(false);
    });

    it('属性克制破除护体灵罡触发破罡失衡、打断重击蓄力并返还 2 枚混元灵珠', () => {
        const engine = createConfiguredEngine();
        engine.state.learnedSkills.push('water_frost_array');
        engine.equipSkill('water_frost_array', 1);
        engine.state.battleStats.MP = 200;
        engine.state.battleStats.MAX_MP = 200;

        const combat = new CombatEngine(
            engine.state,
            {
                id: 'fire_demon',
                name: '炎煞妖将',
                maxHp: 600,
                hp: 600,
                atk: 24,
                def: 6,
                spd: 10,
                weaknesses: ['FIRE'],
                maxGuard: 2,
                guard: 2,
            },
            'NPC',
        );

        // 水克火，且 water_frost_array 的 breakPower 为 2，命中即破除 2 层灵罡
        expect(CombatEngine.willBreakCounter(combat.state.enemy, SKILLS.water_frost_array.element)).toBe(true);

        combat.state.chargingHeavy = true;
        combat.state.enemyIntent = {
            type: 'HEAVY_CHARGE',
            label: '妖元爆裂蓄力',
            description: '蓄力杀招',
            estimatedDamage: 80,
        };
        combat.state.qiPool = ['WATER'];

        combat.castSkill('water_frost_array');

        expect(combat.state.enemy.guard).toBe(0);
        expect(combat.state.enemy.staggered).toBe(true);
        expect(combat.state.chargingHeavy).toBe(false);
        expect(combat.state.qiPool.filter((q) => q === 'OMNI').length).toBeGreaterThanOrEqual(2);
    });

    it('剑修三层剑意追击、炼丹灼毒引爆与本命法宝满蓄力祭出正常生效', () => {
        const engine = createConfiguredEngine();
        engine.state.activeDaoPath = 'SWORD';
        engine.state.activeArtifactId = 'artifact_lotus_swordbox';

        const swordCombat = new CombatEngine(
            engine.state,
            { id: 'dummy_sword', name: '木傀儡', maxHp: 800, hp: 800, atk: 8, def: 2, spd: 5 },
            'SPARRING',
        );

        // 连出 3 次金/物理招式，第 3 层剑意触发清零并追击
        swordCombat.state.player.daoStacks = 2;
        const hpBeforeThird = swordCombat.state.enemy.hp;
        swordCombat.castSkill('basic_attack');
        expect(swordCombat.state.player.daoStacks).toBe(0);
        expect(swordCombat.state.enemy.hp).toBeLessThan(hpBeforeThird);
        expect(swordCombat.state.logs.some((l) => l.message.includes('万剑穿心'))).toBe(true);

        // 本命法宝满蓄力祭出
        swordCombat.state.artifactCharge = 100;
        const hpBeforeArt = swordCombat.state.enemy.hp;
        swordCombat.unleashArtifact();
        expect(swordCombat.state.artifactCharge).toBe(0);
        expect(swordCombat.state.enemy.hp).toBeLessThan(hpBeforeArt);

        // 炼丹灼毒引爆验证
        engine.state.activeDaoPath = 'ALCHEMY_POISON';
        engine.state.learnedSkills.push('fire_alchemy_palm');
        engine.equipSkill('fire_alchemy_palm', 1);
        engine.state.battleStats.MP = 200;
        const alchemyCombat = new CombatEngine(
            engine.state,
            { id: 'dummy_alchemy', name: '石傀儡', maxHp: 800, hp: 800, atk: 8, def: 2, spd: 5 },
            'SPARRING',
        );
        alchemyCombat.state.qiPool = ['FIRE', 'FIRE'];
        alchemyCombat.state.enemy.burnPoisonStacks = 3;
        alchemyCombat.castSkill('fire_alchemy_palm');
        expect(alchemyCombat.state.logs.some((l) => l.message.includes('引爆灼毒'))).toBe(true);
    });

    it('支持行囊破罡符箓、隐身撤退符、大境界神念威压秒杀与演武托管推演', () => {
        const engine = createConfiguredEngine();
        engine.state.realm_idx = 2; // 高境界压制凡人/炼气弱敌
        engine.state.inventory.push({ itemId: 'talisman_armor', count: 1 });

        const weakCombat = new CombatEngine(
            engine.state,
            { id: 'weak_bandit', name: '山野散修', maxHp: 80, hp: 80, atk: 5, def: 1, spd: 5 },
            'WILD',
        );
        expect(weakCombat.state.canSuppress).toBe(true);
        weakCombat.suppressWeakEnemy();
        expect(weakCombat.state.status).toBe('VICTORY');

        // 破罡符 + 遁符脱战
        const normalCombat = new CombatEngine(
            engine.state,
            { id: 'tough_enemy', name: '铁背妖熊', maxHp: 900, hp: 900, atk: 12, def: 5, spd: 8, maxGuard: 3, guard: 3 },
            'WILD',
        );
        normalCombat.useTalisman('builtin_break_talisman');
        expect(normalCombat.state.enemy.guard).toBe(1);
        expect(normalCombat.state.talismanUsedThisTurn).toBe(true);

        normalCombat.state.talismanUsedThisTurn = false;
        normalCombat.useTalisman('builtin_escape_talisman');
        expect(normalCombat.state.status).toBe('FLED');

        // 演武托管单回合推演
        const autoCombat = new CombatEngine(
            engine.state,
            { id: 'auto_enemy', name: '演武木人', maxHp: 500, hp: 500, atk: 6, def: 2, spd: 5 },
            'SPARRING',
        );
        const startTurn = autoCombat.state.turn;
        autoCombat.runAutoTurn();
        expect(autoCombat.state.turn).toBe(startTurn + 1);
        expect(autoCombat.state.enemy.hp).toBeLessThan(500);
    });
});
