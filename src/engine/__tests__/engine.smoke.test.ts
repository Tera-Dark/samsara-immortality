import { describe, it, expect, beforeAll } from 'vitest';
import { GameEngine } from '../GameEngine';
import { WorldGenerator } from '../WorldGenerator';
import { TimeSystem } from '../systems/TimeSystem';
import { TravelSystem } from '../systems/TravelSystem';
import { CombatEngine } from '../systems/CombatSystem';
import { XianxiaConfig } from '../../modules/xianxia/config';
import { EVENTS } from '../../modules/xianxia/data/events';
import { TALENTS } from '../../modules/xianxia/data/talents';

beforeAll(() => {
    if (typeof globalThis.localStorage === 'undefined') {
        const mem = new Map<string, string>();
        Object.defineProperty(globalThis, 'localStorage', {
            value: {
                getItem: (key: string) => mem.get(key) ?? null,
                setItem: (key: string, val: string) => { mem.set(key, String(val)); },
                removeItem: (key: string) => { mem.delete(key); },
                clear: () => { mem.clear(); },
                key: (index: number) => Array.from(mem.keys())[index] ?? null,
                get length() { return mem.size; },
            },
            configurable: true,
        });
    }
});

function createTestEngine() {
    return new GameEngine(XianxiaConfig, EVENTS, TALENTS);
}

describe('M0 Core Engine Smoke Tests', () => {
    it('initializes GameEngine with valid defaults and derived battle stats', () => {
        const engine = createTestEngine();
        engine.init([], { STR: 12, MND: 10, INT: 10 });
        engine.recalculateStats();

        expect(engine.state.alive).toBe(true);
        expect(engine.state.age).toBe(0);
        expect(engine.state.battleStats.MAX_HP).toBeGreaterThan(0);
        expect(engine.state.world.regions.length).toBeGreaterThan(0);
    });

    it('generates deterministic worlds for identical seeds', () => {
        const worldA = new WorldGenerator({ seed: 20261212 }, { silent: true }).generate();
        const worldB = new WorldGenerator({ seed: 20261212 }, { silent: true }).generate();

        expect(worldA.name).toBe(worldB.name);
        expect(worldA.regions.map((r) => r.name)).toEqual(worldB.regions.map((r) => r.name));
        expect(worldA.sects.map((s) => s.name)).toEqual(worldB.sects.map((s) => s.name));
        expect(worldA.worldNPCs.length).toBe(worldB.worldNPCs.length);
    });

    it('advances time, ages the player, and handles lifespan exhaustion', () => {
        const engine = createTestEngine();
        TimeSystem.advanceTime(engine, 24);
        expect(engine.state.months).toBe(24);
        expect(engine.state.age).toBe(2);
        expect(engine.state.alive).toBe(true);

        const maxLifespan = engine.getLifespan();
        const result = TimeSystem.advanceTime(engine, maxLifespan * 12);
        expect(engine.state.alive).toBe(false);
        expect(result.message).toContain('寿元已尽');
    });

    it('performs travel and exploration without mojibake strings', () => {
        const engine = createTestEngine();
        const firstRegion = engine.state.world.regions[0];
        const targetId = firstRegion.locations[0]?.id || firstRegion.id;
        engine.state.realm_idx = 6;
        engine.state.location = firstRegion.id;

        const travelResult = TravelSystem.travelTo(engine, targetId);
        expect(travelResult.success).toBe(true);

        for (let i = 0; i < 8; i++) {
            TravelSystem.performLocationAction(engine, 'EXPLORE_RUINS');
        }

        const joinedHistory = engine.state.history.join('\n');
        expect(joinedHistory).not.toMatch(/[涓鐏鈿鉁锟]/);
    });

    it('runs a combat round cleanly without throwing', () => {
        const engine = createTestEngine();
        engine.recalculateStats();

        const combat = new CombatEngine(
            engine.state,
            {
                id: 'smoke_wolf',
                name: '铁背妖狼',
                hp: 80,
                maxHp: 80,
                atk: 8,
                def: 2,
                spd: 6,
            },
            'WILD',
        );

        const firstSkillId = combat.state.player.skills[0]?.id || 'basic_attack';
        const updated = combat.executeAction(firstSkillId);

        expect(updated.logs.length).toBeGreaterThan(1);
        expect(['ACTIVE', 'VICTORY', 'DEFEAT', 'FLED']).toContain(updated.status);
    });
});
