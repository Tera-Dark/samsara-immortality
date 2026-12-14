import React, { useMemo, useState } from 'react';
import { Compass, Layers, Sparkles, X } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { HexMapCanvas } from '../HexMap/HexMapCanvas';

interface WorldMapProps {
    onClose: () => void;
    onTravel: (locationId: string) => void;
}

const LEGEND_ITEMS = [
    { color: '#1E6B52', label: '自身位置（道）', shape: 'circle' },
    { color: '#B83B2A', label: '城镇 / 坊市', shape: 'square' },
    { color: '#1E6B52', label: '宗门山门', shape: 'dot' },
    { color: '#6D3B8E', label: '秘境 / 遗迹', shape: 'diamond' },
    { color: '#256D85', label: '跨州传送阵', shape: 'ring' },
    { color: '#D97706', label: '堪舆隐藏奇遇', shape: 'star' },
    { color: '#B57B24', label: '视野内活跃修士', shape: 'dot' },
];

export const WorldMap: React.FC<WorldMapProps> = ({ onClose }) => {
    const { gameState, switchZhou } = useGameStore();
    const hexWorld = gameState.world?.hexWorld;
    const playerZhouId = gameState.playerHex?.zhouId || hexWorld?.zhouOrder[0] || '';
    const [selectedZhouId, setSelectedZhouId] = useState<string>(playerZhouId);

    const zhouList = useMemo(() => {
        if (!hexWorld) return [];
        return hexWorld.zhouOrder.map((id) => hexWorld.zhous[id]).filter(Boolean);
    }, [hexWorld]);

    const currentZhou = hexWorld?.zhous[selectedZhouId];
    const explorationPct = useMemo(() => {
        if (!currentZhou) return 0;
        const tiles = Object.values(currentZhou.tiles);
        if (tiles.length === 0) return 0;
        const explored = tiles.filter((t) => t.fogState !== 'UNSEEN').length;
        return Math.round((explored / tiles.length) * 100);
    }, [currentZhou]);

    return (
        <div className="fixed inset-0 z-50 flex flex-col bg-[#EAEFE9] animate-fade-in">
            {/* 顶部州域切换与关闭栏 */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-300 bg-[#FAF6EE]/95 px-5 py-3 shadow-sm backdrop-blur-md">
                <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-300 bg-emerald-50 text-[#1E6B52]">
                        <Compass className="h-4 w-4" />
                    </span>
                    <div>
                        <h2 className="font-serif text-lg font-bold text-[#1F2421]">
                            山河六合图 · {gameState.world?.name || '玄黄大界'}
                        </h2>
                        <div className="text-xs text-[#525B56]">
                            点击已探索或可见六边形即可寻路前往 · 按住左键拖拽 · 滚轮缩放 · 快捷键 K 堪舆
                        </div>
                    </div>
                </div>

                {/* 四大州切换 */}
                <div className="flex flex-wrap items-center gap-1.5">
                    {zhouList.map((z) => {
                        const isSelected = z.id === selectedZhouId;
                        const isHere = z.id === playerZhouId;
                        return (
                            <button
                                key={z.id}
                                type="button"
                                onClick={() => setSelectedZhouId(z.id)}
                                className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all ${
                                    isSelected
                                        ? 'border-[#1E6B52] bg-[#1E6B52] text-white shadow-sm'
                                        : 'border-stone-300 bg-white text-[#1F2421] hover:border-[#1E6B52]'
                                }`}
                            >
                                <span>{z.name}</span>
                                {isHere && (
                                    <span
                                        className={`rounded-full px-1.5 text-[10px] ${
                                            isSelected ? 'bg-white/25 text-white' : 'bg-emerald-50 text-[#1E6B52]'
                                        }`}
                                    >
                                        所在
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>

                <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-4 py-1.5 text-xs font-medium text-[#525B56] transition-colors hover:border-[#B83B2A] hover:text-[#B83B2A]"
                >
                    <X className="h-4 w-4" />
                    <span>收起山河图</span>
                </button>
            </div>

            {/* 画卷本体 + 左上轻量图例 */}
            <div className="relative min-h-0 flex-1">
                <HexMapCanvas viewZhouId={selectedZhouId} />

                <div className="pointer-events-auto absolute left-4 top-4 z-10 w-56 rounded-2xl border border-stone-300/85 bg-[#FAF6EE]/92 p-3.5 shadow-lg backdrop-blur-md">
                    <div className="mb-2 flex items-center justify-between border-b border-stone-200 pb-2">
                        <span className="flex items-center gap-1.5 font-serif text-xs font-bold text-[#1F2421]">
                            <Layers className="h-3.5 w-3.5 text-[#1E6B52]" />
                            堪舆图例
                        </span>
                        <span className="font-mono text-[11px] text-[#256D85]">已探 {explorationPct}%</span>
                    </div>
                    <div className="space-y-1.5">
                        {LEGEND_ITEMS.map((item) => (
                            <div key={item.label} className="flex items-center gap-2 text-xs text-[#525B56]">
                                <span
                                    className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                                    style={{ backgroundColor: item.color }}
                                />
                                <span>{item.label}</span>
                            </div>
                        ))}
                    </div>

                    {selectedZhouId !== playerZhouId && (
                        <div className="mt-3 border-t border-stone-200 pt-2.5 text-[11px] leading-relaxed text-[#B57B24]">
                            <Sparkles className="mr-1 inline h-3 w-3" />
                            当前正在远观{currentZhou?.name}。可在地图边缘踏入【跨州传送阵】前往此州。
                            {gameState.realm_idx >= 3 && (
                                <button
                                    type="button"
                                    onClick={() => switchZhou(selectedZhouId)}
                                    className="mt-1.5 block w-full rounded-lg border border-sky-300 bg-sky-50 py-1 text-center font-medium text-[#256D85] hover:bg-sky-100"
                                >
                                    金丹瞬移直渡此州
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
