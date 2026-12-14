import React, { useState, useMemo } from 'react';
import { useGameStore } from '../../store/gameStore';
import { ALCHEMY_RECIPES, PILL_QUALITY_LABELS, type PillQuality } from '../../data/alchemy';
import { ITEMS } from '../../data/items';
import { AlchemySystem } from '../../engine/systems/AlchemySystem';
import { AbodeSystem } from '../../engine/systems/AbodeSystem';
import { WorldSimSystem } from '../../engine/systems/WorldSimSystem';
import { AchievementSystem } from '../../engine/systems/AchievementSystem';
import { FlaskConical, X, Flame, CheckCircle2, XCircle, Sparkles, AlertTriangle } from 'lucide-react';

interface AlchemyPanelProps {
    onClose: () => void;
}

const QUALITY_COLORS: Record<PillQuality, string> = {
    WASTE: 'text-[#6E675C]',
    COMMON: 'text-[#1E6B52]',
    GOOD: 'text-[#256D85]',
    PERFECT: 'text-[#B57B24]',
};

export const AlchemyPanel: React.FC<AlchemyPanelProps> = ({ onClose }) => {
    const { engine, gameState } = useGameStore();
    const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);
    const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'PILL' | 'TALISMAN'>('ALL');
    const [lastResult, setLastResult] = useState<{ success: boolean; quality?: PillQuality; message: string } | null>(null);
    const [isRefining, setIsRefining] = useState(false);

    const realmIdx = gameState.realm_idx || 0;
    const hasAlchemy = gameState.flags.includes('HAS_ALCHEMY');

    const availableRecipes = useMemo(() => {
        const list = ALCHEMY_RECIPES.filter((r) => r.minRealmIdx <= realmIdx);
        if (categoryFilter === 'ALL') return list;
        return list.filter((r) => (r.category || 'PILL') === categoryFilter);
    }, [realmIdx, categoryFilter]);

    const selectedRecipe = availableRecipes.find((r) => r.id === selectedRecipeId)
        || ALCHEMY_RECIPES.find((r) => r.id === selectedRecipeId)
        || null;

    const materialCheck = useMemo(() => {
        if (!selectedRecipe || !engine) return { canDo: false, missing: [] as string[] };
        return AlchemySystem.canRefine(engine, selectedRecipe.id);
    }, [selectedRecipe, engine, gameState.inventory]);

    const successRate = useMemo(() => {
        if (!selectedRecipe || !engine) return 0;
        return AlchemySystem.calculateSuccessRate(engine, selectedRecipe);
    }, [selectedRecipe, engine, gameState.abode, gameState.world.activePhenomenon, gameState.attributes.ALCHEMY_PROF]);

    const abodeBonuses = AbodeSystem.getAlchemyBonuses(engine);
    const phenBonus = WorldSimSystem.getAlchemyPhenomenonBonus(engine);

    const handleRefine = () => {
        if (!selectedRecipe || !engine) return;
        setIsRefining(true);

        setTimeout(() => {
            const result = engine.refineAlchemy(selectedRecipe.id);
            setLastResult({
                success: result.success,
                quality: result.quality,
                message: result.message,
            });
            setIsRefining(false);
            AchievementSystem.checkAll(engine);
            useGameStore.setState({ gameState: { ...engine.state } });
        }, 400);
    };

    const proficiency = gameState.attributes.ALCHEMY_PROF || 0;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2421]/45 p-4 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="flex h-[84vh] max-h-[780px] w-full max-w-4xl flex-col overflow-hidden rounded-[26px] border border-[#D4CBB8] bg-[#F6F1E7] text-[#1F2421] shadow-[0_32px_90px_rgba(31,36,33,0.34)]"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFD7C8] bg-[#FAF6EE] px-6 py-4">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E6C5BC] bg-[#FBF1EE] text-[#B83B2A]">
                            <FlaskConical className="h-5 w-5" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h2 className="font-serif text-lg font-semibold text-[#1F2421]">丹鼎制符室</h2>
                                <span className="rounded-full border border-[#E5CFAA] bg-[#FBF5E8] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#B57B24]">
                                    丹道造诣 {proficiency}
                                </span>
                            </div>
                            <div className="mt-0.5 text-xs text-[#6E675C]">
                                洞府丹房 +{Math.round(abodeBonuses.successBonus * 100)}%
                                {phenBonus > 0 ? ` · 天象加持 +${Math.round(phenBonus * 100)}%` : ''}
                            </div>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-full border border-[#D4CBB8] bg-white p-2 text-[#5A5349] transition-colors hover:border-[#B83B2A] hover:text-[#B83B2A]"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {!hasAlchemy ? (
                    <div className="flex flex-1 flex-col items-center justify-center p-12 text-center">
                        <AlertTriangle className="mb-4 h-12 w-12 text-[#B57B24]" />
                        <h3 className="mb-2 font-serif text-lg font-semibold text-[#1F2421]">丹道火脉未启</h3>
                        <p className="max-w-md text-xs leading-relaxed text-[#625B51]">
                            需迈入炼气期并获得炼丹法门传承（或于历练/宗门接触丹道）后，方能开启开炉炼丹与绘制战符之术。
                        </p>
                    </div>
                ) : (
                    <div className="flex min-h-0 flex-1 overflow-hidden">
                        {/* 左侧配方列表 */}
                        <div className="flex w-72 shrink-0 flex-col border-r border-[#DFD7C8] bg-[#F3EDE1]">
                            <div className="space-y-2 border-b border-[#DFD7C8] p-3">
                                <div className="flex items-center justify-between text-xs text-[#625B51]">
                                    <span>解锁丹符方 ({availableRecipes.length})</span>
                                </div>
                                <div className="flex gap-1">
                                    {([
                                        { id: 'ALL', label: '全部' },
                                        { id: 'PILL', label: '灵丹' },
                                        { id: 'TALISMAN', label: '战符' },
                                    ] as const).map((tab) => (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            onClick={() => setCategoryFilter(tab.id)}
                                            className={`flex-1 rounded-lg py-1 text-[11px] font-medium transition-colors ${
                                                categoryFilter === tab.id
                                                    ? 'bg-[#1E6B52] text-[#FAF6EE]'
                                                    : 'bg-[#FAF6EE] text-[#5A5349] hover:bg-white'
                                            }`}
                                        >
                                            {tab.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="custom-scrollbar flex-1 space-y-1.5 overflow-y-auto p-2.5">
                                {availableRecipes.map((recipe) => {
                                    const resultItem = ITEMS[recipe.resultItemId];
                                    const isSelected = selectedRecipeId === recipe.id;
                                    const check = AlchemySystem.canRefine(engine, recipe.id);
                                    return (
                                        <button
                                            key={recipe.id}
                                            type="button"
                                            onClick={() => {
                                                setSelectedRecipeId(recipe.id);
                                                setLastResult(null);
                                            }}
                                            className={`w-full rounded-xl border p-3 text-left transition-all ${
                                                isSelected
                                                    ? 'border-[#B83B2A] bg-[#FAF6EE] shadow-sm'
                                                    : 'border-[#E2DACB] bg-[#FAF6EE]/80 hover:border-[#B5A994] hover:bg-white'
                                            }`}
                                        >
                                            <div className="mb-1 flex items-center gap-2">
                                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#DFD7C8] bg-[#F4EEE2] text-xs font-semibold text-[#B83B2A]">
                                                    {resultItem?.icon || '丹'}
                                                </span>
                                                <span className="truncate text-xs font-semibold text-[#1F2421]">{recipe.name}</span>
                                                {check.canDo ? (
                                                    <CheckCircle2 className="ml-auto h-3.5 w-3.5 shrink-0 text-[#1E6B52]" />
                                                ) : (
                                                    <XCircle className="ml-auto h-3.5 w-3.5 shrink-0 text-[#C97B6E]" />
                                                )}
                                            </div>
                                            <div className="flex items-center justify-between text-[11px] text-[#6E675C]">
                                                <span className="truncate">
                                                    {resultItem?.name || recipe.resultItemId} ×{recipe.resultCount}
                                                </span>
                                                <span>{recipe.category === 'TALISMAN' ? '战符' : '丹药'}</span>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* 右侧详单 */}
                        <div className="custom-scrollbar flex flex-1 flex-col overflow-y-auto bg-[#FAF6EE]">
                            {selectedRecipe ? (
                                <div className="space-y-5 p-6">
                                    <div>
                                        <h3 className="font-serif text-xl font-semibold text-[#1F2421]">{selectedRecipe.name}</h3>
                                        <p className="mt-1.5 text-xs leading-relaxed text-[#5A5349]">{selectedRecipe.description}</p>
                                    </div>

                                    <div className="grid grid-cols-3 gap-3 font-mono tabular-nums">
                                        <div className="rounded-xl border border-[#DFD7C8] bg-[#F5EFE3] p-3 text-center">
                                            <div className="text-[11px] text-[#7A7267]">炼制难度</div>
                                            <div className="mt-0.5 text-lg font-bold text-[#1F2421]">{selectedRecipe.difficulty}</div>
                                        </div>
                                        <div className="rounded-xl border border-[#DFD7C8] bg-[#F5EFE3] p-3 text-center">
                                            <div className="text-[11px] text-[#7A7267]">综合成丹率</div>
                                            <div
                                                className={`mt-0.5 text-lg font-bold ${
                                                    successRate >= 0.7
                                                        ? 'text-[#1E6B52]'
                                                        : successRate >= 0.4
                                                            ? 'text-[#B57B24]'
                                                            : 'text-[#B83B2A]'
                                                }`}
                                            >
                                                {Math.round(successRate * 100)}%
                                            </div>
                                        </div>
                                        <div className="rounded-xl border border-[#DFD7C8] bg-[#F5EFE3] p-3 text-center">
                                            <div className="text-[11px] text-[#7A7267]">耗时</div>
                                            <div className="mt-0.5 text-lg font-bold text-[#256D85]">{selectedRecipe.timeCostDays} 天</div>
                                        </div>
                                    </div>

                                    <div>
                                        <div className="mb-2 text-xs font-semibold text-[#1F2421]">所需灵材</div>
                                        <div className="space-y-2">
                                            {selectedRecipe.materials.map((mat, i) => {
                                                const itemDef = ITEMS[mat.itemId];
                                                const slot = gameState.inventory.find((s) => s.itemId === mat.itemId);
                                                const have = slot?.count || 0;
                                                const enough = have >= mat.count;
                                                return (
                                                    <div
                                                        key={`${mat.itemId}-${i}`}
                                                        className={`flex items-center gap-3 rounded-xl border p-2.5 ${
                                                            enough
                                                                ? 'border-[#C5DDD3] bg-[#EEF6F2]'
                                                                : 'border-[#E6C5BC] bg-[#FBF1EE]'
                                                        }`}
                                                    >
                                                        <span className="w-6 text-center text-sm font-semibold">{itemDef?.icon || '材'}</span>
                                                        <span className="flex-1 text-xs font-medium text-[#1F2421]">{itemDef?.name || mat.itemId}</span>
                                                        <span className={`font-mono text-xs font-bold ${enough ? 'text-[#1E6B52]' : 'text-[#B83B2A]'}`}>
                                                            {have} / {mat.count}
                                                        </span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div>
                                        <div className="mb-2 text-xs font-semibold text-[#1F2421]">成品预期</div>
                                        <div className="flex items-center gap-3 rounded-xl border border-[#DFD7C8] bg-[#F5EFE3] p-3.5">
                                            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#DFD7C8] bg-white text-base font-semibold text-[#B83B2A]">
                                                {ITEMS[selectedRecipe.resultItemId]?.icon || '丹'}
                                            </span>
                                            <div className="flex-1">
                                                <div className="text-sm font-semibold text-[#1F2421]">
                                                    {ITEMS[selectedRecipe.resultItemId]?.name || selectedRecipe.resultItemId}
                                                </div>
                                                <div className="text-[11px] text-[#6E675C]">
                                                    基础产出 ×{selectedRecipe.resultCount} · 极品额外 +1 · 熟练度 +{selectedRecipe.proficiencyGain}
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {lastResult && (
                                        <div
                                            className={`rounded-xl border p-4 ${
                                                lastResult.success
                                                    ? 'border-[#C5DDD3] bg-[#EEF6F2]'
                                                    : 'border-[#E6C5BC] bg-[#FBF1EE]'
                                            }`}
                                        >
                                            <div className="mb-1 flex items-center gap-2">
                                                {lastResult.success ? (
                                                    <Sparkles className={`h-4 w-4 ${QUALITY_COLORS[lastResult.quality || 'COMMON']}`} />
                                                ) : (
                                                    <Flame className="h-4 w-4 text-[#B83B2A]" />
                                                )}
                                                <span
                                                    className={`text-sm font-semibold ${
                                                        lastResult.success
                                                            ? QUALITY_COLORS[lastResult.quality || 'COMMON']
                                                            : 'text-[#B83B2A]'
                                                    }`}
                                                >
                                                    {lastResult.success
                                                        ? `开炉大成 · ${PILL_QUALITY_LABELS[lastResult.quality || 'COMMON']}`
                                                        : '炉火失控 · 废丹收场'}
                                                </span>
                                            </div>
                                            <div className="whitespace-pre-wrap text-xs text-[#5A5349]">{lastResult.message}</div>
                                        </div>
                                    )}

                                    <button
                                        type="button"
                                        onClick={handleRefine}
                                        disabled={!materialCheck.canDo || isRefining}
                                        className={`w-full rounded-xl py-3 text-sm font-semibold transition-all ${
                                            materialCheck.canDo && !isRefining
                                                ? 'bg-[#B83B2A] text-[#FAF6EE] shadow-sm hover:bg-[#9D2E20]'
                                                : 'cursor-not-allowed border border-[#DCD2C1] bg-[#EFE9DC] text-[#8C8478]'
                                        }`}
                                    >
                                        {isRefining
                                            ? '真火温炼中...'
                                            : selectedRecipe.category === 'TALISMAN'
                                                ? '提笔绘符'
                                                : '开炉炼丹'}
                                    </button>
                                </div>
                            ) : (
                                <div className="flex flex-1 items-center justify-center text-xs text-[#7A7267]">
                                    请从左侧选定一张丹方或战符图谱。
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
