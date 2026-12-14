import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { GameEngine } from '../engine/GameEngine';
import { type PlayerState, type GameEvent, type Talent, type SaveMeta, type EventChoice, REALMS } from '../types';
import type { HexCoord } from '../types/hexTypes';
import type { WorldNPC } from '../types/worldTypes';
import { TALENTS } from '../modules/xianxia/data/talents';
import { EVENTS } from '../modules/xianxia/data/events';
import { XianxiaConfig } from '../modules/xianxia/config';
import { type ActionType } from '../engine/systems/ActionSystem';
import { CombatEngine } from '../engine/systems/CombatSystem';
import { AchievementSystem } from '../engine/systems/AchievementSystem';
import { CultivationSystem } from '../engine/systems/CultivationSystem';
import { BattleSupportSystem } from '../engine/systems/BattleSupportSystem';
import { HexExplorationSystem } from '../engine/systems/HexExplorationSystem';
import { WorldSimSystem } from '../engine/systems/WorldSimSystem';
import type { AbodeFormationKey } from '../data/abode';
import type { CalamityStance } from '../types/worldSimTypes';
import { dispatchCommand, type CommandResult, type GameCommand } from '../engine/kernel/CommandDispatcher';
import { SaveManager, SAVE_VERSION, migrateSaveData } from '../engine/kernel/SaveManager';
import type { CombatState, CombatEntity, DaoPathId } from '../types/combat';
import type { NarrativeEvent } from '../components/NarrativeOverlay';
import type { ModuleConfig } from '../types/meta';
import { resolveCombatRewards } from '../utils/combatRewards';
import { applyCombatBondAid, applyFinalBattleSupport } from '../utils/socialUtils';
import { useUIStore } from './uiStore';

interface CombatStartContext {
    victoryFlags?: string[];
    victoryHistory?: string;
    nextEnemy?: Partial<CombatEntity>;
    nextType?: CombatState['type'];
    nextVictoryFlags?: string[];
    nextVictoryHistory?: string;
}

interface GameStore {
    engine: GameEngine;
    gameState: PlayerState;

    currentEvent: GameEvent | null;
    breakthroughMsg: string | null;
    currentCombat: CombatState | null;
    narrativeEvent: NarrativeEvent | null;
    currentSlot: number | null;
    lastScanPulse: { zhouId: string; q: number; r: number; radius: number; ts: number } | null;

    // 统一单向命令入口
    dispatch: (command: GameCommand) => CommandResult;

    // 存档管理
    saveGame: (slotId?: number) => void;
    loadGame: (slotId: number) => boolean;
    getSlots: () => SaveMeta;
    deleteSave: (slotId: number) => void;
    exportSave: (slotId: number) => void;
    importSave: (slotId: number, jsonData: string) => { success: boolean; message: string };

    // 生命周期与常规推进
    startGame: (talents: Talent[], attributes: Record<string, number>) => void;
    nextTurn: () => void;
    performAction: (actionType: ActionType) => void;
    makeChoice: (choice: EventChoice) => void;
    ackBreakthrough: () => void;
    travel: (targetId: string) => { success: boolean; message: string };
    interactNPC: (npc: WorldNPC, type: 'TALK' | 'SPAR' | 'KILL') => void;

    // M2 六边形大地图探索与秘境连环探秘
    moveHex: (target: HexCoord) => CommandResult;
    scanHex: () => CommandResult;
    interactCurrentHex: () => CommandResult;
    switchZhou: (zhouId: string, coord?: HexCoord) => CommandResult;
    stepExpedition: (optionId: string) => CommandResult;
    retreatExpedition: () => CommandResult;
    clearExpedition: () => void;

    // 战斗代理
    startCombat: (enemy: Partial<CombatEntity>, type?: CombatState['type'], context?: CombatStartContext) => void;
    executeCombatSkill: (skillId: string) => void;
    castCombatSkill: (skillId: string) => void;
    transmuteCombatQi: () => void;
    unleashCombatArtifact: () => void;
    useCombatTalisman: (itemId: string) => void;
    endCombatTurn: () => void;
    suppressCombatEnemy: () => void;
    runAutoCombatTurn: () => void;
    fleeCombat: () => void;
    exitCombat: () => void;
    setDaoPath: (daoPath: DaoPathId) => void;
    setArtifact: (artifactId: string) => void;

    // M4 洞府阵法、仪式化渡劫与高境界天地棋局
    relocateAbode: () => { success: boolean; message: string };
    upgradeAbodeFormation: (key: AbodeFormationKey) => { success: boolean; message: string };
    prepareTribulation: (kind: 'PILL' | 'ARRAY' | 'ARTIFACT') => { success: boolean; message: string };
    triggerTribulationNow: () => { success: boolean; message: string };
    setCalamityStance: (stance: CalamityStance) => { success: boolean; message: string };
    performCalamityAction: (action: 'RALLY_SECTS' | 'PURIFY_NODE' | 'MEDITATE_ASCENSION') => { success: boolean; message: string; triggeredEnding?: boolean };

    // 叙事与编辑器热更新
    triggerNarrative: (event: NarrativeEvent) => void;
    clearNarrative: () => void;
    updateRuntimeConfig: (field: 'stats' | 'resources', value: ModuleConfig['stats'] | ModuleConfig['resources']) => void;
    upsertRuntimeEvent: (event: GameEvent) => void;
    deleteRuntimeEvent: (eventId: string) => boolean;
    hotReloadRuntimeData: () => void;
}

export const useGameStore = create<GameStore>()(
    persist(
        (set, get) => {
            const engine = new GameEngine(XianxiaConfig, EVENTS, TALENTS, {
                name: '无名氏',
                gender: Math.random() > 0.5 ? 'Male' : 'Female',
                age: 0,
                months: 0,
                realm_idx: 0,
                attributes: {},
                battleStats: {
                    HP: 100,
                    MP: 0,
                    MAX_HP: 100,
                    MAX_MP: 0,
                    ATK: 10,
                    DEF: 10,
                    SPD: 10,
                    CRIT: 0,
                },
                talents: [],
                flags: [],
                relationships: [],
                partners: [],
                pets: [],
                home: {
                    level: 1,
                    name: '破旧草屋',
                    modules: [],
                    resources: { spirit_stones: 0 },
                },
                professions: {
                    alchemy: { level: 0, exp: 0, maxExp: 100 },
                    artifact: { level: 0, exp: 0, maxExp: 100 },
                    formation: { level: 0, exp: 0, maxExp: 100 },
                    talisman: { level: 0, exp: 0, maxExp: 100 },
                },
                inventory: [],
                triggeredEvents: [],
                history: [],
                alive: true,
                background: 'FARMER',
                personality: { JUSTICE: 0, COURAGE: 0, AMBITION: 0 },
                acquiredTraits: [],
            });

            const syncFromCommandResult = (command: GameCommand, result: CommandResult) => {
                if (result.combat) {
                    get().startCombat(result.combat.enemy, result.combat.type, result.combat.context);
                }

                let narrativeTriggered = false;
                if (
                    command.type === 'PERFORM_ACTION'
                    && result.message
                    && (result.message.includes('全属性大幅提升') || result.message.includes('雷劫之下'))
                ) {
                    const isFail = result.message.includes('雷劫之下');
                    get().triggerNarrative({
                        id: `breakthrough_narrative_${Date.now()}`,
                        title: isFail ? '渡劫失败' : '大境界突破',
                        theme: isFail ? 'danger' : 'breakthrough',
                        content: [result.message],
                    });
                    narrativeTriggered = true;
                }

                const nextBreakthrough =
                    command.type === 'MAKE_CHOICE'
                        ? null
                        : narrativeTriggered
                            ? null
                            : (result.timeMessage || (command.type === 'PERFORM_ACTION' ? result.message : null) || null);

                set({
                    gameState: { ...engine.state },
                    currentEvent: command.type === 'MAKE_CHOICE' ? null : (result.event || null),
                    breakthroughMsg: nextBreakthrough,
                });
            };

            return {
                engine,
                gameState: engine.state,
                currentEvent: null,
                breakthroughMsg: null,
                currentCombat: null,
                narrativeEvent: null,
                currentSlot: null,
                lastScanPulse: null,

                dispatch: (command) => {
                    const result = dispatchCommand(engine, command);
                    if (result.success) {
                        syncFromCommandResult(command, result);
                    } else {
                        set({ gameState: { ...engine.state } });
                    }
                    return result;
                },

                triggerNarrative: (event) => set({ narrativeEvent: event }),
                clearNarrative: () => set({ narrativeEvent: null }),

                updateRuntimeConfig: (field, value) => {
                    if (field === 'stats') {
                        engine.updateModuleConfig({ stats: value as ModuleConfig['stats'] });
                    } else {
                        engine.updateModuleConfig({ resources: value as ModuleConfig['resources'] });
                    }
                    set({ gameState: { ...engine.state } });
                },

                upsertRuntimeEvent: (event) => {
                    engine.upsertRuntimeEvent(event);
                    set({ gameState: { ...engine.state } });
                },

                deleteRuntimeEvent: (eventId) => {
                    const removed = engine.removeRuntimeEvent(eventId);
                    if (removed) set({ gameState: { ...engine.state } });
                    return removed;
                },

                hotReloadRuntimeData: () => {
                    engine.hotReload(engine.moduleConfig, engine.events);
                    set({ gameState: { ...engine.state } });
                },

                getSlots: () => SaveManager.getSlots(),

                saveGame: (slotId) => {
                    const { gameState, currentEvent, currentCombat, currentSlot } = get();
                    const targetSlot = slotId !== undefined ? slotId : currentSlot;
                    if (targetSlot === null || targetSlot === undefined) {
                        console.error('No slot selected for saving');
                        return;
                    }
                    const scene = useUIStore.getState().scene;
                    SaveManager.saveSlot(targetSlot, {
                        gameState,
                        currentEvent,
                        currentCombat,
                        scene,
                    });
                    set({ currentSlot: targetSlot });
                },

                loadGame: (slotId) => {
                    const loaded = SaveManager.loadSlot(slotId, engine);
                    if (!loaded.success) return false;

                    HexExplorationSystem.ensureHexWorld(engine);
                    set({
                        gameState: { ...engine.state },
                        currentEvent: loaded.currentEvent || null,
                        currentCombat: loaded.currentCombat || null,
                        breakthroughMsg: null,
                        currentSlot: slotId,
                    });
                    useUIStore.getState().setScene((loaded.scene as 'GAME') || 'GAME');
                    return true;
                },

                deleteSave: (slotId) => {
                    if (SaveManager.deleteSlot(slotId) && get().currentSlot === slotId) {
                        set({ currentSlot: null });
                    }
                },

                exportSave: (slotId) => {
                    const json = localStorage.getItem(`aeon_save_${slotId}`);
                    if (!json) return;
                    try {
                        const data = JSON.parse(json);
                        const exportData = {
                            _exportInfo: {
                                exportedAt: new Date().toISOString(),
                                gameVersion: SAVE_VERSION,
                                name: data.gameState?.name || '未知',
                                realm: REALMS[data.gameState?.realm_idx ?? 0],
                                age: data.gameState?.age ?? 0,
                            },
                            ...data,
                        };
                        const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        const name = data.gameState?.name || '存档';
                        const realm = REALMS[data.gameState?.realm_idx ?? 0] || '';
                        a.href = url;
                        a.download = `永劫_${name}_${realm}_${new Date().toLocaleDateString('zh-CN').replace(/\//g, '-')}.json`;
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        URL.revokeObjectURL(url);
                    } catch (e) {
                        console.error('[Store] Export failed', e);
                    }
                },

                importSave: (slotId, jsonData) => SaveManager.importSlot(slotId, jsonData, engine),

                startGame: (talents, attributes) => {
                    const selectedSlot = get().currentSlot;
                    engine.reset();
                    engine.state.talents = talents;
                    engine.state.attributes = { ...engine.state.attributes, ...attributes };
                    CultivationSystem.recalculateStats(engine, true);
                    engine.initLife();
                    engine.triggerTalents('PASSIVE');
                    CultivationSystem.recalculateStats(engine, true);

                    if (engine.state.missions.active.length === 0 && engine.state.missions.completed.length === 0) {
                        engine.startMission('MQ_01_SURVIVAL');
                    }

                    set({
                        gameState: { ...engine.state },
                        currentEvent: null,
                        breakthroughMsg: null,
                        currentSlot: selectedSlot,
                        lastScanPulse: null,
                    });

                    if (selectedSlot !== null) {
                        get().saveGame(selectedSlot);
                    }
                },

                performAction: (actionType) => {
                    get().dispatch({ type: 'PERFORM_ACTION', action: actionType });
                },

                nextTurn: () => {
                    get().dispatch({ type: 'PERFORM_ACTION', action: 'CULTIVATE' });
                },

                makeChoice: (choice) => {
                    get().dispatch({ type: 'MAKE_CHOICE', choice });
                },

                ackBreakthrough: () => set({ breakthroughMsg: null }),

                travel: (targetId) => {
                    const res = get().dispatch({ type: 'TRAVEL_LEGACY', targetId });
                    return { success: res.success, message: res.message || '' };
                },

                interactNPC: (npc, type) => {
                    get().dispatch({ type: 'NPC_INTERACT', npc, interaction: type });
                },

                moveHex: (target) => get().dispatch({ type: 'HEX_MOVE', target }),

                scanHex: () => {
                    const res = get().dispatch({ type: 'HEX_SCAN' });
                    if (res.success && engine.state.playerHex) {
                        set({
                            lastScanPulse: {
                                zhouId: engine.state.playerHex.zhouId,
                                q: engine.state.playerHex.q,
                                r: engine.state.playerHex.r,
                                radius: HexExplorationSystem.getVisionRadius(engine) + 1,
                                ts: Date.now(),
                            },
                        });
                    }
                    return res;
                },

                interactCurrentHex: () => get().dispatch({ type: 'HEX_INTERACT_TILE' }),

                switchZhou: (zhouId, coord) => get().dispatch({ type: 'SWITCH_ZHOU', zhouId, coord }),

                stepExpedition: (optionId) => get().dispatch({ type: 'EXPEDITION_CHOOSE', optionId }),

                retreatExpedition: () => get().dispatch({ type: 'EXPEDITION_RETREAT' }),

                clearExpedition: () => {
                    get().dispatch({ type: 'EXPEDITION_CLEAR' });
                },

                startCombat: (enemy, type = 'WILD', context) => {
                    const combatEngine = new CombatEngine(engine.state, enemy, type);
                    if (
                        context?.victoryFlags?.length
                        || context?.victoryHistory
                        || context?.nextEnemy
                        || context?.nextVictoryFlags?.length
                        || context?.nextVictoryHistory
                    ) {
                        combatEngine.state.context = {
                            ...combatEngine.state.context,
                            victoryFlags: context?.victoryFlags || [],
                            victoryHistory: context?.victoryHistory,
                            nextEnemy: context?.nextEnemy,
                            nextType: context?.nextType,
                            nextVictoryFlags: context?.nextVictoryFlags || [],
                            nextVictoryHistory: context?.nextVictoryHistory,
                        };
                    }
                    applyCombatBondAid(combatEngine.state, engine);
                    applyFinalBattleSupport(combatEngine.state, engine);
                    BattleSupportSystem.applyFlagBasedSupport(combatEngine.state, engine);
                    set({ currentCombat: combatEngine.state });
                },

                executeCombatSkill: (skillId) => {
                    const { currentCombat } = get();
                    if (!currentCombat) return;
                    const combatEngine = new CombatEngine(undefined, undefined, undefined, currentCombat);
                    set({ currentCombat: combatEngine.executeAction(skillId) });
                },

                castCombatSkill: (skillId) => {
                    const { currentCombat } = get();
                    if (!currentCombat) return;
                    const combatEngine = new CombatEngine(undefined, undefined, undefined, currentCombat);
                    set({ currentCombat: combatEngine.castSkill(skillId) });
                },

                transmuteCombatQi: () => {
                    const { currentCombat } = get();
                    if (!currentCombat) return;
                    const combatEngine = new CombatEngine(undefined, undefined, undefined, currentCombat);
                    set({ currentCombat: combatEngine.transmuteQi() });
                },

                unleashCombatArtifact: () => {
                    const { currentCombat } = get();
                    if (!currentCombat) return;
                    const combatEngine = new CombatEngine(undefined, undefined, undefined, currentCombat);
                    set({ currentCombat: combatEngine.unleashArtifact() });
                },

                useCombatTalisman: (itemId) => {
                    const { currentCombat } = get();
                    if (!currentCombat) return;
                    const combatEngine = new CombatEngine(undefined, undefined, undefined, currentCombat);
                    set({ currentCombat: combatEngine.useTalisman(itemId) });
                },

                endCombatTurn: () => {
                    const { currentCombat } = get();
                    if (!currentCombat) return;
                    const combatEngine = new CombatEngine(undefined, undefined, undefined, currentCombat);
                    set({ currentCombat: combatEngine.endPlayerTurn() });
                },

                suppressCombatEnemy: () => {
                    const { currentCombat } = get();
                    if (!currentCombat) return;
                    const combatEngine = new CombatEngine(undefined, undefined, undefined, currentCombat);
                    set({ currentCombat: combatEngine.suppressWeakEnemy() });
                },

                runAutoCombatTurn: () => {
                    const { currentCombat } = get();
                    if (!currentCombat) return;
                    const combatEngine = new CombatEngine(undefined, undefined, undefined, currentCombat);
                    set({ currentCombat: combatEngine.runAutoTurn() });
                },

                setDaoPath: (daoPath) => {
                    engine.state.activeDaoPath = daoPath;
                    set({ gameState: { ...engine.state } });
                },

                setArtifact: (artifactId) => {
                    engine.state.activeArtifactId = artifactId;
                    set({ gameState: { ...engine.state } });
                },

                fleeCombat: () => {
                    const { currentCombat } = get();
                    if (!currentCombat) return;
                    const combatEngine = new CombatEngine(undefined, undefined, undefined, currentCombat);
                    set({ currentCombat: combatEngine.flee() });
                },

                exitCombat: () => {
                    const { currentCombat } = get();
                    if (!currentCombat) return;

                    engine.state.battleStats.HP = Math.max(0, currentCombat.player.hp);
                    engine.state.battleStats.MP = Math.max(0, currentCombat.player.mp);

                    // 扣除战中消耗掉的真实背包丹符
                    for (const talisman of currentCombat.talismans || []) {
                        if (!talisman.itemId.startsWith('builtin_') && (talisman.consumedCount || 0) > 0) {
                            engine.removeItem(talisman.itemId, talisman.consumedCount || 0);
                        }
                    }

                    const nextEnemy = currentCombat.context?.nextEnemy as Partial<CombatEntity> | undefined;
                    const nextType = currentCombat.context?.nextType as CombatState['type'] | undefined;
                    const nextVictoryFlags = Array.isArray(currentCombat.context?.nextVictoryFlags)
                        ? (currentCombat.context?.nextVictoryFlags as string[])
                        : [];
                    const nextVictoryHistory = typeof currentCombat.context?.nextVictoryHistory === 'string'
                        ? currentCombat.context.nextVictoryHistory
                        : undefined;

                    if (currentCombat.status === 'VICTORY' && currentCombat.type !== 'TRIBULATION' && !nextEnemy) {
                        resolveCombatRewards(engine, currentCombat);
                    }

                    if (currentCombat.status === 'VICTORY') {
                        const victoryFlags = Array.isArray(currentCombat.context?.victoryFlags)
                            ? (currentCombat.context?.victoryFlags as string[])
                            : [];
                        victoryFlags.forEach((flag) => {
                            if (!engine.state.flags.includes(flag)) {
                                engine.state.flags.push(flag);
                            }
                        });
                        if (typeof currentCombat.context?.victoryHistory === 'string' && currentCombat.context.victoryHistory) {
                            engine.state.history.push(`${engine.getTimeStr()} ${currentCombat.context.victoryHistory}`);
                        }
                    }

                    if (currentCombat.status === 'VICTORY' && nextEnemy) {
                        const phaseLabel = typeof nextEnemy.levelStr === 'string' ? nextEnemy.levelStr : '终局二阶段';
                        const nextName = nextEnemy.name || '未知强敌';
                        get().triggerNarrative({
                            id: `boss_phase_${Date.now()}`,
                            title: '终局再起',
                            theme: 'danger',
                            content: [
                                `你刚击碎 ${currentCombat.enemy.name} 的外壳，归墟深处却并未就此沉寂。`,
                                `${nextName} 的真正恶意终于彻底压下，战局被拖入 ${phaseLabel}。`,
                            ],
                        });
                        get().startCombat(nextEnemy, nextType || currentCombat.type, {
                            victoryFlags: nextVictoryFlags,
                            victoryHistory: nextVictoryHistory,
                        });
                        set({ gameState: { ...engine.state } });
                        return;
                    }

                    if (currentCombat.type === 'TRIBULATION') {
                        if (currentCombat.status === 'VICTORY') {
                            engine.state.history.push(`${engine.getTimeStr()} 雷劫消散，突破成功！`);
                            set({ breakthroughMsg: '雷劫消散，突破成功！' });
                            CultivationSystem.applyBreakthroughSuccess(engine);
                        } else {
                            engine.state.history.push(`${engine.getTimeStr()} 渡劫失败，修为散尽，身受重伤！`);
                            set({ breakthroughMsg: '渡劫失败，修为散尽，身受重伤！' });
                            CultivationSystem.applyBreakthroughFailure(engine);
                        }
                    } else if (currentCombat.status === 'DEFEAT' && currentCombat.type !== 'SPARRING') {
                        engine.state.alive = false;
                        engine.state.history.push(`${engine.getTimeStr()} 战斗失败，你身受致命重伤，道消身死。`);
                    } else if (currentCombat.status === 'DEFEAT') {
                        engine.state.battleStats.HP = Math.max(1, engine.state.battleStats.HP);
                    }

                    engine.eventBus?.emit({
                        type: 'COMBAT_FINISHED',
                        combatId: currentCombat.id,
                        status: currentCombat.status,
                    });
                    AchievementSystem.checkAll(engine);
                    set({ currentCombat: null, gameState: { ...engine.state } });
                },

                relocateAbode: () => {
                    const { engine } = get();
                    const res = engine.relocateAbode();
                    AchievementSystem.checkAll(engine);
                    set({ gameState: { ...engine.state } });
                    return res;
                },

                upgradeAbodeFormation: (key) => {
                    const { engine } = get();
                    const res = engine.upgradeAbodeFormation(key);
                    AchievementSystem.checkAll(engine);
                    set({ gameState: { ...engine.state } });
                    return res;
                },

                prepareTribulation: (kind) => {
                    const { engine } = get();
                    const res = engine.prepareTribulationRitual(kind);
                    AchievementSystem.checkAll(engine);
                    set({ gameState: { ...engine.state } });
                    return res;
                },

                triggerTribulationNow: () => {
                    const { engine, startCombat } = get();
                    if ((engine.state.realm_idx || 0) < 2) {
                        return { success: false, message: '金丹及以上境界突破才需主动引动九天雷劫。' };
                    }
                    if (engine.state.exp < engine.state.maxExp) {
                        return { success: false, message: '当前境界修为尚未圆满，无法提前引动九天雷劫。' };
                    }
                    const trib = CultivationSystem.buildTribulationCombat(engine);
                    startCombat(trib.combat.enemy, 'TRIBULATION');
                    set({ gameState: { ...engine.state } });
                    return { success: true, message: trib.message };
                },

                setCalamityStance: (stance) => {
                    const { engine } = get();
                    const res = engine.setCalamityStance(stance);
                    AchievementSystem.checkAll(engine);
                    set({ gameState: { ...engine.state } });
                    return res;
                },

                performCalamityAction: (action) => {
                    const { engine } = get();
                    const res = engine.performCalamityAction(action);
                    AchievementSystem.checkAll(engine);
                    set({ gameState: { ...engine.state } });
                    return res;
                },
            };
        },
        {
            name: 'aeon_session_v1',
            storage: createJSONStorage(() => sessionStorage),
            partialize: (state) => ({
                gameState: state.gameState,
                currentEvent: state.currentEvent,
                currentSlot: state.currentSlot,
                currentCombat: state.currentCombat,
            }),
            onRehydrateStorage: () => (state) => {
                if (state && state.gameState) {
                    const migrated = migrateSaveData({ version: 1, gameState: state.gameState });
                    state.engine.state = migrated.gameState;
                    state.gameState = migrated.gameState;
                    HexExplorationSystem.ensureHexWorld(state.engine);
                    WorldSimSystem.ensureInitialized(state.engine);
                    CultivationSystem.recalculateStats(state.engine, false);
                }
            },
        },
    ),
);
