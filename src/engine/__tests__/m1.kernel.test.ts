import { describe, it, expect } from 'vitest';
import { GameEngine } from '../GameEngine';
import { dispatchCommand } from '../kernel/CommandDispatcher';
import { migrateSaveData, SAVE_VERSION } from '../kernel/SaveManager';
import { EconomySystem } from '../systems/EconomySystem';
import { SectSystem } from '../systems/SectSystem';
import { XianxiaConfig } from '../../modules/xianxia/config';
import { EVENTS } from '../../modules/xianxia/data/events';
import { TALENTS } from '../../modules/xianxia/data/talents';

function createBootedEngine() {
    const engine = new GameEngine(XianxiaConfig, EVENTS, TALENTS);
    engine.init([], { STR: 10, MND: 10, INT: 12, POT: 10, LUCK: 10 });
    engine.initLife();
    return engine;
}

describe('M1 Pure Kernel, Single Source of Truth & Save V2', () => {
    it('initializes full HP/MP without 0/MAX_HP bug', () => {
        const engine = createBootedEngine();
        expect(engine.state.battleStats.MAX_HP).toBeGreaterThan(0);
        expect(engine.state.battleStats.HP).toBe(engine.state.battleStats.MAX_HP);
        expect(engine.state.battleStats.MP).toBe(engine.state.battleStats.MAX_MP);
    });

    it('emits domain events through CommandDispatcher and DomainEventBus', () => {
        const engine = createBootedEngine();
        const captured: string[] = [];
        const unsub = engine.eventBus.on('*', (ev) => captured.push(ev.type));

        dispatchCommand(engine, { type: 'PERFORM_ACTION', action: 'STUDY_LIT' });
        EconomySystem.addSpiritStones(engine, 25, 'TEST');

        expect(captured).toContain('ACTION_PERFORMED');
        expect(captured).toContain('ECONOMY_CHANGED');
        unsub();
    });

    it('unifies procedural and classic sects as single source of truth', () => {
        const engine = createBootedEngine();
        engine.state.realm_idx = 2;
        engine.state.attributes.INT = 20;
        engine.state.attributes.MND = 20;

        const allSects = SectSystem.getAllSects(engine);
        expect(allSects.length).toBeGreaterThanOrEqual(4);

        // 验证即使选择非预设的程序化生成宗门，也能正常入门、接任务与退出
        const proceduralSect = allSects.find((s) => !s.id.startsWith('SECT_')) || allSects[0];
        const joinRes = dispatchCommand(engine, { type: 'JOIN_SECT', sectId: proceduralSect.id });
        expect(joinRes.success).toBe(true);
        expect(engine.state.sect).toBe(proceduralSect.id);
        expect(engine.state.sectState?.id).toBe(proceduralSect.id);

        const missionId = proceduralSect.missions[0].id;
        dispatchCommand(engine, { type: 'SECT_MISSION', missionId });
        expect(engine.state.sectState?.missionDoneThisMonth).toBe(true);

        const leaveRes = dispatchCommand(engine, { type: 'LEAVE_SECT' });
        expect(leaveRes.success).toBe(true);
        expect(engine.state.sect).toBeNull();
    });

    it('formats tiered spirit stones accurately', () => {
        expect(EconomySystem.formatSpiritStones(45)).toBe('45 下品灵石');
        expect(EconomySystem.formatSpiritStones(320)).toBe('3中品 20下品灵石');
        expect(EconomySystem.formatSpiritStones(20508)).toBe('2上品 5中品 8下品灵石');
    });

    it('migrates v1 save data cleanly to v2 with HexWorld and full vitals', () => {
        const engine = createBootedEngine();
        const legacyPayload = {
            version: 1,
            gameState: {
                ...engine.state,
                battleStats: { MAX_HP: 200, MAX_MP: 90, ATK: 12, DEF: 8, SPD: 10, CRIT: 0 },
                home: { level: 2, name: '旧竹舍', modules: [], resources: { wood: 5 } },
                abode: undefined,
                playerHex: undefined,
                world: {
                    ...engine.state.world,
                    hexWorld: undefined,
                },
            },
        };

        const migrated = migrateSaveData(legacyPayload);
        expect(migrated.version).toBe(SAVE_VERSION);
        expect(migrated.gameState.battleStats.HP).toBe(200);
        expect(migrated.gameState.battleStats.MP).toBe(90);
        expect(migrated.gameState.abode.level).toBe(2);
        expect(migrated.gameState.abode.name).toBe('旧竹舍');
        expect(migrated.gameState.world.hexWorld).toBeDefined();
        expect(migrated.gameState.playerHex).toBeDefined();
    });
});
