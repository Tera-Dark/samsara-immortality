import type { GameEngine } from '../GameEngine';
import type { CombatBuff, CombatState } from '../../types/combat';

interface BattleSupportRule {
    flag: string;
    enemyIds: string[];
    buff?: CombatBuff;
    shieldBonus?: number;
    healBonus?: number;
    message: string;
}

const FINAL_BATTLE_SUPPORT_RULES: BattleSupportRule[] = [
    {
        flag: 'STORY:FINAL_SUPPORT_SCOUTS',
        enemyIds: ['story_void_lord_true'],
        buff: {
            id: 'final_phase_scouts',
            name: '斥候回线',
            description: '斥候回传的险地图录让你更早预判来势。',
            duration: 3,
            type: 'BUFF',
            effect: { statMultiplier: { SPD: 1.1, DEF: 1.08 } },
        },
        message: '斥候一路送回的险地图录让你在古主真身前总能快上半步。',
    },
    {
        flag: 'STORY:FINAL_SUPPORT_BEACON',
        enemyIds: ['story_void_lord_true'],
        shieldBonus: 120,
        message: '裂口烽灯与预警阵替你提前分担了一轮归墟恶意。',
    },
    {
        flag: 'STORY:FINAL_SUPPORT_WAR_FORGE',
        enemyIds: ['story_void_lord_true'],
        buff: {
            id: 'final_phase_war_forge',
            name: '战备齐整',
            description: '大战前赶制的法器与符箓在这一刻终于全部派上了用场。',
            duration: 4,
            type: 'BUFF',
            effect: { statMultiplier: { ATK: 1.12, DEF: 1.12 } },
        },
        message: '战前炉火里赶制出的器符真正接上了你的最后一战。',
    },
    {
        flag: 'STORY:FINAL_SUPPORT_RESOLVE',
        enemyIds: ['story_void_lord_true'],
        healBonus: 60,
        message: '大战前夜沉淀下来的道心让你稳住了最后一口气机，额外恢复 60 点生命。',
    },
];

export class BattleSupportSystem {
    static applyFlagBasedSupport(combatState: CombatState, engine: GameEngine): void {
        const enemyId = combatState.enemy.id;
        if (!enemyId) return;

        for (const rule of FINAL_BATTLE_SUPPORT_RULES) {
            if (!rule.enemyIds.includes(enemyId)) continue;
            if (!engine.state.flags.includes(rule.flag)) continue;

            if (rule.buff) {
                combatState.player.buffs.push({ ...rule.buff });
            }
            if (rule.shieldBonus) {
                combatState.player.shield += rule.shieldBonus;
            }
            if (rule.healBonus) {
                combatState.player.hp = Math.min(combatState.player.maxHp, combatState.player.hp + rule.healBonus);
            }

            combatState.logs.push({
                turn: combatState.turn,
                actorName: '系统',
                targetName: combatState.player.name,
                skillName: '终局援势',
                damage: 0,
                isCrit: false,
                heal: rule.healBonus || 0,
                message: rule.message,
            });
            engine.state.history.push(`${engine.getTimeStr()} ${rule.message}`);
        }
    }
}
