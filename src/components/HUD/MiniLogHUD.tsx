import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Maximize2, Minimize2, Scroll } from 'lucide-react';
import { LogStream } from '../LogStream';

interface MiniLogHUDProps {
    logs: string[];
    isSecluding: boolean;
    secludeProgress: number;
    secludeTarget: number;
    onStopSeclude: () => void;
}

type LogBoxMode = 'compact' | 'expanded' | 'collapsed';

export const MiniLogHUD: React.FC<MiniLogHUDProps> = ({
    logs,
    isSecluding,
    secludeProgress,
    secludeTarget,
    onStopSeclude,
}) => {
    const [mode, setMode] = useState<LogBoxMode>('compact');

    const containerSizeClass =
        mode === 'collapsed'
            ? 'w-[216px]'
            : mode === 'expanded'
                ? 'w-[400px] xl:w-[450px]'
                : 'w-[310px] xl:w-[348px]';

    const bodyHeightClass = mode === 'expanded' ? 'h-[320px]' : 'h-[158px]';

    return (
        <div
            className={`pointer-events-auto flex flex-col overflow-hidden rounded-2xl border border-stone-300/85 bg-[#FAF6EE]/90 shadow-lg backdrop-blur-md transition-all duration-200 ${containerSizeClass}`}
        >
            {/* 标题微条 */}
            <div className="flex items-center justify-between border-b border-stone-200/80 px-3 py-1.5">
                <div className="flex items-center gap-1.5">
                    <Scroll className="h-3.5 w-3.5 text-[#1E6B52]" />
                    <span className="font-serif text-xs font-semibold text-[#1F2421]">江湖履历</span>
                    <span className="font-mono text-[11px] text-[#525B56]">({logs.length})</span>
                </div>

                <div className="flex items-center gap-1">
                    {mode !== 'collapsed' && (
                        <button
                            type="button"
                            onClick={() => setMode(mode === 'expanded' ? 'compact' : 'expanded')}
                            title={mode === 'expanded' ? '恢复小窗' : '放大履历'}
                            className="rounded-lg p-1 text-[#525B56] transition-colors hover:bg-stone-200/70 hover:text-[#1F2421]"
                        >
                            {mode === 'expanded' ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={() => setMode(mode === 'collapsed' ? 'compact' : 'collapsed')}
                        title={mode === 'collapsed' ? '展开履历' : '收起履历'}
                        className="rounded-lg p-1 text-[#525B56] transition-colors hover:bg-stone-200/70 hover:text-[#1F2421]"
                    >
                        {mode === 'collapsed' ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </button>
                </div>
            </div>

            {/* 闭关提示条 */}
            {isSecluding && (
                <div className="flex items-center justify-between border-b border-fuchsia-200 bg-fuchsia-50/90 px-3 py-1 text-xs text-fuchsia-800">
                    <span>
                        闭关中 · {Math.floor(secludeProgress / 12)}年{secludeProgress % 12}月 / {secludeTarget}月
                    </span>
                    <button
                        type="button"
                        onClick={onStopSeclude}
                        className="font-medium text-fuchsia-700 underline decoration-fuchsia-400 underline-offset-2 hover:text-fuchsia-900"
                    >
                        中断
                    </button>
                </div>
            )}

            {/* 日志正文 */}
            {mode !== 'collapsed' && (
                <div className={`${bodyHeightClass} min-h-0`}>
                    <LogStream logs={logs} compact={mode === 'compact'} />
                </div>
            )}
        </div>
    );
};
