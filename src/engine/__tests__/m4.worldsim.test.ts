import { describe, it, expect } from 'vitest';
import { GameEngine } from '../GameEngine';
import { TimeSystem } from '../systems/TimeSystem';
import { WorldSimSystem } from '../systems/WorldSimSystem';
import { CausalitySystem } from '../systems/CausalitySystem';
import { AbodeSystem } from '../systems/AbodeSystem';
import { AlchemySystem } from '../systems/AlchemySystem';
import { CultivationSystem } from '../systems/CultivationSystem';
import { migrateSaveData } from '../kernel/SaveManager';
import { XianxiaConfig } from '../../modules/xianxia/config';
import { EVENTS } from '../../modules/xianxia/data/events';
import { TALENTS } from '../../modules/xianxia/data/talents';
import { ALCHEMY_RECIPES } from '../../data/alchemy';

function createM4Engine() {
    const engine = new GameEngine(XianxiaConfig, EVENTS, TALENTS);
    engine.init([], { STR: 10, MND: 14, INT: 14, POT: 12, LUCK: 12 });
    engine.initLife();
    return engine;
}

describe('M4 活世界模拟、因果导演、洞府大阵与仪式化渡劫验证', () => {
    it('随月度推进演化活世界天象、NPC与宗门外交编年大事记', () => {
        const engine = createM4Engine();
        WorldSimSystem.ensureInitialized(engine);

        expect(engine.state.world.activePhenomenon).toBeTruthy();
        const initialCount = engine.state.world.chronicle?.length || 0;

        // 推进 36 个月（跨越多个季度与半年期）
        for (let i = 0; i < 6; i++) {
            TimeSystem.advanceTime(engine, 6);
        }

        const chronicle = engine.state.world.chronicle || [];
        expect(chronicle.length).toBeGreaterThan(initialCount);
        const categories = new Set(chronicle.map((c) => c.category));
        expect(categories.has('NPC') || categories.has('SECT') || categories.has('PHENOMENON')).toBe(true);
    });

    it('因果记忆簿埋下宿怨后可通过因果导演涌现回响事件并标记已了结', () => {
        const engine = createM4Engine();
        engine.state.age = 8;
        engine.state.months = 96;

        const recorded = CausalitySystem.record(engine, {
            tag: 'test_grudge_sect_elder',
            title: '抢夺筑基灵草',
            detail: '你在灵山外夺走了青云散修发现的百年灵草。',
            category: 'GRUDGE',
            weight: 6,
        });

        // 当年尚未发酵
        expect(CausalitySystem.evaluateDirectorEvent(engine, { action: 'FORCE_DIRECTOR' })).toBeNull();

        // 一年后由导演唤起因果回响事件
        engine.state.age = 10;
        engine.state.months = 120;
        const ev = CausalitySystem.evaluateDirectorEvent(engine, { action: 'FORCE_DIRECTOR' });
        expect(ev).not.toBeNull();
        expect(ev?.title).toContain('因果回响');
        expect(ev?.choices?.length).toBeGreaterThanOrEqual(2);
        expect(recorded.resolved).toBe(true);
    });

    it('洞府可迁址当前六角格、修筑三大阵法并增幅修炼与丹符炼制', () => {
        const engine = createM4Engine();
        engine.state.realm_idx = 2;
        engine.addSpiritStones(10000);
        engine.state.flags.push('HAS_ALCHEMY');

        expect(engine.upgradeAbode().success).toBe(true);
        expect(engine.upgradeAbode().success).toBe(true); // 升到 2 级灵穴洞府

        const relocateRes = engine.relocateAbode();
        expect(relocateRes.success).toBe(true);
        expect(engine.state.abode?.locationCoord).toEqual({
            q: engine.state.playerHex?.q,
            r: engine.state.playerHex?.r,
        });

        const baseBonus = AbodeSystem.getCultivationBonus(engine);
        const tribPillRecipe = ALCHEMY_RECIPES.find((r) => r.id === 'RECIPE_TRIBULATION_PILL')!;
        const rateBefore = AlchemySystem.calculateSuccessRate(engine, tribPillRecipe);

        expect(engine.upgradeAbodeFormation('spiritGather').success).toBe(true);
        expect(engine.upgradeAbodeFormation('alchemyFurnace').success).toBe(true);
        expect(engine.upgradeAbodeFormation('guardianArray').success).toBe(true);

        expect(AbodeSystem.getCultivationBonus(engine)).toBeGreaterThan(baseBonus);
        expect(AlchemySystem.calculateSuccessRate(engine, tribPillRecipe)).toBeGreaterThan(rateBefore);

        engine.addItem('spirit_herb', 2);
        engine.addItem('iron', 1);
        expect(engine.canRefineAlchemy('RECIPE_TALISMAN_ARMOR').canDo).toBe(true);
    });

    it('仪式化渡劫筹备与高境界归墟棋局三分支终局正常运行', () => {
        const engine = createM4Engine();
        engine.state.realm_idx = 4; // 元婴期
        engine.state.attributes.MONEY = 1000;
        engine.state.battleStats.MAX_MP = 500;
        engine.state.battleStats.MP = 500;
        engine.addItem('tribulation_pill', 1);
        engine.upgradeAbode();
        engine.upgradeAbode();
        engine.upgradeAbodeFormation('guardianArray');

        const rawTrib = CultivationSystem.buildTribulationCombat(engine);
        const rawAtk = rawTrib.combat.enemy.atk || 0;

        expect(engine.prepareTribulationRitual('PILL').success).toBe(true);
        expect(engine.prepareTribulationRitual('ARRAY').success).toBe(true);
        expect(engine.prepareTribulationRitual('ARTIFACT').success).toBe(true);

        const preppedTrib = CultivationSystem.buildTribulationCombat(engine);
        expect(engine.state.tribulationPrep?.readiness).toBe(100);
        expect(preppedTrib.combat.enemy.atk || 0).toBeLessThan(rawAtk);

        // 归墟棋局多分支终局推进
        expect(engine.setCalamityStance('GUARDIAN').success).toBe(true);
        expect(engine.performCalamityAction('RALLY_SECTS').success).toBe(true);
        expect(engine.performCalamityAction('PURIFY_NODE').success).toBe(true);
        expect(engine.performCalamityAction('PURIFY_NODE').success).toBe(true);
        const asc = engine.performCalamityAction('MEDITATE_ASCENSION');
        expect(asc.success).toBe(true);
        expect(asc.triggeredEnding).toBe(true);
        expect(engine.state.flags).toContain('STORY:VOID_LORD_SLAIN');
        expect(engine.state.flags).toContain('ENDING:PATH_GUARDIAN');
    });

    it('旧版存档经 migrateSaveData 迁移后自动补齐全部 M4 活世界与因果字段', () => {
        const legacy = {
            version: 1,
            gameState: {
                name: '旧世修士',
                age: 20,
                abode: { level: 1, plots: [] },
                world: { regions: [], sects: [], worldNPCs: [], resourceNodes: [], worldMonth: 24 },
            },
        };
        const migrated = migrateSaveData(legacy);
        expect(migrated.gameState.world.activePhenomenon).toBeTruthy();
        expect(Array.isArray(migrated.gameState.world.chronicle)).toBe(true);
        expect(Array.isArray(migrated.gameState.causalityLedger)).toBe(true);
        expect(migrated.gameState.calamity).toBeTruthy();
        expect(migrated.gameState.abode.formations).toEqual({
            spiritGather: 0,
            alchemyFurnace: 0,
            guardianArray: 0,
        });
    });
});
