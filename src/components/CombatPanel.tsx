import React, { useEffect, useRef } from 'react';
import {
    Bot,
    Flame,
    Footprints,
    Shield,
    Snowflake,
    Sparkles,
    Swords,
    Wind,
    Zap,
} from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { CombatEngine } from '../engine/systems/CombatSystem';
import { DAO_PATHS, ELEMENT_META } from '../data/combatBuild';
import type { CombatElement, CombatSkill } from '../types/combat';

const COMBAT_TYPE_LABEL: Record<string, string> = {
    WILD: '荒野遭遇',
    NPC: '江湖恩怨',
    TRIBULATION: '天劫临身',
    SPARRING: '同道切磋',
};

const INTENT_STYLE: Record<string, { badge: string; box: string }> = {
    ATTACK: {
        badge: 'bg-[#F8EAE6] text-[#B83B2A] border-[#E4B8AE]',
        box: 'border-[#E6C7BE] bg-[#FCF4F1]',
    },
    HEAVY_CHARGE: {
        badge: 'bg-[#B83B2A] text-[#FAF6EE] border-[#9E2F20]',
        box: 'border-[#D98273] bg-[#FBEDE9]',
    },
    DEFEND: {
        badge: 'bg-[#E9F1F4] text-[#256D85] border-[#BBD4DE]',
        box: 'border-[#C5DCE4] bg-[#F3F8FA]',
    },
    DEBUFF: {
        badge: 'bg-[#F3EEF8] text-[#6D3B8E] border-[#D5C3E4]',
        box: 'border-[#D8C9E5] bg-[#F7F3FB]',
    },
};

const ElementBadge: React.FC<{ element?: CombatElement; compact?: boolean }> = ({ element = 'METAL', compact = false }) => {
    const meta = ELEMENT_META[element] || ELEMENT_META.METAL;
    return (
        <span className={`inline-flex items-center gap-1 rounded-full border font-medium ${meta.bg} ${meta.text} ${meta.border} ${compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'}`}>
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: meta.dot }} />
            {compact ? meta.short : meta.label}
        </span>
    );
};

export const CombatPanel: React.FC = () => {
    const {
        currentCombat,
        castCombatSkill,
        transmuteCombatQi,
        unleashCombatArtifact,
        useCombatTalisman,
        endCombatTurn,
        suppressCombatEnemy,
        runAutoCombatTurn,
        fleeCombat,
        exitCombat,
    } = useGameStore();

    const logContainerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (logContainerRef.current) {
            logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
        }
    }, [currentCombat?.logs.length]);

    if (!currentCombat) return null;

    const {
        player,
        enemy,
        turn,
        logs,
        isPlayerTurn,
        status,
        terrainElement,
        qiPool,
        maxQiPool,
        transmuteUsedThisTurn,
        talismanUsedThisTurn,
        daoPath,
        artifact,
        artifactCharge,
        enemyIntent,
        chargingHeavy,
        talismans,
        canSuppress,
        type,
    } = currentCombat;

    const daoDef = DAO_PATHS[daoPath] || DAO_PATHS.SWORD;
    const isFinished = status !== 'ACTIVE';
    const intentTheme = INTENT_STYLE[enemyIntent.type] || INTENT_STYLE.ATTACK;

    const renderSkillButton = (skill: CombatSkill) => {
        const cd = skill.currentCooldown || 0;
        const affordable = CombatEngine.canAffordSkill(currentCombat, skill);
        const disabled = !isPlayerTurn || isFinished || cd > 0 || !affordable;
        const breaksGuard = !enemy.staggered && skill.type === 'ATTACK' && CombatEngine.willBreakCounter(enemy, skill.element);
        const el = skill.element || 'METAL';
        const elMeta = ELEMENT_META[el] || ELEMENT_META.METAL;
        const qiCost = skill.qiCost ?? 0;

        return (
            <button
                key={skill.id}
                onClick={() => castCombatSkill(skill.id)}
                disabled={disabled}
                className={`group relative flex flex-col justify-between rounded-xl border p-2.5 text-left transition-all ${
                    disabled
                        ? 'cursor-not-allowed border-[#E4DDD0] bg-[#EFE9DC]/60 opacity-55'
                        : breaksGuard
                            ? 'border-[#C88D32] bg-[#FCF7EB] shadow-sm hover:-translate-y-0.5 hover:border-[#B57B24] hover:shadow-md'
                            : 'border-[#D9D0C0] bg-[#FAF6EE] hover:-translate-y-0.5 hover:border-[#1E6B52] hover:bg-white hover:shadow-sm'
                }`}
            >
                <div className="flex items-start justify-between gap-1.5">
                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                            <span className="truncate text-[13px] font-semibold text-[#1F2421]">{skill.name}</span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                            <ElementBadge element={el} compact />
                            {breaksGuard && (
                                <span className="rounded bg-[#B57B24] px-1.5 py-0.5 text-[10px] font-semibold text-[#FAF6EE]">
                                    克制破罡
                                </span>
                            )}
                        </div>
                    </div>
                    {cd > 0 && (
                        <span className="shrink-0 rounded-md border border-[#D8CBB8] bg-[#F1EAE0] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#6E675C]">
                            调息 {cd}
                        </span>
                    )}
                </div>

                <div className="mt-2 flex items-center justify-between border-t border-[#EAE2D3] pt-1.5 font-mono text-[11px] tabular-nums text-[#5A5349]">
                    <span className="flex items-center gap-1">
                        <span
                            className="inline-block h-2 w-2 rounded-full"
                            style={{ backgroundColor: qiCost > 0 ? elMeta.dot : '#A8A095' }}
                        />
                        {qiCost > 0 ? `${qiCost} 灵珠` : '无灵珠'}
                    </span>
                    <span>
                        {skill.costType === 'NONE'
                            ? '无消耗'
                            : `${skill.costAmount} ${skill.costType === 'HP' ? '气血' : '灵力'}`}
                    </span>
                </div>
            </button>
        );
    };

    const guardSegments = Math.max(1, enemy.maxGuard);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2421]/45 p-3 backdrop-blur-sm md:p-5">
            <div className="flex h-[90vh] max-h-[820px] w-full max-w-6xl flex-col overflow-hidden rounded-[26px] border border-[#D4CBB8] bg-[#F6F1E7] text-[#1F2421] shadow-[0_32px_90px_rgba(31,36,33,0.34)]">
                {/* 顶部战局栏 */}
                <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFD7C8] bg-[#FAF6EE] px-5 py-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#C7DBD3] bg-[#E8F3EE] text-[#1E6B52]">
                            <Swords className="h-4 w-4" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="font-serif text-base font-semibold tracking-wide text-[#1F2421]">
                                    {COMBAT_TYPE_LABEL[type] || '修士斗法'}
                                </span>
                                <span className="rounded-full border border-[#D8CBB8] bg-[#F3ECE0] px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums text-[#524B42]">
                                    第 {turn} 回合
                                </span>
                            </div>
                        </div>
                        <div className="ml-1 flex items-center gap-1.5 rounded-full border border-[#DFD7C8] bg-[#F6F1E7] px-2.5 py-1 text-xs text-[#4C473F]">
                            <span>地脉灵气</span>
                            <ElementBadge element={terrainElement} compact />
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {canSuppress && !isFinished && (
                            <button
                                onClick={suppressCombatEnemy}
                                disabled={!isPlayerTurn}
                                className="flex items-center gap-1.5 rounded-xl border border-[#C7A15B] bg-[#FAF0DC] px-3 py-1.5 text-xs font-semibold text-[#8A5A14] transition-colors hover:bg-[#F5E4C3] disabled:opacity-50"
                                title="高出对手大境界时可直接神念威压取胜"
                            >
                                <Zap className="h-3.5 w-3.5" />
                                神念威压
                            </button>
                        )}
                        <button
                            onClick={runAutoCombatTurn}
                            disabled={!isPlayerTurn || isFinished}
                            className="flex items-center gap-1.5 rounded-xl border border-[#C9D8D1] bg-[#EDF5F1] px-3 py-1.5 text-xs font-medium text-[#1E6B52] transition-colors hover:bg-[#DFECE5] disabled:opacity-50"
                        >
                            <Bot className="h-3.5 w-3.5" />
                            演武托管
                        </button>
                        <button
                            onClick={fleeCombat}
                            disabled={!isPlayerTurn || isFinished || type === 'TRIBULATION'}
                            className="flex items-center gap-1.5 rounded-xl border border-[#DFD7C8] bg-[#FAF6EE] px-3 py-1.5 text-xs font-medium text-[#5A5349] transition-colors hover:border-[#C5B8A5] hover:bg-[#EFE9DC] disabled:opacity-45"
                        >
                            <Footprints className="h-3.5 w-3.5" />
                            遁术撤退
                        </button>
                    </div>
                </header>

                {/* 中央对垒区 */}
                <main className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-4 lg:grid-cols-[310px_minmax(0,1fr)_330px]">
                    {/* 左侧：己方状态与本命法宝 */}
                    <section className="flex flex-col gap-3 rounded-2xl border border-[#DDD4C4] bg-[#FAF6EE] p-4 shadow-sm">
                        <div className="flex items-start justify-between gap-2 border-b border-[#EAE2D3] pb-3">
                            <div>
                                <div className="flex items-center gap-2">
                                    <h3 className="font-serif text-lg font-semibold text-[#1F2421]">{player.name}</h3>
                                    <span className="rounded-md border border-[#C8DCD4] bg-[#E8F3EE] px-2 py-0.5 text-[11px] font-medium text-[#1E6B52]">
                                        {player.levelStr}
                                    </span>
                                </div>
                                <div className="mt-1.5 flex items-center gap-2 text-xs text-[#5E574E]">
                                    <span className="font-medium text-[#1E6B52]">{daoDef.name}</span>
                                    <span className="rounded bg-[#EFE9DC] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[#4C453D]">
                                        {daoDef.stackName} {player.daoStacks}/{daoDef.maxStacks}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* 气血 / 护盾 / 灵力 */}
                        <div className="space-y-2.5">
                            <div>
                                <div className="mb-1 flex items-center justify-between text-xs">
                                    <span className="font-medium text-[#5A5349]">气血</span>
                                    <span className="font-mono font-semibold tabular-nums text-[#B83B2A]">
                                        {player.hp} / {player.maxHp}
                                        {player.shield > 0 && (
                                            <span className="ml-1.5 text-[#256D85]">(+{player.shield} 盾)</span>
                                        )}
                                    </span>
                                </div>
                                <div className="h-2.5 overflow-hidden rounded-full bg-[#EAE2D3]">
                                    <div
                                        className="h-full rounded-full bg-[#B83B2A] transition-all duration-300"
                                        style={{ width: `${Math.max(0, Math.min(100, (player.hp / Math.max(1, player.maxHp)) * 100))}%` }}
                                    />
                                </div>
                            </div>

                            <div>
                                <div className="mb-1 flex items-center justify-between text-xs">
                                    <span className="font-medium text-[#5A5349]">灵力</span>
                                    <span className="font-mono font-semibold tabular-nums text-[#256D85]">
                                        {player.mp} / {player.maxMp}
                                    </span>
                                </div>
                                <div className="h-2.5 overflow-hidden rounded-full bg-[#EAE2D3]">
                                    <div
                                        className="h-full rounded-full bg-[#256D85] transition-all duration-300"
                                        style={{ width: `${Math.max(0, Math.min(100, (player.mp / Math.max(1, player.maxMp)) * 100))}%` }}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* 己方属性简览 */}
                        <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#EAE2D3] bg-[#F5EFE3] p-2.5 text-center font-mono text-xs tabular-nums">
                            <div>
                                <div className="text-[10px] text-[#7A7267]">攻伐</div>
                                <div className="mt-0.5 font-semibold text-[#1F2421]">{player.atk}</div>
                            </div>
                            <div>
                                <div className="text-[10px] text-[#7A7267]">守御</div>
                                <div className="mt-0.5 font-semibold text-[#1F2421]">{player.def}</div>
                            </div>
                            <div>
                                <div className="text-[10px] text-[#7A7267]">护盾</div>
                                <div className="mt-0.5 font-semibold text-[#256D85]">{player.shield}</div>
                            </div>
                        </div>

                        {/* 本命法宝充能 */}
                        <div className="mt-auto rounded-xl border border-[#DFD5C3] bg-[#F4EEE1] p-3">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5">
                                    <Sparkles className="h-3.5 w-3.5 text-[#B57B24]" />
                                    <span className="text-xs font-semibold text-[#1F2421]">{artifact.name}</span>
                                </div>
                                <ElementBadge element={artifact.element} compact />
                            </div>
                            <div className="mt-1.5 text-[11px] leading-relaxed text-[#625B51]">{artifact.description}</div>
                            <div className="mt-2.5">
                                <div className="mb-1 flex items-center justify-between font-mono text-[11px] tabular-nums">
                                    <span className="text-[#6E675C]">灵宝蓄势</span>
                                    <span className={artifactCharge >= 100 ? 'font-semibold text-[#B57B24]' : 'text-[#5A5349]'}>
                                        {artifactCharge}%
                                    </span>
                                </div>
                                <div className="h-2 overflow-hidden rounded-full bg-[#E3DAC9]">
                                    <div
                                        className="h-full rounded-full bg-gradient-to-r from-[#B57B24] to-[#D99B38] transition-all duration-300"
                                        style={{ width: `${Math.min(100, artifactCharge)}%` }}
                                    />
                                </div>
                            </div>
                            <button
                                onClick={unleashCombatArtifact}
                                disabled={artifactCharge < 100 || !isPlayerTurn || isFinished}
                                className={`mt-2.5 w-full rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                                    artifactCharge >= 100 && isPlayerTurn && !isFinished
                                        ? 'bg-[#B57B24] text-[#FAF6EE] shadow-sm hover:bg-[#9D691B]'
                                        : 'cursor-not-allowed border border-[#DCD2C1] bg-[#EBE4D6] text-[#8E867A]'
                                }`}
                            >
                                {artifactCharge >= 100 ? `祭出 · ${artifact.name}` : '施法与破罡可积攒蓄势'}
                            </button>
                        </div>
                    </section>

                    {/* 中央：斗法纪要 */}
                    <section className="flex min-h-[220px] flex-col rounded-2xl border border-[#DDD4C4] bg-[#FAF6EE] p-4 shadow-sm">
                        <div className="mb-2 flex items-center justify-between border-b border-[#EAE2D3] pb-2">
                            <span className="font-serif text-sm font-semibold text-[#1F2421]">斗法纪要</span>
                            <span className="text-[11px] text-[#7A7267]">
                                {isFinished ? '胜负已分' : isPlayerTurn ? '我方筹策中 · 可连续施展多招' : '敌方运转中'}
                            </span>
                        </div>
                        <div ref={logContainerRef} className="custom-scrollbar flex-1 space-y-2 overflow-y-auto pr-1">
                            {logs.map((entry, idx) => (
                                <div
                                    key={`${entry.turn}-${idx}`}
                                    className={`rounded-xl border px-3 py-2 text-xs leading-relaxed ${
                                        entry.actorName === player.name
                                            ? 'border-[#DCE7E2] bg-[#F4F8F6]'
                                            : entry.actorName === '天地法则' || entry.actorName === '神念威压'
                                                ? 'border-[#E6D9BE] bg-[#FBF6EB]'
                                                : 'border-[#E9DCD7] bg-[#FBF4F2]'
                                    }`}
                                >
                                    <div className="mb-0.5 flex items-center justify-between text-[11px] text-[#7A7267]">
                                        <span className="font-medium text-[#3D3933]">
                                            第{entry.turn}合 · {entry.actorName} 【{entry.skillName}】
                                        </span>
                                        <span className="font-mono tabular-nums">
                                            {entry.damage > 0 && (
                                                <span className={entry.isCrit ? 'font-semibold text-[#B83B2A]' : 'text-[#8F3528]'}>
                                                    -{entry.damage}{entry.isCrit ? ' 会心!' : ''}
                                                </span>
                                            )}
                                            {entry.heal > 0 && (
                                                <span className="ml-1.5 font-semibold text-[#1E6B52]">+{entry.heal}</span>
                                            )}
                                        </span>
                                    </div>
                                    <div className="text-[#2E322F]">{entry.message}</div>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* 右侧：敌方状态、灵罡与意图明牌 */}
                    <section className="flex flex-col gap-3 rounded-2xl border border-[#DDD4C4] bg-[#FAF6EE] p-4 shadow-sm">
                        <div className="flex items-start justify-between gap-2 border-b border-[#EAE2D3] pb-3">
                            <div>
                                <div className="flex items-center gap-2">
                                    <h3 className="font-serif text-lg font-semibold text-[#1F2421]">{enemy.name}</h3>
                                    <span className="rounded-md border border-[#E5C5BC] bg-[#F9ECE8] px-2 py-0.5 text-[11px] font-medium text-[#B83B2A]">
                                        {enemy.levelStr}
                                    </span>
                                </div>
                                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-[#5E574E]">
                                    <span>弱点属性：</span>
                                    {enemy.weaknesses.map((w) => (
                                        <ElementBadge key={w} element={w} compact />
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* 敌方气血 */}
                        <div>
                            <div className="mb-1 flex items-center justify-between text-xs">
                                <span className="font-medium text-[#5A5349]">敌方气血</span>
                                <span className="font-mono font-semibold tabular-nums text-[#B83B2A]">
                                    {enemy.hp} / {enemy.maxHp}
                                    {enemy.shield > 0 && <span className="ml-1.5 text-[#256D85]">(+{enemy.shield} 盾)</span>}
                                </span>
                            </div>
                            <div className="h-2.5 overflow-hidden rounded-full bg-[#EAE2D3]">
                                <div
                                    className="h-full rounded-full bg-[#B83B2A] transition-all duration-300"
                                    style={{ width: `${Math.max(0, Math.min(100, (enemy.hp / Math.max(1, enemy.maxHp)) * 100))}%` }}
                                />
                            </div>
                        </div>

                        {/* 护体灵罡晶格 */}
                        <div className="rounded-xl border border-[#E4DDD0] bg-[#F5EFE3] p-3">
                            <div className="flex items-center justify-between text-xs">
                                <span className="flex items-center gap-1.5 font-semibold text-[#1F2421]">
                                    <Shield className="h-3.5 w-3.5 text-[#256D85]" />
                                    护体灵罡
                                </span>
                                {enemy.staggered ? (
                                    <span className="rounded bg-[#B57B24] px-2 py-0.5 text-[11px] font-semibold text-[#FAF6EE]">
                                        破罡失衡 · 受创 +50%
                                    </span>
                                ) : (
                                    <span className="font-mono text-xs font-semibold tabular-nums text-[#256D85]">
                                        {enemy.guard} / {enemy.maxGuard} 层
                                    </span>
                                )}
                            </div>
                            <div className="mt-2 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${guardSegments}, minmax(0, 1fr))` }}>
                                {Array.from({ length: guardSegments }).map((_, idx) => {
                                    const active = !enemy.staggered && idx < enemy.guard;
                                    return (
                                        <div
                                            key={idx}
                                            className={`h-2.5 rounded-full border transition-all ${
                                                active
                                                    ? 'border-[#256D85] bg-[#256D85]'
                                                    : 'border-[#D5CCB9] bg-[#EAE2D3]'
                                            }`}
                                        />
                                    );
                                })}
                            </div>
                        </div>

                        {/* 异常状态标签 */}
                        {(enemy.burnPoisonStacks > 0 || enemy.frostStacks > 0) && (
                            <div className="flex flex-wrap gap-1.5">
                                {enemy.burnPoisonStacks > 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-[#E5B8AC] bg-[#FBECE8] px-2.5 py-0.5 text-[11px] font-medium text-[#B83B2A]">
                                        <Flame className="h-3 w-3" />
                                        灼毒 ×{enemy.burnPoisonStacks}
                                    </span>
                                )}
                                {enemy.frostStacks > 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-[#BCD6E0] bg-[#EDF5F8] px-2.5 py-0.5 text-[11px] font-medium text-[#256D85]">
                                        <Snowflake className="h-3 w-3" />
                                        寒煞 ×{enemy.frostStacks}
                                    </span>
                                )}
                            </div>
                        )}

                        {/* 敌方意图明牌 */}
                        <div className={`mt-auto rounded-xl border p-3 ${intentTheme.box}`}>
                            <div className="flex items-center justify-between gap-2">
                                <span className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${intentTheme.badge}`}>
                                    下回合意图 · {enemyIntent.label}
                                </span>
                                {chargingHeavy && (
                                    <span className="text-[11px] font-semibold text-[#B83B2A]">破罡可打断蓄力!</span>
                                )}
                            </div>
                            <div className="mt-2 text-xs leading-relaxed text-[#3D3933]">{enemyIntent.description}</div>
                            <div className="mt-2 flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums text-[#5A5349]">
                                {enemyIntent.estimatedDamage !== undefined && (
                                    <span>预计伤害：<strong className="text-[#B83B2A]">{enemyIntent.estimatedDamage}</strong></span>
                                )}
                                {enemyIntent.shieldGain !== undefined && (
                                    <span>预计护盾：<strong className="text-[#256D85]">+{enemyIntent.shieldGain}</strong></span>
                                )}
                            </div>
                        </div>
                    </section>
                </main>

                {/* 底部：五行灵气池与招式指令区 */}
                <footer className="border-t border-[#DFD7C8] bg-[#FAF6EE] px-5 py-3.5">
                    {isFinished ? (
                        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D8CCB8] bg-[#F5EFE3] px-5 py-3.5">
                            <div>
                                <div className="font-serif text-lg font-semibold text-[#1F2421]">
                                    {status === 'VICTORY' && '此战大胜，道心愈坚'}
                                    {status === 'DEFEAT' && '气血枯竭，暂避锋芒'}
                                    {status === 'FLED' && '身法飘逸，已脱离战阵'}
                                </div>
                                <div className="mt-0.5 text-xs text-[#625B51]">
                                    {status === 'VICTORY'
                                        ? '战利品与修行感悟已结算至行囊。'
                                        : '点击下方按钮返回大千世界继续修行。'}
                                </div>
                            </div>
                            <button
                                onClick={exitCombat}
                                className="rounded-xl bg-[#1E6B52] px-6 py-2.5 text-sm font-semibold text-[#FAF6EE] shadow-sm transition-colors hover:bg-[#175541]"
                            >
                                收剑归鞘 · 返回大地图
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {/* 五行灵气池条 */}
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6DDD0] bg-[#F4EEE2] px-3.5 py-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-semibold text-[#4A443C]">五行灵韵 ({qiPool.length}/{maxQiPool})</span>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        {qiPool.length === 0 ? (
                                            <span className="text-xs text-[#8C8478]">本回合灵珠已耗尽，可结束回合回气</span>
                                        ) : (
                                            qiPool.map((el, idx) => {
                                                const meta = ELEMENT_META[el] || ELEMENT_META.OMNI;
                                                return (
                                                    <span
                                                        key={`${el}-${idx}`}
                                                        className={`inline-flex h-6 items-center gap-1 rounded-full border px-2 text-[11px] font-semibold ${meta.bg} ${meta.text} ${meta.border}`}
                                                    >
                                                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: meta.dot }} />
                                                        {meta.short}
                                                    </span>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>
                                <button
                                    onClick={transmuteCombatQi}
                                    disabled={!isPlayerTurn || transmuteUsedThisTurn || qiPool.length < 2}
                                    className="flex items-center gap-1 rounded-lg border border-[#C7BBE0] bg-[#F5F0FA] px-2.5 py-1 text-[11px] font-medium text-[#5D337A] transition-colors hover:bg-[#EAE0F5] disabled:cursor-not-allowed disabled:opacity-45"
                                    title="每回合限一次，消耗 2 枚灵珠化为 1 枚万能混元灵珠"
                                >
                                    <Wind className="h-3 w-3" />
                                    {transmuteUsedThisTurn ? '本回合已化气' : '调息化气 (2→1 混元)'}
                                </button>
                            </div>

                            {/* 招式按钮 + 符箓 + 结束回合 */}
                            <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_220px]">
                                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                                    {player.skills.slice(0, 6).map(renderSkillButton)}
                                </div>

                                <div className="flex flex-col justify-between gap-2 rounded-xl border border-[#E6DDD0] bg-[#F4EEE2] p-2.5">
                                    <div className="flex flex-wrap gap-1.5">
                                        {talismans.length === 0 ? (
                                            <span className="text-[11px] text-[#8C8478]">行囊暂无战斗符箓/丹药</span>
                                        ) : (
                                            talismans.map((t) => (
                                                <button
                                                    key={t.itemId}
                                                    onClick={() => useCombatTalisman(t.itemId)}
                                                    disabled={!isPlayerTurn || talismanUsedThisTurn || t.count <= 0}
                                                    title={t.description}
                                                    className="rounded-lg border border-[#D4C7B2] bg-[#FAF6EE] px-2 py-1 text-[11px] font-medium text-[#3D3933] transition-colors hover:border-[#B57B24] hover:bg-white disabled:cursor-not-allowed disabled:opacity-45"
                                                >
                                                    {t.name} ×{t.count}
                                                </button>
                                            ))
                                        )}
                                    </div>
                                    <button
                                        onClick={endCombatTurn}
                                        disabled={!isPlayerTurn}
                                        className="w-full rounded-xl bg-[#1E6B52] px-4 py-2.5 text-sm font-semibold text-[#FAF6EE] shadow-sm transition-colors hover:bg-[#175541] disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        结束回合 · 敌方行动
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </footer>
            </div>
        </div>
    );
};
