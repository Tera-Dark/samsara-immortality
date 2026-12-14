export type ElementType = 'METAL' | 'WOOD' | 'WATER' | 'FIRE' | 'EARTH';

export type HexTerrain =
    | 'PLAINS'
    | 'FOREST'
    | 'MOUNTAIN'
    | 'WATER'
    | 'SWAMP'
    | 'SNOW'
    | 'VOLCANO'
    | 'DESERT'
    | 'CITY'
    | 'SECT';

export type HexFogState = 'UNSEEN' | 'EXPLORED' | 'VISIBLE';

export type HexPOIType =
    | 'CITY'
    | 'SECT_HQ'
    | 'SECRET_REALM'
    | 'RUINS'
    | 'SPIRIT_VEIN'
    | 'MINE'
    | 'HERB_GARDEN'
    | 'PORTAL';

export type HiddenFeatureType =
    | 'ANCIENT_CAVE'
    | 'SPIRIT_SPRING'
    | 'DAO_STELE'
    | 'TREASURE_CACHE';

export interface HexCoord {
    q: number;
    r: number;
}

export interface HexPOI {
    id: string;
    name: string;
    type: HexPOIType;
    description: string;
    /** 关联到旧 WorldSnapshot.regions / locations 的实体 ID */
    locationId?: string;
    regionId?: string;
    sectId?: string;
    /** 若为 PORTAL，指向的目标大州及坐标 */
    portalTarget?: {
        zhouId: string;
        q: number;
        r: number;
        label: string;
    };
}

export interface HiddenFeature {
    id: string;
    type: HiddenFeatureType;
    name: string;
    description: string;
    revealed: boolean;
    consumed: boolean;
    rewardTier: number;
}

export interface HexTile {
    key: string;
    q: number;
    r: number;
    terrain: HexTerrain;
    elementBias: ElementType;
    spiritDensity: number;
    dangerLevel: number;
    moveDays: number;
    fogState: HexFogState;
    regionId?: string;
    poi?: HexPOI;
    hiddenFeature?: HiddenFeature;
}

export interface ZhouMap {
    id: string;
    name: string;
    subtitle: string;
    recommendedRealmIdx: number;
    cols: number;
    rows: number;
    tiles: Record<string, HexTile>;
    centerCoord: HexCoord;
}

export interface HexWorldState {
    seed: number;
    zhouOrder: string[];
    zhous: Record<string, ZhouMap>;
    startingPosition: {
        zhouId: string;
        q: number;
        r: number;
    };
}

export interface PlayerHexPosition {
    zhouId: string;
    q: number;
    r: number;
}

export interface ExpeditionLootItem {
    itemId: string;
    count: number;
}

export interface ExpeditionOption {
    id: string;
    title: string;
    description: string;
    riskDelta: number;
    tag: string;
    bonusStat?: 'MND' | 'INT' | 'STR' | 'LUCK';
}

export interface ExpeditionState {
    id: string;
    poiName: string;
    poiType: 'SECRET_REALM' | 'RUINS';
    zhouId: string;
    coord: HexCoord;
    step: number;
    maxSteps: number;
    pressure: number; // 0 ~ 100 灵压
    accumulatedStones: number;
    accumulatedExp: number;
    accumulatedLoot: ExpeditionLootItem[];
    logs: string[];
    currentNodeTitle: string;
    currentNodeDesc: string;
    options: ExpeditionOption[];
    finished: boolean;
    outcomeText?: string;
}
