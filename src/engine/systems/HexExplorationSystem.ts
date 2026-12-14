import type { GameEngine } from '../GameEngine';
import type {
    ExpeditionLootItem,
    ExpeditionOption,
    ExpeditionState,
    HexCoord,
    HexTile,
    ZhouMap,
} from '../../types/hexTypes';
import type { CombatEntity, CombatState } from '../../types/combat';
import type { GameEvent } from '../../types';
import type { WorldNPC } from '../../types/worldTypes';
import { ITEMS } from '../../data/items';
import { findHexPath, hexKey, hexNeighbors, hexRange } from '../hex/HexMath';
import { HexWorldGenerator } from '../hex/HexWorldGenerator';
import { TimeSystem } from './TimeSystem';
import { EconomySystem } from './EconomySystem';
import { InventorySystem } from './InventorySystem';

export interface HexMoveResult {
    success: boolean;
    message: string;
    stepsMoved: number;
    daysCost: number;
    pathTaken: HexCoord[];
    event?: GameEvent | null;
    timeMessage?: string;
    combat?: { enemy: Partial<CombatEntity>; type: CombatState['type'] };
}

export interface HexScanResult {
    success: boolean;
    message: string;
    radius: number;
    revealedTiles: number;
    discoveredFeatures: Array<{ name: string; q: number; r: number }>;
    event?: GameEvent | null;
}

export interface TileInteractResult {
    success: boolean;
    message: string;
    openedExpedition?: boolean;
    switchedZhou?: boolean;
}

export class HexExplorationSystem {
    static ensureHexWorld(engine: GameEngine): { zhou: ZhouMap; playerHex: { zhouId: string; q: number; r: number } } {
        if (!engine.state.world.hexWorld) {
            const seed = engine.state.world.config?.seed || 10001;
            engine.state.world.hexWorld = HexWorldGenerator.generate(
                seed,
                engine.state.world.sects || [],
                engine.state.world.regions || [],
                engine.state.world.worldNPCs || [],
            );
        }

        const hexWorld = engine.state.world.hexWorld;
        if (!engine.state.playerHex || !hexWorld.zhous[engine.state.playerHex.zhouId]) {
            engine.state.playerHex = { ...hexWorld.startingPosition };
        }

        const zhou = hexWorld.zhous[engine.state.playerHex.zhouId];
        if (!zhou.tiles[hexKey(engine.state.playerHex.q, engine.state.playerHex.r)]) {
            engine.state.playerHex = { ...hexWorld.startingPosition };
        }

        this.updateVision(engine);
        return {
            zhou: hexWorld.zhous[engine.state.playerHex.zhouId],
            playerHex: engine.state.playerHex,
        };
    }

    static getVisionRadius(engine: GameEngine): number {
        return 2 + Math.min(3, Math.floor((engine.state.realm_idx || 0) / 2));
    }

    static updateVision(engine: GameEngine): number {
        const hexWorld = engine.state.world.hexWorld;
        const pos = engine.state.playerHex;
        if (!hexWorld || !pos) return 0;

        const zhou = hexWorld.zhous[pos.zhouId];
        if (!zhou) return 0;

        for (const tile of Object.values(zhou.tiles)) {
            if (tile.fogState === 'VISIBLE') {
                tile.fogState = 'EXPLORED';
            }
        }

        let newlyRevealed = 0;
        const radius = this.getVisionRadius(engine);
        for (const c of hexRange(pos, radius)) {
            const tile = zhou.tiles[hexKey(c.q, c.r)];
            if (!tile) continue;
            if (tile.fogState === 'UNSEEN') newlyRevealed++;
            tile.fogState = 'VISIBLE';
        }
        return newlyRevealed;
    }

    static getCurrentTile(engine: GameEngine): HexTile | null {
        const { zhou, playerHex } = this.ensureHexWorld(engine);
        return zhou.tiles[hexKey(playerHex.q, playerHex.r)] || null;
    }

    static getNPCsAtHex(engine: GameEngine, zhouId: string, coord: HexCoord): WorldNPC[] {
        return (engine.state.world.worldNPCs || []).filter(
            (npc) =>
                npc.alive !== false
                && npc.zhouId === zhouId
                && npc.hexCoord?.q === coord.q
                && npc.hexCoord?.r === coord.r,
        );
    }

    static moveToHex(engine: GameEngine, targetCoord: HexCoord): HexMoveResult {
        if (!engine.state.alive) {
            return { success: false, message: '道消身死，已无法再行。', stepsMoved: 0, daysCost: 0, pathTaken: [] };
        }

        const { zhou, playerHex } = this.ensureHexWorld(engine);
        const start: HexCoord = { q: playerHex.q, r: playerHex.r };
        if (start.q === targetCoord.q && start.r === targetCoord.r) {
            return { success: false, message: '你当前正立于此处。', stepsMoved: 0, daysCost: 0, pathTaken: [] };
        }

        const path = findHexPath(zhou.tiles, start, targetCoord);
        if (path.length === 0) {
            return { success: false, message: '前方绝境或超出疆界，无法抵达。', stepsMoved: 0, daysCost: 0, pathTaken: [] };
        }

        const moveSpeed = Math.max(15, engine.state.battleStats?.MOVE_SPEED || 20);
        const speedFactor = 20 / moveSpeed;

        let totalDays = 0;
        let stepsMoved = 0;
        const pathTaken: HexCoord[] = [];
        let triggeredEvent: GameEvent | null = null;
        let timeMessage: string | undefined;
        let combat: { enemy: Partial<CombatEntity>; type: CombatState['type'] } | undefined;

        for (const step of path) {
            const tile = zhou.tiles[hexKey(step.q, step.r)];
            if (!tile) break;

            const stepDays = Math.max(1, Math.round(tile.moveDays * speedFactor));
            totalDays += stepDays;
            stepsMoved++;
            pathTaken.push(step);

            engine.state.playerHex = { zhouId: zhou.id, q: step.q, r: step.r };
            if (tile.poi) {
                engine.state.location = tile.poi.locationId || tile.poi.id;
            } else if (tile.regionId) {
                engine.state.location = tile.regionId;
            }

            this.updateVision(engine);
            this.roamNearbyNPCs(engine, zhou);

            const tRes = TimeSystem.advanceTime(engine, Math.floor(stepDays / 30), { action: 'TRAVEL' }, stepDays % 30);
            if (tRes.message) timeMessage = tRes.message;

            if (!engine.state.alive) break;
            if (tRes.combat) {
                combat = tRes.combat;
                break;
            }
            if (tRes.event) {
                triggeredEvent = tRes.event;
                break;
            }

            // 高危野外地貌中途偶遇妖兽拦截（炼气后才在野外拦路）
            if (
                (engine.state.realm_idx || 0) >= 1
                && !tile.poi
                && tile.dangerLevel >= 5
                && Math.random() < 0.08
            ) {
                combat = {
                    enemy: this.buildWildEncounterEnemy(tile, engine.state.realm_idx || 1),
                    type: 'WILD',
                };
                engine.state.history.push(`${engine.getTimeStr()}【行旅遇险】行至${zhou.name}荒野，一头${combat.enemy.name}突然截住去路！`);
                break;
            }
        }

        const finalHex = engine.state.playerHex || playerHex;
        const endTile = this.getCurrentTile(engine);
        const destDesc = endTile?.poi?.name || `${zhou.name}(${finalHex.q},${finalHex.r})`;
        const msg = `御风行至 ${destDesc}，共行 ${stepsMoved} 格，耗时 ${totalDays} 天。`;
        engine.state.history.push(`${engine.getTimeStr()}【游历】${msg}`);

        engine.eventBus?.emit({
            type: 'PLAYER_MOVED_HEX',
            zhouId: zhou.id,
            from: start,
            to: { q: finalHex.q, r: finalHex.r },
            daysCost: totalDays,
        });

        return {
            success: true,
            message: msg,
            stepsMoved,
            daysCost: totalDays,
            pathTaken,
            event: triggeredEvent,
            timeMessage,
            combat,
        };
    }

    static senseScan(engine: GameEngine): HexScanResult {
        const { zhou, playerHex } = this.ensureHexWorld(engine);
        const radius = 3 + Math.min(4, Math.floor((engine.state.realm_idx || 0) / 2));
        const mpCost = (engine.state.realm_idx || 0) >= 1 ? 10 : 0;

        if (mpCost > 0 && (engine.state.battleStats?.MP || 0) >= mpCost) {
            engine.state.battleStats.MP -= mpCost;
        } else {
            TimeSystem.advanceTime(engine, 0, { action: 'EXPLORE' }, 3);
        }

        let revealedTiles = 0;
        const discoveredFeatures: Array<{ name: string; q: number; r: number }> = [];

        for (const coord of hexRange(playerHex, radius)) {
            const tile = zhou.tiles[hexKey(coord.q, coord.r)];
            if (!tile) continue;
            if (tile.fogState === 'UNSEEN') {
                tile.fogState = 'EXPLORED';
                revealedTiles++;
            }
            if (tile.hiddenFeature && !tile.hiddenFeature.revealed && !tile.hiddenFeature.consumed) {
                tile.hiddenFeature.revealed = true;
                discoveredFeatures.push({
                    name: tile.hiddenFeature.name,
                    q: tile.q,
                    r: tile.r,
                });
            }
        }

        this.updateVision(engine);

        const featMsg =
            discoveredFeatures.length > 0
                ? `神识穿透云雾，意外探得：${discoveredFeatures.map((f) => f.name).join('、')}！`
                : `神识扫过方圆 ${radius} 里，新探明 ${revealedTiles} 处地界。`;

        engine.state.history.push(`${engine.getTimeStr()}【神识堪舆】${featMsg}`);
        engine.eventBus?.emit({
            type: 'HEX_SCANNED',
            zhouId: zhou.id,
            center: { q: playerHex.q, r: playerHex.r },
            radius,
            discoveredCount: discoveredFeatures.length,
        });

        return {
            success: true,
            message: featMsg,
            radius,
            revealedTiles,
            discoveredFeatures,
        };
    }

    static switchZhou(engine: GameEngine, targetZhouId: string, coord?: HexCoord): TileInteractResult {
        const { zhou } = this.ensureHexWorld(engine);
        const hexWorld = engine.state.world.hexWorld!;
        const targetZhou = hexWorld.zhous[targetZhouId];
        if (!targetZhou) {
            return { success: false, message: '未知州域。' };
        }
        if (targetZhou.id === zhou.id) {
            return { success: false, message: `你已身处${zhou.name}。` };
        }

        let targetCoord = coord || targetZhou.centerCoord;
        if (!targetZhou.tiles[hexKey(targetCoord.q, targetCoord.r)]) {
            targetCoord = targetZhou.centerCoord;
        }

        engine.state.playerHex = { zhouId: targetZhou.id, q: targetCoord.q, r: targetCoord.r };
        const destTile = targetZhou.tiles[hexKey(targetCoord.q, targetCoord.r)];
        if (destTile?.regionId) {
            engine.state.location = destTile.regionId;
        }
        this.updateVision(engine);

        const msg = `跨州灵阵光芒流转，你已踏入【${targetZhou.name}】！`;
        engine.state.history.push(`${engine.getTimeStr()}【跨州】${msg}`);
        return { success: true, message: msg, switchedZhou: true };
    }

    static interactCurrentTile(engine: GameEngine): TileInteractResult {
        const tile = this.getCurrentTile(engine);
        if (!tile) return { success: false, message: '所在之地异常。' };

        // 1. 优先探索已显化的隐藏奇遇
        if (tile.hiddenFeature && tile.hiddenFeature.revealed && !tile.hiddenFeature.consumed) {
            return this.claimHiddenFeature(engine, tile);
        }

        // 2. 跨州传送阵
        if (tile.poi?.type === 'PORTAL' && tile.poi.portalTarget) {
            const pt = tile.poi.portalTarget;
            return this.switchZhou(engine, pt.zhouId, { q: pt.q, r: pt.r });
        }

        // 3. 秘境 / 古修遗迹 → 开启 4 步连环探秘（搜打撤）
        if (tile.poi?.type === 'SECRET_REALM' || tile.poi?.type === 'RUINS') {
            this.startExpedition(engine, tile);
            return {
                success: true,
                message: `你踏入了「${tile.poi.name}」深处！`,
                openedExpedition: true,
            };
        }

        return { success: false, message: '此处暂无可直接开启的特殊奇遇或传送阵。' };
    }

    private static claimHiddenFeature(engine: GameEngine, tile: HexTile): TileInteractResult {
        const feat = tile.hiddenFeature!;
        feat.consumed = true;
        const tier = feat.rewardTier || 1;
        let rewardText = '';

        switch (feat.type) {
            case 'ANCIENT_CAVE': {
                const stones = 18 * tier + Math.floor(Math.random() * 15);
                EconomySystem.addSpiritStones(engine, stones, 'HIDDEN_CAVE');
                InventorySystem.addItem(engine, tier >= 3 ? 'foundation_pill' : 'qi_gathering_pill', 1);
                rewardText = `灵石 +${stones}、${tier >= 3 ? '筑基丹' : '聚气丹'} x1`;
                break;
            }
            case 'SPIRIT_SPRING': {
                const expGain = 35 * tier;
                engine.state.exp = Math.min(engine.state.maxExp, engine.state.exp + expGain);
                engine.state.battleStats.HP = engine.state.battleStats.MAX_HP;
                engine.state.battleStats.MP = engine.state.battleStats.MAX_MP;
                rewardText = `气血灵力全满，修为 +${expGain}`;
                break;
            }
            case 'DAO_STELE': {
                engine.state.attributes.INT = (engine.state.attributes.INT || 0) + 1;
                engine.state.attributes.DAO = (engine.state.attributes.DAO || 0) + 2;
                const expGain = 25 * tier;
                engine.state.exp = Math.min(engine.state.maxExp, engine.state.exp + expGain);
                rewardText = `悟性 +1、道行 +2、修为 +${expGain}`;
                break;
            }
            case 'TREASURE_CACHE': {
                const stones = 24 * tier;
                EconomySystem.addSpiritStones(engine, stones, 'HIDDEN_CACHE');
                InventorySystem.addItem(engine, tier >= 2 ? 'century_ginseng' : 'spirit_herb', 2);
                rewardText = `灵石 +${stones}、珍稀灵药 x2`;
                break;
            }
        }

        const msg = `开启了「${feat.name}」，收获颇丰：${rewardText}！`;
        engine.state.history.push(`${engine.getTimeStr()}【秘藏奇遇】${msg}`);
        return { success: true, message: msg };
    }

    static startExpedition(engine: GameEngine, tile: HexTile): ExpeditionState {
        const poi = tile.poi!;
        const state: ExpeditionState = {
            id: `exp_${Date.now()}`,
            poiName: poi.name,
            poiType: poi.type === 'SECRET_REALM' ? 'SECRET_REALM' : 'RUINS',
            zhouId: engine.state.playerHex?.zhouId || 'zhou_qingyuan',
            coord: { q: tile.q, r: tile.r },
            step: 1,
            maxSteps: 4,
            pressure: 12,
            accumulatedStones: 0,
            accumulatedExp: 0,
            accumulatedLoot: [],
            logs: [`你推开尘封的禁制石门，步入【${poi.name}】外围走廊。`],
            currentNodeTitle: '第一层 · 外围禁制',
            currentNodeDesc: '残破的护阵仍泛着灵光，前方左侧飘来淡淡药香，右侧似有金铁交鸣残韵。',
            options: this.buildExpeditionOptions(1),
            finished: false,
        };
        engine.state.activeExpedition = state;
        return state;
    }

    static chooseExpeditionOption(engine: GameEngine, optionId: string): { success: boolean; message: string } {
        const exp = engine.state.activeExpedition;
        if (!exp || exp.finished) {
            return { success: false, message: '当前没有进行中的秘境探索。' };
        }

        const chosen = exp.options.find((o) => o.id === optionId);
        if (!chosen) {
            return { success: false, message: '无效的探索选择。' };
        }

        const realmBonus = Math.max(1, (engine.state.realm_idx || 0) + 1);
        const statVal = chosen.bonusStat ? (engine.state.attributes[chosen.bonusStat] || 0) : 0;
        const pressureMitigation = Math.min(12, Math.floor(statVal * 0.35));
        const actualRisk = Math.max(8, chosen.riskDelta - pressureMitigation);

        exp.pressure = Math.min(100, exp.pressure + actualRisk);

        const stoneGain = Math.round((12 + exp.step * 9) * realmBonus * (chosen.riskDelta >= 28 ? 1.45 : 1));
        const expGain = Math.round((18 + exp.step * 14) * realmBonus);
        exp.accumulatedStones += stoneGain;
        exp.accumulatedExp += expGain;

        const lootPool = exp.step >= 3
            ? ['century_ginseng', 'monster_core', 'foundation_pill', 'ice_lotus']
            : ['spirit_herb', 'iron', 'qi_gathering_pill', 'spirit_shard'];
        const droppedId = lootPool[(exp.step + Math.floor(Math.random() * lootPool.length)) % lootPool.length];
        this.mergeLoot(exp.accumulatedLoot, droppedId, 1);

        const itemName = ITEMS[droppedId]?.name || droppedId;
        exp.logs.push(
            `[第${exp.step}层] 选择「${chosen.title}」：灵石 +${stoneGain}、修为 +${expGain}、寻得 ${itemName} x1（灵压 +${actualRisk}%）。`,
        );

        // 判定是否灵压爆表
        if (exp.pressure >= 100) {
            const lostStones = Math.floor(exp.accumulatedStones * 0.35);
            exp.accumulatedStones -= lostStones;
            const hpDmg = Math.max(10, Math.floor((engine.state.battleStats?.MAX_HP || 100) * 0.22));
            engine.state.battleStats.HP = Math.max(1, (engine.state.battleStats?.HP || 100) - hpDmg);
            exp.logs.push(`【灵压暴走】秘境禁制剧烈反噬！你被迫仓惶冲出，气血受损 ${hpDmg}，遗落 ${lostStones} 灵石。`);
            this.finalizeExpeditionRewards(engine, exp, '险境脱身 · 灵压暴走');
            return { success: true, message: '灵压暴走，仓惶撤出秘境！' };
        }

        // 是否已完成最终层
        if (exp.step >= exp.maxSteps) {
            const finalBonusStones = 30 * realmBonus;
            exp.accumulatedStones += finalBonusStones;
            exp.logs.push(`【直捣核心】你顺利破开最后重宝库，额外获灵石 ${finalBonusStones}！`);
            this.finalizeExpeditionRewards(engine, exp, '满载而归 · 通关秘境');
            return { success: true, message: '已完整探明核心秘藏，满载而归！' };
        }

        exp.step += 1;
        const stageTitles = [
            '',
            '第一层 · 外围禁制',
            '第二层 · 偏殿丹室',
            '第三层 · 残阵回廊',
            '第四层 · 秘境核心',
        ];
        const stageDescs = [
            '',
            '',
            '此处曾是古修炼丹与藏药之所，石架上残留数瓶灵丹与药匣。',
            '阵纹错落，虚空灵压逐渐沉重，暗处传来低沉妖兽喘息。',
            '金色主殿尽在眼前，中央供奉着古修遗宝，但杀机亦最凛冽！',
        ];
        exp.currentNodeTitle = stageTitles[exp.step] || `第 ${exp.step} 层`;
        exp.currentNodeDesc = stageDescs[exp.step] || '继续深入前路未卜。';
        exp.options = this.buildExpeditionOptions(exp.step);

        engine.eventBus?.emit({
            type: 'EXPEDITION_STEP',
            expeditionId: exp.id,
            step: exp.step,
            pressure: exp.pressure,
        });

        return { success: true, message: `深入至${exp.currentNodeTitle}` };
    }

    static retreatExpedition(engine: GameEngine): { success: boolean; message: string } {
        const exp = engine.state.activeExpedition;
        if (!exp || exp.finished) {
            return { success: false, message: '当前没有可撤离的探秘。' };
        }

        exp.logs.push('你果断见好就收，沿撤离阵眼全身而退。');
        this.finalizeExpeditionRewards(engine, exp, '见好就收 · 全身而退');
        engine.eventBus?.emit({
            type: 'EXPEDITION_STEP',
            expeditionId: exp.id,
            step: exp.step,
            pressure: exp.pressure,
            retreated: true,
        });
        return { success: true, message: '已携宝安全撤出秘境！' };
    }

    static clearExpedition(engine: GameEngine): void {
        engine.state.activeExpedition = null;
    }

    private static finalizeExpeditionRewards(engine: GameEngine, exp: ExpeditionState, outcomeText: string): void {
        exp.finished = true;
        exp.outcomeText = outcomeText;

        if (exp.accumulatedStones > 0) {
            EconomySystem.addSpiritStones(engine, exp.accumulatedStones, 'EXPEDITION');
        }
        if (exp.accumulatedExp > 0) {
            engine.state.exp = Math.min(engine.state.maxExp, engine.state.exp + exp.accumulatedExp);
        }
        for (const item of exp.accumulatedLoot) {
            InventorySystem.addItem(engine, item.itemId, item.count);
        }

        TimeSystem.advanceTime(engine, 0, { action: 'EXPLORE' }, exp.step * 4);
        const lootStr = exp.accumulatedLoot.map((l) => `${ITEMS[l.itemId]?.name || l.itemId}x${l.count}`).join('、');
        engine.state.history.push(
            `${engine.getTimeStr()}【秘境探秘·${outcomeText}】探秘「${exp.poiName}」共得灵石 +${exp.accumulatedStones}、修为 +${exp.accumulatedExp}${lootStr ? `、${lootStr}` : ''}。`,
        );
    }

    private static buildExpeditionOptions(step: number): ExpeditionOption[] {
        return [
            {
                id: `opt_sense_${step}`,
                title: '神识探阵 · 稳步取宝',
                description: '先用神识摸清暗桩与禁制节点再下手，风险低、稳妥收益。',
                riskDelta: 18,
                tag: '神识优势',
                bonusStat: 'MND',
            },
            {
                id: `opt_rush_${step}`,
                title: '强破禁制 · 抢掠重宝',
                description: '直接以蛮力或真元冲开封锁，灵压飙升但灵石收获极丰。',
                riskDelta: 34,
                tag: '高收益高危',
                bonusStat: 'STR',
            },
            {
                id: `opt_decode_${step}`,
                title: '推演古纹 · 寻觅暗格',
                description: '细察古修残碑阵眼，依悟性推演捷径并避开惊扰。',
                riskDelta: 22,
                tag: '悟性优势',
                bonusStat: 'INT',
            },
        ];
    }

    private static mergeLoot(list: ExpeditionLootItem[], itemId: string, count: number): void {
        const existing = list.find((i) => i.itemId === itemId);
        if (existing) {
            existing.count += count;
        } else {
            list.push({ itemId, count });
        }
    }

    private static roamNearbyNPCs(engine: GameEngine, zhou: ZhouMap): void {
        const localNPCs = (engine.state.world.worldNPCs || []).filter(
            (npc) => npc.alive !== false && npc.zhouId === zhou.id && npc.hexCoord,
        );
        if (localNPCs.length === 0) return;

        // 每步随机驱动至多 4 名同州 NPC 迈出一步，使同图可见人物真实游走
        const moveCount = Math.min(4, localNPCs.length);
        for (let i = 0; i < moveCount; i++) {
            const npc = localNPCs[Math.floor(Math.random() * localNPCs.length)];
            if (!npc.hexCoord) continue;
            const neighbors = hexNeighbors(npc.hexCoord).filter((c) => {
                const t = zhou.tiles[hexKey(c.q, c.r)];
                return t && t.terrain !== 'WATER';
            });
            if (neighbors.length > 0) {
                const next = neighbors[Math.floor(Math.random() * neighbors.length)];
                npc.hexCoord = { q: next.q, r: next.r };
            }
        }
    }

    private static buildWildEncounterEnemy(tile: HexTile, realmIdx: number): Partial<CombatEntity> {
        const scale = Math.max(1, realmIdx + Math.floor(tile.dangerLevel / 3));
        const beastNames: Record<string, string> = {
            FOREST: '青木幽狼',
            MOUNTAIN: '玄岩铁猿',
            SWAMP: '腐毒沼鳄',
            VOLCANO: '赤焰火鸦',
            SNOW: '寒霜雪豹',
            DESERT: '沙暴蝎妖',
        };
        const name = beastNames[tile.terrain] || '游荡荒兽';
        return {
            id: `hex_wild_${tile.key}`,
            name,
            levelStr: `${scale}阶妖兽`,
            hp: 70 * scale,
            maxHp: 70 * scale,
            atk: 9 * scale,
            def: 4 * scale,
            spd: 8 + scale * 2,
        };
    }
}
