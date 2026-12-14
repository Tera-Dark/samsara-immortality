import React, { useState, useMemo } from 'react';
import { useGameStore } from '../../store/gameStore';
import { ABODE_FORMATIONS, ABODE_LEVELS, HERB_SEEDS, type AbodeFormationKey } from '../../data/abode';
import { ITEMS } from '../../data/items';
import { AbodeSystem } from '../../engine/systems/AbodeSystem';
import { AchievementSystem } from '../../engine/systems/AchievementSystem';
import {
    Mountain, X, ArrowUpCircle, Sprout, Shovel,
    Trash2, Lock, Sparkles, ChevronRight, MapPin, Shield,
} from 'lucide-react';

interface AbodePanelProps {
    onClose: () => void;
}

export const AbodePanel: React.FC<AbodePanelProps> = ({ onClose }) => {
    const { engine, gameState, relocateAbode, upgradeAbodeFormation } = useGameStore();
    const [selectedPlot, setSelectedPlot] = useState<number | null>(null);
    const [actionMsg, setActionMsg] = useState<string | null>(null);

    const abode = AbodeSystem.getAbodeState(engine);
    const currentLevel = ABODE_LEVELS[abode.level] || ABODE_LEVELS[0];
    const nextLevel = ABODE_LEVELS[abode.level + 1] || null;
    const availableSeeds = useMemo(() => (engine ? AbodeSystem.getAvailableSeeds(engine) : []), [engine, abode.level]);
    const totalCultivationBonus = AbodeSystem.getCultivationBonus(engine);

    const formations = abode.formations || { spiritGather: 0, alchemyFurnace: 0, guardianArray: 0 };
    const locatedZhouName = abode.locationZhouId
        ? gameState.world?.hexWorld?.zhous[abode.locationZhouId]?.name || abode.locationZhouId
        : '尚未选址';

    const refreshState = () => {
        AchievementSystem.checkAll(engine);
        useGameStore.setState({ gameState: { ...engine.state } });
    };

    const handleUpgrade = () => {
        if (!engine) return;
        const result = engine.upgradeAbode();
        setActionMsg(result.message);
        if (result.success) refreshState();
    };

    const handlePlant = (seedId: string) => {
        if (!engine || selectedPlot === null) return;
        const result = engine.plantHerb(selectedPlot, seedId);
        setActionMsg(result.message);
        if (result.success) {
            setSelectedPlot(null);
            refreshState();
        }
    };

    const handleHarvest = (plotIndex: number) => {
        if (!engine) return;
        const result = engine.harvestHerb(plotIndex);
        setActionMsg(result.message);
        if (result.success) refreshState();
    };

    const handleClear = (plotIndex: number) => {
        if (!engine) return;
        const result = engine.clearPlot(plotIndex);
        setActionMsg(result.message);
        if (result.success) refreshState();
    };

    const handleUpgradeFormation = (key: AbodeFormationKey) => {
        const res = upgradeAbodeFormation(key);
        setActionMsg(res.message);
    };

    const handleRelocate = () => {
        const res = relocateAbode();
        setActionMsg(res.message);
    };

    const money = gameState.attributes.MONEY || 0;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2421]/45 p-4 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-[26px] border border-[#D4CBB8] bg-[#F6F1E7] text-[#1F2421] shadow-[0_32px_90px_rgba(31,36,33,0.34)]"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between border-b border-[#DFD7C8] bg-[#FAF6EE] px-6 py-4">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C7DBD3] bg-[#E8F3EE] text-[#1E6B52]">
                            <Mountain className="h-5 w-5" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h2 className="font-serif text-lg font-semibold text-[#1F2421]">仙居洞府与护山大阵</h2>
                                <span className="rounded-full border border-[#C5DDD3] bg-[#EEF6F2] px-2.5 py-0.5 text-xs font-medium text-[#1E6B52]">
                                    {currentLevel.name}
                                </span>
                            </div>
                            <div className="mt-0.5 flex items-center gap-2 text-xs text-[#6E675C]">
                                <MapPin className="h-3.5 w-3.5 text-[#1E6B52]" />
                                <span>
                                    坐落：{locatedZhouName}
                                    {abode.locationCoord ? ` (${abode.locationCoord.q}, ${abode.locationCoord.r})` : ''}
                                </span>
                                {abode.locationSpiritMultiplier && abode.locationSpiritMultiplier > 1 && (
                                    <span className="text-[#B57B24]">
                                        · 地脉+{Math.round((abode.locationSpiritMultiplier - 1) * 100)}%
                                    </span>
                                )}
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

                <div className="custom-scrollbar flex-1 space-y-5 overflow-y-auto p-6">
                    {/* 洞府总览与迁移/升级 */}
                    <div className="rounded-2xl border border-[#DFD7C8] bg-[#FAF6EE] p-5 shadow-sm">
                        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                            <div>
                                <h3 className="font-serif text-base font-semibold text-[#1F2421]">{currentLevel.name}</h3>
                                <p className="mt-1 text-xs leading-relaxed text-[#625B51]">{currentLevel.description}</p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                {abode.level > 0 && gameState.playerHex && (
                                    <button
                                        type="button"
                                        onClick={handleRelocate}
                                        className="flex items-center gap-1.5 rounded-xl border border-[#BDD7E0] bg-[#EDF5F8] px-3 py-1.5 text-xs font-semibold text-[#256D85] transition-colors hover:bg-[#DFEEF3]"
                                    >
                                        <MapPin className="h-3.5 w-3.5" />
                                        迁府至此格
                                    </button>
                                )}
                                {nextLevel && (
                                    <button
                                        type="button"
                                        onClick={handleUpgrade}
                                        disabled={money < nextLevel.upgradeCost || (gameState.realm_idx || 0) < nextLevel.minRealmIdx}
                                        className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all ${
                                            money >= nextLevel.upgradeCost && (gameState.realm_idx || 0) >= nextLevel.minRealmIdx
                                                ? 'bg-[#1E6B52] text-[#FAF6EE] hover:bg-[#175541]'
                                                : 'cursor-not-allowed border border-[#DCD2C1] bg-[#EFE9DC] text-[#8C8478]'
                                        }`}
                                    >
                                        <ArrowUpCircle className="h-3.5 w-3.5" />
                                        扩建 ({nextLevel.upgradeCost} 灵石)
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-3 text-center font-mono tabular-nums">
                            <div className="rounded-xl border border-[#EAE2D3] bg-[#F5EFE3] p-3">
                                <div className="text-[11px] text-[#7A7267]">综合修炼加成</div>
                                <div className="mt-0.5 text-base font-bold text-[#1E6B52]">+{Math.round(totalCultivationBonus * 100)}%</div>
                            </div>
                            <div className="rounded-xl border border-[#EAE2D3] bg-[#F5EFE3] p-3">
                                <div className="text-[11px] text-[#7A7267]">灵田上限</div>
                                <div className="mt-0.5 text-base font-bold text-[#256D85]">{currentLevel.maxPlots} 块</div>
                            </div>
                            <div className="rounded-xl border border-[#EAE2D3] bg-[#F5EFE3] p-3">
                                <div className="text-[11px] text-[#7A7267]">当前灵石</div>
                                <div className="mt-0.5 text-base font-bold text-[#B57B24]">{money}</div>
                            </div>
                        </div>

                        {nextLevel && (
                            <div className="mt-3 flex items-center gap-1.5 text-[11px] text-[#6E675C]">
                                <ChevronRight className="h-3.5 w-3.5 text-[#1E6B52]" />
                                下一阶「{nextLevel.name}」：基础修炼 +{Math.round(nextLevel.cultivationBonus * 100)}%，灵田 {nextLevel.maxPlots} 块，需 {nextLevel.upgradeCost} 灵石
                            </div>
                        )}
                    </div>

                    {/* 三座洞府大阵 */}
                    <div>
                        <div className="mb-2.5 flex items-center gap-2 font-serif text-sm font-semibold text-[#1F2421]">
                            <Shield className="h-4 w-4 text-[#256D85]" />
                            洞府核心阵法
                        </div>
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                            {ABODE_FORMATIONS.map((def) => {
                                const curLvl = formations[def.key] || 0;
                                const maxed = curLvl >= def.maxLevel;
                                const nextCost = !maxed ? (def.costs[curLvl] || 9999) : 0;
                                const reqLevelName = ABODE_LEVELS[def.minAbodeLevel]?.name || `${def.minAbodeLevel}级`;
                                const unlocked = abode.level >= def.minAbodeLevel;
                                const affordable = unlocked && !maxed && money >= nextCost;

                                return (
                                    <div key={def.key} className="flex flex-col justify-between rounded-2xl border border-[#DFD7C8] bg-[#FAF6EE] p-4 shadow-sm">
                                        <div>
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-serif text-sm font-semibold text-[#1F2421]">{def.name}</span>
                                                <span className="rounded-full border border-[#C5DDD3] bg-[#EEF6F2] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1E6B52]">
                                                    {curLvl}/{def.maxLevel} 阶
                                                </span>
                                            </div>
                                            <p className="mt-1.5 text-[11px] leading-relaxed text-[#625B51]">{def.description}</p>
                                            <div className="mt-2 text-[11px] font-medium text-[#256D85]">{def.effectSummary}</div>
                                        </div>

                                        <button
                                            type="button"
                                            disabled={!affordable}
                                            onClick={() => handleUpgradeFormation(def.key)}
                                            className={`mt-3 w-full rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                                                maxed
                                                    ? 'border border-[#C5DDD3] bg-[#EEF6F2] text-[#1E6B52]'
                                                    : affordable
                                                        ? 'bg-[#256D85] text-[#FAF6EE] hover:bg-[#1D576B]'
                                                        : 'cursor-not-allowed border border-[#DCD2C1] bg-[#EFE9DC] text-[#8C8478]'
                                            }`}
                                        >
                                            {maxed
                                                ? '阵纹已臻圆满'
                                                : !unlocked
                                                    ? `需洞府「${reqLevelName}」`
                                                    : `刻画阵纹 (${nextCost} 灵石)`}
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* 灵田种植区 */}
                    {currentLevel.maxPlots > 0 && (
                        <div>
                            <div className="mb-2.5 flex items-center gap-2 font-serif text-sm font-semibold text-[#1F2421]">
                                <Sprout className="h-4 w-4 text-[#1E6B52]" />
                                灵田药圃 ({abode.plots.filter((p) => p.herbId).length}/{currentLevel.maxPlots})
                            </div>
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                {Array.from({ length: currentLevel.maxPlots }, (_, i) => {
                                    const plot = abode.plots[i] || { herbId: null, growthMonths: 0, mature: false, mutated: false };
                                    const seed = plot.herbId ? HERB_SEEDS.find((s) => s.id === plot.herbId) : null;
                                    const harvestItem = seed ? ITEMS[seed.harvestItemId] : null;
                                    return (
                                        <div
                                            key={i}
                                            className={`rounded-2xl border p-3.5 transition-all ${
                                                selectedPlot === i
                                                    ? 'border-[#1E6B52] bg-[#EAF3EF]'
                                                    : plot.mature
                                                        ? 'border-[#D4B06A] bg-[#FBF6EB]'
                                                        : 'border-[#DFD7C8] bg-[#FAF6EE]'
                                            }`}
                                        >
                                            {plot.herbId && seed ? (
                                                <div>
                                                    <div className="mb-1 flex items-center justify-between">
                                                        <span className="text-xs font-semibold text-[#1F2421]">{seed.name}</span>
                                                        {plot.mutated && <Sparkles className="h-3.5 w-3.5 text-[#B57B24]" />}
                                                    </div>
                                                    {plot.mature ? (
                                                        <div>
                                                            <div className="mb-2 text-[11px] font-medium text-[#B57B24]">
                                                                已成熟{plot.mutated ? '（灵脉变异·双倍！）' : ''}
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleHarvest(i)}
                                                                className="flex w-full items-center justify-center gap-1 rounded-xl bg-[#B57B24] py-1.5 text-xs font-semibold text-[#FAF6EE] hover:bg-[#9D691B]"
                                                            >
                                                                <Shovel className="h-3.5 w-3.5" /> 收获 ({harvestItem?.name})
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <div>
                                                            <div className="mb-1.5 text-[11px] text-[#6E675C]">
                                                                生长中 {plot.growthMonths}/{seed.growthMonths} 月
                                                            </div>
                                                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5DDD0]">
                                                                <div
                                                                    className="h-full rounded-full bg-[#1E6B52] transition-all"
                                                                    style={{ width: `${Math.min(100, (plot.growthMonths / seed.growthMonths) * 100)}%` }}
                                                                />
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleClear(i)}
                                                                className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg border border-[#E2DACB] bg-white py-1 text-[11px] text-[#7A7267] transition-colors hover:border-[#E5C2B8] hover:text-[#B83B2A]"
                                                            >
                                                                <Trash2 className="h-3 w-3" /> 铲除
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedPlot(selectedPlot === i ? null : i)}
                                                    className="w-full py-3 text-center"
                                                >
                                                    <Sprout className="mx-auto mb-1 h-5 w-5 text-[#1E6B52]" />
                                                    <div className="text-xs font-medium text-[#5A5349]">
                                                        {selectedPlot === i ? '在下方择一灵种...' : '空置药田（点击播种）'}
                                                    </div>
                                                </button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {selectedPlot !== null && (
                        <div className="rounded-2xl border border-[#C5DDD3] bg-[#FAF6EE] p-4 shadow-sm">
                            <div className="mb-2 text-xs font-semibold text-[#1E6B52]">为第 {selectedPlot + 1} 块灵田选购灵种</div>
                            <div className="space-y-2">
                                {availableSeeds.map((seed) => {
                                    const harvestItem = ITEMS[seed.harvestItemId];
                                    const canAfford = money >= seed.seedPrice;
                                    return (
                                        <button
                                            key={seed.id}
                                            type="button"
                                            onClick={() => handlePlant(seed.id)}
                                            disabled={!canAfford}
                                            className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-all ${
                                                canAfford
                                                    ? 'border-[#DFD7C8] bg-white hover:border-[#1E6B52]'
                                                    : 'cursor-not-allowed border-[#EAE2D3] opacity-50'
                                            }`}
                                        >
                                            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DFD7C8] bg-[#F5EFE3] text-sm font-semibold text-[#1E6B52]">
                                                {harvestItem?.icon || '药'}
                                            </span>
                                            <div className="flex-1">
                                                <div className="text-xs font-semibold text-[#1F2421]">{seed.name}</div>
                                                <div className="text-[11px] text-[#6E675C]">
                                                    {seed.growthMonths} 月成熟 | 产出 {harvestItem?.name} ×{seed.harvestMin}~{seed.harvestMax}
                                                </div>
                                            </div>
                                            <span className={`font-mono text-xs font-semibold ${canAfford ? 'text-[#B57B24]' : 'text-[#B83B2A]'}`}>
                                                {seed.seedPrice} 灵石
                                            </span>
                                        </button>
                                    );
                                })}
                                {availableSeeds.length === 0 && (
                                    <div className="flex items-center gap-2 py-2 text-xs text-[#7A7267]">
                                        <Lock className="h-3.5 w-3.5" /> 提升洞府品阶后可解锁更多灵草种子。
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {actionMsg && (
                        <div className="rounded-xl border border-[#D4CBB8] bg-[#FAF6EE] px-4 py-3 text-xs font-medium text-[#1F2421]">
                            {actionMsg}
                        </div>
                    )}

                    {currentLevel.maxPlots === 0 && (
                        <div className="rounded-2xl border border-dashed border-[#D4CBB8] bg-[#FAF6EE] p-6 text-center text-xs text-[#6E675C]">
                            你尚处于「荒野露宿」阶段。积累灵石并扩建至「简陋山洞」后，即可开垦灵田、迁址名山并修筑三座洞府大阵。
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
