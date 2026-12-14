import type { CombatArtifact, CombatElement, DaoPathId } from '../types/combat';

export interface ElementMeta {
    id: CombatElement;
    label: string;
    short: string;
    bg: string;
    text: string;
    border: string;
    dot: string;
}

export const ELEMENT_META: Record<CombatElement, ElementMeta> = {
    METAL: {
        id: 'METAL',
        label: '金灵',
        short: '金',
        bg: 'bg-amber-50',
        text: 'text-amber-800',
        border: 'border-amber-300',
        dot: '#D97706',
    },
    WOOD: {
        id: 'WOOD',
        label: '木灵',
        short: '木',
        bg: 'bg-emerald-50',
        text: 'text-emerald-800',
        border: 'border-emerald-300',
        dot: '#1E6B52',
    },
    WATER: {
        id: 'WATER',
        label: '水灵',
        short: '水',
        bg: 'bg-sky-50',
        text: 'text-sky-800',
        border: 'border-sky-300',
        dot: '#256D85',
    },
    FIRE: {
        id: 'FIRE',
        label: '火灵',
        short: '火',
        bg: 'bg-rose-50',
        text: 'text-rose-800',
        border: 'border-rose-300',
        dot: '#B83B2A',
    },
    EARTH: {
        id: 'EARTH',
        label: '土灵',
        short: '土',
        bg: 'bg-stone-100',
        text: 'text-stone-800',
        border: 'border-stone-300',
        dot: '#78716C',
    },
    OMNI: {
        id: 'OMNI',
        label: '混元',
        short: '元',
        bg: 'bg-violet-50',
        text: 'text-violet-800',
        border: 'border-violet-300',
        dot: '#6D3B8E',
    },
};

/**
 * 五行相克表：key 克制 value
 * 金克木、木克土、土克水、水克火、火克金
 */
export const ELEMENT_COUNTERS: Record<Exclude<CombatElement, 'OMNI'>, Exclude<CombatElement, 'OMNI'>> = {
    METAL: 'WOOD',
    WOOD: 'EARTH',
    EARTH: 'WATER',
    WATER: 'FIRE',
    FIRE: 'METAL',
};

export function doesElementCounter(attacker: CombatElement, target: CombatElement): boolean {
    if (attacker === 'OMNI' || target === 'OMNI') return attacker === 'OMNI';
    return ELEMENT_COUNTERS[attacker] === target;
}

export interface DaoPathDef {
    id: DaoPathId;
    name: string;
    title: string;
    primaryElement: Exclude<CombatElement, 'OMNI'>;
    stackName: string;
    maxStacks: number;
    passiveDesc: string;
    starterSkills: string[];
}

export const DAO_PATHS: Record<DaoPathId, DaoPathDef> = {
    SWORD: {
        id: 'SWORD',
        name: '青莲剑心诀',
        title: '锐金剑修',
        primaryElement: 'METAL',
        stackName: '剑意',
        maxStacks: 3,
        passiveDesc: '每次施展金/物理攻势积攒 1 层【剑意】；叠满 3 层时自动斩出一道无视部分防御的追击剑气，额外削减 1 层灵罡。',
        starterSkills: ['basic_attack', 'metal_break_sword', 'sword_control'],
    },
    ALCHEMY_POISON: {
        id: 'ALCHEMY_POISON',
        name: '九转丹火录',
        title: '丹火毒修',
        primaryElement: 'FIRE',
        stackName: '丹火',
        maxStacks: 5,
        passiveDesc: '木/火神通对敌方附加【灼毒】，回合末持续烧灼气血；火系招式可引爆已有灼毒造成额外爆伤。',
        starterSkills: ['basic_attack', 'wood_vine_bind', 'fire_alchemy_palm'],
    },
    BODY: {
        id: 'BODY',
        name: '玄武镇岳功',
        title: '厚土体修',
        primaryElement: 'EARTH',
        stackName: '玄甲',
        maxStacks: 5,
        passiveDesc: '土/防御神通可叠加护体真盾并保留层数；受击时按当前护盾与防御触发反震，擅抗天劫与强敌蓄力杀招。',
        starterSkills: ['basic_attack', 'earth_mountain_seal', 'crashing_fist'],
    },
    ARRAY_ICE: {
        id: 'ARRAY_ICE',
        name: '太阴寒阵诀',
        title: '玄水阵修',
        primaryElement: 'WATER',
        stackName: '寒煞',
        maxStacks: 4,
        passiveDesc: '水系神通积攒【寒煞】冻结敌方筋脉（削减敌方攻击力），并在破罡后多回复 15% 灵力。',
        starterSkills: ['basic_attack', 'water_frost_array', 'ice_spear'],
    },
    DEMON: {
        id: 'DEMON',
        name: '九幽噬灵典',
        title: '幽冥魔修',
        primaryElement: 'WOOD',
        stackName: '噬魂',
        maxStacks: 5,
        passiveDesc: '每次攻击附加汲血效果回复自身气血；生命低于 50% 时攻势暴涨 25%，以伤换命凌厉非常。',
        starterSkills: ['basic_attack', 'demon_soul_reap', 'blood_slash'],
    },
};

export const COMBAT_ARTIFACTS: CombatArtifact[] = [
    {
        id: 'artifact_lotus_swordbox',
        name: '青莲飞剑匣',
        description: '蕴含锐金剑气，祭出时万剑齐发，重创敌方并强力削减 2 层灵罡。',
        element: 'METAL',
        powerMultiplier: 2.35,
        breakPower: 2,
        minRealmIdx: 0,
    },
    {
        id: 'artifact_crimson_furnace',
        name: '离火神农炉',
        description: '丹火与生机同蕴，轰击敌方同时调和自身 18% 气血。',
        element: 'FIRE',
        powerMultiplier: 1.9,
        breakPower: 2,
        healRatio: 0.18,
        minRealmIdx: 0,
    },
    {
        id: 'artifact_xuanhuang_pagoda',
        name: '玄黄镇岳塔',
        description: '厚土护身重器，镇压对手灵罡同时为自身加持高额护盾。',
        element: 'EARTH',
        powerMultiplier: 1.75,
        breakPower: 2,
        shieldGain: 90,
        minRealmIdx: 1,
    },
    {
        id: 'artifact_taiyin_wheel',
        name: '太阴寒玉轮',
        description: '极寒水灵至宝，穿透护甲并冻结敌方锋芒，适合破除火系妖王。',
        element: 'WATER',
        powerMultiplier: 2.1,
        breakPower: 2,
        minRealmIdx: 1,
    },
];
