export type DamageType = 'PHYSICAL' | 'MAGICAL' | 'TRUE' | 'LIGHTNING';

export type CombatElement = 'METAL' | 'WOOD' | 'WATER' | 'FIRE' | 'EARTH' | 'OMNI';

export type DaoPathId = 'SWORD' | 'ALCHEMY_POISON' | 'BODY' | 'ARRAY_ICE' | 'DEMON';

export interface CombatBuff {
    id: string;
    name: string;
    description: string;
    duration: number; // Turns remaining
    type: 'BUFF' | 'DEBUFF';
    effect?: {
        dot?: number; // Damage over time
        hot?: number; // Heal over time
        statMultiplier?: {
            ATK?: number;
            DEF?: number;
            SPD?: number;
        };
    };
}

export interface CombatSkill {
    id: string;
    name: string;
    description: string;
    type: 'ATTACK' | 'HEAL' | 'BUFF' | 'DEFENSE';
    costType: 'MP' | 'HP' | 'NONE';
    costAmount: number;
    cooldown: number; // Max cooldown
    currentCooldown?: number; // stateful
    target: 'ENEMY' | 'SELF' | 'ALL_ENEMIES';

    // 五行灵韵与破罡扩展
    element?: CombatElement;
    qiCost?: number; // 消耗五行灵气珠个数 (0~3)
    breakPower?: number; // 命中弱点或常规削减的护体灵罡层数
    daoPath?: DaoPathId;
    applyStatus?: {
        id: 'BURN_POISON' | 'FROST' | 'BLEED';
        stacks: number;
    };

    // Attack
    damageType?: DamageType;
    powerMultiplier?: number; // e.g., 1.5x ATK
    flatDamage?: number;

    // Heal
    healMultiplier?: number; // e.g., 0.5x INT/ATK

    // Buff
    applyBuffs?: CombatBuff[];
}

export interface EnemyIntent {
    type: 'ATTACK' | 'HEAVY_CHARGE' | 'DEFEND' | 'DEBUFF';
    label: string;
    description: string;
    estimatedDamage?: number;
    shieldGain?: number;
    skillId?: string;
}

export interface CombatArtifact {
    id: string;
    name: string;
    description: string;
    element: CombatElement;
    powerMultiplier: number;
    breakPower: number;
    shieldGain?: number;
    healRatio?: number;
    minRealmIdx?: number;
}

export interface CombatTalismanSlot {
    itemId: string;
    name: string;
    description: string;
    kind: 'HEAL' | 'SHIELD' | 'BREAK' | 'ESCAPE';
    count: number;
    consumedCount?: number;
}

export interface CombatEntity {
    id: string;
    name: string;
    isPlayer: boolean;
    levelStr: string; // e.g., 练气初期, 二阶妖兽

    // Current Vitals
    hp: number;
    maxHp: number;
    mp: number;
    maxMp: number;
    shield: number; // Temporary HP/Shield

    // Core Combat Stats
    atk: number;
    def: number;
    spd: number;
    crit: number; // 0-100%
    critDamage: number; // e.g., 1.5

    // 五行破罡与流派状态
    guard: number;
    maxGuard: number;
    weaknesses: CombatElement[];
    staggered: boolean;
    daoStacks: number;
    burnPoisonStacks: number;
    frostStacks: number;

    skills: CombatSkill[];
    buffs: CombatBuff[];
}

export interface CombatLogRecord {
    turn: number;
    actorName: string;
    targetName: string;
    skillName: string;
    damage: number;
    isCrit: boolean;
    heal: number;
    message: string;
}

export interface CombatState {
    id: string; // unique combat id
    type: 'WILD' | 'NPC' | 'TRIBULATION' | 'SPARRING'; // defines lethality
    player: CombatEntity;
    enemy: CombatEntity;
    turn: number;
    logs: CombatLogRecord[];
    isPlayerTurn: boolean;
    status: 'ACTIVE' | 'VICTORY' | 'DEFEAT' | 'FLED';

    // 五行灵韵与策略博弈状态
    terrainElement: CombatElement;
    qiPool: CombatElement[];
    maxQiPool: number;
    transmuteUsedThisTurn: boolean;
    talismanUsedThisTurn: boolean;
    daoPath: DaoPathId;
    artifact: CombatArtifact;
    artifactCharge: number; // 0 ~ 100
    enemyIntent: EnemyIntent;
    chargingHeavy: boolean;
    talismans: CombatTalismanSlot[];
    canSuppress: boolean;

    context?: Record<string, unknown>; // For loot or callbacks
}
