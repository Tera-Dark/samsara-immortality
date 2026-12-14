import React, { useState } from 'react';
import { BookOpen, Compass, HeartPulse, ShieldHalf, Sparkles, SquareDashed, Swords, X } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { SKILLS } from '../../data/skills';
import { COMBAT_ARTIFACTS, DAO_PATHS, ELEMENT_META } from '../../data/combatBuild';
import { AchievementSystem } from '../../engine/systems/AchievementSystem';
import type { CombatElement, DaoPathId } from '../../types/combat';

interface SkillsPanelProps {
    onClose: () => void;
}

const TYPE_META: Record<string, { color: string; bg: string; border: string; label: string; icon: React.ElementType }> = {
    ATTACK: { color: 'text-[#B83B2A]', bg: 'bg-[#FBF1EE]', border: 'border-[#E6C5BC]', label: '攻伐', icon: Swords },
    HEAL: { color: 'text-[#1E6B52]', bg: 'bg-[#EEF6F2]', border: 'border-[#C5DDD3]', label: '调息', icon: HeartPulse },
    BUFF: { color: 'text-[#256D85]', bg: 'bg-[#EDF5F8]', border: 'border-[#BDD7E0]', label: '增益', icon: Sparkles },
    DEFENSE: { color: 'text-[#B57B24]', bg: 'bg-[#FBF5E8]', border: 'border-[#E5CFAA]', label: '护体', icon: ShieldHalf },
};

function getSkillMeta(type: string) {
    return TYPE_META[type] || { color: 'text-[#4C473F]', bg: 'bg-[#F4EEE2]', border: 'border-[#DCD2C1]', label: type, icon: BookOpen };
}

export const SkillsPanel: React.FC<SkillsPanelProps> = ({ onClose }) => {
    const { gameState, engine, setDaoPath, setArtifact } = useGameStore();
    const { learnedSkills, equippedSkills, battleStats, realm_idx, activeDaoPath, activeArtifactId } = gameState;

    const [selectedSkill, setSelectedSkill] = useState<string | null>(null);
    const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
    const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    const currentDaoPath: DaoPathId = activeDaoPath || 'SWORD';
    const currentDaoDef = DAO_PATHS[currentDaoPath] || DAO_PATHS.SWORD;

    const syncState = () => {
        AchievementSystem.checkAll(engine);
        useGameStore.setState({ gameState: { ...engine.state } });
    };

    const handleEquipSkill = (skillId: string, slotIndex: number) => {
        const result = engine.equipSkill(skillId, slotIndex);
        if (result.success) {
            setSelectedSlot(null);
            syncState();
            setActionMessage({ type: 'success', text: `已将招式铭刻至法术位 ${slotIndex + 1}。` });
        } else {
            setActionMessage({ type: 'error', text: result.message });
        }
    };

    const handleUnequipSkill = (slotIndex: number) => {
        const result = engine.unequipSkill(slotIndex);
        if (result.success) {
            if (selectedSlot === slotIndex) setSelectedSlot(null);
            syncState();
            setActionMessage({ type: 'success', text: `已卸下法术位 ${slotIndex + 1} 的招式。` });
        } else {
            setActionMessage({ type: 'error', text: result.message });
        }
    };

    const isSlotSelected = selectedSlot !== null;
    const selectedSkillDef = isSlotSelected
        ? (equippedSkills[selectedSlot ?? 0] ? SKILLS[equippedSkills[selectedSlot ?? 0] as string] : null)
        : (selectedSkill ? SKILLS[selectedSkill] : null);

    const renderElementTag = (el?: CombatElement) => {
        if (!el) return null;
        const meta = ELEMENT_META[el] || ELEMENT_META.METAL;
        return (
            <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.bg} ${meta.text} ${meta.border}`}>
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: meta.dot }} />
                {meta.label}
            </span>
        );
    };

    const renderSlot = (index: number) => {
        const skillId = equippedSkills[index];
        const skill = skillId ? SKILLS[skillId] : null;
        const selected = selectedSlot === index;
        const meta = getSkillMeta(skill?.type || '');
        const Icon = skill ? meta.icon : SquareDashed;
        const elMeta = skill?.element ? ELEMENT_META[skill.element] : null;

        return (
            <button
                key={index}
                onClick={() => {
                    setSelectedSkill(null);
                    setSelectedSlot(index);
                }}
                className={`w-full rounded-2xl border p-3 text-left transition-all ${
                    selected
                        ? 'border-[#1E6B52] bg-[#EDF5F1] shadow-sm'
                        : `bg-[#FAF6EE] hover:bg-white ${skill ? meta.border : 'border-[#DFD7C8]'}`
                }`}
            >
                <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#7A7267]">
                    <span>神通位 {index + 1}</span>
                    {skill && elMeta && (
                        <span className={`font-medium ${elMeta.text}`}>
                            {elMeta.short} · {skill.qiCost ?? 0}珠
                        </span>
                    )}
                </div>
                <div className="flex items-center gap-2.5">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${skill ? meta.border : 'border-[#DFD7C8]'} ${skill ? meta.bg : 'bg-[#F4EEE2]'}`}>
                        <Icon className={`h-4 w-4 ${skill ? meta.color : 'text-[#9C9488]'}`} />
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className={`truncate text-sm font-semibold ${skill ? 'text-[#1F2421]' : 'text-[#8C8478]'}`}>
                            {skill ? skill.name : '空置'}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#6E675C]">
                            {skill ? `${meta.label} · 破罡 ${skill.breakPower ?? 1}` : '点击选中后替换或卸下'}
                        </div>
                    </div>
                </div>
            </button>
        );
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2421]/45 p-4 backdrop-blur-sm">
            <div className="flex h-[88vh] max-h-[820px] w-full max-w-7xl overflow-hidden rounded-[28px] border border-[#D4CBB8] bg-[#F6F1E7] text-[#1F2421] shadow-[0_32px_90px_rgba(31,36,33,0.34)]">
                {/* 左侧：6 个神通装备槽 */}
                <aside className="flex w-full max-w-[300px] shrink-0 flex-col border-r border-[#DFD7C8] bg-[#F3EDE1] p-5">
                    <div className="rounded-2xl border border-[#DFD7C8] bg-[#FAF6EE] p-4 shadow-sm">
                        <div className="flex items-center gap-3">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#C7DBD3] bg-[#E8F3EE] text-[#1E6B52]">
                                <BookOpen className="h-5 w-5" />
                            </div>
                            <div>
                                <div className="font-serif text-lg font-semibold text-[#1F2421]">功法与神通</div>
                                <div className="text-xs text-[#6E675C]">主修道途 · 法宝 · 6 槽阵列</div>
                            </div>
                        </div>
                        <div className="mt-3 grid grid-cols-2 gap-2 font-mono tabular-nums">
                            <div className="rounded-xl border border-[#DFD7C8] bg-[#F5EFE3] px-3 py-2">
                                <div className="text-[10px] text-[#7A7267]">神通位</div>
                                <div className="mt-0.5 text-sm font-semibold text-[#1E6B52]">
                                    {equippedSkills.filter(Boolean).length} / 6
                                </div>
                            </div>
                            <div className="rounded-xl border border-[#DFD7C8] bg-[#F5EFE3] px-3 py-2">
                                <div className="text-[10px] text-[#7A7267]">灵力上限</div>
                                <div className="mt-0.5 text-sm font-semibold text-[#256D85]">{battleStats.MAX_MP}</div>
                            </div>
                        </div>
                    </div>

                    <div className="custom-scrollbar mt-4 flex-1 space-y-2 overflow-y-auto pr-1">
                        {[0, 1, 2, 3, 4, 5].map(renderSlot)}
                    </div>
                </aside>

                {/* 中间与右侧 */}
                <section className="flex min-w-0 flex-1 flex-col">
                    <header className="flex items-center justify-between border-b border-[#DFD7C8] bg-[#FAF6EE] px-6 py-4">
                        <div>
                            <div className="text-[11px] tracking-[0.2em] text-[#7A7267]">修仙流派整备</div>
                            <h2 className="mt-0.5 font-serif text-xl font-semibold text-[#1F2421]">
                                道途心法 · 本命法宝 · 已悟神通
                            </h2>
                        </div>
                        <button
                            onClick={onClose}
                            className="flex items-center gap-1 rounded-full border border-[#D4CBB8] bg-[#FAF6EE] px-3.5 py-1.5 text-xs font-medium text-[#5A5349] transition-colors hover:border-[#B83B2A] hover:text-[#B83B2A]"
                        >
                            <X className="h-3.5 w-3.5" />
                            关闭
                        </button>
                    </header>

                    {actionMessage && (
                        <div
                            className={`mx-6 mt-3 rounded-xl border px-4 py-2.5 text-xs font-medium ${
                                actionMessage.type === 'success'
                                    ? 'border-[#C2DDD2] bg-[#ECF5F0] text-[#1E6B52]'
                                    : 'border-[#E5C2B8] bg-[#FBEEEA] text-[#B83B2A]'
                            }`}
                        >
                            {actionMessage.text}
                        </div>
                    )}

                    <div className="grid min-h-0 flex-1 xl:grid-cols-[minmax(0,1fr)_330px]">
                        <div className="custom-scrollbar space-y-5 overflow-y-auto p-5">
                            {/* 一、五大道途选择 */}
                            <div className="rounded-2xl border border-[#DFD7C8] bg-[#FAF6EE] p-4 shadow-sm">
                                <div className="mb-3 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Compass className="h-4 w-4 text-[#1E6B52]" />
                                        <span className="font-serif text-base font-semibold text-[#1F2421]">五大道途心法</span>
                                    </div>
                                    <span className="text-xs text-[#6E675C]">当前主修：{currentDaoDef.name}</span>
                                </div>
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
                                    {(Object.keys(DAO_PATHS) as DaoPathId[]).map((id) => {
                                        const dao = DAO_PATHS[id];
                                        const active = currentDaoPath === id;
                                        return (
                                            <button
                                                key={id}
                                                onClick={() => {
                                                    setDaoPath(id);
                                                    setActionMessage({ type: 'success', text: `已转修【${dao.name}】道途。` });
                                                }}
                                                className={`rounded-xl border p-2.5 text-left transition-all ${
                                                    active
                                                        ? 'border-[#1E6B52] bg-[#EAF3EF] shadow-sm'
                                                        : 'border-[#E2DACB] bg-[#F7F2E7] hover:border-[#B5A994] hover:bg-white'
                                                }`}
                                            >
                                                <div className="flex items-center justify-between gap-1">
                                                    <span className="text-xs font-semibold text-[#1F2421]">{dao.title}</span>
                                                    {renderElementTag(dao.primaryElement)}
                                                </div>
                                                <div className="mt-1 text-[11px] font-medium text-[#1E6B52]">{dao.name}</div>
                                                <div className="mt-1 text-[10px] leading-snug text-[#6A6358] line-clamp-2">{dao.passiveDesc}</div>
                                            </button>
                                        );
                                    })}
                                </div>
                                <div className="mt-2.5 rounded-xl border border-[#E6DDD0] bg-[#F4EEE2] px-3 py-2 text-xs text-[#4C453D]">
                                    <strong className="text-[#1E6B52]">{currentDaoDef.name}心法机制：</strong>
                                    {currentDaoDef.passiveDesc}
                                </div>
                            </div>

                            {/* 二、本命法宝温养 */}
                            <div className="rounded-2xl border border-[#DFD7C8] bg-[#FAF6EE] p-4 shadow-sm">
                                <div className="mb-3 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Sparkles className="h-4 w-4 text-[#B57B24]" />
                                        <span className="font-serif text-base font-semibold text-[#1F2421]">本命法宝温养</span>
                                    </div>
                                    <span className="text-xs text-[#6E675C]">战中积满 100% 蓄势即可祭出</span>
                                </div>
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                    {COMBAT_ARTIFACTS.map((art) => {
                                        const locked = realm_idx < (art.minRealmIdx ?? 0);
                                        const active = (activeArtifactId || COMBAT_ARTIFACTS[0].id) === art.id;
                                        return (
                                            <button
                                                key={art.id}
                                                disabled={locked}
                                                onClick={() => {
                                                    setArtifact(art.id);
                                                    setActionMessage({ type: 'success', text: `已将本命法宝切换为【${art.name}】。` });
                                                }}
                                                className={`rounded-xl border p-3 text-left transition-all ${
                                                    locked
                                                        ? 'cursor-not-allowed border-[#E6DFD2] bg-[#EFE9DC]/60 opacity-60'
                                                        : active
                                                            ? 'border-[#B57B24] bg-[#FCF6E8] shadow-sm'
                                                            : 'border-[#E2DACB] bg-[#F7F2E7] hover:border-[#B5A994] hover:bg-white'
                                                }`}
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-xs font-semibold text-[#1F2421]">{art.name}</span>
                                                    <div className="flex items-center gap-1.5">
                                                        {renderElementTag(art.element)}
                                                        {locked && (
                                                            <span className="rounded bg-[#E5DDD0] px-1.5 py-0.5 text-[10px] text-[#6E675C]">
                                                                筑基解锁
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="mt-1 text-[11px] leading-relaxed text-[#625B51]">{art.description}</div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* 三、已领悟神通库 */}
                            <div>
                                <div className="mb-3 flex items-center justify-between">
                                    <span className="font-serif text-base font-semibold text-[#1F2421]">
                                        已领悟神通 ({learnedSkills.length})
                                    </span>
                                    <span className="text-xs text-[#7A7267]">点击招式查看五行破罡参数与装配</span>
                                </div>
                                <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                                    {learnedSkills.map((skillId) => {
                                        const skill = SKILLS[skillId];
                                        if (!skill) return null;
                                        const selected = selectedSkill === skillId && !isSlotSelected;
                                        const equipped = equippedSkills.includes(skillId);
                                        const meta = getSkillMeta(skill.type);
                                        const Icon = meta.icon;

                                        return (
                                            <button
                                                key={skillId}
                                                onClick={() => {
                                                    setSelectedSlot(null);
                                                    setSelectedSkill(skillId);
                                                }}
                                                className={`relative rounded-2xl border p-3.5 text-left transition-all ${
                                                    selected
                                                        ? 'border-[#1E6B52] bg-[#EDF5F1] shadow-sm'
                                                        : `bg-[#FAF6EE] hover:bg-white hover:shadow-sm ${meta.border}`
                                                }`}
                                            >
                                                {equipped && (
                                                    <div className="absolute right-3 top-3 rounded-full border border-[#BBD6CA] bg-[#E8F3EE] px-2 py-0.5 text-[10px] font-medium text-[#1E6B52]">
                                                        已装配
                                                    </div>
                                                )}
                                                <div className="flex items-center gap-2.5">
                                                    <div className={`flex h-10 w-10 items-center justify-center rounded-xl border bg-white ${meta.border}`}>
                                                        <Icon className={`h-5 w-5 ${meta.color}`} />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="truncate text-sm font-semibold text-[#1F2421]">{skill.name}</div>
                                                        <div className="mt-1 flex flex-wrap items-center gap-1">
                                                            {renderElementTag(skill.element || 'METAL')}
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="mt-2.5 flex items-center justify-between font-mono text-[11px] tabular-nums text-[#6E675C]">
                                                    <span>灵珠 {skill.qiCost ?? 0}</span>
                                                    <span>破罡 {skill.breakPower ?? 1}</span>
                                                    <span>{skill.costAmount} {skill.costType}</span>
                                                </div>
                                            </button>
                                        );
                                    })}

                                    {learnedSkills.length === 0 && (
                                        <div className="col-span-full rounded-2xl border border-dashed border-[#D4CBB8] bg-[#FAF6EE] px-6 py-10 text-center">
                                            <div className="text-base font-semibold text-[#4C473F]">暂未领悟神通</div>
                                            <div className="mt-1 text-xs text-[#7A7267]">突破境界、加入宗门或历练奇遇可逐步习得功法。</div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* 右侧：招式详情与 6 槽装配 */}
                        <aside className="flex flex-col border-l border-[#DFD7C8] bg-[#F3EDE1] p-5">
                            {selectedSkillDef ? (
                                <div className="flex h-full flex-col">
                                    {(() => {
                                        const meta = getSkillMeta(selectedSkillDef.type);
                                        const Icon = meta.icon;
                                        return (
                                            <>
                                                <div className="rounded-2xl border border-[#DFD7C8] bg-[#FAF6EE] p-4 shadow-sm">
                                                    <div className={`flex h-14 w-14 items-center justify-center rounded-2xl border ${meta.border} ${meta.bg}`}>
                                                        <Icon className={`h-7 w-7 ${meta.color}`} />
                                                    </div>
                                                    <div className="mt-3 font-serif text-xl font-semibold text-[#1F2421]">
                                                        {selectedSkillDef.name}
                                                    </div>
                                                    <div className="mt-2 flex flex-wrap gap-1.5">
                                                        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.border} ${meta.bg} ${meta.color}`}>
                                                            {meta.label}
                                                        </span>
                                                        {renderElementTag(selectedSkillDef.element || 'METAL')}
                                                    </div>
                                                    <div className="mt-3 text-xs leading-6 text-[#5A5349]">
                                                        {selectedSkillDef.description}
                                                    </div>
                                                </div>

                                                <div className="mt-3 rounded-2xl border border-[#DFD7C8] bg-[#FAF6EE] p-4 shadow-sm">
                                                    <div className="mb-2.5 text-xs font-semibold text-[#1F2421]">五行破罡参数</div>
                                                    <div className="grid grid-cols-2 gap-2 font-mono tabular-nums">
                                                        <div className="rounded-xl border border-[#EAE2D3] bg-[#F5EFE3] px-3 py-2">
                                                            <div className="text-[10px] text-[#7A7267]">消耗灵珠</div>
                                                            <div className="mt-0.5 text-sm font-semibold text-[#1F2421]">{selectedSkillDef.qiCost ?? 0} 枚</div>
                                                        </div>
                                                        <div className="rounded-xl border border-[#EAE2D3] bg-[#F5EFE3] px-3 py-2">
                                                            <div className="text-[10px] text-[#7A7267]">破罡威力</div>
                                                            <div className="mt-0.5 text-sm font-semibold text-[#B57B24]">{selectedSkillDef.breakPower ?? 1} 层</div>
                                                        </div>
                                                        <div className="rounded-xl border border-[#EAE2D3] bg-[#F5EFE3] px-3 py-2">
                                                            <div className="text-[10px] text-[#7A7267]">精力/气血耗</div>
                                                            <div className="mt-0.5 text-sm font-semibold text-[#256D85]">
                                                                {selectedSkillDef.costAmount} {selectedSkillDef.costType}
                                                            </div>
                                                        </div>
                                                        <div className="rounded-xl border border-[#EAE2D3] bg-[#F5EFE3] px-3 py-2">
                                                            <div className="text-[10px] text-[#7A7267]">调息回合</div>
                                                            <div className="mt-0.5 text-sm font-semibold text-[#1F2421]">{selectedSkillDef.cooldown}</div>
                                                        </div>
                                                        {selectedSkillDef.powerMultiplier && (
                                                            <div className="rounded-xl border border-[#EAE2D3] bg-[#F5EFE3] px-3 py-2">
                                                                <div className="text-[10px] text-[#7A7267]">威力倍率</div>
                                                                <div className="mt-0.5 text-sm font-semibold text-[#B83B2A]">×{selectedSkillDef.powerMultiplier}</div>
                                                            </div>
                                                        )}
                                                        {selectedSkillDef.healMultiplier && (
                                                            <div className="rounded-xl border border-[#EAE2D3] bg-[#F5EFE3] px-3 py-2">
                                                                <div className="text-[10px] text-[#7A7267]">回春倍率</div>
                                                                <div className="mt-0.5 text-sm font-semibold text-[#1E6B52]">×{selectedSkillDef.healMultiplier}</div>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </>
                                        );
                                    })()}

                                    <div className="mt-auto pt-4">
                                        {isSlotSelected ? (
                                            <button
                                                className="w-full rounded-xl bg-[#B83B2A] px-4 py-2.5 text-xs font-semibold text-[#FAF6EE] transition-colors hover:bg-[#9D2E20]"
                                                onClick={() => handleUnequipSkill(selectedSlot)}
                                            >
                                                卸下此神通位
                                            </button>
                                        ) : (
                                            <div className="space-y-2">
                                                {!equippedSkills.includes(selectedSkillDef.id) ? (
                                                    <>
                                                        <div className="text-center text-xs text-[#6E675C]">点击数字选择 6 个神通位之一进行铭刻</div>
                                                        <div className="grid grid-cols-3 gap-2">
                                                            {[0, 1, 2, 3, 4, 5].map((slot) => (
                                                                <button
                                                                    key={slot}
                                                                    onClick={() => handleEquipSkill(selectedSkillDef.id, slot)}
                                                                    className={`rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors ${
                                                                        equippedSkills[slot]
                                                                            ? 'border border-[#D8CBB8] bg-[#FAF6EE] text-[#4C453D] hover:bg-white'
                                                                            : 'bg-[#1E6B52] text-[#FAF6EE] hover:bg-[#175541]'
                                                                    }`}
                                                                >
                                                                    槽位 {slot + 1}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </>
                                                ) : (
                                                    <button
                                                        className="w-full rounded-xl border border-[#D8CBB8] bg-[#EAE2D3] px-4 py-2.5 text-xs font-medium text-[#7A7267]"
                                                        disabled
                                                    >
                                                        该神通已在装配中
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ) : (
                                <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-[#D4CBB8] bg-[#FAF6EE] px-6 text-center">
                                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#DFD7C8] bg-[#F4EEE2]">
                                        <BookOpen className="h-6 w-6 text-[#8C8478]" />
                                    </div>
                                    <div className="mt-4 font-serif text-base font-semibold text-[#1F2421]">择一神通查看详情</div>
                                    <div className="mt-2 text-xs leading-6 text-[#6E675C]">
                                        先选定「主修道途」与「本命法宝」，再将契合五行弱点的神通铭刻进左侧 6 个神通位。
                                    </div>
                                </div>
                            )}
                        </aside>
                    </div>
                </section>
            </div>
        </div>
    );
};
