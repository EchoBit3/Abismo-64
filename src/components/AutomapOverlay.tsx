import { useEffect, useRef } from 'react';
import type { AutomapSnapshot } from '../game/types';

interface AutomapOverlayProps {
  data: AutomapSnapshot | null;
}

export function AutomapOverlay({ data }: AutomapOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !data) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Auto-scale cell size so large 33x35 / 35x37 arenas stay crisp & compact in HUD corner
    const cellPx = Math.max(
      6,
      Math.min(10, Math.floor(264 / Math.max(data.width, data.height))),
    );
    const w = data.width * cellPx;
    const h = data.height * cellPx;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    ctx.fillStyle = '#0c0b0a';
    ctx.fillRect(0, 0, w, h);

    const openSet = new Set(data.openDoors);

    for (let gz = 0; gz < data.height; gz++) {
      for (let gx = 0; gx < data.width; gx++) {
        if (!data.visited[gz * data.width + gx]) continue;
        const ch = data.grid[gz][gx];
        const x = gx * cellPx;
        const y = gz * cellPx;

        if (ch === '#' || ch === 'G' || ch === 'C' || ch === 'V') {
          ctx.fillStyle =
            ch === 'C' ? '#7f1d1d' : ch === 'V' ? '#4d5c32' : '#3a3832';
          ctx.fillRect(x, y, cellPx, cellPx);
        } else if (ch === 'S') {
          ctx.fillStyle = openSet.has(`${gx},${gz}`) ? '#1c1a17' : '#3a3832';
          ctx.fillRect(x, y, cellPx, cellPx);
        } else if (ch === 'P') {
          ctx.fillStyle = '#181613';
          ctx.fillRect(x, y, cellPx, cellPx);
          ctx.fillStyle = '#6b6558';
          ctx.fillRect(x + 1, y + 1, Math.max(2, cellPx - 2), Math.max(2, cellPx - 2));
        } else if (
          ch === 'D' ||
          ch === 'R' ||
          ch === 'B' ||
          ch === 'Y' ||
          ch === 'X'
        ) {
          ctx.fillStyle =
            ch === 'R'
              ? '#ef4444'
              : ch === 'B'
                ? '#3b82f6'
                : ch === 'Y'
                  ? '#f59e0b'
                  : ch === 'X'
                    ? '#dc2626'
                    : '#a89f8d';
          ctx.fillRect(x + 1, y + 1, Math.max(2, cellPx - 2), Math.max(2, cellPx - 2));
        } else {
          ctx.fillStyle = '#1c1b17';
          ctx.fillRect(x, y, cellPx, cellPx);
        }
      }
    }

    // Keys & spotted enemies
    for (const ent of data.entities) {
      const ex = ent.x * cellPx;
      const ey = ent.z * cellPx;
      ctx.fillStyle = ent.color;
      if (ent.kind === 'key') {
        ctx.fillRect(ex - 2.5, ey - 2.5, 5, 5);
      } else {
        ctx.beginPath();
        ctx.arc(ex, ey, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Player directional triangle
    const px = data.playerX * cellPx;
    const py = data.playerZ * cellPx;
    const fx = -Math.sin(data.playerYaw);
    const fz = -Math.cos(data.playerYaw);
    const rx = Math.cos(data.playerYaw);
    const rz = -Math.sin(data.playerYaw);

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(px + fx * 5.5, py + fz * 5.5);
    ctx.lineTo(px - fx * 3.8 + rx * 3.2, py - fz * 3.8 + rz * 3.2);
    ctx.lineTo(px - fx * 3.8 - rx * 3.2, py - fz * 3.8 - rz * 3.2);
    ctx.closePath();
    ctx.fill();
  }, [data]);

  if (!data) return null;

  return (
    <div className="pointer-events-none absolute right-5 top-16 z-10 border border-[#3d3a33] bg-[#0c0b0a]/92 p-2">
      <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold tracking-wider text-[#b5ae9e]">
        <span>AUTOMAPA TÁCTICO</span>
        <span>TAB</span>
      </div>
      <canvas ref={canvasRef} className="pixelated block" />
    </div>
  );
}
