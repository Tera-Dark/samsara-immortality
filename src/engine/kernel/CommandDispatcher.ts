import type { GameEngine } from '../GameEngine';
import type { EventChoice, GameEvent } from '../../types';
import type { CombatEntity, CombatState } from '../../types/combat';
import type { HexCoord } from '../../types/hexTypes';
import type { WorldNPC } from '../../types/worldTypes';
import { ActionSystem, type ActionType } from '../systems/ActionSystem';
import { AchievementSystem } from '../systems/AchievementSystem';
import { HexExplorationSystem } from '../systems/HexExplorationSystem';
import { SectSystem } from '../systems/SectSystem';
import { AbodeSystem } from '../systems/AbodeSystem';
import { AlchemySystem } from '../systems/AlchemySystem';
import { TravelSystem } from '../systems/TravelSystem';

export type GameCommand =
    | { type: 'PERFORM_ACTION'; action: ActionType }
    | { type: 'MAKE_CHOICE'; choice: EventChoice }
    | { type: 'TRAVEL_LEGACY'; targetId: string }
    | { type: 'HEX_MOVE'; target: HexCoord }
    | { type: 'HEX_SCAN' }
    | { type: 'HEX_INTERACT_TILE' }
    | { type: 'SWITCH_ZHOU'; zhouId: string; coord?: HexCoord }
    | { type: 'EXPEDITION_CHOOSE'; optionId: string }
    | { type: 'EXPEDITION_RETREAT' }
    | { type: 'EXPEDITION_CLEAR' }
    | { type: 'JOIN_SECT'; sectId: string }
    | { type: 'LEAVE_SECT' }
    | { type: 'SECT_MISSION'; missionId: string }
    | { type: 'SECT_EXCHANGE'; itemId: string }
    | { type: 'ABODE_UPGRADE' }
    | { type: 'ABODE_PLANT'; plotIndex: number; seedId: string }
    | { type: 'ABODE_HARVEST'; plotIndex: number }
    | { type: 'ABODE_CLEAR'; plotIndex: number }
    | { type: 'ALCHEMY_REFINE'; recipeId: string }
    | { type: 'REST' }
    | { type: 'NPC_INTERACT'; npc: WorldNPC; interaction: 'TALK' | 'SPAR' | 'KILL' };

export interface CommandResult {
    success: boolean;
    message?: string;
    event?: GameEvent | null;
    timeMessage?: string;
    combat?: {
        enemy: Partial<CombatEntity>;
        type: CombatState['type'];
        context?: {
            victoryFlags?: string[];
            victoryHistory?: string;
            nextEnemy?: Partial<CombatEntity>;
            nextType?: CombatState['type'];
            nextVictoryFlags?: string[];
            nextVictoryHistory?: string;
        };
    };
}

export function dispatchCommand(engine: GameEngine, command: GameCommand): CommandResult {
    let result: CommandResult = { success: false };

    switch (command.type) {
        case 'PERFORM_ACTION': {
            const res = new ActionSystem(engine).perform(command.action);
            engine.eventBus?.emit({
                type: 'ACTION_PERFORMED',
                action: command.action,
                success: res.success,
            });
            result = {
                success: res.success,
                message: res.message,
                event: res.event || null,
                combat: res.combat,
            };
            break;
        }

        case 'MAKE_CHOICE': {
            engine.makeChoice(command.choice);
            result = {
                success: true,
                event: null,
                combat: command.choice.combat
                    ? {
                        enemy: command.choice.combat.enemy,
                        type: command.choice.combat.type || 'WILD',
                        context: {
                            victoryFlags: command.choice.combat.victoryFlags,
                            victoryHistory: command.choice.combat.victoryHistory,
                            nextEnemy: command.choice.combat.nextEnemy,
                            nextType: command.choice.combat.nextType,
                            nextVictoryFlags: command.choice.combat.nextVictoryFlags,
                            nextVictoryHistory: command.choice.combat.nextVictoryHistory,
                        },
                    }
                    : undefined,
            };
            break;
        }

        case 'TRAVEL_LEGACY': {
            const res = engine.travelTo(command.targetId);
            if (res.success && res.event) {
                engine.processEvent(res.event);
            }
            result = {
                success: res.success,
                message: res.message,
                event: res.event || null,
                timeMessage: res.timeMessage,
                combat: res.combat,
            };
            break;
        }

        case 'HEX_MOVE': {
            const res = HexExplorationSystem.moveToHex(engine, command.target);
            if (res.success && res.event) {
                engine.processEvent(res.event);
            }
            result = {
                success: res.success,
                message: res.message,
                event: res.event || null,
                timeMessage: res.timeMessage,
                combat: res.combat,
            };
            break;
        }

        case 'HEX_SCAN': {
            const res = HexExplorationSystem.senseScan(engine);
            result = {
                success: res.success,
                message: res.message,
                event: res.event || null,
            };
            break;
        }

        case 'HEX_INTERACT_TILE': {
            const res = HexExplorationSystem.interactCurrentTile(engine);
            result = { success: res.success, message: res.message };
            break;
        }

        case 'SWITCH_ZHOU': {
            const res = HexExplorationSystem.switchZhou(engine, command.zhouId, command.coord);
            result = { success: res.success, message: res.message };
            break;
        }

        case 'EXPEDITION_CHOOSE': {
            const res = HexExplorationSystem.chooseExpeditionOption(engine, command.optionId);
            result = { success: res.success, message: res.message };
            break;
        }

        case 'EXPEDITION_RETREAT': {
            const res = HexExplorationSystem.retreatExpedition(engine);
            result = { success: res.success, message: res.message };
            break;
        }

        case 'EXPEDITION_CLEAR': {
            HexExplorationSystem.clearExpedition(engine);
            result = { success: true };
            break;
        }

        case 'JOIN_SECT': {
            const res = SectSystem.joinSect(engine, command.sectId);
            result = { success: res.success, message: res.message };
            break;
        }

        case 'LEAVE_SECT': {
            const res = SectSystem.leaveSect(engine);
            result = { success: res.success, message: res.message };
            break;
        }

        case 'SECT_MISSION': {
            const res = SectSystem.doMission(engine, command.missionId);
            result = { success: res.success, message: res.message };
            break;
        }

        case 'SECT_EXCHANGE': {
            const res = SectSystem.exchangeItem(engine, command.itemId);
            result = { success: res.success, message: res.message };
            break;
        }

        case 'ABODE_UPGRADE': {
            const res = AbodeSystem.upgradeAbode(engine);
            result = { success: res.success, message: res.message };
            break;
        }

        case 'ABODE_PLANT': {
            const res = AbodeSystem.plantHerb(engine, command.plotIndex, command.seedId);
            result = { success: res.success, message: res.message };
            break;
        }

        case 'ABODE_HARVEST': {
            const res = AbodeSystem.harvestHerb(engine, command.plotIndex);
            result = { success: res.success, message: res.message };
            break;
        }

        case 'ABODE_CLEAR': {
            const res = AbodeSystem.clearPlot(engine, command.plotIndex);
            result = { success: res.success, message: res.message };
            break;
        }

        case 'ALCHEMY_REFINE': {
            const res = AlchemySystem.refine(engine, command.recipeId);
            result = { success: res.success, message: res.message };
            break;
        }

        case 'REST': {
            const res = TravelSystem.rest(engine);
            if (res.success && res.event) {
                engine.processEvent(res.event);
            }
            result = {
                success: res.success,
                message: res.message,
                event: res.event || null,
                timeMessage: res.timeMessage,
                combat: res.combat,
            };
            break;
        }

        case 'NPC_INTERACT': {
            const { npc, interaction } = command;
            let log = '';
            if (interaction === 'TALK') {
                npc.affinity = (npc.affinity || 0) + 5;
                engine.state.exp = Math.min(engine.state.maxExp, engine.state.exp + 8);
                if (npc.position === 'WANDERER' && !engine.state.flags.includes(`ARC_GUIDE_NPC:${npc.id}`)) {
                    engine.state.flags.push(`ARC_GUIDE_NPC:${npc.id}`);
                    log = `你与【${npc.name}】闲谈许久，对方看你顺眼，答应以后若再相逢会多指点你几句。`;
                } else {
                    log = `你与【${npc.name}】攀谈许久，眼界与见闻都增长了几分。`;
                }
            } else if (interaction === 'SPAR') {
                npc.affinity = (npc.affinity || 0) + 2;
                engine.state.exp = Math.min(engine.state.maxExp, engine.state.exp + 18);
                log = `你与【${npc.name}】互相印证所学，切磋之后都略有感悟。`;
            } else {
                npc.affinity = (npc.affinity || 0) - 50;
                log = `你悍然对【${npc.name}】出手，对方拼死突围，从此结下深仇。`;
            }

            engine.state.history.push(`${engine.getTimeStr()} ${log}`);
            const tRes = engine.advanceTime(0, { action: 'INTERACT' }, 5);
            if (tRes.event) {
                engine.processEvent(tRes.event);
            }
            result = {
                success: true,
                message: log,
                event: tRes.event || null,
                timeMessage: tRes.message,
                combat: tRes.combat,
            };
            break;
        }
    }

    if (result.success) {
        AchievementSystem.checkAll(engine);
    }

    return result;
}
