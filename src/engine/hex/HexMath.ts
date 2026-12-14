import type { HexCoord, HexTile } from '../../types/hexTypes';

export const HEX_DIRECTIONS: readonly HexCoord[] = [
    { q: 1, r: 0 },   // 东
    { q: 1, r: -1 },  // 东北
    { q: 0, r: -1 },  // 西北
    { q: -1, r: 0 },  // 西
    { q: -1, r: 1 },  // 西南
    { q: 0, r: 1 },   // 东南
];

const SQRT3 = Math.sqrt(3);

export function hexKey(q: number, r: number): string {
    return `${q},${r}`;
}

export function parseHexKey(key: string): HexCoord {
    const [qStr, rStr] = key.split(',');
    return { q: Number(qStr), r: Number(rStr) };
}

export function offsetToAxial(col: number, row: number): HexCoord {
    const q = col - ((row - (row & 1)) >> 1);
    const r = row;
    return { q, r };
}

export function hexDistance(a: HexCoord, b: HexCoord): number {
    const dq = a.q - b.q;
    const dr = a.r - b.r;
    const ds = -a.q - a.r - (-b.q - b.r);
    return (Math.abs(dq) + Math.abs(dr) + Math.abs(ds)) / 2;
}

export function hexNeighbors(c: HexCoord): HexCoord[] {
    return HEX_DIRECTIONS.map((d) => ({ q: c.q + d.q, r: c.r + d.r }));
}

export function hexRange(center: HexCoord, radius: number): HexCoord[] {
    const results: HexCoord[] = [];
    for (let dq = -radius; dq <= radius; dq++) {
        const rMin = Math.max(-radius, -dq - radius);
        const rMax = Math.min(radius, -dq + radius);
        for (let dr = rMin; dr <= rMax; dr++) {
            results.push({ q: center.q + dq, r: center.r + dr });
        }
    }
    return results;
}

export function axialToPixel(q: number, r: number, size: number): { x: number; y: number } {
    return {
        x: size * SQRT3 * (q + r / 2),
        y: size * 1.5 * r,
    };
}

export function axialRound(qf: number, rf: number): HexCoord {
    const sf = -qf - rf;
    let rq = Math.round(qf);
    let rr = Math.round(rf);
    const rs = Math.round(sf);

    const qDiff = Math.abs(rq - qf);
    const rDiff = Math.abs(rr - rf);
    const sDiff = Math.abs(rs - sf);

    if (qDiff > rDiff && qDiff > sDiff) {
        rq = -rr - rs;
    } else if (rDiff > sDiff) {
        rr = -rq - rs;
    }

    return { q: rq, r: rr };
}

export function pixelToAxial(x: number, y: number, size: number): HexCoord {
    const q = ((SQRT3 / 3) * x - (1 / 3) * y) / size;
    const r = ((2 / 3) * y) / size;
    return axialRound(q, r);
}

/**
 * 基于移动耗时权重的 A* 寻路，返回从 start（不含）到 goal（含）的路径数组
 */
export function findHexPath(
    tiles: Record<string, HexTile>,
    start: HexCoord,
    goal: HexCoord,
    maxIterations: number = 2500,
): HexCoord[] {
    const startKey = hexKey(start.q, start.r);
    const goalKey = hexKey(goal.q, goal.r);
    if (!tiles[startKey] || !tiles[goalKey] || startKey === goalKey) {
        return [];
    }

    const openSet = new Set<string>([startKey]);
    const cameFrom = new Map<string, string>();
    const gScore = new Map<string, number>([[startKey, 0]]);
    const fScore = new Map<string, number>([[startKey, hexDistance(start, goal)]]);

    let iterations = 0;
    while (openSet.size > 0 && iterations < maxIterations) {
        iterations++;
        let currentKey = '';
        let bestF = Infinity;
        for (const key of openSet) {
            const f = fScore.get(key) ?? Infinity;
            if (f < bestF) {
                bestF = f;
                currentKey = key;
            }
        }

        if (!currentKey) break;
        if (currentKey === goalKey) {
            const path: HexCoord[] = [];
            let trace = goalKey;
            while (trace !== startKey) {
                path.push(parseHexKey(trace));
                const prev = cameFrom.get(trace);
                if (!prev) break;
                trace = prev;
            }
            path.reverse();
            return path;
        }

        openSet.delete(currentKey);
        const currentCoord = parseHexKey(currentKey);

        for (const nextCoord of hexNeighbors(currentCoord)) {
            const nextKey = hexKey(nextCoord.q, nextCoord.r);
            const nextTile = tiles[nextKey];
            if (!nextTile) continue;

            const stepCost = Math.max(1, nextTile.moveDays);
            const tentativeG = (gScore.get(currentKey) ?? Infinity) + stepCost;
            if (tentativeG < (gScore.get(nextKey) ?? Infinity)) {
                cameFrom.set(nextKey, currentKey);
                gScore.set(nextKey, tentativeG);
                fScore.set(nextKey, tentativeG + hexDistance(nextCoord, goal));
                openSet.add(nextKey);
            }
        }
    }

    return [];
}
