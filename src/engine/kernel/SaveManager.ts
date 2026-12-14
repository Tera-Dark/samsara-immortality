import { REALMS, type GameEvent, type PlayerState, type SaveMeta } from '../../types';
import type { CombatState } from '../../types/combat';
import { deepMerge } from '../../utils/DataUtils';
import { GameEngine } from '../GameEngine';
import { HexWorldGenerator } from '../hex/HexWorldGenerator';
import { AbodeSystem } from '../systems/AbodeSystem';
import { CultivationSystem } from '../systems/CultivationSystem';
import { SECTS, buildSectDataFromWorldSect } from '../../data/sects';

export const SAVE_VERSION = 2;

export interface SavePayload {
    version: number;
    gameState: PlayerState;
    currentEvent: GameEvent | null;
    currentCombat: CombatState | null;
    scene: string;
    timestamp: number;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function migrateSaveData(raw: any): any {
    const data = raw && typeof raw === 'object' ? { ...raw } : {};
    let currentVersion = Number(data.version || 0);

    if (currentVersion < 1) {
        if (!data.gameState) data.gameState = {};
        if (!data.gameState.flags) data.gameState.flags = [];
        if (!data.gameState.inventory) data.gameState.inventory = [];
        if (!data.gameState.relationships) data.gameState.relationships = [];
        if (!data.gameState.world) {
            data.gameState.world = { regions: [], sects: [], worldNPCs: [], resourceNodes: [], worldMonth: 0 };
        }
        currentVersion = 1;
    }

    if (currentVersion < 2) {
        const gs = data.gameState || (data.gameState = {});
        if (!gs.world) {
            gs.world = { regions: [], sects: [], worldNPCs: [], resourceNodes: [], worldMonth: 0 };
        }
        if (!Array.isArray(gs.world.sects)) gs.world.sects = [];
        if (!Array.isArray(gs.world.regions)) gs.world.regions = [];
        if (!Array.isArray(gs.world.worldNPCs)) gs.world.worldNPCs = [];

        // 1. 若老存档使用了静态宗门 ID 但 world.sects 中缺失，补入唯一真相源
        if (gs.sect && !gs.world.sects.some((s: { id: string }) => s.id === gs.sect)) {
            const tpl = SECTS.find((s) => s.id === gs.sect);
            if (tpl) {
                gs.world.sects.unshift({
                    id: tpl.id,
                    name: tpl.name,
                    rank: 'MEDIUM',
                    alignment: tpl.alignment === 'DEMONIC' ? 'EVIL' : tpl.alignment,
                    doctrine: 'SWORD',
                    description: tpl.description,
                    elderIds: [],
                    discipleIds: [],
                    members: [],
                    power: 75,
                    resources: 0,
                    relations: [],
                    focus: 'CULTIVATION',
                    territoryRegionIds: [],
                    minRealmIdx: tpl.minRealmIdx,
                    ranks: tpl.ranks,
                    missions: tpl.missions,
                    shopItems: tpl.shopItems,
                    tags: tpl.tags,
                });
            }
        } else {
            // 为世界宗门补全运行时配置
            gs.world.sects = gs.world.sects.map((sect: import('../../types/worldTypes').Sect) => {
                if (sect.ranks && sect.missions && sect.shopItems) return sect;
                const profile = buildSectDataFromWorldSect(sect);
                return {
                    ...sect,
                    ranks: profile.ranks,
                    missions: profile.missions,
                    shopItems: profile.shopItems,
                    tags: profile.tags,
                };
            });
        }

        // 2. 合并旧 home → abode
        if (!gs.abode && gs.home) {
            const lvl = gs.home.level > 1 ? Math.min(4, gs.home.level) : 0;
            gs.abode = {
                level: lvl,
                name: gs.home.name,
                plots: [],
                resources: gs.home.resources || {},
            };
        }

        // 3. 修复老存档 battleStats.HP / MP 缺失导致的 0/MAX
        if (gs.battleStats) {
            if (!Number.isFinite(gs.battleStats.HP)) {
                gs.battleStats.HP = gs.battleStats.MAX_HP || 100;
            }
            if (!Number.isFinite(gs.battleStats.MP)) {
                gs.battleStats.MP = gs.battleStats.MAX_MP || 0;
            }
        }

        // 3.5 补齐 6 槽法术位与默认道途法宝
        if (!Array.isArray(gs.equippedSkills)) {
            gs.equippedSkills = [null, null, null, null, null, null];
        } else {
            while (gs.equippedSkills.length < 6) {
                gs.equippedSkills.push(null);
            }
        }
        if (!gs.activeDaoPath) gs.activeDaoPath = 'SWORD';
        if (!gs.activeArtifactId) gs.activeArtifactId = 'artifact_lotus_swordbox';

        // 4. 为老存档补全六边形大地图与玩家坐标
        if (!gs.world.hexWorld) {
            const seed = gs.world.config?.seed || 20261212;
            gs.world.hexWorld = HexWorldGenerator.generate(
                seed,
                gs.world.sects,
                gs.world.regions,
                gs.world.worldNPCs,
            );
        }
        if (!gs.playerHex) {
            gs.playerHex = { ...gs.world.hexWorld.startingPosition };
        }

        currentVersion = 2;
    }

    // M4 动态世界、因果账本、洞府阵法与归墟棋局字段兼容补齐
    const gsM4 = data.gameState || (data.gameState = {});
    if (gsM4.world) {
        if (!Array.isArray(gsM4.world.chronicle)) gsM4.world.chronicle = [];
        if (gsM4.world.lastSimMonth === undefined) gsM4.world.lastSimMonth = gsM4.world.worldMonth || 0;
        if (!gsM4.world.activePhenomenon) {
            gsM4.world.activePhenomenon = {
                id: 'PHEN_PURPLE_EAST',
                name: '紫气东来',
                description: '大日初升时紫气横贯九天，天地灵气格外温顺易吸纳。',
                elementBias: 'WOOD',
                effectLabel: '修炼速度 +20%',
                remainingMonths: 8,
                zhouId: gsM4.playerHex?.zhouId || 'zhou_qingyuan',
                cultivationBonus: 0.2,
            };
        }
    }
    if (!Array.isArray(gsM4.causalityLedger)) gsM4.causalityLedger = [];
    if (!gsM4.calamity) {
        gsM4.calamity = {
            phase: 1,
            progress: 12,
            stance: 'UNDECIDED',
            allianceScore: 0,
            purifiedNodes: 0,
        };
    }
    if (gsM4.abode && !gsM4.abode.formations) {
        gsM4.abode.formations = { spiritGather: 0, alchemyFurnace: 0, guardianArray: 0 };
    }

    data.version = currentVersion;
    return data;
}

export class SaveManager {
    private static hasStorage(): boolean {
        return typeof localStorage !== 'undefined';
    }

    static getSlots(): SaveMeta {
        if (!this.hasStorage()) {
            return { version: SAVE_VERSION, lastPlayedSlot: -1, slots: {} };
        }
        try {
            const metaJson = localStorage.getItem('aeon_save_meta');
            if (metaJson) {
                const meta = JSON.parse(metaJson);
                if (meta.version === undefined) meta.version = 0;
                return meta;
            }

            const legacy = localStorage.getItem('aeon_save');
            if (legacy) {
                const legacyData = JSON.parse(legacy);
                const migratedLegacy = migrateSaveData(legacyData);
                const meta: SaveMeta = {
                    version: SAVE_VERSION,
                    lastPlayedSlot: 0,
                    slots: {
                        0: {
                            timestamp: legacyData.timestamp || Date.now(),
                            name: migratedLegacy.gameState?.name || '无名氏',
                            summary: `${REALMS[migratedLegacy.gameState?.realm_idx ?? 0] || '凡人'} · ${migratedLegacy.gameState?.age ?? 0}岁`,
                            empty: false,
                        },
                    },
                };
                localStorage.setItem('aeon_save_0', JSON.stringify(migratedLegacy));
                localStorage.setItem('aeon_save_meta', JSON.stringify(meta));
                localStorage.removeItem('aeon_save');
                return meta;
            }

            return { version: SAVE_VERSION, lastPlayedSlot: -1, slots: {} };
        } catch (err) {
            console.error('[SaveManager] Save meta error', err);
            return { version: SAVE_VERSION, lastPlayedSlot: -1, slots: {} };
        }
    }

    static saveSlot(
        slotId: number,
        payload: Omit<SavePayload, 'version' | 'timestamp'>,
    ): void {
        if (!this.hasStorage()) return;
        const saveData: SavePayload = {
            version: SAVE_VERSION,
            ...payload,
            timestamp: Date.now(),
        };

        localStorage.setItem(`aeon_save_${slotId}`, JSON.stringify(saveData));
        const meta = this.getSlots();
        meta.version = SAVE_VERSION;
        meta.lastPlayedSlot = slotId;
        meta.slots[slotId] = {
            timestamp: saveData.timestamp,
            name: payload.gameState.name,
            summary: `${REALMS[payload.gameState.realm_idx] || '凡人'} · ${payload.gameState.age}岁`,
            empty: false,
        };
        localStorage.setItem('aeon_save_meta', JSON.stringify(meta));
    }

    static loadSlot(
        slotId: number,
        engine: GameEngine,
    ): {
        success: boolean;
        currentEvent?: GameEvent | null;
        currentCombat?: CombatState | null;
        scene?: string;
    } {
        if (!this.hasStorage()) return { success: false };
        const json = localStorage.getItem(`aeon_save_${slotId}`);
        if (!json) return { success: false };

        try {
            let data = JSON.parse(json);
            if ((data.version || 0) < SAVE_VERSION) {
                data = migrateSaveData(data);
            }

            const freshState = engine.getInitialState();
            const mergedState = deepMerge<PlayerState>(freshState, data.gameState);
            if (!mergedState.attributes) mergedState.attributes = {};
            if (!mergedState.flags) mergedState.flags = [];
            if (!mergedState.world) return { success: false };

            engine.state = mergedState;
            AbodeSystem.getAbodeState(engine);
            CultivationSystem.recalculateStats(engine, false);

            const meta = this.getSlots();
            meta.lastPlayedSlot = slotId;
            localStorage.setItem('aeon_save_meta', JSON.stringify(meta));

            return {
                success: true,
                currentEvent: data.currentEvent || null,
                currentCombat: data.currentCombat || null,
                scene: data.scene || 'GAME',
            };
        } catch (err) {
            console.error('[SaveManager] Load failed', err);
            return { success: false };
        }
    }

    static deleteSlot(slotId: number): boolean {
        if (!this.hasStorage()) return false;
        localStorage.removeItem(`aeon_save_${slotId}`);
        const meta = this.getSlots();
        if (meta.slots[slotId]) {
            delete meta.slots[slotId];
            if (meta.lastPlayedSlot === slotId) meta.lastPlayedSlot = -1;
            localStorage.setItem('aeon_save_meta', JSON.stringify(meta));
            return true;
        }
        return false;
    }

    static importSlot(
        slotId: number,
        jsonData: string,
        engine: GameEngine,
    ): { success: boolean; message: string } {
        if (!this.hasStorage()) return { success: false, message: '存储不可用。' };
        try {
            let data = JSON.parse(jsonData);
            if (data._exportInfo) delete data._exportInfo;

            if (!data.gameState || typeof data.gameState !== 'object') {
                return { success: false, message: '无效的存档文件：缺少或损坏的 gameState 数据。' };
            }

            if ((data.version || 0) < SAVE_VERSION) {
                data = migrateSaveData(data);
            }

            const freshState = engine.getInitialState();
            const mergedState = deepMerge<PlayerState>(freshState, data.gameState);
            if (!mergedState.attributes) mergedState.attributes = {};
            if (!mergedState.flags) mergedState.flags = [];
            if (!mergedState.world || !mergedState.world.regions) {
                return { success: false, message: '存档缺少世界数据，无法导入。' };
            }

            const saveData: SavePayload = {
                version: SAVE_VERSION,
                gameState: mergedState,
                currentEvent: data.currentEvent || null,
                currentCombat: data.currentCombat || null,
                scene: data.scene || 'GAME',
                timestamp: Date.now(),
            };
            localStorage.setItem(`aeon_save_${slotId}`, JSON.stringify(saveData));

            const meta = this.getSlots();
            meta.lastPlayedSlot = slotId;
            meta.slots[slotId] = {
                timestamp: saveData.timestamp,
                name: mergedState.name || '导入存档',
                summary: `${REALMS[mergedState.realm_idx ?? 0] || '凡人'} · ${mergedState.age ?? 0}岁`,
                empty: false,
            };
            localStorage.setItem('aeon_save_meta', JSON.stringify(meta));

            return {
                success: true,
                message: `存档「${mergedState.name}」已成功导入到存档位 ${slotId + 1}。`,
            };
        } catch (err) {
            return {
                success: false,
                message: `导入失败：${err instanceof Error ? err.message : '文件解析错误'}`,
            };
        }
    }
}
