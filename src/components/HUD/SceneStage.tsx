import React from 'react';
import { BookOpen, Sparkles } from 'lucide-react';
import type { EventChoice, GameEvent, PlayerState } from '../../types';
import type { GameEngine } from '../../engine/GameEngine';
import { HexMapCanvas } from '../HexMap/HexMapCanvas';

interface SceneStageProps {
    gameState: PlayerState;
    engine: GameEngine;
    currentEvent: GameEvent | null;
    ageYears: number;
    onMakeChoice: (choice: EventChoice) => void;
    onOpenMap: () => void;
    onOpenNPCModal: () => void;
    onOpenLocationModal: () => void;
}

export const SceneStage: React.FC<SceneStageProps> = ({
    gameState,
    engine,
    currentEvent,
    ageYears,
    onMakeChoice,
    onOpenNPCModal,
    onOpenLocationModal,
}) => {
    const locationEntity = engine.getLocationEntity(gameState.location);
    const locationName = locationEntity?.name || '尘世乡野';

    return (
        <div className="absolute inset-0 overflow-hidden select-none">
            {/* 0~2岁：温润雅致的幼年宋韵青绿远山舞台；3岁+：全屏《鬼谷八荒》式六边形可自由探索画卷 */}
            {ageYears < 3 ? (
                <>
                    <div className="absolute inset-0 bg-gradient-to-b from-[#EAEFE9] via-[#F6F1E7] to-[#ECE4D4]" />
                    <div
                        className="pointer-events-none absolute left-1/2 top-[34%] h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
                        style={{ background: 'radial-gradient(circle, rgba(30, 107, 82, 0.14) 0%, transparent 70%)' }}
                    />
                    <svg
                        viewBox="0 0 1440 500"
                        preserveAspectRatio="none"
                        className="pointer-events-none absolute bottom-0 left-0 h-[54%] w-full opacity-55"
                    >
                        <path
                            d="M0,260 Q180,140 380,220 T760,180 T1160,230 T1440,170 L1440,500 L0,500 Z"
                            fill="#A4BCB0"
                            fillOpacity="0.28"
                        />
                        <path
                            d="M0,320 Q220,210 460,295 T940,245 T1440,285 L1440,500 L0,500 Z"
                            fill="#5F8C78"
                            fillOpacity="0.32"
                        />
                        <path
                            d="M0,385 Q280,325 560,375 T1080,340 T1440,390 L1440,500 L0,500 Z"
                            fill="#2B5347"
                            fillOpacity="0.24"
                        />
                    </svg>

                    {!currentEvent && (
                        <div className="relative z-10 flex h-full w-full items-center justify-center px-6 pb-24 pt-16">
                            <div className="w-full max-w-[520px] rounded-3xl border border-stone-300/80 bg-[#FAF6EE]/88 px-8 py-7 text-center shadow-lg backdrop-blur-md animate-fade-in">
                                <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/70 bg-emerald-50/90 px-3 py-0.5 text-xs font-medium text-[#1E6B52]">
                                    <Sparkles className="h-3.5 w-3.5" />
                                    <span>初临尘世 · 静待启蒙</span>
                                </div>
                                <h2 className="mt-4 font-serif text-3xl font-bold tracking-wider text-[#1F2421]">
                                    {locationName}
                                </h2>
                                <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-[#525B56]">
                                    襁褓初啼，灵根未开。待年满三岁，山河六合画卷将在脚下铺开，任你自由踏足、堪舆寻宝。
                                </p>
                            </div>
                        </div>
                    )}
                </>
            ) : (
                <HexMapCanvas
                    onOpenNPCModal={onOpenNPCModal}
                    onOpenLocationModal={onOpenLocationModal}
                />
            )}

            {/* 奇遇/命运事件聚焦古籍卷轴弹窗 */}
            {currentEvent && (
                <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#162229]/35 p-4 backdrop-blur-[2px] animate-fade-in">
                    <div className="relative w-full max-w-2xl overflow-hidden rounded-3xl border border-stone-300 bg-[#FAF6EE]/97 p-7 shadow-2xl">
                        <div className="absolute left-0 top-0 h-1 w-full bg-gradient-to-r from-transparent via-[#1E6B52] to-transparent" />

                        <div className="mb-5 flex items-center justify-center gap-3">
                            <div className="h-px max-w-[72px] flex-1 bg-gradient-to-r from-transparent to-stone-300" />
                            <div className="flex items-center gap-2">
                                <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-300 bg-emerald-50 text-[#1E6B52]">
                                    <BookOpen className="h-4 w-4" />
                                </span>
                                <h3 className="font-serif text-xl font-bold tracking-wider text-[#1F2421]">
                                    {currentEvent.title || '命运的抉择'}
                                </h3>
                            </div>
                            <div className="h-px max-w-[72px] flex-1 bg-gradient-to-l from-transparent to-stone-300" />
                        </div>

                        <div className="mb-6 max-h-[42vh] overflow-y-auto rounded-2xl border border-stone-200/90 bg-[#F6F1E7]/85 px-6 py-5 custom-scrollbar">
                            <p className="font-serif text-[15px] leading-8 text-[#1F2421] indent-8">
                                {currentEvent.content}
                            </p>
                        </div>

                        {currentEvent.choices && currentEvent.choices.length > 0 ? (
                            <div className={`grid gap-2.5 ${currentEvent.choices.length >= 4 ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
                                {currentEvent.choices.map((choice, idx) => (
                                    <button
                                        key={idx}
                                        type="button"
                                        onClick={() => onMakeChoice(choice)}
                                        className="group flex items-center gap-3 rounded-xl border border-stone-300/90 bg-white/90 px-4 py-3 text-left text-sm text-[#1F2421] transition-all hover:-translate-y-0.5 hover:border-[#1E6B52] hover:bg-emerald-50/70 hover:shadow-sm"
                                    >
                                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-stone-300 bg-[#F6F1E7] font-mono text-xs font-semibold text-[#525B56] transition-colors group-hover:border-[#1E6B52] group-hover:bg-[#1E6B52] group-hover:text-white">
                                            {String.fromCharCode(65 + idx)}
                                        </span>
                                        <span className="flex-1 leading-relaxed">{choice.text}</span>
                                        <span className="text-xs text-stone-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#1E6B52]">
                                            →
                                        </span>
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <div className="flex justify-center">
                                <button
                                    type="button"
                                    onClick={() => onMakeChoice({ text: '继续' })}
                                    className="rounded-full border border-[#1E6B52] bg-[#1E6B52] px-10 py-2.5 text-sm font-medium tracking-widest text-white shadow-sm transition-all hover:bg-[#175541]"
                                >
                                    继 续
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};
