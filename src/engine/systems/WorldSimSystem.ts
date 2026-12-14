import type { GameEngine } from '../GameEngine';
import { CULTIVATION_REALMS } from '../../types';
import type { CombatElement } from '../../types/combat';
import type {
    CalamityStance,
    WorldChronicleEntry,
    WorldPhenomenon,
} from '../../types/worldSimTypes';
import { hexKey, hexNeighbors } from '../hex/HexMath';
import { generateName } from '../../utils/DataUtils';
import { CausalitySystem } from './CausalitySystem';

interface PhenomenonTemplate {
    id: string;
    name: string;
    description: string;
    elementBias: CombatElement;
    effectLabel: string;
    cultivationBonus?: number;
    alchemyBonus?: number;
    dropBonus?: number;
}

const PHENOMENON_TEMPLATES: PhenomenonTemplate[] = [
    {
        id: 'PHEN_PURPLE_EAST',
        name: '紫气东来',
        description: '大日初升时紫气横贯九天，天地灵气格外温顺易吸纳。',
        elementBias: 'WOOD',
        effectLabel: '修炼速度 +20%',
        cultivationBonus: 0.2,
    },
    {
        id: 'PHEN_BLOOD_MOON',
        name: '血月魔潮',
        description: '血月悬空，古煞翻涌，斗法杀机炽烈而丹火暴躁。',
        elementBias: 'FIRE',
        effectLabel: '火灵涌动 · 探索掉宝 +15%',
        dropBonus: 0.15,
    },
    {
        id: 'PHEN_ICE_TIDE',
        name: '玄冰灵汐',
        description: '太阴寒气漫卷九州河岳，神识澄澈，极利冰阵与护心凝神。',
        elementBias: 'WATER',
        effectLabel: '修炼速度 +12% · 丹道稳定 +8%',
        cultivationBonus: 0.12,
        alchemyBonus: 0.08,
    },
    {
        id: 'PHEN_EARTH_FURNACE',
        name: '地火喷涌',
        description: '深层地肺火脉躁动复苏，炼丹制符成丹率与火威大增。',
        elementBias: 'FIRE',
        effectLabel: '炼丹/制符成功率 +15%',
        alchemyBonus: 0.15,
    },
    {
        id: 'PHEN_SPIRIT_SPRING',
        name: '灵脉潮汐',
        description: '九州灵脉同频震荡，灵机与造化比平时丰沛许多。',
        elementBias: 'METAL',
        effectLabel: '修炼 +15% · 炼丹 +10%',
        cultivationBonus: 0.15,
        alchemyBonus: 0.1,
    },
];

const MAX_CHRONICLE_ENTRIES = 60;

export class WorldSimSystem {
    static ensureInitialized(engine: GameEngine): void {
        const world = engine.state.world;
        if (!world) return;

        if (!Array.isArray(world.chronicle)) {
            world.chronicle = [];
        }

        if (!world.activePhenomenon) {
            world.activePhenomenon = this.rollPhenomenon(engine);
        }

        if (world.lastSimMonth === undefined) {
            world.lastSimMonth = world.worldMonth || 0;
        }

        if (world.chronicle.length === 0) {
            const zhouName = world.hexWorld?.zhous[world.hexWorld.startingPosition.zhouId]?.name || '青元州';
            this.pushChronicle(engine, {
                category: 'PHENOMENON',
                title: `天象初显 · ${world.activePhenomenon.name}`,
                summary: `${zhouName}天穹异象浮现：${world.activePhenomenon.description}`,
                zhouId: world.activePhenomenon.zhouId,
            });
        }

        if (!engine.state.calamity) {
            engine.state.calamity = {
                phase: 1,
                progress: 12,
                stance: 'UNDECIDED',
                allianceScore: 0,
                purifiedNodes: 0,
            };
        }

        CausalitySystem.ensureLedger(engine);
    }

    static tick(engine: GameEngine, monthsPassed: number): void {
        if (monthsPassed <= 0 || !engine.state.world) return;
        this.ensureInitialized(engine);

        const world = engine.state.world;
        const prevSimMonth = world.lastSimMonth ?? 0;
        const currentMonth = world.worldMonth ?? 0;
        let chronicleAdded = 0;

        // 1. 天象倒计时与轮换
        if (world.activePhenomenon) {
            world.activePhenomenon.remainingMonths -= monthsPassed;
            if (world.activePhenomenon.remainingMonths <= 0) {
                const nextPhen = this.rollPhenomenon(engine);
                world.activePhenomenon = nextPhen;
                const zhouName = world.hexWorld?.zhous[nextPhen.zhouId]?.name || '九州';
                this.pushChronicle(engine, {
                    category: 'PHENOMENON',
                    title: `天象轮转 · ${nextPhen.name}`,
                    summary: `天时更替，${zhouName}迎来【${nextPhen.name}】（${nextPhen.effectLabel}）。`,
                    zhouId: nextPhen.zhouId,
                });
                chronicleAdded++;
            }
        }

        // 2. 每满 3 个月执行一次 NPC 演化（移动、寿元、突破）
        const prevQuarter = Math.floor(prevSimMonth / 3);
        const curQuarter = Math.floor(currentMonth / 3);
        if (curQuarter > prevQuarter) {
            chronicleAdded += this.simulateNpcCohort(engine, (curQuarter - prevQuarter) * 3);
        }

        // 3. 每满 6 个月执行一次宗门外交与势力演化
        const prevHalfYear = Math.floor(prevSimMonth / 6);
        const curHalfYear = Math.floor(currentMonth / 6);
        if (curHalfYear > prevHalfYear) {
            chronicleAdded += this.simulateSectDynamics(engine);
        }

        // 4. 高境界或壮年之后，归墟劫气缓慢推进
        const calamity = engine.state.calamity!;
        if ((engine.state.realm_idx || 0) >= 3 || (engine.state.age || 0) >= 40) {
            const oldPhase = calamity.phase;
            const gain = Math.max(1, Math.round(monthsPassed * 0.8));
            calamity.progress = Math.min(100, calamity.progress + gain);
            calamity.phase = calamity.progress >= 75 ? 3 : calamity.progress >= 40 ? 2 : 1;
            if (calamity.phase > oldPhase) {
                this.pushChronicle(engine, {
                    category: 'CALAMITY',
                    title: `归墟劫兆 · 第${calamity.phase}阶动荡`,
                    summary: `天地间黑潮晦气渐重，归墟裂隙在边缘州域震动（劫气 ${calamity.progress}%）。`,
                });
                chronicleAdded++;
            }
        }

        world.lastSimMonth = currentMonth;
        engine.eventBus?.emit({
            type: 'WORLD_SIM_TICKED',
            worldMonth: currentMonth,
            chronicleAdded,
        });
    }

    static getCultivationPhenomenonBonus(engine: GameEngine): number {
        return engine.state.world?.activePhenomenon?.cultivationBonus || 0;
    }

    static getAlchemyPhenomenonBonus(engine: GameEngine): number {
        return engine.state.world?.activePhenomenon?.alchemyBonus || 0;
    }

    static setCalamityStance(
        engine: GameEngine,
        stance: CalamityStance,
    ): { success: boolean; message: string } {
        this.ensureInitialized(engine);
        if ((engine.state.realm_idx || 0) < 2) {
            return { success: false, message: '需至少达到筑基期以上，方能介入九州归墟大势。' };
        }
        engine.state.calamity!.stance = stance;
        const stanceNames: Record<CalamityStance, string> = {
            UNDECIDED: '观望未定',
            GUARDIAN: '护道济世（聚万宗之力镇劫）',
            HEGEMON: '霸业统宗（以铁腕扫平群雄独擎天穹）',
            TRANSCENDENT: '独断万古（舍凡俗大势直取飞升果位）',
        };
        const msg = `你已立下大道抉择：【${stanceNames[stance]}】。`;
        this.pushChronicle(engine, {
            category: 'CALAMITY',
            title: '立道定策',
            summary: msg,
        });
        engine.state.history.push(`${engine.getTimeStr()}【天机】${msg}`);
        return { success: true, message: msg };
    }

    static performCalamityAction(
        engine: GameEngine,
        action: 'RALLY_SECTS' | 'PURIFY_NODE' | 'MEDITATE_ASCENSION',
    ): { success: boolean; message: string; triggeredEnding?: boolean } {
        this.ensureInitialized(engine);
        const calamity = engine.state.calamity!;
        const realmIdx = engine.state.realm_idx || 0;

        if (action === 'RALLY_SECTS') {
            if (realmIdx < 2) {
                return { success: false, message: '需筑基及以上境界方能号令一方宗门会盟。' };
            }
            const cost = 120;
            const money = engine.state.attributes.MONEY || 0;
            if (money < cost) {
                return { success: false, message: `会盟遣使需消耗 ${cost} 灵石（当前 ${money}）。` };
            }
            engine.spendMoney(cost);
            calamity.allianceScore = Math.min(100, calamity.allianceScore + 25);
            calamity.progress = Math.max(0, calamity.progress - 10);
            if (!engine.state.flags.includes('STORY:FINAL_SUPPORT_SCATTERED')) {
                engine.state.flags.push('STORY:FINAL_SUPPORT_SCATTERED');
            }
            if (!engine.state.flags.includes('STORY:FINAL_MUSTER')) {
                engine.state.flags.push('STORY:FINAL_MUSTER');
            }
            CausalitySystem.record(engine, {
                tag: `rally_${calamity.allianceScore}`,
                title: '九州会盟抗劫',
                detail: '你奔走调度各州修士，各大仙门暂弃前嫌共备物资。',
                category: 'FACTION',
                weight: 4,
            });
            const msg = `万宗会盟响应，盟军凝聚度提升至 ${calamity.allianceScore}%，归墟劫气回落至 ${calamity.progress}%。`;
            this.pushChronicle(engine, { category: 'CALAMITY', title: '传檄九州', summary: msg });
            engine.state.history.push(`${engine.getTimeStr()}【天机】${msg}`);
            return { success: true, message: msg };
        }

        if (action === 'PURIFY_NODE') {
            if (realmIdx < 3) {
                return { success: false, message: '净化归墟劫眼需至少【金丹期】以上神念修为。' };
            }
            const mpCost = 60;
            if ((engine.state.battleStats.MP || 0) < mpCost) {
                return { success: false, message: `灵力不足（需 ${mpCost} 灵力催动净化大阵）。` };
            }
            engine.state.battleStats.MP -= mpCost;
            calamity.purifiedNodes += 1;
            calamity.progress = Math.max(0, calamity.progress - 18);
            calamity.allianceScore = Math.min(100, calamity.allianceScore + 15);
            if (!engine.state.flags.includes('STORY:FINAL_SUPPORT_BEACON')) {
                engine.state.flags.push('STORY:FINAL_SUPPORT_BEACON');
            }
            const msg = `你以金丹以上神念拔除一处黑潮劫眼（已净 ${calamity.purifiedNodes} 处），劫气骤降至 ${calamity.progress}%。`;
            this.pushChronicle(engine, { category: 'CALAMITY', title: '神念净劫', summary: msg });
            engine.state.history.push(`${engine.getTimeStr()}【天机】${msg}`);
            return { success: true, message: msg };
        }

        // MEDITATE_ASCENSION: 终局决断
        if (realmIdx < 4) {
            return { success: false, message: '参悟归墟终局果位需达到【元婴期】及以上大能境界。' };
        }
        if (calamity.stance === 'UNDECIDED') {
            return { success: false, message: '请先选定【护道济世】【霸业统宗】或【独断万古】之一作为大道立场。' };
        }
        const totalPower = calamity.allianceScore + calamity.purifiedNodes * 20;
        if (totalPower < 55) {
            return {
                success: false,
                message: `大势筹备尚浅（当前底蕴 ${totalPower}/55，请先传檄会盟或净化劫眼）。`,
            };
        }

        const stanceFlag = `ENDING:PATH_${calamity.stance}`;
        if (!engine.state.flags.includes(stanceFlag)) engine.state.flags.push(stanceFlag);
        if (!engine.state.flags.includes('STORY:VOID_LORD_SLAIN')) engine.state.flags.push('STORY:VOID_LORD_SLAIN');

        const msg = '你引动大千阵势正面镇压归墟源流，黑潮应声崩散，天道清音降世！';
        this.pushChronicle(engine, { category: 'CALAMITY', title: '终局定鼎', summary: msg });
        engine.state.history.push(`${engine.getTimeStr()}【终局】${msg}`);
        return { success: true, message: msg, triggeredEnding: true };
    }

    private static simulateNpcCohort(engine: GameEngine, monthsPerStep: number): number {
        const npcs = engine.state.world.worldNPCs;
        if (!npcs.length) return 0;

        let added = 0;
        const hexWorld = engine.state.world.hexWorld;
        const aliveNpcs = npcs.filter((n) => n.alive !== false);
        const sampleCount = Math.min(4, aliveNpcs.length);

        for (let i = 0; i < sampleCount; i++) {
            const npc = aliveNpcs[Math.floor(Math.random() * aliveNpcs.length)];
            if (!npc) continue;

            npc.age = (npc.age || 18) + Math.max(1, Math.floor(monthsPerStep / 12));

            // 寿元耗尽坐化并产生新代弟子
            if (npc.lifespan && (npc.age || 0) >= npc.lifespan) {
                npc.alive = false;
                const realmName = CULTIVATION_REALMS[npc.realmIndex]?.name || '炼气';
                this.pushChronicle(engine, {
                    category: 'NPC',
                    title: `${npc.name}坐化`,
                    summary: `${realmName}期修士 ${npc.name} 寿元尽矣，坐化于天地间，留下一段往事。`,
                    zhouId: npc.zhouId,
                    coord: npc.hexCoord,
                });
                added++;

                const newName = generateName(Math.random() > 0.5 ? 'M' : 'F');
                npcs.push({
                    id: `npc_gen_${Date.now().toString(36)}_${i}`,
                    name: newName,
                    realmIndex: 1,
                    sectId: npc.sectId || null,
                    position: npc.sectId ? 'OUTER_DISCIPLE' : 'WANDERER',
                    zhouId: npc.zhouId,
                    hexCoord: npc.hexCoord ? { ...npc.hexCoord } : undefined,
                    personality: ['稳健'],
                    age: 16,
                    lifespan: 110,
                    alive: true,
                    affinity: 0,
                    relationships: [],
                });
                continue;
            }

            // 六角格漫游
            if (hexWorld && npc.zhouId && npc.hexCoord && hexWorld.zhous[npc.zhouId]) {
                const zhou = hexWorld.zhous[npc.zhouId];
                const validNeighbors = hexNeighbors(npc.hexCoord).filter((c) => {
                    const tile = zhou.tiles[hexKey(c.q, c.r)];
                    return tile && tile.terrain !== 'WATER';
                });
                if (validNeighbors.length > 0 && Math.random() < 0.7) {
                    npc.hexCoord = { ...validNeighbors[Math.floor(Math.random() * validNeighbors.length)] };
                }
            }

            // 境界突破
            if (npc.realmIndex < 5 && Math.random() < 0.16) {
                npc.realmIndex += 1;
                npc.combatPower = Math.round((npc.combatPower || 80) * 1.45);
                const newRealm = CULTIVATION_REALMS[npc.realmIndex]?.name || '高阶';
                if (added < 2) {
                    this.pushChronicle(engine, {
                        category: 'NPC',
                        title: `${npc.name}破境 · ${newRealm}`,
                        summary: `天际灵机微震，${npc.name}积蓄已足，顺利迈入【${newRealm}】之境。`,
                        zhouId: npc.zhouId,
                        coord: npc.hexCoord,
                    });
                    added++;
                }
            }
        }

        return added;
    }

    private static simulateSectDynamics(engine: GameEngine): number {
        const sects = engine.state.world.sects;
        if (sects.length < 2) return 0;

        const a = sects[Math.floor(Math.random() * sects.length)];
        const bCandidates = sects.filter((s) => s.id !== a.id);
        const b = bCandidates[Math.floor(Math.random() * bCandidates.length)];
        if (!a || !b) return 0;

        const sameCamp = a.alignment === b.alignment || a.alignment === 'NEUTRAL' || b.alignment === 'NEUTRAL';
        const nextType = sameCamp
            ? (Math.random() < 0.5 ? 'ALLIANCE' : 'TRADE')
            : (Math.random() < 0.6 ? 'HOSTILE' : 'WAR');

        const existingRel = a.relations.find((r) => r.targetSectId === b.id);
        if (existingRel) {
            existingRel.type = nextType;
            existingRel.favorability = sameCamp
                ? Math.min(100, existingRel.favorability + 15)
                : Math.max(-100, existingRel.favorability - 20);
        } else {
            a.relations.push({
                targetSectId: b.id,
                type: nextType,
                favorability: sameCamp ? 35 : -35,
            });
        }

        if (nextType === 'ALLIANCE' || nextType === 'TRADE') {
            a.power = Math.min(1000, (a.power || 50) + 6);
            b.power = Math.min(1000, (b.power || 50) + 6);
        } else {
            a.power = Math.max(20, (a.power || 50) - 4);
            b.power = Math.max(20, (b.power || 50) - 4);
        }

        const actionLabel =
            nextType === 'ALLIANCE'
                ? '缔结攻守盟约'
                : nextType === 'TRADE'
                    ? '开通坊市灵材互通'
                    : nextType === 'WAR'
                        ? '因古矿归属爆发宗门大战'
                        : '互生摩擦，山门戒备森严';

        this.pushChronicle(engine, {
            category: 'SECT',
            title: `${a.name} × ${b.name}`,
            summary: `${a.name}与${b.name}${actionLabel}。`,
        });

        return 1;
    }

    private static rollPhenomenon(engine: GameEngine): WorldPhenomenon {
        const tpl = PHENOMENON_TEMPLATES[Math.floor(Math.random() * PHENOMENON_TEMPLATES.length)];
        const zhouIds = Object.keys(engine.state.world.hexWorld?.zhous || {});
        const zhouId =
            zhouIds.length > 0
                ? zhouIds[Math.floor(Math.random() * zhouIds.length)]
                : (engine.state.playerHex?.zhouId || 'zhou_qingyuan');

        return {
            id: tpl.id,
            name: tpl.name,
            description: tpl.description,
            elementBias: tpl.elementBias,
            effectLabel: tpl.effectLabel,
            remainingMonths: 6 + Math.floor(Math.random() * 7), // 6~12 个月轮换一次
            zhouId,
            cultivationBonus: tpl.cultivationBonus,
            alchemyBonus: tpl.alchemyBonus,
            dropBonus: tpl.dropBonus,
        };
    }

    private static pushChronicle(
        engine: GameEngine,
        entry: Omit<WorldChronicleEntry, 'id' | 'year' | 'month'>,
    ): void {
        if (!engine.state.world) return;
        if (!Array.isArray(engine.state.world.chronicle)) {
            engine.state.world.chronicle = [];
        }
        const month = ((engine.state.months || 0) % 12) + 1;
        engine.state.world.chronicle.unshift({
            ...entry,
            id: `chr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
            year: engine.state.age || 0,
            month,
        });
        if (engine.state.world.chronicle.length > MAX_CHRONICLE_ENTRIES) {
            engine.state.world.chronicle.length = MAX_CHRONICLE_ENTRIES;
        }
    }
}
