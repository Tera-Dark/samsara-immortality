import { useState, useRef, useEffect, useCallback } from 'react';
import { X } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { useUIStore } from '../store/uiStore';
import { SettingsModal } from '../components/SettingsModal';
import { BreakthroughOverlay } from '../components/BreakthroughOverlay';
import { WorldMap } from '../components/WorldMap/WorldMap';
import { InventoryPanel } from '../components/Inventory/InventoryPanel';
import { SkillsPanel } from '../components/Skills/SkillsPanel';
import { LocationActionPanel } from '../components/Location/LocationActionPanel';
import { NPCListPanel } from '../components/Location/NPCListPanel';
import { CombatPanel } from '../components/CombatPanel';
import { MissionLogModal } from '../components/MissionLogModal';
import { getGuidance } from '../utils/guideSystem';
import { GameOverOverlay } from '../components/GameOverOverlay';
import { AlchemyPanel } from '../components/Alchemy/AlchemyPanel';
import { AbodePanel } from '../components/Abode/AbodePanel';
import { SectPanel } from '../components/Sect/SectPanel';
import { AchievementPanel } from '../components/Achievement/AchievementPanel';
import { NarrativeOverlay } from '../components/NarrativeOverlay';
import { VictoryOverlay } from '../components/VictoryOverlay';
import { ExpeditionModal } from '../components/HexMap/ExpeditionModal';
import { ChronicleModal } from '../components/WorldSim/ChronicleModal';
import type { HexCoord } from '../types/hexTypes';

import { PlayerCornerHUD } from '../components/HUD/PlayerCornerHUD';
import { TopRightHUD } from '../components/HUD/TopRightHUD';
import { MiniLogHUD } from '../components/HUD/MiniLogHUD';
import { BottomActionBar } from '../components/HUD/BottomActionBar';
import { SceneStage } from '../components/HUD/SceneStage';

import type { ActionType } from '../engine/systems/ActionSystem';

export const GameScene = () => {
    const {
        gameState,
        engine,
        currentEvent,
        currentCombat,
        breakthroughMsg,
        narrativeEvent,
        clearNarrative,
        performAction,
        makeChoice,
        moveHex,
        scanHex,
    } = useGameStore();

    const {
        showCharacterSheet,
        toggleCharacterSheet,
        showInventory,
        toggleInventory,
        showSkills,
        toggleSkills,
        showMap,
        toggleMap,
        showSettings,
        toggleSettings,
        showMissions,
        toggleMissions,
    } = useUIStore();

    const lastActionRef = useRef<ActionType | null>(null);
    const [lastActionUI, setLastActionUI] = useState<ActionType | null>(null);
    const [showSecludeModal, setShowSecludeModal] = useState(false);
    const [isSecluding, setIsSecluding] = useState(false);
    const [secludeTarget, setSecludeTarget] = useState(0);
    const [secludeProgress, setSecludeProgress] = useState(0);
    const [showAlchemy, setShowAlchemy] = useState(false);
    const [showAbode, setShowAbode] = useState(false);
    const [showSect, setShowSect] = useState(false);
    const [showAchievement, setShowAchievement] = useState(false);
    const [showNPCModal, setShowNPCModal] = useState(false);
    const [showLocationModal, setShowLocationModal] = useState(false);
    const [showChronicle, setShowChronicle] = useState(false);
    const [dismissedVictoryOverlay, setDismissedVictoryOverlay] = useState(false);

    const ageYears = gameState.age;
    const isTrueEndingCleared = gameState.flags.includes('STORY:VOID_LORD_SLAIN');
    const shouldShowVictoryOverlay =
        isTrueEndingCleared
        && !gameState.flags.includes('ENDING:VOID_LORD_EPILOGUE_READ')
        && !dismissedVictoryOverlay;

    const guidance = getGuidance(gameState);

    const handleAction = useCallback((action: ActionType) => {
        if (!isSecluding) {
            lastActionRef.current = action;
            setLastActionUI(action);
            performAction(action);
        }
    }, [isSecluding, performAction]);

    // 空格键重复上次行动 + ESC 逐层关闭浮窗
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (showSettings) return toggleSettings(false);
                if (showMissions) return toggleMissions(false);
                if (showCharacterSheet) return toggleCharacterSheet(false);
                if (showLocationModal) return setShowLocationModal(false);
                if (showNPCModal) return setShowNPCModal(false);
                if (showInventory) return toggleInventory(false);
                if (showSkills) return toggleSkills(false);
                if (showAlchemy) return setShowAlchemy(false);
                if (showAbode) return setShowAbode(false);
                if (showSect) return setShowSect(false);
                if (showAchievement) return setShowAchievement(false);
                if (showChronicle) return setShowChronicle(false);
                if (showSecludeModal) return setShowSecludeModal(false);
                if (showMap) return toggleMap(false);
                return;
            }

            if (
                showInventory
                || showSkills
                || showMap
                || showSettings
                || showMissions
                || showCharacterSheet
                || showAlchemy
                || showAbode
                || showSect
                || showAchievement
                || showChronicle
                || showNPCModal
                || showLocationModal
                || gameState.activeExpedition
                || currentEvent
                || currentCombat
                || breakthroughMsg
                || isSecluding
                || showSecludeModal
            ) {
                return;
            }

            // 3岁+ 大地图 WASD / 方向键漫游与 K 键神识堪舆
            if (ageYears >= 3 && gameState.playerHex) {
                const keyLower = e.key.toLowerCase();
                if (keyLower === 'k' && !e.repeat) {
                    e.preventDefault();
                    scanHex();
                    return;
                }

                const dirMap: Record<string, HexCoord> = {
                    d: { q: 1, r: 0 },
                    arrowright: { q: 1, r: 0 },
                    a: { q: -1, r: 0 },
                    arrowleft: { q: -1, r: 0 },
                    w: { q: 0, r: -1 },
                    arrowup: { q: 0, r: -1 },
                    s: { q: 0, r: 1 },
                    arrowdown: { q: 0, r: 1 },
                    e: { q: 1, r: -1 },
                    q: { q: -1, r: 1 },
                };
                const delta = dirMap[keyLower];
                if (delta && !e.repeat) {
                    e.preventDefault();
                    moveHex({
                        q: gameState.playerHex.q + delta.q,
                        r: gameState.playerHex.r + delta.r,
                    });
                    return;
                }
            }

            if (e.code === 'Space' && !e.repeat) {
                if (lastActionRef.current) {
                    e.preventDefault();
                    handleAction(lastActionRef.current);
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [
        showInventory,
        showSkills,
        showMap,
        showSettings,
        showMissions,
        showCharacterSheet,
        showAlchemy,
        showAbode,
        showSect,
        showAchievement,
        showChronicle,
        showNPCModal,
        showLocationModal,
        currentEvent,
        currentCombat,
        breakthroughMsg,
        isSecluding,
        showSecludeModal,
        ageYears,
        gameState.activeExpedition,
        gameState.playerHex,
        handleAction,
        moveHex,
        scanHex,
        toggleSettings,
        toggleMissions,
        toggleCharacterSheet,
        toggleInventory,
        toggleSkills,
        toggleMap,
    ]);

    // 闭关自动推演循环
    useEffect(() => {
        if (!isSecluding) return;

        if (currentEvent || breakthroughMsg || secludeProgress >= secludeTarget || !gameState.alive) {
            setTimeout(() => {
                setIsSecluding(false);
                if (secludeProgress >= secludeTarget && secludeTarget > 0) {
                    useGameStore.setState((state) => {
                        state.engine.state.history.push(`【闭关结束】本次闭关了 ${secludeTarget} 个月。`);
                        return {
                            gameState: { ...state.engine.state },
                        };
                    });
                }
            }, 0);
            return;
        }

        const timer = setTimeout(() => {
            performAction('CULTIVATE');
            setSecludeProgress((p) => p + 1);
        }, 150);

        return () => clearTimeout(timer);
    }, [isSecluding, secludeProgress, secludeTarget, currentEvent, breakthroughMsg, performAction, gameState.alive]);

    const startSeclusion = (months: number) => {
        setSecludeTarget(months);
        setSecludeProgress(0);
        setIsSecluding(true);
        setShowSecludeModal(false);
    };

    return (
        <div className="relative h-screen w-full overflow-hidden bg-void">
            {/* ═══════════ 底层全屏山水主舞台（地标 / 同地人物 / 居中奇遇事件卷轴） ═══════════ */}
            <SceneStage
                gameState={gameState}
                engine={engine}
                currentEvent={currentEvent}
                ageYears={ageYears}
                onMakeChoice={makeChoice}
                onOpenMap={() => toggleMap(true)}
                onOpenNPCModal={() => setShowNPCModal(true)}
                onOpenLocationModal={() => setShowLocationModal(true)}
            />

            {/* ═══════════ 四角悬浮 HUD 层（不阻塞中央视野） ═══════════ */}
            <div className="pointer-events-none absolute inset-0 z-20">
                {/* 左上角：精简角色命盘 */}
                <div className="absolute left-4 top-4">
                    <PlayerCornerHUD />
                </div>

                {/* 右上角：天地历法 + 系统钮 + 可折叠任务追踪 */}
                <div className="absolute right-4 top-4">
                    <TopRightHUD onOpenChronicle={() => setShowChronicle(true)} />
                </div>

                {/* 左下角：可折叠/可放大江湖履历微框 */}
                <div className="absolute bottom-24 left-4 xl:bottom-4">
                    <MiniLogHUD
                        logs={gameState.history}
                        isSecluding={isSecluding}
                        secludeProgress={secludeProgress}
                        secludeTarget={secludeTarget}
                        onStopSeclude={() => setIsSecluding(false)}
                    />
                </div>

                {/* 底部居中主行动台 + 右下角系统功能 Dock */}
                <BottomActionBar
                    ageYears={ageYears}
                    hasCultivationMethod={gameState.flags.includes('HAS_CULTIVATION_METHOD')}
                    realmIdx={gameState.realm_idx || 0}
                    hasActiveEvent={Boolean(currentEvent)}
                    lastActionUI={lastActionUI}
                    isSecluding={isSecluding}
                    secludeProgress={secludeProgress}
                    secludeTarget={secludeTarget}
                    guidanceSubtext={guidance.subtext}
                    onAction={handleAction}
                    onScanHex={ageYears >= 3 ? () => scanHex() : undefined}
                    onOpenSecludeModal={() => setShowSecludeModal(true)}
                    onStopSeclude={() => setIsSecluding(false)}
                    onOpenCharacterSheet={() => toggleCharacterSheet(true)}
                    onOpenInventory={() => toggleInventory()}
                    onOpenSkills={() => toggleSkills()}
                    onOpenMap={() => toggleMap(true)}
                    onOpenAlchemy={() => setShowAlchemy(true)}
                    onOpenAbode={() => setShowAbode(true)}
                    onOpenSect={() => setShowSect(true)}
                    onOpenAchievement={() => setShowAchievement(true)}
                />
            </div>

            {/* ═══════════ 按需弹出的系统面板与浮窗 ═══════════ */}
            {!gameState.alive && <GameOverOverlay />}
            {shouldShowVictoryOverlay && <VictoryOverlay onClose={() => setDismissedVictoryOverlay(true)} />}

            <CombatPanel />

            {breakthroughMsg && (
                <div className="absolute inset-0 z-50">
                    <BreakthroughOverlay />
                </div>
            )}

            {showInventory && (
                <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#162229]/35 p-4 backdrop-blur-sm">
                    <InventoryPanel onClose={() => toggleInventory(false)} />
                </div>
            )}

            {showSkills && (
                <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#162229]/35 p-4 backdrop-blur-sm">
                    <SkillsPanel onClose={() => toggleSkills(false)} />
                </div>
            )}

            {showMap && (
                <div className="absolute inset-0 z-50">
                    <WorldMap
                        onClose={() => toggleMap(false)}
                        onTravel={() => toggleMap(false)}
                    />
                </div>
            )}

            {showSettings && (
                <SettingsModal onClose={() => toggleSettings(false)} inGame={true} />
            )}

            {showMissions && (
                <MissionLogModal onClose={() => toggleMissions(false)} />
            )}

            {showAlchemy && <AlchemyPanel onClose={() => setShowAlchemy(false)} />}
            {showAbode && <AbodePanel onClose={() => setShowAbode(false)} />}
            {showSect && <SectPanel onClose={() => setShowSect(false)} />}
            {showAchievement && <AchievementPanel onClose={() => setShowAchievement(false)} />}
            {showChronicle && <ChronicleModal onClose={() => setShowChronicle(false)} />}

            {/* 同地人物按需浮窗 */}
            {showNPCModal && (
                <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#162229]/35 p-4 backdrop-blur-sm animate-fade-in">
                    <div className="flex max-h-[82vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-stone-300 bg-[#FAF6EE] shadow-2xl">
                        <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4">
                            <div>
                                <div className="text-xs font-medium tracking-widest text-[#1E6B52]">江湖相遇</div>
                                <h3 className="mt-0.5 font-serif text-xl font-bold text-[#1F2421]">同地人物交涉</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowNPCModal(false)}
                                className="rounded-full border border-stone-300 bg-white p-2 text-[#525B56] transition-colors hover:border-[#B83B2A] hover:text-[#B83B2A]"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <div className="min-h-0 flex-1 overflow-y-auto p-6 custom-scrollbar">
                            <NPCListPanel />
                        </div>
                    </div>
                </div>
            )}

            {/* 驻地事务按需浮窗 */}
            {showLocationModal && (
                <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#162229]/35 p-4 backdrop-blur-sm animate-fade-in">
                    <div className="flex max-h-[84vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-stone-300 bg-[#FAF6EE] shadow-2xl">
                        <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4">
                            <div>
                                <div className="text-xs font-medium tracking-widest text-[#1E6B52]">所在之地</div>
                                <h3 className="mt-0.5 font-serif text-xl font-bold text-[#1F2421]">驻地事务与探索</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowLocationModal(false)}
                                className="rounded-full border border-stone-300 bg-white p-2 text-[#525B56] transition-colors hover:border-[#B83B2A] hover:text-[#B83B2A]"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <div className="min-h-0 flex-1 overflow-y-auto p-6 custom-scrollbar">
                            <LocationActionPanel />
                        </div>
                    </div>
                </div>
            )}

            {/* 闭关设置弹窗 */}
            {showSecludeModal && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#162229]/35 p-4 backdrop-blur-sm">
                    <div className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-stone-300 bg-[#FAF6EE] p-6 shadow-2xl">
                        <div className="absolute left-0 top-0 h-1 w-full bg-gradient-to-r from-fuchsia-400 to-purple-500" />
                        <h2 className="mb-2 flex items-center justify-center gap-2 text-center font-serif text-xl font-bold text-[#1F2421]">
                            <div className="h-px w-8 bg-gradient-to-r from-transparent to-fuchsia-300" />
                            洞府闭关
                            <div className="h-px w-8 bg-gradient-to-l from-transparent to-fuchsia-300" />
                        </h2>
                        <p className="mb-6 text-center text-sm leading-relaxed text-[#525B56]">
                            闭关期间时间将快速流逝，直到达到设定期限或遭遇突发机缘。<br />
                            <span className="text-xs text-[#B57B24]">闭关时需保证寿元等基本消耗。</span>
                        </p>

                        <div className="space-y-2.5">
                            <button
                                onClick={() => startSeclusion(6)}
                                className="flex w-full justify-between rounded-xl border border-stone-200 bg-white px-5 py-3 text-sm text-[#1F2421] transition-colors hover:border-fuchsia-300 hover:bg-fuchsia-50"
                            >
                                <span className="font-medium">小周天</span>
                                <span className="font-mono text-[#525B56]">半年 (6个月)</span>
                            </button>
                            <button
                                onClick={() => startSeclusion(12)}
                                className="flex w-full justify-between rounded-xl border border-stone-200 bg-white px-5 py-3 text-sm text-[#1F2421] transition-colors hover:border-fuchsia-300 hover:bg-fuchsia-50"
                            >
                                <span className="font-medium">大周天</span>
                                <span className="font-mono text-[#525B56]">一年 (12个月)</span>
                            </button>
                            <button
                                onClick={() => startSeclusion(60)}
                                className="flex w-full justify-between rounded-xl border border-stone-200 bg-white px-5 py-3 text-sm text-[#1F2421] transition-colors hover:border-fuchsia-300 hover:bg-fuchsia-50"
                            >
                                <span className="font-medium">生死关</span>
                                <span className="font-mono text-[#525B56]">五年 (60个月)</span>
                            </button>
                        </div>

                        <div className="mt-5 flex justify-center">
                            <button
                                onClick={() => setShowSecludeModal(false)}
                                className="text-sm text-[#525B56] hover:text-[#1F2421]"
                            >
                                暂不闭关
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <NarrativeOverlay key={narrativeEvent?.id ?? 'none'} event={narrativeEvent} onClose={clearNarrative} />
            <ExpeditionModal />
        </div>
    );
};
