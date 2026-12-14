import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Compass, Crosshair, Minus, Plus, Sparkles, Users } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { axialToPixel, findHexPath, hexDistance, hexKey, pixelToAxial } from '../../engine/hex/HexMath';
import type { HexCoord, HexTerrain, HexTile, ZhouMap } from '../../types/hexTypes';
import type { WorldNPC } from '../../types/worldTypes';
import { REALMS } from '../../types';

interface HexMapCanvasProps {
    viewZhouId?: string;
    onOpenNPCModal?: () => void;
    onOpenLocationModal?: () => void;
    compactOverlay?: boolean;
}

const HEX_SIZE = 34;

const TERRAIN_PALETTE: Record<HexTerrain, { fill: string; stroke: string; label: string }> = {
    PLAINS: { fill: '#DCE5D3', stroke: '#B6C5AB', label: '沃野' },
    FOREST: { fill: '#B5CCB6', stroke: '#8AA98D', label: '灵林' },
    MOUNTAIN: { fill: '#C8C6BC', stroke: '#9D9C90', label: '群峰' },
    WATER: { fill: '#B4D1DB', stroke: '#84AABA', label: '渊泽' },
    SWAMP: { fill: '#AEBDB0', stroke: '#829585', label: '幽沼' },
    SNOW: { fill: '#E8EFF2', stroke: '#B8C8D0', label: '雪原' },
    VOLCANO: { fill: '#DFBEB0', stroke: '#B58977', label: '火域' },
    DESERT: { fill: '#E4D5B5', stroke: '#BFAC86', label: '沙海' },
    CITY: { fill: '#ECDAB5', stroke: '#C49A52', label: '城邑' },
    SECT: { fill: '#CFE0DC', stroke: '#4A8577', label: '仙宗' },
};

const ELEMENT_LABEL: Record<string, string> = {
    METAL: '金灵',
    WOOD: '木灵',
    WATER: '水灵',
    FIRE: '火灵',
    EARTH: '土灵',
};

function drawHexPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 180) * (60 * i - 30);
        const px = cx + radius * Math.cos(angle);
        const py = cy + radius * Math.sin(angle);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
    }
    ctx.closePath();
}

function drawTerrainArt(ctx: CanvasRenderingContext2D, cx: number, cy: number, tile: HexTile) {
    ctx.save();
    if (tile.terrain === 'MOUNTAIN') {
        ctx.strokeStyle = 'rgba(72, 74, 68, 0.42)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx - 11, cy + 7);
        ctx.lineTo(cx - 3, cy - 8);
        ctx.lineTo(cx + 4, cy + 7);
        ctx.moveTo(cx + 1, cy + 7);
        ctx.lineTo(cx + 7, cy - 4);
        ctx.lineTo(cx + 13, cy + 7);
        ctx.stroke();
    } else if (tile.terrain === 'FOREST') {
        ctx.fillStyle = 'rgba(42, 92, 67, 0.32)';
        ctx.beginPath();
        ctx.moveTo(cx - 5, cy - 8);
        ctx.lineTo(cx - 11, cy + 5);
        ctx.lineTo(cx + 1, cy + 5);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx + 6, cy - 6);
        ctx.lineTo(cx + 1, cy + 6);
        ctx.lineTo(cx + 11, cy + 6);
        ctx.closePath();
        ctx.fill();
    } else if (tile.terrain === 'WATER') {
        ctx.strokeStyle = 'rgba(42, 102, 128, 0.4)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx - 9, cy - 2);
        ctx.quadraticCurveTo(cx - 4, cy - 5, cx, cy - 2);
        ctx.quadraticCurveTo(cx + 4, cy + 1, cx + 9, cy - 2);
        ctx.moveTo(cx - 7, cy + 4);
        ctx.quadraticCurveTo(cx - 2, cy + 1, cx + 2, cy + 4);
        ctx.quadraticCurveTo(cx + 6, cy + 7, cx + 9, cy + 4);
        ctx.stroke();
    } else if (tile.terrain === 'VOLCANO') {
        ctx.fillStyle = 'rgba(184, 59, 42, 0.35)';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 9);
        ctx.lineTo(cx - 9, cy + 7);
        ctx.lineTo(cx + 9, cy + 7);
        ctx.closePath();
        ctx.fill();
    }
    ctx.restore();
}

export const HexMapCanvas: React.FC<HexMapCanvasProps> = ({
    viewZhouId,
    onOpenNPCModal,
    onOpenLocationModal,
    compactOverlay = false,
}) => {
    const { gameState, lastScanPulse, moveHex, scanHex, interactCurrentHex } = useGameStore();
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const hexWorld = gameState.world?.hexWorld;
    const playerHex = gameState.playerHex || hexWorld?.startingPosition;
    const activeZhouId = viewZhouId || playerHex?.zhouId || hexWorld?.zhouOrder[0] || '';
    const activeZhou: ZhouMap | undefined = hexWorld?.zhous[activeZhouId];
    const isPlayerInThisZhou = Boolean(playerHex && playerHex.zhouId === activeZhouId);

    const [camera, setCamera] = useState<{ x: number; y: number; zoom: number }>({ x: 0, y: 0, zoom: 1.05 });
    const [hoveredCoord, setHoveredCoord] = useState<HexCoord | null>(null);
    const [actionBanner, setActionBanner] = useState<string | null>(null);
    const dragRef = useRef<{ dragging: boolean; startX: number; startY: number; origX: number; origY: number; moved: boolean }>({
        dragging: false,
        startX: 0,
        startY: 0,
        origX: 0,
        origY: 0,
        moved: false,
    });

    // 自动定位到玩家所在格（切换大州或首次加载时）
    useEffect(() => {
        if (!activeZhou) return;
        const focusCoord = isPlayerInThisZhou && playerHex ? playerHex : activeZhou.centerCoord;
        const px = axialToPixel(focusCoord.q, focusCoord.r, HEX_SIZE);
        setCamera((prev) => ({ ...prev, x: -px.x, y: -px.y }));
    }, [activeZhouId, activeZhou, isPlayerInThisZhou]);

    // 计算悬停寻路预览
    const previewPath = useMemo(() => {
        if (!activeZhou || !isPlayerInThisZhou || !playerHex || !hoveredCoord) return [];
        if (hoveredCoord.q === playerHex.q && hoveredCoord.r === playerHex.r) return [];
        const targetTile = activeZhou.tiles[hexKey(hoveredCoord.q, hoveredCoord.r)];
        if (!targetTile || targetTile.fogState === 'UNSEEN') return [];
        return findHexPath(activeZhou.tiles, playerHex, hoveredCoord);
    }, [activeZhou, isPlayerInThisZhou, playerHex, hoveredCoord]);

    const previewDays = useMemo(() => {
        if (!activeZhou || previewPath.length === 0) return 0;
        const moveSpeed = Math.max(15, gameState.battleStats?.MOVE_SPEED || 20);
        const speedFactor = 20 / moveSpeed;
        return previewPath.reduce((sum, c) => {
            const t = activeZhou.tiles[hexKey(c.q, c.r)];
            return sum + (t ? Math.max(1, Math.round(t.moveDays * speedFactor)) : 1);
        }, 0);
    }, [activeZhou, previewPath, gameState.battleStats?.MOVE_SPEED]);

    // 视野内存活 NPC
    const visibleNPCs: WorldNPC[] = useMemo(() => {
        if (!activeZhou || !gameState.world?.worldNPCs) return [];
        return gameState.world.worldNPCs.filter((npc) => {
            if (npc.alive === false || npc.zhouId !== activeZhou.id || !npc.hexCoord) return false;
            const tile = activeZhou.tiles[hexKey(npc.hexCoord.q, npc.hexCoord.r)];
            return tile && tile.fogState === 'VISIBLE';
        });
    }, [activeZhou, gameState.world?.worldNPCs]);

    const currentTile = useMemo(() => {
        if (!activeZhou || !isPlayerInThisZhou || !playerHex) return null;
        return activeZhou.tiles[hexKey(playerHex.q, playerHex.r)] || null;
    }, [activeZhou, isPlayerInThisZhou, playerHex]);

    const sameHexNPCs = useMemo(() => {
        if (!playerHex || !isPlayerInThisZhou) return [];
        return (gameState.world?.worldNPCs || []).filter(
            (n) =>
                n.alive !== false
                && n.zhouId === playerHex.zhouId
                && n.hexCoord
                && hexDistance(n.hexCoord, playerHex) === 0,
        );
    }, [gameState.world?.worldNPCs, playerHex, isPlayerInThisZhou]);

    // Canvas 渲染与神识涟漪动画循环
    useEffect(() => {
        const canvas = canvasRef.current;
        const container = containerRef.current;
        if (!canvas || !container || !activeZhou) return;

        let rafId = 0;

        const renderFrame = () => {
            const rect = container.getBoundingClientRect();
            const dpr = window.devicePixelRatio || 1;
            const width = Math.max(1, Math.floor(rect.width));
            const height = Math.max(1, Math.floor(rect.height));

            if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
                canvas.width = width * dpr;
                canvas.height = height * dpr;
            }

            const ctx = canvas.getContext('2d');
            if (!ctx) return;

            ctx.save();
            ctx.scale(dpr, dpr);

            // 1. 素绢青岚背景
            const bgGrad = ctx.createRadialGradient(width * 0.5, height * 0.45, 40, width * 0.5, height * 0.5, Math.max(width, height) * 0.7);
            bgGrad.addColorStop(0, '#F5F1E6');
            bgGrad.addColorStop(1, '#E3E6DC');
            ctx.fillStyle = bgGrad;
            ctx.fillRect(0, 0, width, height);

            // 变换到世界坐标
            ctx.translate(width / 2 + camera.x * camera.zoom, height / 2 + camera.y * camera.zoom);
            ctx.scale(camera.zoom, camera.zoom);

            // 2. 绘制六边形格网
            const tiles = Object.values(activeZhou.tiles);
            for (const tile of tiles) {
                const { x, y } = axialToPixel(tile.q, tile.r, HEX_SIZE);

                // 视口裁剪优化
                const screenX = width / 2 + (x + camera.x) * camera.zoom;
                const screenY = height / 2 + (y + camera.y) * camera.zoom;
                if (screenX < -HEX_SIZE * 2 || screenX > width + HEX_SIZE * 2 || screenY < -HEX_SIZE * 2 || screenY > height + HEX_SIZE * 2) {
                    continue;
                }

                drawHexPath(ctx, x, y, HEX_SIZE - 0.8);

                if (tile.fogState === 'UNSEEN') {
                    ctx.fillStyle = '#D5DBD2';
                    ctx.fill();
                    ctx.strokeStyle = 'rgba(130, 145, 134, 0.35)';
                    ctx.lineWidth = 1;
                    ctx.stroke();
                    continue;
                }

                const palette = TERRAIN_PALETTE[tile.terrain] || TERRAIN_PALETTE.PLAINS;
                ctx.fillStyle = palette.fill;
                ctx.fill();
                ctx.strokeStyle = palette.stroke;
                ctx.lineWidth = 1.1;
                ctx.stroke();

                drawTerrainArt(ctx, x, y, tile);

                // 已探索但非实时视野：覆淡墨回忆纱
                if (tile.fogState === 'EXPLORED') {
                    drawHexPath(ctx, x, y, HEX_SIZE - 0.8);
                    ctx.fillStyle = 'rgba(38, 52, 48, 0.16)';
                    ctx.fill();
                } else {
                    // 实时视野边缘淡淡金翠提亮
                    ctx.strokeStyle = 'rgba(30, 107, 82, 0.22)';
                    ctx.lineWidth = 1;
                    ctx.stroke();
                }

                // 3. 绘制 POI 地标
                if (tile.poi) {
                    ctx.save();
                    if (tile.poi.type === 'CITY') {
                        ctx.fillStyle = '#B83B2A';
                        ctx.fillRect(x - 6, y - 6, 12, 12);
                        ctx.strokeStyle = '#FAF6EE';
                        ctx.lineWidth = 1.5;
                        ctx.strokeRect(x - 6, y - 6, 12, 12);
                    } else if (tile.poi.type === 'SECT_HQ') {
                        ctx.fillStyle = '#1E6B52';
                        ctx.beginPath();
                        ctx.arc(x, y, 8, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.strokeStyle = '#F6F1E7';
                        ctx.lineWidth = 1.8;
                        ctx.stroke();
                    } else if (tile.poi.type === 'SECRET_REALM' || tile.poi.type === 'RUINS') {
                        ctx.fillStyle = tile.poi.type === 'SECRET_REALM' ? '#6D3B8E' : '#B57B24';
                        ctx.beginPath();
                        ctx.moveTo(x, y - 9);
                        ctx.lineTo(x + 8, y);
                        ctx.lineTo(x, y + 9);
                        ctx.lineTo(x - 8, y);
                        ctx.closePath();
                        ctx.fill();
                        ctx.strokeStyle = '#FAF6EE';
                        ctx.lineWidth = 1.2;
                        ctx.stroke();
                    } else if (tile.poi.type === 'PORTAL') {
                        ctx.strokeStyle = '#256D85';
                        ctx.lineWidth = 2;
                        ctx.beginPath();
                        ctx.arc(x, y, 9, 0, Math.PI * 2);
                        ctx.stroke();
                        ctx.fillStyle = 'rgba(37, 109, 133, 0.25)';
                        ctx.fill();
                    } else {
                        ctx.fillStyle = '#256D85';
                        ctx.beginPath();
                        ctx.arc(x, y, 5, 0, Math.PI * 2);
                        ctx.fill();
                    }

                    // 地标短标签
                    ctx.font = '600 10px "Noto Sans SC", sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillStyle = 'rgba(250, 246, 238, 0.88)';
                    const label = tile.poi.name.length > 6 ? tile.poi.name.slice(0, 6) : tile.poi.name;
                    const textW = ctx.measureText(label).width + 8;
                    ctx.fillRect(x - textW / 2, y + 11, textW, 14);
                    ctx.fillStyle = '#1F2421';
                    ctx.fillText(label, x, y + 21);
                    ctx.restore();
                }

                // 4. 绘制神识显化的隐藏奇遇星芒
                if (tile.hiddenFeature && tile.hiddenFeature.revealed && !tile.hiddenFeature.consumed) {
                    ctx.save();
                    ctx.fillStyle = '#D97706';
                    ctx.beginPath();
                    ctx.moveTo(x, y - 9);
                    ctx.lineTo(x + 3, y - 3);
                    ctx.lineTo(x + 9, y);
                    ctx.lineTo(x + 3, y + 3);
                    ctx.lineTo(x, y + 9);
                    ctx.lineTo(x - 3, y + 3);
                    ctx.lineTo(x - 9, y);
                    ctx.lineTo(x - 3, y - 3);
                    ctx.closePath();
                    ctx.fill();
                    ctx.restore();
                }
            }

            // 5. 绘制悬停格子与 A* 寻路虚线
            if (hoveredCoord) {
                const hoverTile = activeZhou.tiles[hexKey(hoveredCoord.q, hoveredCoord.r)];
                if (hoverTile) {
                    const hp = axialToPixel(hoveredCoord.q, hoveredCoord.r, HEX_SIZE);
                    drawHexPath(ctx, hp.x, hp.y, HEX_SIZE - 2);
                    ctx.strokeStyle = hoverTile.fogState === 'UNSEEN' ? 'rgba(82, 91, 86, 0.45)' : '#B57B24';
                    ctx.lineWidth = 2.2;
                    ctx.stroke();
                }
            }

            if (previewPath.length > 0 && playerHex) {
                ctx.save();
                ctx.setLineDash([5, 5]);
                ctx.strokeStyle = '#1E6B52';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                const startPx = axialToPixel(playerHex.q, playerHex.r, HEX_SIZE);
                ctx.moveTo(startPx.x, startPx.y);
                for (const c of previewPath) {
                    const p = axialToPixel(c.q, c.r, HEX_SIZE);
                    ctx.lineTo(p.x, p.y);
                }
                ctx.stroke();
                ctx.restore();
            }

            // 6. 绘制视野内同图 NPC
            for (const npc of visibleNPCs) {
                if (!npc.hexCoord) continue;
                const np = axialToPixel(npc.hexCoord.q, npc.hexCoord.r, HEX_SIZE);
                const offsetX = np.x + 12;
                const offsetY = np.y - 10;
                ctx.save();
                ctx.fillStyle = '#B57B24';
                ctx.beginPath();
                ctx.arc(offsetX, offsetY, 5, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#FAF6EE';
                ctx.lineWidth = 1.5;
                ctx.stroke();

                ctx.font = '500 10px "Noto Sans SC", sans-serif';
                ctx.textAlign = 'left';
                ctx.fillStyle = '#1F2421';
                ctx.fillText(npc.name, offsetX + 7, offsetY + 3);
                ctx.restore();
            }

            // 7. 绘制玩家位置标
            if (isPlayerInThisZhou && playerHex) {
                const pp = axialToPixel(playerHex.q, playerHex.r, HEX_SIZE);
                ctx.save();
                ctx.fillStyle = 'rgba(30, 107, 82, 0.18)';
                ctx.beginPath();
                ctx.arc(pp.x, pp.y, 17, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#1E6B52';
                ctx.beginPath();
                ctx.arc(pp.x, pp.y, 10, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#FAF6EE';
                ctx.lineWidth = 2.2;
                ctx.stroke();

                ctx.fillStyle = '#FFFFFF';
                ctx.font = '700 10px "Noto Serif SC", serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('道', pp.x, pp.y + 0.5);
                ctx.restore();
            }

            // 8. 神识堪舆波纹动效
            if (lastScanPulse && lastScanPulse.zhouId === activeZhou.id) {
                const elapsed = Date.now() - lastScanPulse.ts;
                if (elapsed < 1200) {
                    const progress = elapsed / 1200;
                    const centerPx = axialToPixel(lastScanPulse.q, lastScanPulse.r, HEX_SIZE);
                    const maxR = lastScanPulse.radius * HEX_SIZE * 1.7;
                    ctx.save();
                    ctx.strokeStyle = `rgba(181, 123, 36, ${1 - progress})`;
                    ctx.lineWidth = 3 * (1 - progress) + 1;
                    ctx.beginPath();
                    ctx.arc(centerPx.x, centerPx.y, maxR * progress, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.restore();
                    rafId = requestAnimationFrame(renderFrame);
                }
            }

            ctx.restore();
        };

        renderFrame();
        const resizeObs = new ResizeObserver(() => renderFrame());
        resizeObs.observe(container);

        return () => {
            resizeObs.disconnect();
            if (rafId) cancelAnimationFrame(rafId);
        };
    }, [activeZhou, camera, hoveredCoord, previewPath, visibleNPCs, isPlayerInThisZhou, playerHex, lastScanPulse]);

    const screenToHex = (clientX: number, clientY: number): HexCoord | null => {
        const canvas = canvasRef.current;
        if (!canvas) return null;
        const rect = canvas.getBoundingClientRect();
        const worldX = (clientX - rect.left - rect.width / 2) / camera.zoom - camera.x;
        const worldY = (clientY - rect.top - rect.height / 2) / camera.zoom - camera.y;
        return pixelToAxial(worldX, worldY, HEX_SIZE);
    };

    const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (e.button !== 0) return;
        dragRef.current = {
            dragging: true,
            startX: e.clientX,
            startY: e.clientY,
            origX: camera.x,
            origY: camera.y,
            moved: false,
        };
    };

    const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (dragRef.current.dragging) {
            const dx = e.clientX - dragRef.current.startX;
            const dy = e.clientY - dragRef.current.startY;
            if (Math.hypot(dx, dy) > 5) {
                dragRef.current.moved = true;
            }
            setCamera((prev) => ({
                ...prev,
                x: dragRef.current.origX + dx / prev.zoom,
                y: dragRef.current.origY + dy / prev.zoom,
            }));
            return;
        }
        const coord = screenToHex(e.clientX, e.clientY);
        if (coord && activeZhou?.tiles[hexKey(coord.q, coord.r)]) {
            setHoveredCoord(coord);
        } else {
            setHoveredCoord(null);
        }
    };

    const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
        const wasMoved = dragRef.current.moved;
        dragRef.current.dragging = false;
        if (wasMoved || !activeZhou) return;

        const coord = screenToHex(e.clientX, e.clientY);
        if (!coord) return;
        const tile = activeZhou.tiles[hexKey(coord.q, coord.r)];
        if (!tile || !isPlayerInThisZhou) return;
        if (playerHex && coord.q === playerHex.q && coord.r === playerHex.r) return;

        const res = moveHex(coord);
        if (res.message) setActionBanner(res.message);
    };

    const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.1 : 0.9;
        setCamera((prev) => ({
            ...prev,
            zoom: Math.max(0.65, Math.min(1.75, prev.zoom * factor)),
        }));
    };

    const recenterToPlayer = () => {
        if (!activeZhou) return;
        const target = isPlayerInThisZhou && playerHex ? playerHex : activeZhou.centerCoord;
        const px = axialToPixel(target.q, target.r, HEX_SIZE);
        setCamera((prev) => ({ ...prev, x: -px.x, y: -px.y }));
    };

    if (!activeZhou) {
        return <div className="flex h-full w-full items-center justify-center text-sm text-[#525B56]">正在铺展山河画卷...</div>;
    }

    const hoveredTile = hoveredCoord ? activeZhou.tiles[hexKey(hoveredCoord.q, hoveredCoord.r)] : null;
    const hasSpecialTileInteract = Boolean(
        currentTile
        && ((currentTile.hiddenFeature && currentTile.hiddenFeature.revealed && !currentTile.hiddenFeature.consumed)
            || currentTile.poi?.type === 'SECRET_REALM'
            || currentTile.poi?.type === 'RUINS'
            || currentTile.poi?.type === 'PORTAL'),
    );

    const hasExclusiveLocationPanel = Boolean(
        currentTile?.poi && !['PORTAL', 'SECRET_REALM', 'RUINS'].includes(currentTile.poi.type),
    );

    return (
        <div ref={containerRef} className="relative h-full w-full overflow-hidden select-none">
            <canvas
                ref={canvasRef}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={() => {
                    dragRef.current.dragging = false;
                    setHoveredCoord(null);
                }}
                onWheel={handleWheel}
                className="h-full w-full cursor-grab active:cursor-grabbing"
            />

            {/* 顶部居中轻盈州域地标胶囊 */}
            {!compactOverlay && (
                <div className="pointer-events-none absolute left-1/2 top-4 z-10 flex -translate-x-1/2 flex-col items-center gap-1.5">
                    <div className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-stone-300/85 bg-[#FAF6EE]/92 px-4 py-1.5 shadow-md backdrop-blur-md">
                        <Compass className="h-3.5 w-3.5 text-[#1E6B52]" />
                        <span className="font-serif text-sm font-bold text-[#1F2421]">{activeZhou.name}</span>
                        <span className="text-xs text-[#525B56]">· {activeZhou.subtitle}</span>
                        {currentTile && (
                            <>
                                <span className="h-3 w-px bg-stone-300" />
                                <span className="rounded-full bg-[#EFE8D8] px-2 py-0.5 text-[11px] font-medium text-[#1F2421]">
                                    {currentTile.poi?.name || TERRAIN_PALETTE[currentTile.terrain]?.label || '荒野'}
                                </span>
                                <span className="font-mono text-[11px] text-[#256D85]">
                                    {ELEMENT_LABEL[currentTile.elementBias]} · 灵气 {currentTile.spiritDensity}
                                </span>
                            </>
                        )}
                    </div>

                    {actionBanner && (
                        <div className="pointer-events-auto rounded-full border border-amber-300/80 bg-[#FAF6EE]/95 px-3.5 py-1 text-xs text-[#1F2421] shadow-sm">
                            {actionBanner}
                        </div>
                    )}
                </div>
            )}

            {/* 右侧地图控制小浮钮（定位 / 缩放 / 堪舆） */}
            <div className="pointer-events-auto absolute right-4 top-1/2 z-10 flex -translate-y-1/2 flex-col gap-1.5 rounded-2xl border border-stone-300/85 bg-[#FAF6EE]/92 p-1.5 shadow-lg backdrop-blur-md">
                <button
                    type="button"
                    onClick={recenterToPlayer}
                    title="定位自身位置"
                    className="flex h-8 w-8 items-center justify-center rounded-xl text-[#1E6B52] transition-colors hover:bg-emerald-50"
                >
                    <Crosshair className="h-4 w-4" />
                </button>
                <button
                    type="button"
                    onClick={() => setCamera((p) => ({ ...p, zoom: Math.min(1.75, p.zoom + 0.15) }))}
                    title="放大视野"
                    className="flex h-8 w-8 items-center justify-center rounded-xl text-[#525B56] transition-colors hover:bg-stone-200/70"
                >
                    <Plus className="h-4 w-4" />
                </button>
                <button
                    type="button"
                    onClick={() => setCamera((p) => ({ ...p, zoom: Math.max(0.65, p.zoom - 0.15) }))}
                    title="缩小视野"
                    className="flex h-8 w-8 items-center justify-center rounded-xl text-[#525B56] transition-colors hover:bg-stone-200/70"
                >
                    <Minus className="h-4 w-4" />
                </button>
                <div className="my-0.5 h-px bg-stone-200" />
                <button
                    type="button"
                    onClick={() => {
                        const res = scanHex();
                        if (res.message) setActionBanner(res.message);
                    }}
                    title="神识堪舆 (快捷键 K)"
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-[#B57B24] transition-colors hover:bg-amber-100"
                >
                    <Sparkles className="h-4 w-4" />
                </button>
            </div>

            {/* 悬停地形与路程耗时提示卡 */}
            {hoveredTile && hoveredTile.fogState !== 'UNSEEN' && (
                <div className="pointer-events-none absolute right-16 top-28 z-10 max-w-[230px] rounded-2xl border border-stone-300/85 bg-[#FAF6EE]/95 p-3 text-left shadow-lg backdrop-blur-md">
                    <div className="flex items-center justify-between gap-2">
                        <span className="font-serif text-sm font-bold text-[#1F2421]">
                            {hoveredTile.poi?.name
                                || (hoveredTile.hiddenFeature?.revealed && !hoveredTile.hiddenFeature.consumed
                                    ? hoveredTile.hiddenFeature.name
                                    : TERRAIN_PALETTE[hoveredTile.terrain]?.label)}
                        </span>
                        <span className="font-mono text-[11px] text-[#256D85]">
                            {ELEMENT_LABEL[hoveredTile.elementBias]}
                        </span>
                    </div>
                    <div className="mt-1 text-xs text-[#525B56]">
                        灵气 {hoveredTile.spiritDensity} · 险度 {hoveredTile.dangerLevel}
                    </div>
                    {previewPath.length > 0 && (
                        <div className="mt-1.5 border-t border-stone-200 pt-1.5 font-mono text-xs font-medium text-[#1E6B52]">
                            点击前往 · {previewPath.length} 格 / 约 {previewDays} 天
                        </div>
                    )}
                </div>
            )}

            {/* 当前驻足格上下文交互浮条（仅当该格确实存在奇遇 / 秘境 / 传送 / NPC 时浮现） */}
            {!compactOverlay && isPlayerInThisZhou && (hasSpecialTileInteract || hasExclusiveLocationPanel || sameHexNPCs.length > 0) && (
                <div className="pointer-events-auto absolute bottom-28 left-1/2 z-10 flex -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl border border-stone-300/90 bg-[#FAF6EE]/95 px-3 py-2 shadow-xl backdrop-blur-md">
                    {currentTile?.hiddenFeature && currentTile.hiddenFeature.revealed && !currentTile.hiddenFeature.consumed && (
                        <button
                            type="button"
                            onClick={() => {
                                const res = interactCurrentHex();
                                if (res.message) setActionBanner(res.message);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#B57B24] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#96641a]"
                        >
                            <Sparkles className="h-3.5 w-3.5" />
                            开启 · {currentTile.hiddenFeature.name}
                        </button>
                    )}

                    {(currentTile?.poi?.type === 'SECRET_REALM' || currentTile?.poi?.type === 'RUINS') && (
                        <button
                            type="button"
                            onClick={() => interactCurrentHex()}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#6D3B8E] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#572d73]"
                        >
                            <Sparkles className="h-3.5 w-3.5" />
                            闯入「{currentTile.poi.name}」探秘
                        </button>
                    )}

                    {currentTile?.poi?.type === 'PORTAL' && currentTile.poi.portalTarget && (
                        <button
                            type="button"
                            onClick={() => {
                                const res = interactCurrentHex();
                                if (res.message) setActionBanner(res.message);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#256D85] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#1c566a]"
                        >
                            <Compass className="h-3.5 w-3.5" />
                            传送至 {currentTile.poi.portalTarget.label}
                        </button>
                    )}

                    {hasExclusiveLocationPanel && onOpenLocationModal && (
                        <button
                            type="button"
                            onClick={onOpenLocationModal}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E6B52] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#175541]"
                        >
                            进入 · {currentTile?.poi?.name}
                        </button>
                    )}

                    {sameHexNPCs.length > 0 && onOpenNPCModal && (
                        <button
                            type="button"
                            onClick={onOpenNPCModal}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-[#1F2421] transition-colors hover:border-[#1E6B52] hover:text-[#1E6B52]"
                        >
                            <Users className="h-3.5 w-3.5 text-[#1E6B52]" />
                            同格遇人：{sameHexNPCs[0].name}（{REALMS[sameHexNPCs[0].realmIndex] || '修士'}）
                            {sameHexNPCs.length > 1 ? ` 等${sameHexNPCs.length}位` : ''}
                        </button>
                    )}
                </div>
            )}
        </div>
    );
};
