import type { CombatElement } from './combat';
import type { HexCoord } from './hexTypes';

export type WorldChronicleCategory = 'NPC' | 'SECT' | 'PHENOMENON' | 'CALAMITY' | 'CAUSALITY';

export interface WorldChronicleEntry {
    id: string;
    year: number;
    month: number;
    category: WorldChronicleCategory;
    title: string;
    summary: string;
    zhouId?: string;
    coord?: HexCoord;
}

export interface WorldPhenomenon {
    id: string;
    name: string;
    description: string;
    elementBias: CombatElement;
    effectLabel: string;
    remainingMonths: number;
    zhouId: string;
    coord?: HexCoord;
    cultivationBonus?: number;
    alchemyBonus?: number;
    dropBonus?: number;
}

export type CausalityCategory = 'BOON' | 'GRUDGE' | 'FACTION' | 'EXPLORATION' | 'TRIBULATION';

export interface CausalityEntry {
    id: string;
    tag: string;
    title: string;
    detail: string;
    category: CausalityCategory;
    targetNpcId?: string;
    targetSectId?: string;
    year: number;
    resolved?: boolean;
    weight: number;
}

export interface TribulationPrepState {
    targetRealmIdx: number;
    readiness: number; // 0 ~ 100
    usedPill: boolean;
    usedArray: boolean;
    usedArtifact: boolean;
    completedRituals: string[];
}

export type CalamityStance = 'UNDECIDED' | 'GUARDIAN' | 'HEGEMON' | 'TRANSCENDENT';

export interface CalamityState {
    phase: number;
    progress: number; // 0 ~ 100
    stance: CalamityStance;
    allianceScore: number;
    purifiedNodes: number;
    lastActionMonth?: number;
}
