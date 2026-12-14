import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Compass, Globe2, Save, ScrollText, Settings, Sparkles } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { useUIStore } from '../../store/uiStore';
import { getNongliDate } from '../../utils/TimeUtils';
import { getPrimaryMission } from '../../utils/missionUtils';
import { getGuidance } from '../../utils/guideSystem';

interface TopRightHUDProps {
    onOpenChronicle: () => void;
}

export const TopRightHUD: React.FC<TopRightHUDProps> = ({ onOpenChronicle }) => {
    const { gameState, saveGame } = useGameStore();
    const { toggleMap, toggleSettings, toggleMissions } = useUIStore();
    const [missionCollapsed, setMissionCollapsed] = useState(false);

    const primaryMission = getPrimaryMission(gameState);
    const guidance = getGuidance(gameState);
    const isEndingCleared = gameState.flags.includes('STORY:VOID_LORD_SLAIN');
    const isFinalArc = gameState.flags.includes('STORY:FINAL_MUSTER') && !isEndingCleared;
    const dateText = getNongliDate(gameState.age, gameState.months, gameState.day || 1);
    const phenomenon = gameState.world?.activePhenomenon;
    const activeCausalityCount = (gameState.causalityLedger || []).filter((c) => !c.resolved).length;

    return (
        <div className="pointer-events-none flex flex-col items-end gap-2">
            {/* 顶行：农历时令 + 系统快捷钮 */}
            <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-stone-300/85 bg-[#FAF6EE]/92 px-3 py-1.5 shadow-lg backdrop-blur-md">
                <div className="pr-1 text-right">
                    <div className="text-[11px] text-[#525B56]">天地历法</div>
                    <div className="font-mono text-xs font-semibold text-[#1E6B52]">{dateText}</div>
                </div>

                <div className="h-6 w-px bg-stone-300/80" />

                <button
                    type="button"
                    onClick={() => saveGame()}
                    title="保存进度"
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-stone-200 bg-white/80 text-[#525B56] transition-colors hover:border-[#1E6B52] hover:bg-emerald-50 hover:text-[#1E6B52]"
                >
                    <Save className="h-4 w-4" />
                </button>

                <button
                    type="button"
                    onClick={onOpenChronicle}
                    title="天机观象台与因果记忆簿"
                    className="relative flex h-8 items-center gap-1 rounded-xl border border-stone-200 bg-white/80 px-2 text-xs font-medium text-[#1E6B52] transition-colors hover:border-[#1E6B52] hover:bg-emerald-50"
                >
                    <Globe2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">天机</span>
                    {activeCausalityCount > 0 && (
                        <span className="rounded-full bg-[#B57B24] px-1.5 text-[10px] font-mono text-[#FAF6EE]">
                            {activeCausalityCount}
                        </span>
                    )}
                </button>

                <button
                    type="button"
                    onClick={() => toggleMap(true)}
                    title="展开山河图"
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-stone-200 bg-white/80 text-[#525B56] transition-colors hover:border-[#256D85] hover:bg-sky-50 hover:text-[#256D85]"
                >
                    <Compass className="h-4 w-4" />
                </button>

                <button
                    type="button"
                    onClick={() => toggleSettings(true)}
                    title="系统设置"
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-stone-200 bg-white/80 text-[#525B56] transition-colors hover:border-stone-400 hover:bg-stone-100 hover:text-[#1F2421]"
                >
                    <Settings className="h-4 w-4" />
                </button>
            </div>

            {/* 当世天象紧凑胶囊 */}
            {phenomenon && (
                <button
                    type="button"
                    onClick={onOpenChronicle}
                    className="pointer-events-auto flex max-w-[264px] items-center gap-1.5 rounded-full border border-[#DFD2BA] bg-[#FAF6EE]/92 px-3 py-1 text-[11px] text-[#5A5349] shadow-sm backdrop-blur-md transition-colors hover:border-[#B57B24] hover:text-[#1F2421]"
                    title={`${phenomenon.description} (${phenomenon.effectLabel})`}
                >
                    <Sparkles className="h-3 w-3 shrink-0 text-[#B57B24]" />
                    <span className="truncate font-medium text-[#1F2421]">{phenomenon.name}</span>
                    <span className="shrink-0 font-mono text-[10px] text-[#7A7267]">余{phenomenon.remainingMonths}月</span>
                </button>
            )}

            {/* 可折叠：当前追踪任务卡 */}
            <div className="pointer-events-auto w-[264px] rounded-2xl border border-stone-300/85 bg-[#FAF6EE]/92 shadow-md backdrop-blur-md transition-all">
                <div className="flex items-center justify-between px-3 py-2">
                    <button
                        type="button"
                        onClick={() => toggleMissions(true)}
                        className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                    >
                        <ScrollText className={`h-3.5 w-3.5 shrink-0 ${isEndingCleared ? 'text-[#1E6B52]' : isFinalArc ? 'text-[#256D85]' : 'text-[#B57B24]'}`} />
                        <span className="truncate text-xs font-semibold text-[#1F2421]">
                            {isEndingCleared
                                ? '黑潮终绝，尘劫暂平'
                                : primaryMission
                                    ? primaryMission.definition.title
                                    : guidance.text}
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setMissionCollapsed((prev) => !prev)}
                        title={missionCollapsed ? '展开任务目标' : '收起任务目标'}
                        className="ml-2 rounded-lg p-1 text-[#525B56] transition-colors hover:bg-stone-200/70 hover:text-[#1F2421]"
                    >
                        {missionCollapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
                    </button>
                </div>

                {!missionCollapsed && (
                    <button
                        type="button"
                        onClick={() => toggleMissions(true)}
                        className="block w-full border-t border-stone-200/80 px-3 py-2 text-left transition-colors hover:bg-white/60"
                    >
                        {isEndingCleared ? (
                            <div className="text-xs leading-5 text-[#525B56]">
                                可继续游历收尾或开启下一世轮回
                            </div>
                        ) : primaryMission ? (
                            <>
                                <div className="flex items-center justify-between gap-2 text-xs text-[#525B56]">
                                    <span className="truncate">
                                        {primaryMission.objective?.description ?? '点击查看任务详情'}
                                    </span>
                                    <span className="shrink-0 font-mono text-[11px] text-[#B57B24]">
                                        {gameState.missions.active.length}项
                                    </span>
                                </div>
                                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stone-200">
                                    <div
                                        className={`h-full rounded-full transition-all duration-300 ${isFinalArc ? 'bg-[#256D85]' : 'bg-[#B57B24]'}`}
                                        style={{ width: `${primaryMission.progress}%` }}
                                    />
                                </div>
                            </>
                        ) : (
                            <div className="truncate text-xs text-[#525B56]">
                                {guidance.subtext || '按当前指引继续修行'}
                            </div>
                        )}
                    </button>
                )}
            </div>
        </div>
    );
};
