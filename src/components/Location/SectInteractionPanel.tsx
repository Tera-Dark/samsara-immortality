import React, { useState } from 'react';
import { useGameStore } from '../../store/gameStore';
import type { Sect } from '../../types/worldTypes';
import { DOCTRINE_TEMPLATES, SECT_RANK_TEMPLATES } from '../../modules/xianxia/data/worldTemplates';
import { SectSystem } from '../../engine/systems/SectSystem';

interface SectInteractionPanelProps {
    sectId: string;
}

export const SectInteractionPanel: React.FC<SectInteractionPanelProps> = ({ sectId }) => {
    const { gameState, engine, dispatch } = useGameStore();
    const sect = gameState.world?.sects.find((s: Sect) => s.id === sectId);
    const [actionMessage, setActionMessage] = useState<string | null>(null);

    if (!sect) {
        return <div className="p-4 text-center text-xs text-[#525B56]">无法获取宗门信息。</div>;
    }

    const docLabel = DOCTRINE_TEMPLATES.find((d) => d.doctrine === sect.doctrine)?.label || '修仙';
    const rankLabel = SECT_RANK_TEMPLATES.find((r) => r.rank === sect.rank)?.label || '宗门';
    const alignLabel = sect.alignment === 'RIGHTEOUS' ? '正道' : sect.alignment === 'EVIL' ? '魔道' : '中立';

    const isMember = gameState.sect === sect.id;
    const joinCheck = SectSystem.canJoin(engine, sect.id);

    const handleJoin = () => {
        const result = dispatch({ type: 'JOIN_SECT', sectId: sect.id });
        setActionMessage(result.message || `已拜入 ${sect.name}。`);
    };

    return (
        <div className="col-span-2 flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4">
            <div className="flex items-start justify-between">
                <div>
                    <h3 className="font-serif text-lg font-bold tracking-wide text-[#1F2421]">{sect.name}</h3>
                    <div className="mt-1 flex gap-1.5 text-xs">
                        <span className="rounded-full border border-stone-200 bg-[#FAF6EE] px-2 py-0.5 text-[#525B56]">{alignLabel}</span>
                        <span className="rounded-full border border-stone-200 bg-[#FAF6EE] px-2 py-0.5 text-[#525B56]">{docLabel}</span>
                        <span className="rounded-full border border-stone-200 bg-[#FAF6EE] px-2 py-0.5 text-[#525B56]">{rankLabel}</span>
                    </div>
                </div>
                <div className="text-right">
                    <div className="text-xs text-[#525B56]">底蕴实力</div>
                    <div className="font-mono text-lg font-bold text-[#1E6B52]">{sect.power}</div>
                </div>
            </div>

            <p className="text-sm leading-relaxed text-[#525B56]">{sect.description}</p>

            {actionMessage && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    {actionMessage}
                </div>
            )}

            <div className="mt-1 flex justify-end gap-2 border-t border-stone-200 pt-3">
                {isMember ? (
                    <span className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-[#1E6B52]">
                        已是本门弟子
                    </span>
                ) : (
                    <button
                        type="button"
                        onClick={handleJoin}
                        disabled={!joinCheck.canDo}
                        title={joinCheck.reasons.join('；')}
                        className={`rounded-xl border px-4 py-2 text-xs font-semibold transition-colors ${
                            joinCheck.canDo
                                ? 'border-[#1E6B52] bg-[#1E6B52] text-white hover:bg-[#175541]'
                                : 'cursor-not-allowed border-stone-200 bg-stone-100 text-stone-400'
                        }`}
                    >
                        {joinCheck.canDo ? '拜入宗门' : `无法拜入：${joinCheck.reasons[0] || '条件不足'}`}
                    </button>
                )}
            </div>
        </div>
    );
};
