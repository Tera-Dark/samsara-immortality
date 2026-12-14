import React from 'react';
import { AlertTriangle, CheckCircle2, Compass, LogOut, Sparkles, X } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { ITEMS } from '../../data/items';

export const ExpeditionModal: React.FC = () => {
    const { gameState, stepExpedition, retreatExpedition, clearExpedition } = useGameStore();
    const exp = gameState.activeExpedition;

    if (!exp) return null;

    const pressureColor =
        exp.pressure >= 75 ? 'bg-[#B83B2A]' : exp.pressure >= 45 ? 'bg-[#B57B24]' : 'bg-[#1E6B52]';

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#162229]/55 p-4 backdrop-blur-sm animate-fade-in">
            <div className="relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-stone-300 bg-[#FAF6EE] shadow-2xl">
                <div className="h-1 w-full bg-gradient-to-r from-[#6D3B8E] via-[#B57B24] to-[#1E6B52]" />

                {/* 顶部 */}
                <div className="flex items-center justify-between border-b border-stone-200 bg-[#EFE8D8]/75 px-6 py-4">
                    <div>
                        <div className="flex items-center gap-2 text-xs font-medium tracking-wider text-[#6D3B8E]">
                            <Compass className="h-3.5 w-3.5" />
                            <span>秘境连环探秘 · 步步惊心</span>
                        </div>
                        <h3 className="mt-0.5 font-serif text-xl font-bold text-[#1F2421]">
                            {exp.poiName} · {exp.finished ? exp.outcomeText : exp.currentNodeTitle}
                        </h3>
                    </div>

                    {exp.finished ? (
                        <button
                            type="button"
                            onClick={clearExpedition}
                            className="rounded-full border border-stone-300 bg-white p-1.5 text-[#525B56] hover:border-[#1E6B52] hover:text-[#1E6B52]"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    ) : (
                        <span className="rounded-full border border-purple-200 bg-purple-50 px-3 py-1 font-mono text-xs font-semibold text-[#6D3B8E]">
                            第 {exp.step} / {exp.maxSteps} 层
                        </span>
                    )}
                </div>

                {/* 灵压 & 当前收获栏 */}
                <div className="grid gap-3 border-b border-stone-200 bg-white/80 px-6 py-3 sm:grid-cols-2">
                    <div>
                        <div className="mb-1 flex items-center justify-between text-xs">
                            <span className="flex items-center gap-1 font-medium text-[#525B56]">
                                <AlertTriangle className="h-3.5 w-3.5 text-[#B57B24]" />
                                秘境灵压（满 100% 强制反噬）
                            </span>
                            <span className="font-mono font-bold text-[#1F2421]">{exp.pressure}%</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-stone-200">
                            <div
                                className={`h-full rounded-full transition-all duration-300 ${pressureColor}`}
                                style={{ width: `${exp.pressure}%` }}
                            />
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 text-xs">
                        <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-mono text-[#B57B24]">
                            灵石 +{exp.accumulatedStones}
                        </span>
                        <span className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 font-mono text-[#256D85]">
                            修为 +{exp.accumulatedExp}
                        </span>
                        {exp.accumulatedLoot.map((loot) => (
                            <span
                                key={loot.itemId}
                                className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[#1E6B52]"
                            >
                                {ITEMS[loot.itemId]?.name || loot.itemId} x{loot.count}
                            </span>
                        ))}
                    </div>
                </div>

                {/* 主体内容 */}
                <div className="flex-1 space-y-4 overflow-y-auto p-6 custom-scrollbar">
                    {!exp.finished && (
                        <div className="rounded-2xl border border-stone-200 bg-[#F6F1E7] p-4">
                            <p className="font-serif text-sm leading-7 text-[#1F2421]">{exp.currentNodeDesc}</p>
                        </div>
                    )}

                    {/* 探索流水日志 */}
                    <div className="space-y-1.5 rounded-2xl border border-stone-200 bg-white/90 p-3.5">
                        {exp.logs.map((line, idx) => (
                            <div key={idx} className="text-xs leading-6 text-[#525B56]">
                                • {line}
                            </div>
                        ))}
                    </div>

                    {/* 选项区 / 结束区 */}
                    {!exp.finished ? (
                        <div className="space-y-2.5">
                            {exp.options.map((opt) => (
                                <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => stepExpedition(opt.id)}
                                    className="group flex w-full items-center justify-between gap-4 rounded-2xl border border-stone-300 bg-white p-4 text-left transition-all hover:-translate-y-0.5 hover:border-[#6D3B8E] hover:bg-purple-50/40 hover:shadow-sm"
                                >
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2">
                                            <span className="text-sm font-bold text-[#1F2421] group-hover:text-[#6D3B8E]">
                                                {opt.title}
                                            </span>
                                            <span className="rounded-full border border-stone-200 bg-[#FAF6EE] px-2 py-0.5 text-[11px] text-[#525B56]">
                                                {opt.tag}
                                            </span>
                                        </div>
                                        <p className="mt-1 text-xs leading-relaxed text-[#525B56]">{opt.description}</p>
                                    </div>
                                    <div className="shrink-0 text-right font-mono text-xs text-[#B57B24]">
                                        灵压 +{opt.riskDelta}%
                                    </div>
                                </button>
                            ))}
                        </div>
                    ) : (
                        <div className="flex items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm font-medium text-[#1E6B52]">
                            <CheckCircle2 className="h-5 w-5" />
                            <span>本次探秘所得战利品已全部收入行囊！</span>
                        </div>
                    )}
                </div>

                {/* 底部控制栏 */}
                <div className="flex items-center justify-between border-t border-stone-200 bg-[#EFE8D8]/60 px-6 py-4">
                    {!exp.finished ? (
                        <>
                            <div className="flex items-center gap-1.5 text-xs text-[#525B56]">
                                <Sparkles className="h-3.5 w-3.5 text-[#B57B24]" />
                                <span>层数越深收益越厚，但灵压暴走将损宝负伤</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => retreatExpedition()}
                                className="inline-flex items-center gap-1.5 rounded-full border border-[#1E6B52] bg-[#1E6B52] px-5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#175541]"
                            >
                                <LogOut className="h-3.5 w-3.5" />
                                见好就收 · 携宝撤离
                            </button>
                        </>
                    ) : (
                        <button
                            type="button"
                            onClick={clearExpedition}
                            className="ml-auto rounded-full bg-[#1E6B52] px-8 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#175541]"
                        >
                            收入行囊并离开
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};
