import React, { useState } from 'react';
import {
    BookOpen,
    Briefcase,
    Compass,
    FlaskConical,
    Info,
    Mountain,
    Shield,
    Trophy,
    UserRound,
    X,
} from 'lucide-react';
import type { ActionType } from '../../engine/systems/ActionSystem';

interface BottomActionBarProps {
    ageYears: number;
    hasCultivationMethod: boolean;
    realmIdx: number;
    hasActiveEvent: boolean;
    lastActionUI: ActionType | null;
    isSecluding: boolean;
    secludeProgress: number;
    secludeTarget: number;
    guidanceSubtext?: string;
    onAction: (action: ActionType) => void;
    onScanHex?: () => void;
    onOpenSecludeModal: () => void;
    onStopSeclude: () => void;
    onOpenCharacterSheet: () => void;
    onOpenInventory: () => void;
    onOpenSkills: () => void;
    onOpenMap: () => void;
    onOpenAlchemy: () => void;
    onOpenAbode: () => void;
    onOpenSect: () => void;
    onOpenAchievement: () => void;
}

interface CoreActionDef {
    id: ActionType;
    badge: string;
    label: string;
    cost: string;
    accentClass: string;
    badgeClass: string;
}

const CORE_ACTIONS: CoreActionDef[] = [
    {
        id: 'STUDY_LIT',
        badge: '文',
        label: '习文',
        cost: '10天',
        accentClass: 'hover:border-[#256D85] hover:bg-sky-50/90',
        badgeClass: 'bg-sky-100 text-[#256D85] border-sky-300',
    },
    {
        id: 'WORK',
        badge: '劳',
        label: '劳作',
        cost: '30天',
        accentClass: 'hover:border-stone-500 hover:bg-stone-100/90',
        badgeClass: 'bg-stone-200/80 text-[#1F2421] border-stone-300',
    },
    {
        id: 'EXPLORE',
        badge: '历',
        label: '历练',
        cost: '15天',
        accentClass: 'hover:border-[#B57B24] hover:bg-amber-50/90',
        badgeClass: 'bg-amber-100 text-[#9c6615] border-amber-300',
    },
];

export const BottomActionBar: React.FC<BottomActionBarProps> = ({
    ageYears,
    hasCultivationMethod,
    realmIdx,
    hasActiveEvent,
    lastActionUI,
    isSecluding,
    secludeProgress,
    secludeTarget,
    guidanceSubtext,
    onAction,
    onScanHex,
    onOpenSecludeModal,
    onStopSeclude,
    onOpenCharacterSheet,
    onOpenInventory,
    onOpenSkills,
    onOpenMap,
    onOpenAlchemy,
    onOpenAbode,
    onOpenSect,
    onOpenAchievement,
}) => {
    const [hideGuide, setHideGuide] = useState(false);

    const dockItems = [
        { id: 'char', label: '人物', icon: UserRound, onClick: onOpenCharacterSheet, tone: 'text-[#1E6B52]' },
        { id: 'inv', label: '行囊', icon: Briefcase, onClick: onOpenInventory, tone: 'text-[#B57B24]' },
        { id: 'skills', label: '功法', icon: BookOpen, onClick: onOpenSkills, tone: 'text-[#256D85]' },
        { id: 'map', label: '山河', icon: Compass, onClick: onOpenMap, tone: 'text-[#1E6B52]' },
        ...(realmIdx >= 1
            ? [
                { id: 'alchemy', label: '炼丹', icon: FlaskConical, onClick: onOpenAlchemy, tone: 'text-[#B83B2A]' },
                { id: 'abode', label: '洞府', icon: Mountain, onClick: onOpenAbode, tone: 'text-[#1E6B52]' },
                { id: 'sect', label: '宗门', icon: Shield, onClick: onOpenSect, tone: 'text-[#256D85]' },
            ]
            : []),
        { id: 'achv', label: '成就', icon: Trophy, onClick: onOpenAchievement, tone: 'text-[#B57B24]' },
    ];

    return (
        <>
            {/* 中下方：核心时间推进与修炼行动台 */}
            <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-2 px-2">
                {!hasActiveEvent && guidanceSubtext && !hideGuide && (
                    <div className="pointer-events-auto flex max-w-lg items-center gap-2 rounded-full border border-stone-300/80 bg-[#FAF6EE]/92 px-3.5 py-1 text-xs text-[#525B56] shadow-sm backdrop-blur-md">
                        <Info className="h-3.5 w-3.5 shrink-0 text-[#1E6B52]" />
                        <span className="truncate">{guidanceSubtext}</span>
                        <button
                            type="button"
                            onClick={() => setHideGuide(true)}
                            title="收起提示"
                            className="ml-1 rounded-full p-0.5 text-stone-400 hover:bg-stone-200/70 hover:text-stone-700"
                        >
                            <X className="h-3 w-3" />
                        </button>
                    </div>
                )}

                {hasActiveEvent ? (
                    <div className="pointer-events-auto rounded-full border border-stone-300/85 bg-[#FAF6EE]/92 px-4 py-1.5 text-xs font-medium text-[#525B56] shadow-md backdrop-blur-md">
                        请先在上方卷轴中做出抉择
                    </div>
                ) : ageYears < 3 ? (
                    <div className="pointer-events-auto flex items-center rounded-2xl border border-stone-300/90 bg-[#FAF6EE]/95 p-1.5 shadow-xl backdrop-blur-md">
                        <button
                            type="button"
                            onClick={() => onAction('GROW')}
                            className="group relative flex items-center gap-3 rounded-xl border border-[#1E6B52]/30 bg-emerald-50/90 px-6 py-2.5 text-left transition-all hover:-translate-y-0.5 hover:border-[#1E6B52] hover:bg-emerald-100/80 hover:shadow-md"
                        >
                            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#1E6B52]/40 bg-[#1E6B52] font-serif text-base font-bold text-white">
                                长
                            </span>
                            <div>
                                <div className="flex items-center gap-2 text-sm font-bold text-[#1F2421]">
                                    <span>幼年成长</span>
                                    {lastActionUI === 'GROW' && (
                                        <span className="rounded border border-stone-300 bg-white/90 px-1.5 py-0.5 font-mono text-[10px] font-normal text-[#525B56]">
                                            空格
                                        </span>
                                    )}
                                </div>
                                <div className="text-xs text-[#525B56]">岁月如梭，推演 3 个月</div>
                            </div>
                        </button>
                    </div>
                ) : (
                    <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-stone-300/90 bg-[#FAF6EE]/95 p-1.5 shadow-xl backdrop-blur-md">
                        {CORE_ACTIONS.map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => onAction(item.id)}
                                className={`group relative flex min-w-[82px] xl:min-w-[92px] items-center gap-2 rounded-xl border border-stone-200/90 bg-white/85 px-2.5 py-2 text-left transition-all hover:-translate-y-0.5 hover:shadow-sm ${item.accentClass}`}
                            >
                                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-serif text-xs font-bold ${item.badgeClass}`}>
                                    {item.badge}
                                </span>
                                <div className="min-w-0">
                                    <div className="text-sm font-semibold leading-tight text-[#1F2421]">{item.label}</div>
                                    <div className="mt-0.5 font-mono text-[11px] leading-none text-[#525B56]">{item.cost}</div>
                                </div>
                                {lastActionUI === item.id && (
                                    <span className="absolute -top-1.5 right-1.5 rounded border border-stone-300 bg-[#FAF6EE] px-1 font-mono text-[9px] text-[#525B56] shadow-xs">
                                        空格
                                    </span>
                                )}
                            </button>
                        ))}

                        {onScanHex && (
                            <button
                                type="button"
                                onClick={onScanHex}
                                title="神识堪舆周边迷雾与隐藏奇遇（快捷键 K）"
                                className="group relative flex min-w-[82px] xl:min-w-[92px] items-center gap-2 rounded-xl border border-amber-300/80 bg-amber-50/90 px-2.5 py-2 text-left transition-all hover:-translate-y-0.5 hover:border-[#B57B24] hover:bg-amber-100/85 hover:shadow-sm"
                            >
                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-300 bg-[#B57B24] font-serif text-xs font-bold text-white">
                                    识
                                </span>
                                <div className="min-w-0">
                                    <div className="text-sm font-semibold leading-tight text-[#1F2421]">堪舆</div>
                                    <div className="mt-0.5 font-mono text-[11px] leading-none text-[#525B56]">扫图(K)</div>
                                </div>
                            </button>
                        )}

                        {hasCultivationMethod && (
                            <>
                                <button
                                    type="button"
                                    onClick={() => onAction('CULTIVATE')}
                                    className="group relative flex min-w-[82px] xl:min-w-[92px] items-center gap-2 rounded-xl border border-stone-200/90 bg-white/85 px-2.5 py-2 text-left transition-all hover:-translate-y-0.5 hover:border-[#1E6B52] hover:bg-emerald-50/90 hover:shadow-sm"
                                >
                                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-emerald-300 bg-emerald-100 font-serif text-xs font-bold text-[#1E6B52]">
                                        修
                                    </span>
                                    <div className="min-w-0">
                                        <div className="text-sm font-semibold leading-tight text-[#1F2421]">吐纳</div>
                                        <div className="mt-0.5 font-mono text-[11px] leading-none text-[#525B56]">30天</div>
                                    </div>
                                    {lastActionUI === 'CULTIVATE' && (
                                        <span className="absolute -top-1.5 right-1.5 rounded border border-stone-300 bg-[#FAF6EE] px-1 font-mono text-[9px] text-[#525B56] shadow-xs">
                                            空格
                                        </span>
                                    )}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => (isSecluding ? onStopSeclude() : onOpenSecludeModal())}
                                    className="group relative flex min-w-[82px] xl:min-w-[92px] items-center gap-2 overflow-hidden rounded-xl border border-stone-200/90 bg-white/85 px-2.5 py-2 text-left transition-all hover:-translate-y-0.5 hover:border-fuchsia-500 hover:bg-fuchsia-50/90 hover:shadow-sm"
                                >
                                    {isSecluding && <div className="absolute inset-0 animate-pulse bg-fuchsia-200/40" />}
                                    <span className="relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-fuchsia-300 bg-fuchsia-100 font-serif text-xs font-bold text-fuchsia-800">
                                        关
                                    </span>
                                    <div className="relative z-10 min-w-0">
                                        <div className="text-sm font-semibold leading-tight text-[#1F2421]">
                                            {isSecluding ? '闭关中' : '闭关'}
                                        </div>
                                        <div className="mt-0.5 font-mono text-[11px] leading-none text-[#525B56]">
                                            {isSecluding ? `${secludeProgress}/${secludeTarget}月` : '连续跳月'}
                                        </div>
                                    </div>
                                </button>
                            </>
                        )}
                    </div>
                )}
            </div>

            {/* 右下角：《鬼谷八荒》式系统功能 Dock */}
            <div className="pointer-events-auto absolute bottom-4 right-4 z-20 hidden rounded-2xl border border-stone-300/90 bg-[#FAF6EE]/94 p-1.5 shadow-xl backdrop-blur-md lg:block">
                <div className={`grid gap-1 ${dockItems.length > 5 ? 'grid-cols-4' : 'grid-cols-5'}`}>
                    {dockItems.map((item) => {
                        const Icon = item.icon;
                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={item.onClick}
                                className="group flex w-12 flex-col items-center justify-center gap-0.5 rounded-xl border border-transparent bg-white/70 px-1 py-1.5 transition-all hover:-translate-y-0.5 hover:border-stone-300 hover:bg-white hover:shadow-sm"
                            >
                                <Icon className={`h-4 w-4 transition-transform group-hover:scale-110 ${item.tone}`} />
                                <span className="text-[11px] font-medium text-[#1F2421]">{item.label}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* 小屏/窄窗右侧竖排辅助快捷列（防止与底部居中行动台靠拢重叠） */}
            <div className="pointer-events-auto absolute right-3 bottom-24 z-20 flex flex-col gap-1.5 lg:hidden">
                {dockItems.slice(0, 4).map((item) => {
                    const Icon = item.icon;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            onClick={item.onClick}
                            title={item.label}
                            className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-300 bg-[#FAF6EE]/95 shadow-md"
                        >
                            <Icon className={`h-4 w-4 ${item.tone}`} />
                        </button>
                    );
                })}
            </div>
        </>
    );
};
