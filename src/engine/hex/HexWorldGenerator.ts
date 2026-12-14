import type {
    ElementType,
    HexCoord,
    HexPOIType,
    HexTerrain,
    HexTile,
    HexWorldState,
    HiddenFeatureType,
    ZhouMap,
} from '../../types/hexTypes';
import type { Region, Sect, WorldNPC } from '../../types/worldTypes';
import { SeededRandom } from '../../utils/SeededRandom';
import { hexDistance, hexKey, hexNeighbors, hexRange, offsetToAxial } from './HexMath';

interface ZhouBlueprint {
    id: string;
    name: string;
    subtitle: string;
    recommendedRealmIdx: number;
    cols: number;
    rows: number;
    terrains: Array<{ terrain: HexTerrain; weight: number }>;
    spiritRange: [number, number];
    dangerBase: number;
}

const ZHOU_BLUEPRINTS: ZhouBlueprint[] = [
    {
        id: 'zhou_qingyuan',
        name: '青原州',
        subtitle: '灵气平和·初入仙途',
        recommendedRealmIdx: 1,
        cols: 22,
        rows: 18,
        terrains: [
            { terrain: 'PLAINS', weight: 34 },
            { terrain: 'FOREST', weight: 28 },
            { terrain: 'MOUNTAIN', weight: 20 },
            { terrain: 'WATER', weight: 12 },
            { terrain: 'SWAMP', weight: 6 },
        ],
        spiritRange: [0.8, 1.5],
        dangerBase: 2,
    },
    {
        id: 'zhou_xuancang',
        name: '玄苍州',
        subtitle: '万峰古迹·天骄竞逐',
        recommendedRealmIdx: 2,
        cols: 24,
        rows: 18,
        terrains: [
            { terrain: 'MOUNTAIN', weight: 30 },
            { terrain: 'FOREST', weight: 24 },
            { terrain: 'PLAINS', weight: 18 },
            { terrain: 'DESERT', weight: 14 },
            { terrain: 'WATER', weight: 8 },
            { terrain: 'VOLCANO', weight: 6 },
        ],
        spiritRange: [1.1, 2.0],
        dangerBase: 4,
    },
    {
        id: 'zhou_cangming',
        name: '沧溟泽',
        subtitle: '渊海魔瘴·金丹元婴场',
        recommendedRealmIdx: 3,
        cols: 24,
        rows: 18,
        terrains: [
            { terrain: 'WATER', weight: 28 },
            { terrain: 'SWAMP', weight: 24 },
            { terrain: 'FOREST', weight: 18 },
            { terrain: 'SNOW', weight: 16 },
            { terrain: 'MOUNTAIN', weight: 14 },
        ],
        spiritRange: [1.4, 2.5],
        dangerBase: 6,
    },
    {
        id: 'zhou_taixu',
        name: '太虚天',
        subtitle: '归墟裂隙·问道终途',
        recommendedRealmIdx: 5,
        cols: 20,
        rows: 16,
        terrains: [
            { terrain: 'VOLCANO', weight: 24 },
            { terrain: 'SNOW', weight: 24 },
            { terrain: 'MOUNTAIN', weight: 24 },
            { terrain: 'DESERT', weight: 16 },
            { terrain: 'SWAMP', weight: 12 },
        ],
        spiritRange: [1.8, 3.2],
        dangerBase: 8,
    },
];

const TERRAIN_ELEMENT_BIAS: Record<HexTerrain, ElementType[]> = {
    PLAINS: ['EARTH', 'WOOD'],
    FOREST: ['WOOD', 'WATER'],
    MOUNTAIN: ['METAL', 'EARTH'],
    WATER: ['WATER', 'METAL'],
    SWAMP: ['WOOD', 'WATER'],
    SNOW: ['WATER', 'METAL'],
    VOLCANO: ['FIRE', 'EARTH'],
    DESERT: ['FIRE', 'EARTH'],
    CITY: ['EARTH', 'METAL'],
    SECT: ['METAL', 'WOOD'],
};

const TERRAIN_MOVE_DAYS: Record<HexTerrain, number> = {
    PLAINS: 2,
    CITY: 1,
    SECT: 1,
    FOREST: 3,
    DESERT: 3,
    MOUNTAIN: 4,
    SNOW: 4,
    SWAMP: 4,
    WATER: 5,
    VOLCANO: 5,
};

const POI_NAME_POOL: Record<Exclude<HexPOIType, 'SECT_HQ' | 'PORTAL'>, string[]> = {
    CITY: ['青阳坊市', '云溪镇', '百川城', '望仙集', '天水坊', '落霞城', '流云镇', '凌霄坊'],
    SECRET_REALM: ['太初秘境', '剑冢秘境', '玄幽古境', '紫府洞天', '寒月秘藏', '炽火试炼界'],
    RUINS: ['残破古宗遗址', '陨仙古殿', '上古丹室废墟', '阵道残碑林', '古修石窟'],
    SPIRIT_VEIN: ['聚灵泉脉', '碧霄主脉', '九曲龙脉眼', '天池灵泉'],
    MINE: ['寒铁矿脉', '赤铜灵矿', '星陨晶矿', '玄金深坑'],
    HERB_GARDEN: ['百草灵谷', '玉露药圃', '青木灵园', '赤炎药谷'],
};

const HIDDEN_POOL: Array<{ type: HiddenFeatureType; name: string; desc: string }> = [
    { type: 'ANCIENT_CAVE', name: '古修隐秘洞府', desc: '被天然阵法掩盖的前人坐化洞府，里面或许留有法宝与灵石。' },
    { type: 'SPIRIT_SPRING', name: '无主灵泉眼', desc: '大地深处渗出的纯净灵液泉眼，汲取后可助长修为并恢复气血。' },
    { type: 'DAO_STELE', name: '残缺悟道碑', desc: '刻满上古剑痕与道纹的石碑，参悟后可得道行与悟性启发。' },
    { type: 'TREASURE_CACHE', name: '荒野遗落宝匣', desc: '某位前辈匆忙埋藏于地下的储物匣，灵光尚存。' },
];

export class HexWorldGenerator {
    static generate(
        seed: number,
        sects: Sect[],
        regions: Region[],
        worldNPCs: WorldNPC[],
    ): HexWorldState {
        const rng = new SeededRandom(seed || 10001);
        const zhous: Record<string, ZhouMap> = {};
        const zhouOrder = ZHOU_BLUEPRINTS.map((b) => b.id);

        // 1. 生成四大州六边形网格与自然地貌簇
        for (const bp of ZHOU_BLUEPRINTS) {
            zhous[bp.id] = this.buildZhouTerrain(bp, rng, regions);
        }

        // 2. 在四大州之间安放跨州传送阵
        this.placePortals(zhous, zhouOrder, rng);

        // 3. 安置宗门山门
        this.placeSects(zhous, zhouOrder, sects, rng);

        // 4. 填充坊市、灵脉、秘境、遗迹、矿脉、药园与隐藏奇遇
        for (const zhouId of zhouOrder) {
            this.populatePOIsAndHidden(zhous[zhouId], regions, rng);
        }

        // 5. 确定玩家起点（青原州中心附近安全格/城镇旁）并点亮初始视野
        const startZhou = zhous[zhouOrder[0]];
        const startCoord = this.pickStartingCoord(startZhou);
        for (const c of hexRange(startCoord, 2)) {
            const tile = startZhou.tiles[hexKey(c.q, c.r)];
            if (tile) tile.fogState = 'VISIBLE';
        }

        // 6. 为世界 NPC 分配具体大州与六边形坐标
        this.assignNPCPositions(zhous, zhouOrder, sects, worldNPCs, rng);

        return {
            seed,
            zhouOrder,
            zhous,
            startingPosition: {
                zhouId: startZhou.id,
                q: startCoord.q,
                r: startCoord.r,
            },
        };
    }

    private static buildZhouTerrain(bp: ZhouBlueprint, rng: SeededRandom, regions: Region[]): ZhouMap {
        const tiles: Record<string, HexTile> = {};
        const anchors: Array<{ coord: HexCoord; terrain: HexTerrain }> = [];

        // 随机撒 14~18 个地貌簇中心，保证山脉/水泽/林海成片过渡
        const anchorCount = 16;
        const weights = bp.terrains.map((t) => t.weight);
        const terrainOpts = bp.terrains.map((t) => t.terrain);
        for (let i = 0; i < anchorCount; i++) {
            const col = rng.nextInt(1, bp.cols - 2);
            const row = rng.nextInt(1, bp.rows - 2);
            anchors.push({
                coord: offsetToAxial(col, row),
                terrain: rng.weightedPick(terrainOpts, weights),
            });
        }

        const matchedRegions = regions.filter((r) => Math.abs(r.recommendedRealm - bp.recommendedRealmIdx) <= 2);
        const fallbackRegions = matchedRegions.length > 0 ? matchedRegions : regions;

        for (let row = 0; row < bp.rows; row++) {
            for (let col = 0; col < bp.cols; col++) {
                const coord = offsetToAxial(col, row);
                const key = hexKey(coord.q, coord.r);

                // 寻找最近的地貌锚点（带少量随机扰动让边界自然犬牙交错）
                let bestTerrain: HexTerrain = terrainOpts[0];
                let bestScore = Infinity;
                for (const anchor of anchors) {
                    const dist = hexDistance(coord, anchor.coord) + rng.nextFloat(-1.1, 1.1);
                    if (dist < bestScore) {
                        bestScore = dist;
                        bestTerrain = anchor.terrain;
                    }
                }

                const elements = TERRAIN_ELEMENT_BIAS[bestTerrain];
                const elementBias = rng.pick(elements);
                const spiritDensity = Number(rng.nextFloat(bp.spiritRange[0], bp.spiritRange[1]).toFixed(2));
                const dangerLevel = Math.max(1, Math.min(10, bp.dangerBase + rng.nextInt(-1, 2)));

                tiles[key] = {
                    key,
                    q: coord.q,
                    r: coord.r,
                    terrain: bestTerrain,
                    elementBias,
                    spiritDensity,
                    dangerLevel,
                    moveDays: TERRAIN_MOVE_DAYS[bestTerrain],
                    fogState: 'UNSEEN',
                    regionId: fallbackRegions.length > 0 ? fallbackRegions[(col + row) % fallbackRegions.length].id : undefined,
                };
            }
        }

        return {
            id: bp.id,
            name: bp.name,
            subtitle: bp.subtitle,
            recommendedRealmIdx: bp.recommendedRealmIdx,
            cols: bp.cols,
            rows: bp.rows,
            tiles,
            centerCoord: offsetToAxial(Math.floor(bp.cols / 2), Math.floor(bp.rows / 2)),
        };
    }

    private static placePortals(zhous: Record<string, ZhouMap>, zhouOrder: string[], rng: SeededRandom): void {
        const pickSafeEdgeCoord = (zhou: ZhouMap, preferRight: boolean): HexCoord => {
            const col = preferRight ? zhou.cols - 3 : 2;
            const row = Math.floor(zhou.rows / 2) + rng.nextInt(-2, 2);
            return offsetToAxial(col, Math.max(2, Math.min(zhou.rows - 3, row)));
        };

        for (let i = 0; i < zhouOrder.length - 1; i++) {
            const fromZhou = zhous[zhouOrder[i]];
            const toZhou = zhous[zhouOrder[i + 1]];
            const fromCoord = pickSafeEdgeCoord(fromZhou, true);
            const toCoord = pickSafeEdgeCoord(toZhou, false);

            const fromTile = fromZhou.tiles[hexKey(fromCoord.q, fromCoord.r)];
            const toTile = toZhou.tiles[hexKey(toCoord.q, toCoord.r)];
            if (!fromTile || !toTile) continue;

            fromTile.terrain = 'PLAINS';
            fromTile.moveDays = 1;
            fromTile.poi = {
                id: `portal_${fromZhou.id}_to_${toZhou.id}`,
                name: `通往${toZhou.name}传送阵`,
                type: 'PORTAL',
                description: `上古留存的跨州灵阵，踏入即可远渡至${toZhou.name}（${toZhou.subtitle}）。`,
                portalTarget: {
                    zhouId: toZhou.id,
                    q: toCoord.q,
                    r: toCoord.r,
                    label: toZhou.name,
                },
            };

            toTile.terrain = 'PLAINS';
            toTile.moveDays = 1;
            toTile.poi = {
                id: `portal_${toZhou.id}_to_${fromZhou.id}`,
                name: `返往${fromZhou.name}传送阵`,
                type: 'PORTAL',
                description: `通往${fromZhou.name}的跨州古阵，灵纹流转不息。`,
                portalTarget: {
                    zhouId: fromZhou.id,
                    q: fromCoord.q,
                    r: fromCoord.r,
                    label: fromZhou.name,
                },
            };
        }
    }

    private static placeSects(
        zhous: Record<string, ZhouMap>,
        zhouOrder: string[],
        sects: Sect[],
        rng: SeededRandom,
    ): void {
        sects.forEach((sect, idx) => {
            // 经典大宗或弱宗优先分布到青原/玄苍，强宗往后分布
            let targetZhouIdx = 0;
            if (sect.rank === 'HOLY_LAND' || sect.rank === 'LARGE') {
                targetZhouIdx = Math.min(zhouOrder.length - 1, 1 + (idx % 3));
            } else if (sect.rank === 'MEDIUM') {
                targetZhouIdx = idx % 2;
            } else {
                targetZhouIdx = 0;
            }

            const zhou = zhous[zhouOrder[targetZhouIdx]];
            const candidates = Object.values(zhou.tiles).filter(
                (t) => !t.poi && t.terrain !== 'WATER' && hexDistance(t, zhou.centerCoord) >= 3,
            );
            if (candidates.length === 0) return;

            const chosen = rng.pick(candidates);
            chosen.terrain = 'SECT';
            chosen.moveDays = 1;
            chosen.spiritDensity = Number(Math.max(chosen.spiritDensity, 1.5).toFixed(2));
            chosen.poi = {
                id: `poi_sect_${sect.id}`,
                name: `${sect.name}山门`,
                type: 'SECT_HQ',
                description: sect.description,
                sectId: sect.id,
                regionId: sect.headquarterRegionId,
            };
        });
    }

    private static populatePOIsAndHidden(zhou: ZhouMap, regions: Region[], rng: SeededRandom): void {
        const allTiles = Object.values(zhou.tiles);
        const freeTiles = allTiles.filter((t) => !t.poi && t.terrain !== 'WATER');
        rng.shuffle(freeTiles);

        // 优先确保第一座城邑坐落于大州腹地（距离中心 <= 4），使新手开局视野四周皆有山河地貌
        const centerCityIdx = freeTiles.findIndex((t) => hexDistance(t, zhou.centerCoord) <= 4);
        if (centerCityIdx > 0) {
            const [centerTile] = freeTiles.splice(centerCityIdx, 1);
            freeTiles.unshift(centerTile);
        }

        let cursor = 0;
        const placePOIBatch = (type: Exclude<HexPOIType, 'SECT_HQ' | 'PORTAL'>, count: number) => {
            const names = POI_NAME_POOL[type];
            for (let i = 0; i < count && cursor < freeTiles.length; i++) {
                const tile = freeTiles[cursor++];
                const matchedLoc = regions
                    .flatMap((r) => r.locations)
                    .find((l) => l.type === type);

                if (type === 'CITY') {
                    tile.terrain = 'CITY';
                    tile.moveDays = 1;
                    tile.dangerLevel = 1;
                }
                tile.poi = {
                    id: rng.uid('hexpoi'),
                    name: `${zhou.name.slice(0, 2)}${names[(i + zhou.recommendedRealmIdx) % names.length]}`,
                    type,
                    description: `坐落于${zhou.name}的一处${type === 'CITY' ? '繁华坊市城镇' : type === 'SECRET_REALM' ? '灵压涌动秘境' : '天地机缘之地'}。`,
                    locationId: matchedLoc?.id,
                    regionId: tile.regionId,
                };
            }
        };

        // 城镇保证位于安全且接近中心1~2座，方便新手体验
        placePOIBatch('CITY', 3);
        placePOIBatch('SECRET_REALM', 3);
        placePOIBatch('RUINS', 4);
        placePOIBatch('SPIRIT_VEIN', 3);
        placePOIBatch('MINE', 3);
        placePOIBatch('HERB_GARDEN', 3);

        // 埋入 14 处隐藏奇遇（神识堪舆后才显露）
        let hiddenPlaced = 0;
        while (hiddenPlaced < 14 && cursor < freeTiles.length) {
            const tile = freeTiles[cursor++];
            if (tile.poi) continue;
            const tpl = HIDDEN_POOL[hiddenPlaced % HIDDEN_POOL.length];
            tile.hiddenFeature = {
                id: rng.uid('hid'),
                type: tpl.type,
                name: tpl.name,
                description: tpl.desc,
                revealed: false,
                consumed: false,
                rewardTier: Math.max(1, zhou.recommendedRealmIdx),
            };
            hiddenPlaced++;
        }
    }

    private static pickStartingCoord(zhou: ZhouMap): HexCoord {
        // 优先选择青原州中心附近非水域且靠近城镇的安全平原格
        const center = zhou.centerCoord;
        const cityTile = Object.values(zhou.tiles).find((t) => t.poi?.type === 'CITY');
        if (cityTile) {
            const adj = hexNeighbors(cityTile).find((c) => {
                const t = zhou.tiles[hexKey(c.q, c.r)];
                return t && t.terrain !== 'WATER' && !t.poi;
            });
            if (adj) return adj;
            return { q: cityTile.q, r: cityTile.r };
        }
        const centerTile = zhou.tiles[hexKey(center.q, center.r)];
        if (centerTile && centerTile.terrain !== 'WATER') return center;
        const safeTile = Object.values(zhou.tiles).find((t) => t.terrain === 'PLAINS') || Object.values(zhou.tiles)[0];
        return { q: safeTile.q, r: safeTile.r };
    }

    private static assignNPCPositions(
        zhous: Record<string, ZhouMap>,
        zhouOrder: string[],
        sects: Sect[],
        worldNPCs: WorldNPC[],
        rng: SeededRandom,
    ): void {
        // 先建立宗门ID → 山门坐标映射
        const sectLocations = new Map<string, { zhouId: string; coord: HexCoord }>();
        for (const zhouId of zhouOrder) {
            for (const tile of Object.values(zhous[zhouId].tiles)) {
                if (tile.poi?.type === 'SECT_HQ' && tile.poi.sectId) {
                    sectLocations.set(tile.poi.sectId, { zhouId, coord: { q: tile.q, r: tile.r } });
                }
            }
        }

        worldNPCs.forEach((npc, idx) => {
            if (npc.sectId && sectLocations.has(npc.sectId)) {
                const home = sectLocations.get(npc.sectId)!;
                const zhou = zhous[home.zhouId];
                const nearby = hexRange(home.coord, 2).filter((c) => Boolean(zhou.tiles[hexKey(c.q, c.r)]));
                const chosen = nearby.length > 0 ? rng.pick(nearby) : home.coord;
                npc.zhouId = home.zhouId;
                npc.hexCoord = { q: chosen.q, r: chosen.r };
                return;
            }

            // 散修按境界分布到对应大州，同时保底青原州有不少活跃人物方便玩家偶遇
            const targetZhouIdx = idx % 3 === 0 ? 0 : Math.min(zhouOrder.length - 1, Math.floor(npc.realmIndex / 2));
            const zhou = zhous[zhouOrder[targetZhouIdx]];
            const candidates = Object.values(zhou.tiles).filter((t) => t.terrain !== 'WATER');
            const tile = candidates.length > 0 ? rng.pick(candidates) : Object.values(zhou.tiles)[0];
            npc.zhouId = zhou.id;
            npc.hexCoord = { q: tile.q, r: tile.r };
        });

        void sects;
    }
}
