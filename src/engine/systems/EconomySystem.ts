import type { GameEngine } from '../GameEngine';

/**
 * 统一经济系统：
 * - 以灵石（下品灵石为基本单位）为跨系统唯一锚点，兼容旧 attributes.MONEY
 * - 支持自动按百进位换算展示（下品 / 中品 / 上品灵石）
 */
export class EconomySystem {
    static getSpiritStones(engine: GameEngine): number {
        return Math.max(0, Math.floor(engine.state.attributes.MONEY || 0));
    }

    static addSpiritStones(engine: GameEngine, amount: number, reason: string = 'REWARD'): number {
        if (!Number.isFinite(amount) || amount <= 0) {
            return this.getSpiritStones(engine);
        }
        const delta = Math.floor(amount);
        engine.state.attributes.MONEY = this.getSpiritStones(engine) + delta;
        engine.eventBus?.emit({
            type: 'ECONOMY_CHANGED',
            deltaStones: delta,
            reason,
        });
        return engine.state.attributes.MONEY;
    }

    static spendSpiritStones(engine: GameEngine, amount: number, reason: string = 'SPEND'): boolean {
        if (!Number.isFinite(amount) || amount < 0) return false;
        const cost = Math.floor(amount);
        const current = this.getSpiritStones(engine);
        if (current < cost) return false;

        engine.state.attributes.MONEY = current - cost;
        if (cost > 0) {
            engine.eventBus?.emit({
                type: 'ECONOMY_CHANGED',
                deltaStones: -cost,
                reason,
            });
        }
        return true;
    }

    static getSectContribution(engine: GameEngine): number {
        return engine.state.sectState?.contribution || 0;
    }

    /**
     * 将灵石总额格式化为易于阅读的分阶表示：
     * 1 上品 = 10000 下品，1 中品 = 100 下品
     */
    static formatSpiritStones(totalLowStones: number): string {
        const value = Math.max(0, Math.floor(totalLowStones));
        if (value < 100) {
            return `${value} 下品灵石`;
        }

        const high = Math.floor(value / 10000);
        const mid = Math.floor((value % 10000) / 100);
        const low = value % 100;

        const parts: string[] = [];
        if (high > 0) parts.push(`${high}上品`);
        if (mid > 0) parts.push(`${mid}中品`);
        if (low > 0) parts.push(`${low}下品`);

        return `${parts.join(' ')}灵石`;
    }
}
