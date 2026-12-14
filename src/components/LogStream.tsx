import { useLayoutEffect, useRef, useState } from 'react';
import type { FC } from 'react';

interface LogStreamProps {
    logs: string[];
    compact?: boolean;
}

const ITEM_KEYWORDS = [
    '灵石',
    '丹药',
    '法器',
    '材料',
    '功法',
    '秘籍',
    '灵草',
    '灵果',
    '筑基丹',
];

function classifyChange(text: string): 'item' | 'stat' {
    const trimmed = text.trim();
    return ITEM_KEYWORDS.some((keyword) => trimmed.includes(keyword)) ? 'item' : 'stat';
}

function getLogTone(log: string) {
    if (log.includes('【成长】')) return 'text-emerald-700';
    if (log.includes('【问道】')) return 'text-sky-700';
    if (log.includes('【闭关】')) return 'text-fuchsia-700';
    if (log.includes('【战斗】') || log.includes('战斗')) return 'text-amber-700';
    return 'text-slate-600';
}

export const LogStream: FC<LogStreamProps> = ({ logs, compact = false }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [displayCount, setDisplayCount] = useState(100);
    const previousLogCountRef = useRef(logs.length);

    useLayoutEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const hasNewLogs = logs.length > previousLogCountRef.current;
        previousLogCountRef.current = logs.length;

        requestAnimationFrame(() => {
            if (!containerRef.current) return;
            containerRef.current.scrollTop = containerRef.current.scrollHeight;
        });

        if (!hasNewLogs) return;
    }, [logs.length]);

    const hasMore = logs.length > displayCount;
    const visibleLogs = logs.slice(-displayCount);

    return (
        <div ref={containerRef} className={`h-full min-h-0 overflow-y-auto custom-scrollbar ${compact ? 'p-2.5' : 'p-3'}`}>
            {hasMore && (
                <div className="sticky top-0 z-10 flex justify-center pb-2">
                    <button
                        onClick={() => setDisplayCount((count) => Math.min(count + 100, logs.length))}
                        className="rounded-full border border-stone-300 bg-[#FAF6EE]/95 px-3 py-1 text-xs text-stone-600 shadow-sm transition-colors hover:text-[#1E6B52]"
                    >
                        加载更早日志 (+100)
                    </button>
                </div>
            )}

            <div className={compact ? 'space-y-1.5' : 'space-y-3'}>
                {visibleLogs.map((log, index) => {
                    const actualIndex = logs.length - visibleLogs.length + index;
                    const toneClass = getLogTone(log);
                    const match = log.match(/^(\[.*?\])([\s\S]*)/);
                    const timestamp = match?.[1] ?? '';
                    const content = (match?.[2] ?? log).trim();
                    const lines = content.split('\n').filter(Boolean);
                    const mainText = lines[0] ?? '';
                    const changeLines = lines.slice(1);

                    const statChanges: string[] = [];
                    const itemChanges: string[] = [];

                    for (const line of changeLines) {
                        const parts = line
                            .split(/[，、]/)
                            .map((part) => part.trim())
                            .filter(Boolean);

                        for (const part of parts) {
                            if (classifyChange(part) === 'item') {
                                itemChanges.push(part);
                            } else {
                                statChanges.push(part);
                            }
                        }
                    }

                    return (
                        <div
                            key={actualIndex}
                            className={`flex items-start rounded-xl border border-transparent ${
                                compact ? 'gap-2 px-1.5 py-0.5' : 'gap-3 px-2 py-1.5'
                            } ${toneClass}`}
                        >
                            {!compact && (
                                <span className="mt-0.5 w-9 shrink-0 select-none text-right font-mono text-xs text-stone-400">
                                    {actualIndex + 1}
                                </span>
                            )}
                            {timestamp && (
                                <span className={`mt-0.5 shrink-0 whitespace-nowrap font-mono text-[#1E6B52] ${compact ? 'text-[11px]' : 'text-xs'}`}>
                                    {timestamp}
                                </span>
                            )}
                            <div className="min-w-0 flex-1">
                                <div className={`break-words text-[#1F2421] ${compact ? 'text-xs leading-5' : 'text-sm leading-7 md:text-[15px]'}`}>
                                    {mainText}
                                </div>
                                {statChanges.length > 0 && (
                                    <div className={`mt-0.5 text-violet-700/90 ${compact ? 'text-[11px]' : 'text-xs'}`}>
                                        属性: {statChanges.join('、')}
                                    </div>
                                )}
                                {itemChanges.length > 0 && (
                                    <div className={`mt-0.5 text-amber-700 ${compact ? 'text-[11px]' : 'text-xs'}`}>
                                        获得: {itemChanges.join('、')}
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};
