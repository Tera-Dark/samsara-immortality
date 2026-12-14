import React from 'react';
import { Sparkles, UserRound } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { useUIStore } from '../../store/uiStore';
import { REALMS } from '../../types';
import { SpiritAvatar } from '../SpiritAvatar';

export const PlayerCornerHUD: React.FC = () => {
    const { gameState, engine } = useGameStore();
    const toggleCharacterSheet = useUIStore((state) => state.toggleCharacterSheet);

    const ageYears = gameState.age;
    const maxLife = engine.getLifespan();
    const remainLife = Math.max(0, maxLife - ageYears);
    const hp = Math.max(0, Math.round(gameState.battleStats?.HP || 0));
    const maxHp = Math.max(1, Math.round(gameState.battleStats?.MAX_HP || 100));
    const mp = Math.max(0, Math.round(gameState.battleStats?.MP || 0));
    const maxMp = Math.max(0, Math.round(gameState.battleStats?.MAX_MP || 0));
    const hpPct = Math.min(100, Math.round((hp / maxHp) * 100));
    const mpPct = maxMp > 0 ? Math.min(100, Math.round((mp / maxMp) * 100)) : 0;
    const expPct = gameState.maxExp > 0 ? Math.min(100, Math.round((gameState.exp / gameState.maxExp) * 100)) : 0;

    const spiritStones = gameState.attributes?.MONEY || 0;
    const realmName = REALMS[gameState.realm_idx] || '凡人';
    const supportCount = (gameState.flags || []).filter((flag) => flag.startsWith('STORY:FINAL_SUPPORT_')).length;
    const isEndingCleared = gameState.flags.includes('STORY:VOID_LORD_SLAIN');

    return (
        <div className="pointer-events-auto w-[276px] rounded-2xl border border-stone-300/85 bg-[#FAF6EE]/92 p-3 shadow-lg backdrop-blur-md">
            <div className="flex items-start gap-3">
                <button
                    type="button"
                    onClick={() => toggleCharacterSheet(true)}
                    title="点击打开人物志"
                    className="group relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-stone-300 bg-[#F6F1E7] shadow-sm transition-all hover:border-[#1E6B52] hover:shadow-md"
                >
                    <SpiritAvatar seed={gameState.name || '道'} realm={realmName} />
                    <span className="absolute bottom-0.5 right-0.5 rounded bg-[#162229]/85 px-1 text-[10px] font-medium text-[#F6F1E7]">
                        {realmName[0]}
                    </span>
                </button>

                <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={() => toggleCharacterSheet(true)}
                            className="truncate text-left font-serif text-base font-bold text-[#1F2421] transition-colors hover:text-[#1E6B52]"
                        >
                            {gameState.name}
                        </button>
                        <button
                            type="button"
                            onClick={() => toggleCharacterSheet(true)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-stone-300/80 bg-white/80 px-2 py-0.5 text-[11px] text-[#525B56] transition-colors hover:border-[#1E6B52] hover:text-[#1E6B52]"
                        >
                            <UserRound className="h-3 w-3" />
                            <span>人物志</span>
                        </button>
                    </div>

                    <div className="mt-0.5 flex items-center gap-2 text-xs text-[#525B56]">
                        <span className="font-medium text-[#1E6B52]">{realmName}</span>
                        <span>·</span>
                        <span className="font-mono">{ageYears} 岁</span>
                    </div>

                    {/* 气血与灵力极简槽 */}
                    <div className="mt-2 space-y-1.5">
                        <div className="flex items-center gap-2">
                            <span className="w-7 shrink-0 text-[11px] text-[#525B56]">气血</span>
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-200">
                                <div
                                    className="h-full rounded-full bg-gradient-to-r from-[#B83B2A] to-[#d95845] transition-all duration-300"
                                    style={{ width: `${hpPct}%` }}
                                />
                            </div>
                            <span className="w-16 shrink-0 text-right font-mono text-[11px] text-[#1F2421]">
                                {hp}/{maxHp}
                            </span>
                        </div>

                        <div className="flex items-center gap-2">
                            <span className="w-7 shrink-0 text-[11px] text-[#525B56]">灵力</span>
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-200">
                                <div
                                    className="h-full rounded-full bg-gradient-to-r from-[#256D85] to-[#3a96b4] transition-all duration-300"
                                    style={{ width: `${mpPct}%` }}
                                />
                            </div>
                            <span className="w-16 shrink-0 text-right font-mono text-[11px] text-[#1F2421]">
                                {mp}/{maxMp}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* 底行：寿元 + 灵石 + 修为细线 */}
            <div className="mt-2.5 flex items-center justify-between border-t border-stone-200/80 pt-2 text-xs">
                <div className="flex items-center gap-1.5 text-[#525B56]">
                    <span>寿元</span>
                    <span className="font-mono font-semibold text-[#1F2421]">
                        {remainLife}/{maxLife}年
                    </span>
                </div>

                <div className="flex items-center gap-1 text-[#B57B24]">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span className="font-mono font-semibold">{spiritStones}</span>
                    <span className="text-[11px] text-[#525B56]">灵石</span>
                </div>
            </div>

            {gameState.realm_idx > 0 && (
                <div className="mt-1.5 flex items-center gap-2">
                    <span className="text-[11px] text-[#525B56]">修为</span>
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-stone-200">
                        <div
                            className="h-full rounded-full bg-gradient-to-r from-[#B57B24] to-[#d99b38] transition-all duration-300"
                            style={{ width: `${expPct}%` }}
                        />
                    </div>
                    <span className="font-mono text-[11px] text-[#B57B24]">{expPct}%</span>
                </div>
            )}

            {(isEndingCleared || supportCount > 0) && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                    {isEndingCleared && (
                        <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-[#1E6B52]">
                            本轮已通关
                        </span>
                    )}
                    {supportCount > 0 && (
                        <span className="rounded-full border border-sky-300 bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-[#256D85]">
                            终局援势 {supportCount}
                        </span>
                    )}
                </div>
            )}
        </div>
    );
};
