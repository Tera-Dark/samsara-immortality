import { describe, it, expect } from 'vitest';
import { axialToPixel, findHexPath, hexDistance, hexKey, hexRange, pixelToAxial } from '../hex/HexMath';
import { WorldGenerator } from '../WorldGenerator';
import { GameEngine } from '../GameEngine';
import { HexExplorationSystem } from '../systems/HexExplorationSystem';
import { XianxiaConfig } from '../../modules/xianxia/config';
import { EVENTS } from '../../modules/xianxia/data/events';
import { TALENTS } from '../../modules/xianxia/data/talents';

describe('M2 Hex World & Free Exploration', () => {
    it('computes hex distances, ranges, pixel round-trips, and A* paths accurately', () => {
        expect(hexDistance({ q: 0, r: 0 }, { q: 2, r: -1 })).toBe(2);
        expect(hexRange({ q: 0, r: 0 }, 2).length).toBe(19);

        const coords = [
            { q: 0, r: 0 },
            { q: 3, r: -2 },
            { q: -4, r: 5 },
            { q: 7, r: 1 },
        ];
        for (const c of coords) {
            const px = axialToPixel(c.q, c.r, 34);
            expect(pixelToAxial(px.x, px.y, 34)).toEqual(c);
        }

        const world = new WorldGenerator({ seed: 12345 }, { silent: true }).generate();
        const hexWorld = world.hexWorld!;
        const start = hexWorld.startingPosition;
        const zhou = hexWorld.zhous[start.zhouId];
        const goal = hexRange(start, 3).find((c) => c.q !== start.q && Boolean(zhou.tiles[hexKey(c.q, c.r)]))!;
        const path = findHexPath(zhou.tiles, start, goal);

        expect(path.length).toBeGreaterThan(0);
        expect(path[path.length - 1]).toEqual(goal);
    });

    it('generates 100% deterministic multi-zhou worlds including NPC names and coordinates', () => {
        const w1 = new WorldGenerator({ seed: 20261212 }, { silent: true }).generate();
        const w2 = new WorldGenerator({ seed: 20261212 }, { silent: true }).generate();

        expect(w1.worldNPCs.map((n) => n.name)).toEqual(w2.worldNPCs.map((n) => n.name));
        expect(w1.worldNPCs.map((n) => n.hexCoord)).toEqual(w2.worldNPCs.map((n) => n.hexCoord));
        expect(w1.hexWorld?.zhouOrder).toEqual(['zhou_qingyuan', 'zhou_xuancang', 'zhou_cangming', 'zhou_taixu']);
        expect(w1.hexWorld?.startingPosition).toEqual(w2.hexWorld?.startingPosition);
    });

    it('moves across hex tiles, reveals fog of war, and discovers hidden features on scan', () => {
        const engine = new GameEngine(XianxiaConfig, EVENTS, TALENTS);
        engine.init([], { STR: 10, MND: 12, INT: 10 });
        engine.initLife();
        engine.state.age = 5;
        engine.state.months = 60;
        engine.state.realm_idx = 1;

        const { zhou } = HexExplorationSystem.ensureHexWorld(engine);
        const hiddenTile = Object.values(zhou.tiles).find((t) => t.hiddenFeature && !t.hiddenFeature.revealed)!;
        expect(hiddenTile).toBeDefined();

        // 从玩家起始点验证 A* 移动与迷雾点亮（选距离 1~2 格的非自身格，若中途触发事件也属合法中断）
        const nearbyGoal = hexRange(engine.state.playerHex!, 2).find(
            (c) => (c.q !== engine.state.playerHex!.q || c.r !== engine.state.playerHex!.r) && Boolean(zhou.tiles[hexKey(c.q, c.r)]),
        )!;
        const moveRes = HexExplorationSystem.moveToHex(engine, nearbyGoal);
        expect(moveRes.success).toBe(true);
        expect(moveRes.stepsMoved).toBeGreaterThan(0);

        // 将角色置于隐藏奇遇所在格，验证神识堪舆显化与领取奖励
        engine.state.playerHex = { zhouId: zhou.id, q: hiddenTile.q, r: hiddenTile.r };
        const scanRes = HexExplorationSystem.senseScan(engine);
        expect(scanRes.success).toBe(true);
        expect(hiddenTile.hiddenFeature?.revealed).toBe(true);

        const claimRes = HexExplorationSystem.interactCurrentTile(engine);
        expect(claimRes.success).toBe(true);
        expect(hiddenTile.hiddenFeature?.consumed).toBe(true);
    });

    it('runs multi-step expedition and allows safe retreat with accumulated loot', () => {
        const engine = new GameEngine(XianxiaConfig, EVENTS, TALENTS);
        engine.init([], { STR: 12, MND: 14, INT: 14 });
        engine.initLife();
        engine.state.realm_idx = 2;

        const { zhou } = HexExplorationSystem.ensureHexWorld(engine);
        const realmTile = Object.values(zhou.tiles).find((t) => t.poi?.type === 'SECRET_REALM')!;
        expect(realmTile).toBeDefined();

        engine.state.playerHex = { zhouId: zhou.id, q: realmTile.q, r: realmTile.r };
        const openRes = HexExplorationSystem.interactCurrentTile(engine);
        expect(openRes.openedExpedition).toBe(true);
        expect(engine.state.activeExpedition).toBeDefined();

        const beforeStones = engine.state.attributes.MONEY || 0;
        const optId = engine.state.activeExpedition!.options[0].id;
        HexExplorationSystem.chooseExpeditionOption(engine, optId);
        expect(engine.state.activeExpedition!.step).toBe(2);
        expect(engine.state.activeExpedition!.accumulatedStones).toBeGreaterThan(0);

        const retreatRes = HexExplorationSystem.retreatExpedition(engine);
        expect(retreatRes.success).toBe(true);
        expect(engine.state.activeExpedition!.finished).toBe(true);
        expect(engine.state.attributes.MONEY).toBeGreaterThan(beforeStones);
    });
});
