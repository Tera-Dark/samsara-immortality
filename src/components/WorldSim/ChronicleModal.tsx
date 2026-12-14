import React, { useState } from 'react';
import {
    BookMarked,
    Compass,
    Flame,
    Globe2,
    Shield,
    Sparkles,
    Swords,
    X,
    Zap,
} from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { ELEMENT_META } from '../../data/combatBuild';
import { CultivationSystem } from '../../engine/systems/CultivationSystem';
import type { CalamityStance, WorldChronicleCategory } from '../../types/worldSimTypes';

interface ChronicleModalProps {
    onClose: () => void;
}

type ChronicleTab = 'WORLD' | 'CAUSALITY' | 'CHESS';

const CATEGORY_LABEL: Record<WorldChronicleCategory, string> = {
    NPC: '人物',
    SECT: '宗门',
    PHENOMENON: '天象',
    CALAMITY: '劫兆',
    CAUSALITY: '因果',
};

const CATEGORY_BADGE: Record<WorldChronicleCategory, string> = {
    NPC: 'border-[#BDD7E0] bg-[#EDF5F8] text-[#256D85]',
    SECT: 'border-[#C5DDD3] bg-[#EEF6F2] text-[#1E6B52]',
    PHENOMENON: 'border-[#E5CFAA] bg-[#FBF5E8] text-[#B57B24]',
    CALAMITY: 'border-[#E6C5BC] bg-[#FBF1EE] text-[#B83B2A]',
    CAUSALITY: 'border-[#D5C3E4] bg-[#F6EFFB] text-[#6D3B8E]',
};

const CAUSALITY_CATEGORY_META: Record<string, { label: string; style: string }> = {
    BOON: { label: '善缘福报', style: 'border-[#C5DDD3] bg-[#EEF6F2] text-[#1E6B52]' },
    GRUDGE: { label: '宿怨因果', style: 'border-[#E6C5BC] bg-[#FBF1EE] text-[#B83B2A]' },
    FACTION: { label: '宗门牵连', style: 'border-[#BDD7E0] bg-[#EDF5F8] text-[#256D85]' },
    EXPLORATION: { label: '秘境气机', style: 'border-[#E5CFAA] bg-[#FBF5E8] text-[#B57B24]' },
    TRIBULATION: { label: '渡劫余韵', style: 'border-[#D5C3E4] bg-[#F6EFFB] text-[#6D3B8E]' },
};

const STANCE_OPTIONS: {
    id: CalamityStance;
    title: string;
    subtitle: string;
    desc: string;
    icon: React.ElementType;
}[] = [
    {
        id: 'GUARDIAN',
        title: '护道济世',
        subtitle: '万宗同心线',
        desc: '联合名门正派与散修之力，稳固地脉并庇护凡尘，终成护世道祖。',
        icon: Shield,
    },
    {
        id: 'HEGEMON',
        title: '霸业统宗',
        subtitle: '九霄称尊线',
        desc: '以无上威压统御各方仙宗资源，强行镇压归墟劫眼，号令九州。',
        icon: Swords,
    },
    {
        id: 'TRANSCENDENT',
        title: '独断万古',
        subtitle: '破界飞升线',
        desc: '勘破劫数本源只为自身超脱，斩断因果直取飞升大道果位。',
        icon: Sparkles,
    },
];

export const ChronicleModal: React.FC<ChronicleModalProps> = ({ onClose }) => {
    const {
        gameState,
        engine,
        prepareTribulation,
        triggerTribulationNow,
        setCalamityStance,
        performCalamityAction,
    } = useGameStore();

    const [activeTab, setActiveTab] = useState<ChronicleTab>('WORLD');
    const [filterCat, setFilterCat] = useState<'ALL' | WorldChronicleCategory>('ALL');
    const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

    const world = gameState.world;
    const phenomenon = world?.activePhenomenon;
    const phenMeta = phenomenon ? (ELEMENT_META[phenomenon.elementBias] || ELEMENT_META.WOOD) : null;
    const zhouName = phenomenon && world?.hexWorld?.zhous[phenomenon.zhouId]?.name;
    const chronicle = world?.chronicle || [];
    const filteredChronicle = filterCat === 'ALL'
        ? chronicle
        : chronicle.filter((c) => c.category === filterCat);

    const causalityLedger = gameState.causalityLedger || [];
    const prep = CultivationSystem.getTribulationPrep(engine);
    const calamity = gameState.calamity || {
        phase: 1,
        progress: 12,
        stance: 'UNDECIDED' as CalamityStance,
        allianceScore: 0,
        purifiedNodes: 0,
    };

    const realmIdx = gameState.realm_idx || 0;
    const canBreakthroughReady = gameState.exp >= gameState.maxExp && realmIdx >= 2;
    const hasTribPill = gameState.inventory.some((s) => s.itemId === 'tribulation_pill' && s.count > 0);
    const guardianLevel = gameState.abode?.formations?.guardianArray || 0;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2421]/45 p-4 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="flex h-[86vh] max-h-[820px] w-full max-w-5xl flex-col overflow-hidden rounded-[26px] border border-[#D4CBB8] bg-[#F6F1E7] text-[#1F2421] shadow-[0_32px_90px_rgba(31,36,33,0.34)]"
                onClick={(e) => e.stopPropagation()}
            >
                {/* 顶栏 */}
                <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFD7C8] bg-[#FAF6EE] px-6 py-4">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C7DBD3] bg-[#E8F3EE] text-[#1E6B52]">
                            <Globe2 className="h-5 w-5" />
                        </div>
                        <div>
                            <div className="text-[11px] tracking-[0.2em] text-[#7A7267]">大千演化 · 因果推演</div>
                            <h2 className="font-serif text-xl font-semibold text-[#1F2421]">天机观象台与因果记忆簿</h2>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <div className="flex rounded-xl border border-[#DDD4C4] bg-[#F1EAE0] p-1">
                            {([
                                { id: 'WORLD', label: '天象大事记', icon: Globe2 },
                                { id: 'CAUSALITY', label: `因果记忆簿 (${causalityLedger.length})`, icon: BookMarked },
                                { id: 'CHESS', label: '渡劫与归墟棋局', icon: Compass },
                            ] as const).map((tab) => {
                                const Icon = tab.icon;
                                const active = activeTab === tab.id;
                                return (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => {
                                            setActiveTab(tab.id);
                                            setFeedback(null);
                                        }}
                                        className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                                            active
                                                ? 'bg-[#FAF6EE] text-[#1E6B52] shadow-sm'
                                                : 'text-[#625B51] hover:text-[#1F2421]'
                                        }`}
                                    >
                                        <Icon className="h-3.5 w-3.5" />
                                        {tab.label}
                                    </button>
                                );
                            })}
                        </div>

                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-full border border-[#D4CBB8] bg-white p-2 text-[#5A5349] transition-colors hover:border-[#B83B2A] hover:text-[#B83B2A]"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                </header>

                {feedback && (
                    <div
                        className={`mx-6 mt-3 rounded-xl border px-4 py-2.5 text-xs font-medium ${
                            feedback.ok
                                ? 'border-[#C2DDD2] bg-[#ECF5F0] text-[#1E6B52]'
                                : 'border-[#E5C2B8] bg-[#FBEEEA] text-[#B83B2A]'
                        }`}
                    >
                        {feedback.text}
                    </div>
                )}

                <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-6">
                    {activeTab === 'WORLD' && (
                        <div className="space-y-5">
                            {/* 当前天象卡片 */}
                            {phenomenon && (
                                <div className="rounded-2xl border border-[#DFD7C8] bg-[#FAF6EE] p-5 shadow-sm">
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div className="flex items-center gap-3">
                                            <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E5CFAA] bg-[#FBF5E8] text-[#B57B24]">
                                                <Sparkles className="h-5 w-5" />
                                            </span>
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <h3 className="font-serif text-lg font-semibold text-[#1F2421]">
                                                        当世天象：{phenomenon.name}
                                                    </h3>
                                                    {phenMeta && (
                                                        <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${phenMeta.bg} ${phenMeta.text} ${phenMeta.border}`}>
                                                            {phenMeta.label}主导
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="mt-1 text-xs text-[#625B51]">{phenomenon.description}</p>
                                            </div>
                                        </div>
                                        <div className="text-right font-mono text-xs tabular-nums">
                                            <div className="rounded-lg border border-[#C5DDD3] bg-[#EEF6F2] px-3 py-1 font-semibold text-[#1E6B52]">
                                                {phenomenon.effectLabel}
                                            </div>
                                            <div className="mt-1 text-[#7A7267]">
                                                笼罩 {zhouName || '九州'} · 剩余 {phenomenon.remainingMonths} 月
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* 大事记筛选与时间线 */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h4 className="font-serif text-base font-semibold text-[#1F2421]">九州编年大事记</h4>
                                <div className="flex flex-wrap gap-1.5">
                                    {(['ALL', 'NPC', 'SECT', 'PHENOMENON', 'CALAMITY', 'CAUSALITY'] as const).map((cat) => (
                                        <button
                                            key={cat}
                                            type="button"
                                            onClick={() => setFilterCat(cat)}
                                            className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                                                filterCat === cat
                                                    ? 'border-[#1E6B52] bg-[#1E6B52] text-[#FAF6EE]'
                                                    : 'border-[#DDD4C4] bg-[#FAF6EE] text-[#5A5349] hover:border-[#B5A994]'
                                            }`}
                                        >
                                            {cat === 'ALL' ? '全部' : CATEGORY_LABEL[cat]}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-2.5">
                                {filteredChronicle.length === 0 ? (
                                    <div className="rounded-2xl border border-dashed border-[#D4CBB8] bg-[#FAF6EE] px-6 py-10 text-center text-xs text-[#7A7267]">
                                        随着岁时流转，各大宗门攻伐、修士突破与天象更替将自动汇聚于此。
                                    </div>
                                ) : (
                                    filteredChronicle.map((item) => (
                                        <div
                                            key={item.id}
                                            className="flex items-start justify-between gap-4 rounded-xl border border-[#DFD7C8] bg-[#FAF6EE] px-4 py-3"
                                        >
                                            <div className="min-w-0">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${CATEGORY_BADGE[item.category]}`}>
                                                        {CATEGORY_LABEL[item.category]}
                                                    </span>
                                                    <span className="text-sm font-semibold text-[#1F2421]">{item.title}</span>
                                                </div>
                                                <p className="mt-1 text-xs leading-relaxed text-[#5A5349]">{item.summary}</p>
                                            </div>
                                            <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#7A7267]">
                                                {item.year}岁{item.month}月
                                            </span>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    )}

                    {activeTab === 'CAUSALITY' && (
                        <div className="space-y-4">
                            <div className="rounded-2xl border border-[#DFD7C8] bg-[#FAF6EE] p-4 text-xs leading-relaxed text-[#5A5349]">
                                凡走过必留因果。你在人际交恶、极品炼丹、越境突破与高阶妖魔讨伐中种下的因果，会在岁月中酝酿发酵，并于适当机缘下由因果导演唤起回响。
                            </div>

                            {causalityLedger.length === 0 ? (
                                <div className="rounded-2xl border border-dashed border-[#D4CBB8] bg-[#FAF6EE] px-6 py-12 text-center text-xs text-[#7A7267]">
                                    目前因果账本清净无波，待游历大千世界后再看风云牵引。
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                    {causalityLedger.map((entry) => {
                                        const meta = CAUSALITY_CATEGORY_META[entry.category] || CAUSALITY_CATEGORY_META.EXPLORATION;
                                        return (
                                            <div
                                                key={entry.id}
                                                className={`rounded-2xl border p-4 ${
                                                    entry.resolved
                                                        ? 'border-[#E2DACB] bg-[#F2ECE0]/80 opacity-80'
                                                        : 'border-[#D9CFC0] bg-[#FAF6EE] shadow-sm'
                                                }`}
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.style}`}>
                                                        {meta.label}
                                                    </span>
                                                    <span className="font-mono text-[11px] tabular-nums text-[#7A7267]">
                                                        {entry.year}岁结因 · 权重 {entry.weight}
                                                    </span>
                                                </div>
                                                <h4 className="mt-2 font-serif text-base font-semibold text-[#1F2421]">
                                                    {entry.title}
                                                </h4>
                                                <p className="mt-1 text-xs leading-relaxed text-[#5A5349]">{entry.detail}</p>
                                                <div className="mt-2.5 flex items-center justify-between text-[11px]">
                                                    <span className={entry.resolved ? 'text-[#7A7267]' : 'font-semibold text-[#1E6B52]'}>
                                                        {entry.resolved ? '已了结回响' : '因果发酵中 · 静待应验'}
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'CHESS' && (
                        <div className="space-y-6">
                            {/* 上半区：仪式化渡劫筹备 */}
                            <section className="rounded-2xl border border-[#DFD7C8] bg-[#FAF6EE] p-5 shadow-sm">
                                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE2D3] pb-3">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <Zap className="h-4 w-4 text-[#B57B24]" />
                                            <h3 className="font-serif text-lg font-semibold text-[#1F2421]">仪式化渡劫筹备</h3>
                                        </div>
                                        <p className="mt-1 text-xs text-[#625B51]">
                                            金丹及以上境界突破须历经九天雷劫。事先完备三项护道仪式，可大幅削弱雷劫攻势并开战加持护盾。
                                        </p>
                                    </div>
                                    <div className="text-right font-mono tabular-nums">
                                        <div className="text-xs text-[#7A7267]">当前抗劫底蕴</div>
                                        <div className="text-xl font-bold text-[#B57B24]">{prep.readiness}%</div>
                                    </div>
                                </div>

                                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
                                    <button
                                        type="button"
                                        disabled={prep.usedPill || realmIdx < 2 || !hasTribPill}
                                        onClick={() => {
                                            const r = prepareTribulation('PILL');
                                            setFeedback({ ok: r.success, text: r.message });
                                        }}
                                        className={`rounded-xl border p-3.5 text-left transition-all ${
                                            prep.usedPill
                                                ? 'border-[#C2DDD2] bg-[#ECF5F0]'
                                                : realmIdx >= 2 && hasTribPill
                                                    ? 'border-[#D9CFC0] bg-white hover:border-[#1E6B52]'
                                                    : 'cursor-not-allowed border-[#E4DDD0] bg-[#EFE9DC]/60 opacity-60'
                                        }`}
                                    >
                                        <div className="text-xs font-semibold text-[#1F2421]">
                                            1. 含服护心抗劫丹 {prep.usedPill ? '（已就绪）' : ''}
                                        </div>
                                        <div className="mt-1 text-[11px] text-[#625B51]">
                                            {hasTribPill ? '行囊已备好抗劫丹（底蕴 +35%）' : '需于炼丹房炼制【护心抗劫丹】'}
                                        </div>
                                    </button>

                                    <button
                                        type="button"
                                        disabled={prep.usedArray || realmIdx < 2 || guardianLevel <= 0}
                                        onClick={() => {
                                            const r = prepareTribulation('ARRAY');
                                            setFeedback({ ok: r.success, text: r.message });
                                        }}
                                        className={`rounded-xl border p-3.5 text-left transition-all ${
                                            prep.usedArray
                                                ? 'border-[#C2DDD2] bg-[#ECF5F0]'
                                                : realmIdx >= 2 && guardianLevel > 0
                                                    ? 'border-[#D9CFC0] bg-white hover:border-[#1E6B52]'
                                                    : 'cursor-not-allowed border-[#E4DDD0] bg-[#EFE9DC]/60 opacity-60'
                                        }`}
                                    >
                                        <div className="text-xs font-semibold text-[#1F2421]">
                                            2. 引动护山大阵 {prep.usedArray ? '（已共鸣）' : ''}
                                        </div>
                                        <div className="mt-1 text-[11px] text-[#625B51]">
                                            {guardianLevel > 0 ? `洞府护山阵 ${guardianLevel} 阶已立（底蕴 +35%）` : '需在洞府中修筑【护山大阵】'}
                                        </div>
                                    </button>

                                    <button
                                        type="button"
                                        disabled={prep.usedArtifact || realmIdx < 2}
                                        onClick={() => {
                                            const r = prepareTribulation('ARTIFACT');
                                            setFeedback({ ok: r.success, text: r.message });
                                        }}
                                        className={`rounded-xl border p-3.5 text-left transition-all ${
                                            prep.usedArtifact
                                                ? 'border-[#C2DDD2] bg-[#ECF5F0]'
                                                : realmIdx >= 2
                                                    ? 'border-[#D9CFC0] bg-white hover:border-[#1E6B52]'
                                                    : 'cursor-not-allowed border-[#E4DDD0] bg-[#EFE9DC]/60 opacity-60'
                                        }`}
                                    >
                                        <div className="text-xs font-semibold text-[#1F2421]">
                                            3. 真元温养本命法宝 {prep.usedArtifact ? '（已护主）' : ''}
                                        </div>
                                        <div className="mt-1 text-[11px] text-[#625B51]">
                                            耗费 30 点灵力唤醒器灵护身（底蕴 +30%）
                                        </div>
                                    </button>
                                </div>

                                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EAE2D3] bg-[#F4EEE2] px-4 py-3">
                                    <div className="text-xs text-[#5A5349]">
                                        {realmIdx < 2
                                            ? '炼气与筑基尚不需要经历天雷劫，突破金丹期后此处仪式将全面开启。'
                                            : canBreakthroughReady
                                                ? '当前境界修为已圆满，可随时主动引动九天雷劫！'
                                                : `修为进度：${gameState.exp} / ${gameState.maxExp}（圆满后可引动雷劫）`}
                                    </div>
                                    <button
                                        type="button"
                                        disabled={!canBreakthroughReady}
                                        onClick={() => {
                                            const r = triggerTribulationNow();
                                            setFeedback({ ok: r.success, text: r.message });
                                            if (r.success) onClose();
                                        }}
                                        className={`rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
                                            canBreakthroughReady
                                                ? 'bg-[#B57B24] text-[#FAF6EE] shadow-sm hover:bg-[#9D691B]'
                                                : 'cursor-not-allowed border border-[#D4CBB8] bg-[#E8E0D1] text-[#8C8478]'
                                        }`}
                                    >
                                        引动九天雷劫
                                    </button>
                                </div>
                            </section>

                            {/* 下半区：高境界天地棋局与三分支终局 */}
                            <section className="rounded-2xl border border-[#DFD7C8] bg-[#FAF6EE] p-5 shadow-sm">
                                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE2D3] pb-3">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <Flame className="h-4 w-4 text-[#B83B2A]" />
                                            <h3 className="font-serif text-lg font-semibold text-[#1F2421]">高境界天地棋局 · 归墟古劫</h3>
                                        </div>
                                        <p className="mt-1 text-xs text-[#625B51]">
                                            筑基后定下大道立场，金丹以上号令宗门、净化劫眼，元婴后可直面黑潮定鼎三分支飞升终局。
                                        </p>
                                    </div>
                                    <div className="flex gap-3 font-mono text-xs tabular-nums">
                                        <div className="rounded-lg border border-[#E6C5BC] bg-[#FBF1EE] px-3 py-1.5 text-[#B83B2A]">
                                            劫气 {calamity.progress}%
                                        </div>
                                        <div className="rounded-lg border border-[#C5DDD3] bg-[#EEF6F2] px-3 py-1.5 text-[#1E6B52]">
                                            盟势 {calamity.allianceScore} · 净眼 {calamity.purifiedNodes}
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
                                    {STANCE_OPTIONS.map((opt) => {
                                        const Icon = opt.icon;
                                        const active = calamity.stance === opt.id;
                                        return (
                                            <button
                                                key={opt.id}
                                                type="button"
                                                disabled={realmIdx < 2}
                                                onClick={() => {
                                                    const r = setCalamityStance(opt.id);
                                                    setFeedback({ ok: r.success, text: r.message });
                                                }}
                                                className={`rounded-xl border p-3.5 text-left transition-all ${
                                                    active
                                                        ? 'border-[#1E6B52] bg-[#EAF3EF] shadow-sm'
                                                        : realmIdx >= 2
                                                            ? 'border-[#DFD7C8] bg-[#F7F2E7] hover:border-[#B5A994] hover:bg-white'
                                                            : 'cursor-not-allowed border-[#E4DDD0] bg-[#EFE9DC]/60 opacity-60'
                                                }`}
                                            >
                                                <div className="flex items-center justify-between">
                                                    <span className="font-serif text-sm font-semibold text-[#1F2421]">{opt.title}</span>
                                                    <Icon className="h-4 w-4 text-[#1E6B52]" />
                                                </div>
                                                <div className="mt-0.5 text-[11px] font-medium text-[#B57B24]">{opt.subtitle}</div>
                                                <p className="mt-1.5 text-[11px] leading-relaxed text-[#625B51]">{opt.desc}</p>
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                                    <button
                                        type="button"
                                        disabled={realmIdx < 2}
                                        onClick={() => {
                                            const r = performCalamityAction('RALLY_SECTS');
                                            setFeedback({ ok: r.success, text: r.message });
                                        }}
                                        className="rounded-xl border border-[#C5DDD3] bg-[#EDF5F1] px-4 py-2.5 text-xs font-semibold text-[#1E6B52] transition-colors hover:bg-[#DFECE5] disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        传檄会盟宗门 (120 灵石)
                                    </button>
                                    <button
                                        type="button"
                                        disabled={realmIdx < 3}
                                        onClick={() => {
                                            const r = performCalamityAction('PURIFY_NODE');
                                            setFeedback({ ok: r.success, text: r.message });
                                        }}
                                        className="rounded-xl border border-[#BDD7E0] bg-[#EDF5F8] px-4 py-2.5 text-xs font-semibold text-[#256D85] transition-colors hover:bg-[#DFEEF3] disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        金丹神念净劫眼 (60 灵力)
                                    </button>
                                    <button
                                        type="button"
                                        disabled={realmIdx < 4}
                                        onClick={() => {
                                            const r = performCalamityAction('MEDITATE_ASCENSION');
                                            setFeedback({ ok: r.success, text: r.message });
                                            if (r.triggeredEnding) onClose();
                                        }}
                                        className="rounded-xl bg-[#B83B2A] px-4 py-2.5 text-xs font-semibold text-[#FAF6EE] transition-colors hover:bg-[#9D2E20] disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        元婴定鼎 · 斩劫飞升
                                    </button>
                                </div>
                            </section>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
