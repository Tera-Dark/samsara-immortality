import React, { useState } from 'react';
import { useGameStore } from '../../store/gameStore';
import { ITEMS } from '../../data/items';
import { SectSystem } from '../../engine/systems/SectSystem';
import {
    Shield,
    X,
    Swords,
    ShoppingBag,
    Star,
    LogOut,
    ChevronRight,
    CheckCircle2,
    XCircle,
    Award,
} from 'lucide-react';

interface SectPanelProps {
    onClose: () => void;
}

const ALIGNMENT_LABELS = {
    RIGHTEOUS: { text: '正道', color: 'text-[#1E6B52]', bg: 'bg-emerald-50 border-emerald-200' },
    DEMONIC: { text: '魔道', color: 'text-[#B83B2A]', bg: 'bg-rose-50 border-rose-200' },
    NEUTRAL: { text: '中立', color: 'text-[#B57B24]', bg: 'bg-amber-50 border-amber-200' },
};

export const SectPanel: React.FC<SectPanelProps> = ({ onClose }) => {
    const { engine, dispatch } = useGameStore();
    const [actionMsg, setActionMsg] = useState<string | null>(null);
    const [selectedSectId, setSelectedSectId] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<'missions' | 'shop'>('missions');

    const sectList = SectSystem.getAllSects(engine);
    const sectState = SectSystem.getSectState(engine);
    const currentSect = sectState ? SectSystem.getSectData(sectState.id, engine) : null;

    const handleJoin = (sectId: string) => {
        const result = dispatch({ type: 'JOIN_SECT', sectId });
        setActionMsg(result.message || null);
    };

    const handleLeave = () => {
        const result = dispatch({ type: 'LEAVE_SECT' });
        setActionMsg(result.message || null);
    };

    const handleMission = (missionId: string) => {
        const result = dispatch({ type: 'SECT_MISSION', missionId });
        setActionMsg(result.message || null);
    };

    const handleExchange = (itemId: string) => {
        const result = dispatch({ type: 'SECT_EXCHANGE', itemId });
        setActionMsg(result.message || null);
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#162229]/45 p-4 backdrop-blur-sm animate-fade-in"
            onClick={onClose}
        >
            <div
                className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-stone-300 bg-[#FAF6EE] shadow-2xl"
                onClick={(e) => e.stopPropagation()}
            >
                {/* 头部 */}
                <div className="flex items-center justify-between border-b border-stone-200 bg-[#EFE8D8]/80 px-6 py-4">
                    <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-[#256D85]">
                            <Shield className="h-4 w-4" />
                        </span>
                        <h2 className="font-serif text-xl font-bold text-[#1F2421]">
                            {currentSect ? currentSect.name : '宗门道统'}
                        </h2>
                        {sectState && currentSect && (
                            <span className="rounded-full border border-stone-300 bg-white px-3 py-0.5 text-xs text-[#525B56]">
                                {currentSect.ranks[sectState.rankIdx]?.title} · 贡献{' '}
                                <span className="font-mono font-semibold text-[#B57B24]">{sectState.contribution}</span>
                            </span>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-full border border-stone-300 bg-white p-1.5 text-[#525B56] transition-colors hover:border-[#B83B2A] hover:text-[#B83B2A]"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* 内容体 */}
                <div className="flex-1 overflow-y-auto custom-scrollbar">
                    {!sectState ? (
                        <div className="space-y-3 p-6">
                            <p className="text-sm text-[#525B56]">
                                当前为散修之身，可从天地宗门中择一道统拜入，获取门派任务、功法与宝库兑换（与大地图山门完全互通）。
                            </p>
                            {sectList.map((sect) => {
                                const check = SectSystem.canJoin(engine, sect.id);
                                const align = ALIGNMENT_LABELS[sect.alignment];
                                const isSelected = selectedSectId === sect.id;
                                return (
                                    <div
                                        key={sect.id}
                                        className="overflow-hidden rounded-2xl border border-stone-200 bg-white/90 transition-all hover:border-stone-300"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => setSelectedSectId(isSelected ? null : sect.id)}
                                            className="w-full p-4 text-left transition-colors hover:bg-[#FAF6EE]"
                                        >
                                            <div className="mb-1.5 flex items-center justify-between gap-2">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="font-serif text-base font-bold text-[#1F2421]">{sect.name}</span>
                                                    <span className={`rounded-full border px-2 py-0.5 text-xs ${align.bg} ${align.color}`}>
                                                        {align.text}
                                                    </span>
                                                    {sect.tags.map((tag) => (
                                                        <span
                                                            key={tag}
                                                            className="rounded-full border border-stone-200 bg-[#F6F1E7] px-2 py-0.5 text-xs text-[#525B56]"
                                                        >
                                                            {tag}
                                                        </span>
                                                    ))}
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    {check.canDo ? (
                                                        <CheckCircle2 className="h-4 w-4 text-[#1E6B52]" />
                                                    ) : (
                                                        <XCircle className="h-4 w-4 text-[#B83B2A]" />
                                                    )}
                                                    <ChevronRight
                                                        className={`h-4 w-4 text-stone-400 transition-transform ${isSelected ? 'rotate-90' : ''}`}
                                                    />
                                                </div>
                                            </div>
                                            <p className="text-sm leading-relaxed text-[#525B56]">{sect.description}</p>
                                        </button>

                                        {isSelected && (
                                            <div className="space-y-3 border-t border-stone-200 bg-[#FAF6EE]/70 p-4">
                                                <div className="flex flex-wrap gap-2">
                                                    {sect.ranks.map((r, i) => (
                                                        <div
                                                            key={i}
                                                            className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs"
                                                        >
                                                            <span className="font-medium text-[#1F2421]">{r.title}</span>
                                                            <span className="ml-1 font-mono text-[#525B56]">({r.minContribution}贡献)</span>
                                                        </div>
                                                    ))}
                                                </div>
                                                {check.canDo ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleJoin(sect.id)}
                                                        className="w-full rounded-xl bg-[#1E6B52] py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#175541]"
                                                    >
                                                        拜入 {sect.name}
                                                    </button>
                                                ) : (
                                                    <div className="text-xs font-medium text-[#B83B2A]">
                                                        暂不满足入门条件：{check.reasons.join('、')}
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    ) : currentSect ? (
                        <div className="flex flex-col">
                            <div className="border-b border-stone-200 p-6">
                                <div className="mb-4 flex items-start justify-between gap-4">
                                    <div>
                                        <h3 className="font-serif text-lg font-bold text-[#1F2421]">{currentSect.name}</h3>
                                        <p className="mt-1 text-sm text-[#525B56]">{currentSect.description}</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleLeave}
                                        className="flex shrink-0 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs text-[#525B56] transition-colors hover:border-[#B83B2A] hover:bg-rose-50 hover:text-[#B83B2A]"
                                    >
                                        <LogOut className="h-3.5 w-3.5" />
                                        退出宗门
                                    </button>
                                </div>

                                <div className="grid grid-cols-3 gap-3 text-center">
                                    <div className="rounded-xl border border-stone-200 bg-white p-3">
                                        <div className="text-xs text-[#525B56]">当前职位</div>
                                        <div className="mt-1 flex items-center justify-center gap-1 text-sm font-bold text-[#256D85]">
                                            <Award className="h-4 w-4" />
                                            {currentSect.ranks[sectState.rankIdx]?.title}
                                        </div>
                                    </div>
                                    <div className="rounded-xl border border-stone-200 bg-white p-3">
                                        <div className="text-xs text-[#525B56]">宗门贡献</div>
                                        <div className="mt-1 font-mono text-base font-bold text-[#B57B24]">
                                            {sectState.contribution}
                                        </div>
                                    </div>
                                    <div className="rounded-xl border border-stone-200 bg-white p-3">
                                        <div className="text-xs text-[#525B56]">本月宗务</div>
                                        <div
                                            className={`mt-1 text-sm font-bold ${
                                                sectState.missionDoneThisMonth ? 'text-[#525B56]' : 'text-[#1E6B52]'
                                            }`}
                                        >
                                            {sectState.missionDoneThisMonth ? '本月已领' : '可接取'}
                                        </div>
                                    </div>
                                </div>

                                {sectState.rankIdx < currentSect.ranks.length - 1 && (
                                    <div className="mt-4">
                                        <div className="mb-1 flex justify-between text-xs text-[#525B56]">
                                            <span>晋升下一阶：{currentSect.ranks[sectState.rankIdx + 1].title}</span>
                                            <span className="font-mono">
                                                {sectState.contribution} / {currentSect.ranks[sectState.rankIdx + 1].minContribution}
                                            </span>
                                        </div>
                                        <div className="h-2 w-full overflow-hidden rounded-full bg-stone-200">
                                            <div
                                                className="h-full rounded-full bg-[#256D85] transition-all"
                                                style={{
                                                    width: `${Math.min(
                                                        100,
                                                        (sectState.contribution / currentSect.ranks[sectState.rankIdx + 1].minContribution) * 100,
                                                    )}%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="flex border-b border-stone-200 bg-white/60">
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('missions')}
                                    className={`flex-1 py-3 text-sm font-semibold transition-colors ${
                                        activeTab === 'missions'
                                            ? 'border-b-2 border-[#256D85] text-[#256D85]'
                                            : 'text-[#525B56] hover:text-[#1F2421]'
                                    }`}
                                >
                                    <Swords className="mr-1.5 inline h-4 w-4" />
                                    宗门差事
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('shop')}
                                    className={`flex-1 py-3 text-sm font-semibold transition-colors ${
                                        activeTab === 'shop'
                                            ? 'border-b-2 border-[#B57B24] text-[#B57B24]'
                                            : 'text-[#525B56] hover:text-[#1F2421]'
                                    }`}
                                >
                                    <ShoppingBag className="mr-1.5 inline h-4 w-4" />
                                    藏宝兑换
                                </button>
                            </div>

                            <div className="space-y-3 p-6">
                                {activeTab === 'missions'
                                    ? currentSect.missions.map((mission) => {
                                        const canDo = sectState.rankIdx >= mission.minRankIdx && !sectState.missionDoneThisMonth;
                                        const locked = sectState.rankIdx < mission.minRankIdx;
                                        return (
                                            <div
                                                key={mission.id}
                                                className={`rounded-2xl border bg-white p-4 transition-all ${
                                                    locked
                                                        ? 'border-stone-200 opacity-60'
                                                        : canDo
                                                            ? 'border-stone-300 hover:border-[#256D85]'
                                                            : 'border-stone-200'
                                                }`}
                                            >
                                                <div className="mb-1 flex items-center justify-between">
                                                    <div className="flex items-center gap-2">
                                                        <Swords className="h-4 w-4 text-[#256D85]" />
                                                        <span className="text-sm font-bold text-[#1F2421]">{mission.name}</span>
                                                        {locked && (
                                                            <span className="text-xs text-[#B83B2A]">
                                                                (需 {currentSect.ranks[mission.minRankIdx]?.title})
                                                            </span>
                                                        )}
                                                    </div>
                                                    <span className="font-mono text-xs text-[#525B56]">{mission.timeCostDays} 天</span>
                                                </div>
                                                <p className="mb-3 text-xs leading-relaxed text-[#525B56]">{mission.description}</p>
                                                <div className="flex items-center justify-between">
                                                    <div className="flex gap-4 text-xs text-[#525B56]">
                                                        <span>
                                                            贡献 <strong className="font-mono text-[#256D85]">+{mission.contributionReward}</strong>
                                                        </span>
                                                        <span>
                                                            灵石 <strong className="font-mono text-[#B57B24]">+{mission.moneyReward}</strong>
                                                        </span>
                                                        <span>
                                                            成功率{' '}
                                                            <strong className="font-mono text-[#1E6B52]">
                                                                {Math.round(mission.successRate * 100)}%
                                                            </strong>
                                                        </span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleMission(mission.id)}
                                                        disabled={!canDo}
                                                        className={`rounded-xl px-4 py-1.5 text-xs font-semibold transition-all ${
                                                            canDo
                                                                ? 'bg-[#256D85] text-white hover:bg-[#1d5669]'
                                                                : 'cursor-not-allowed bg-stone-200 text-stone-400'
                                                        }`}
                                                    >
                                                        接取执行
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })
                                    : currentSect.shopItems.map((si) => {
                                        const itemDef = ITEMS[si.itemId];
                                        const canAfford = sectState.contribution >= si.contributionCost;
                                        return (
                                            <div
                                                key={si.itemId}
                                                className={`flex items-center gap-3 rounded-2xl border bg-white p-4 transition-all ${
                                                    canAfford ? 'border-stone-300 hover:border-[#B57B24]' : 'border-stone-200 opacity-65'
                                                }`}
                                            >
                                                <span className="w-8 text-center text-lg">{itemDef?.icon || '❖'}</span>
                                                <div className="min-w-0 flex-1">
                                                    <div className="text-sm font-bold text-[#1F2421]">{itemDef?.name || si.itemId}</div>
                                                    <div className="truncate text-xs text-[#525B56]">{itemDef?.description}</div>
                                                </div>
                                                <div className="flex items-center gap-3">
                                                    <span
                                                        className={`font-mono text-xs font-bold ${
                                                            canAfford ? 'text-[#B57B24]' : 'text-[#B83B2A]'
                                                        }`}
                                                    >
                                                        <Star className="mr-0.5 inline h-3.5 w-3.5" />
                                                        {si.contributionCost}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleExchange(si.itemId)}
                                                        disabled={!canAfford}
                                                        className={`rounded-xl px-4 py-1.5 text-xs font-semibold transition-all ${
                                                            canAfford
                                                                ? 'bg-[#B57B24] text-white hover:bg-[#96641a]'
                                                                : 'cursor-not-allowed bg-stone-200 text-stone-400'
                                                        }`}
                                                    >
                                                        兑换
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                            </div>
                        </div>
                    ) : null}

                    {actionMsg && (
                        <div className="mx-6 mb-6 rounded-2xl border border-stone-300 bg-white px-4 py-3 text-sm text-[#1F2421]">
                            {actionMsg}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
