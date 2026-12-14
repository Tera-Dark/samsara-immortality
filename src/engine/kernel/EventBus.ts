import type { HexCoord } from '../../types/hexTypes';

export type DomainEvent =
    | { type: 'TIME_ADVANCED'; monthsPassed: number; daysPassed: number; age: number }
    | { type: 'ACTION_PERFORMED'; action: string; success: boolean }
    | { type: 'PLAYER_MOVED_HEX'; zhouId: string; from: HexCoord; to: HexCoord; daysCost: number }
    | { type: 'HEX_SCANNED'; zhouId: string; center: HexCoord; radius: number; discoveredCount: number }
    | { type: 'EXPEDITION_STEP'; expeditionId: string; step: number; pressure: number; retreated?: boolean }
    | { type: 'SECT_CHANGED'; sectId: string | null; action: 'JOIN' | 'LEAVE' | 'MISSION' | 'EXCHANGE' | 'PROMOTE' }
    | { type: 'ABODE_CHANGED'; level: number; action: 'UPGRADE' | 'PLANT' | 'HARVEST' | 'CLEAR' | 'RELOCATE' | 'FORMATION' }
    | { type: 'ECONOMY_CHANGED'; deltaStones: number; reason: string }
    | { type: 'COMBAT_FINISHED'; combatId: string; status: string }
    | { type: 'BREAKTHROUGH_OCCURRED'; realmIdx: number; subRealmIdx: number }
    | { type: 'WORLD_SIM_TICKED'; worldMonth: number; chronicleAdded: number }
    | { type: 'CAUSALITY_RECORDED'; tag: string; category: string };

export type DomainEventListener = (event: DomainEvent) => void;

export class DomainEventBus {
    private listeners = new Map<DomainEvent['type'] | '*', Set<DomainEventListener>>();
    private recentEvents: DomainEvent[] = [];
    private readonly maxHistory = 60;

    on(eventType: DomainEvent['type'] | '*', listener: DomainEventListener): () => void {
        if (!this.listeners.has(eventType)) {
            this.listeners.set(eventType, new Set());
        }
        this.listeners.get(eventType)!.add(listener);
        return () => this.off(eventType, listener);
    }

    off(eventType: DomainEvent['type'] | '*', listener: DomainEventListener): void {
        this.listeners.get(eventType)?.delete(listener);
    }

    emit(event: DomainEvent): void {
        this.recentEvents.push(event);
        if (this.recentEvents.length > this.maxHistory) {
            this.recentEvents.shift();
        }

        const typedSet = this.listeners.get(event.type);
        if (typedSet) {
            for (const listener of typedSet) {
                listener(event);
            }
        }

        const wildcardSet = this.listeners.get('*');
        if (wildcardSet) {
            for (const listener of wildcardSet) {
                listener(event);
            }
        }
    }

    getRecentEvents(): readonly DomainEvent[] {
        return this.recentEvents;
    }

    clearHistory(): void {
        this.recentEvents = [];
    }
}
