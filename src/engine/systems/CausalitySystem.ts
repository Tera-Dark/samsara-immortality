import type { GameEngine } from '../GameEngine';
import type { GameEvent } from '../../types';
import type { CausalityCategory, CausalityEntry } from '../../types/worldSimTypes';

const MAX_CAUSALITY_ENTRIES = 40;

export class CausalitySystem {
    static ensureLedger(engine: GameEngine): CausalityEntry[] {
        if (!Array.isArray(engine.state.causalityLedger)) {
            engine.state.causalityLedger = [];
        }
        return engine.state.causalityLedger;
    }

    static record(
        engine: GameEngine,
        entry: Omit<CausalityEntry, 'id' | 'year'>,
    ): CausalityEntry {
        const ledger = this.ensureLedger(engine);
        const existing = ledger.find((item) => item.tag === entry.tag && !item.resolved);
        if (existing) {
            existing.weight = Math.min(10, existing.weight + entry.weight);
            existing.detail = entry.detail;
            return existing;
        }

        const created: CausalityEntry = {
            ...entry,
            id: `caus_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
            year: engine.state.age || 0,
            resolved: entry.resolved ?? false,
        };

        ledger.unshift(created);
        if (ledger.length > MAX_CAUSALITY_ENTRIES) {
            ledger.length = MAX_CAUSALITY_ENTRIES;
        }

        if (Array.isArray(engine.state.world?.chronicle)) {
            const month = ((engine.state.months || 0) % 12) + 1;
            engine.state.world.chronicle.unshift({
                id: `chr_${created.id}`,
                year: created.year,
                month,
                category: 'CAUSALITY',
                title: `因果落定 · ${created.title}`,
                summary: created.detail,
            });
            if (engine.state.world.chronicle.length > 60) {
                engine.state.world.chronicle.length = 60;
            }
        }

        engine.eventBus?.emit({
            type: 'CAUSALITY_RECORDED',
            tag: created.tag,
            category: created.category,
        });

        return created;
    }

    static evaluateDirectorEvent(
        engine: GameEngine,
        context?: { action?: string },
    ): GameEvent | null {
        const ledger = this.ensureLedger(engine);
        if (ledger.length === 0 || (engine.state.age || 0) < 3) return null;

        // 防止日常杂务频繁抢占主线体验：在探索、历练或休息推进时触发更自然
        if (context?.action === 'GROW') return null;

        const ready = ledger.filter(
            (entry) => !entry.resolved && (engine.state.age || 0) >= entry.year + 1,
        );
        if (ready.length === 0) return null;

        // 按权重排序挑选最先发酵成熟的一条因果
        const picked = [...ready].sort((a, b) => b.weight - a.weight)[0];
        if (!picked) return null;

        // 若权重较低，保持适度自然涌现节奏
        const triggerChance = picked.weight >= 4 ? 0.85 : 0.45;
        if (context?.action !== 'FORCE_DIRECTOR' && Math.random() > triggerChance) {
            return null;
        }

        picked.resolved = true;
        return this.buildCallbackEvent(engine, picked);
    }

    private static buildCallbackEvent(engine: GameEngine, entry: CausalityEntry): GameEvent {
        const realmIdx = engine.state.realm_idx || 0;
        const scale = Math.max(1, realmIdx + 1);
        const categoryEventMap: Record<CausalityCategory, () => GameEvent> = {
            GRUDGE: () => ({
                id: `director_${entry.id}`,
                title: '因果回响 · 旧怨寻仇',
                eventType: 'CRISIS',
                content: `多年前「${entry.title}」种下的恶因今日终于寻上门来。${entry.detail} 对方门中强者冷冷截住你的去路：“因果循环，今天该有个了断了。”`,
                choices: [
                    {
                        text: '拔剑迎战，以实力斩断旧怨',
                        combat: {
                            enemy: {
                                id: 'causality_avenger',
                                name: '宿怨寻仇修士',
                                levelStr: `第${Math.max(1, realmIdx)}阶修士`,
                                maxHp: 180 * scale,
                                hp: 180 * scale,
                                atk: 16 * scale,
                                def: 8 * scale,
                                spd: 12 + realmIdx * 2,
                                maxGuard: 2 + Math.min(2, Math.floor(realmIdx / 2)),
                                weaknesses: ['METAL', 'FIRE'],
                            },
                            type: 'NPC',
                            victoryHistory: `你在因果之战中击败来敌，彻底了结了「${entry.title}」这段恩怨。`,
                        },
                    },
                    {
                        text: `奉上 ${35 * scale} 枚灵石破财消灾`,
                        effect: {
                            MONEY: -Math.min(engine.state.attributes.MONEY || 0, 35 * scale),
                            MOOD: -5,
                            history: `你权衡利弊后拿出灵石化解了「${entry.title}」引发的纷争，恩怨暂歇。`,
                        },
                    },
                    {
                        text: '释放神念威压与高超话术喝退来敌（需神识/魅力）',
                        effect: {
                            REP: 10,
                            history: '你不战而屈人之兵，对方忌惮你的底蕴只得退去。',
                        },
                    },
                ],
            }),
            BOON: () => ({
                id: `director_${entry.id}`,
                title: '因果回响 · 善缘报恩',
                eventType: 'OPPORTUNITY',
                content: `天道流转，昔日「${entry.title}」结下的善缘化作今日福报。${entry.detail} 对方辗转寻得你的行踪，特携一份厚礼前来拜会。`,
                choices: [
                    {
                        text: '欣然收下灵石与疗伤灵药',
                        effect: {
                            MONEY: 60 * scale,
                            items: ['healing_pill_small', 'spirit_herb'],
                            MOOD: 10,
                            history: `故人酬谢，你因「${entry.title}」收获了一笔灵石与灵草。`,
                        },
                    },
                    {
                        text: '与其秉烛论道，互印修行感悟',
                        effect: {
                            EXP: 45 * scale,
                            INT: 2,
                            MND: 2,
                            history: '一番深谈令你对大道运转多了几分体悟，修为大进。',
                        },
                    },
                ],
            }),
            FACTION: () => ({
                id: `director_${entry.id}`,
                title: '因果回响 · 宗门气象牵引',
                eventType: 'OPPORTUNITY',
                content: `你过往的「${entry.title}」已在各方势力间传开。${entry.detail} 传功长老特派执事捎来信物与奖赏。`,
                choices: [
                    {
                        text: '承接嘉奖与赏赐灵石',
                        effect: {
                            MONEY: 50 * scale,
                            REP: 15,
                            history: `因「${entry.title}」声望日隆，受一方势力厚赠。`,
                        },
                    },
                    {
                        text: '换取战备护身符箓以备不测',
                        effect: {
                            items: ['talisman_armor', 'talisman_speed'],
                            history: '你将这份人情换成了实打实的护身与破罡战符。',
                        },
                    },
                ],
            }),
            EXPLORATION: () => ({
                id: `director_${entry.id}`,
                title: '因果回响 · 秘境残卷共鸣',
                eventType: 'OPPORTUNITY',
                content: `昔年「${entry.title}」时留下的气机忽然与天地灵脉产生共鸣！${entry.detail}`,
                choices: [
                    {
                        text: '顺应感应采撷蕴灵奇物',
                        effect: {
                            items: ['century_ginseng', 'spirit_herb'],
                            EXP: 30 * scale,
                            history: '你顺着冥冥中的线索寻得了遗落的灵植与古修心得。',
                        },
                    },
                    {
                        text: '静心推演残留剑意与阵纹',
                        effect: {
                            MND: 3,
                            POT: 1,
                            history: '残留法则让你识海一清，神识与根骨略有精进。',
                        },
                    },
                ],
            }),
            TRIBULATION: () => ({
                id: `director_${entry.id}`,
                title: '因果回响 · 劫云余韵',
                eventType: 'OPPORTUNITY',
                content: `上次「${entry.title}」的渡劫经历仍在道基深处回荡，今天地灵气忽然如潮涌来。${entry.detail}`,
                choices: [
                    {
                        text: '吐纳天地灵气锤炼道基',
                        effect: {
                            EXP: 80 * scale,
                            WIL: 2,
                            history: '你借劫云余韵打磨己身，道心愈发通透。',
                        },
                    },
                ],
            }),
        };

        return categoryEventMap[entry.category]();
    }
}
