import { ChevronRight, Volume2, VolumeX } from 'lucide-react';
import type { HudSnapshot, LevelRecord } from '../game/types';

interface GameModalsProps {
  hud: HudSnapshot;
  sensitivity: number;
  muted: boolean;
  records: Record<number, LevelRecord>;
  onChangeSensitivity: (val: number) => void;
  onToggleMute: () => void;
  onResume: () => void;
  onRestartLevel: () => void;
  onNextLevel: () => void;
  onReturnTitle: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function computeArcadeRank(
  killsPct: number,
  secretsPct: number,
  elapsedSec: number,
): { grade: 'S' | 'A' | 'B' | 'C'; color: string; label: string } {
  const timeBonus = elapsedSec <= 240 ? 20 : elapsedSec <= 420 ? 10 : 0;
  const score = killsPct * 0.65 + secretsPct * 0.25 + timeBonus;
  if (score >= 90 && killsPct >= 85) {
    return { grade: 'S', color: '#f59e0b', label: 'Purga Implacable' };
  }
  if (score >= 72) {
    return { grade: 'A', color: '#c084fc', label: 'Asalto Letal' };
  }
  if (score >= 52) {
    return { grade: 'B', color: '#38bdf8', label: 'Superviviente' };
  }
  return { grade: 'C', color: '#94a3b8', label: 'Escapista' };
}

export function GameModals({
  hud,
  sensitivity,
  muted,
  records,
  onChangeSensitivity,
  onToggleMute,
  onResume,
  onRestartLevel,
  onNextLevel,
  onReturnTitle,
}: GameModalsProps) {
  if (hud.phase === 'title' || hud.phase === 'playing') return null;

  // =========================================================================
  // PAUSE OVERLAY — Industry-standard AAA FPS left-rail pause screen
  // =========================================================================
  if (hud.phase === 'paused') {
    const killsPct =
      hud.totalEnemies > 0
        ? Math.round((hud.kills / hud.totalEnemies) * 100)
        : 0;

    return (
      <div className="absolute inset-0 z-30 flex bg-gradient-to-r from-[#09060d]/96 via-[#09060d]/72 to-[#09060d]/32">
        {/* Left Vertical Command Rail */}
        <aside className="flex h-full w-full max-w-[380px] flex-col justify-between px-8 py-9 sm:px-12 sm:py-11">
          <div>
            <div className="mb-3 h-[2px] w-10 bg-[#a855f7]" />
            <h2 className="font-display text-4xl leading-none font-bold tracking-[0.1em] text-white uppercase">
              PAUSA
            </h2>
            <p className="mt-2 text-xs tracking-[0.16em] text-[#a795bc] uppercase">
              {hud.levelName}
            </p>
          </div>

          <nav className="my-auto flex flex-col gap-1 py-6" aria-label="Menú de pausa">
            <button
              type="button"
              onClick={onResume}
              className="group relative flex h-12 items-center justify-between bg-[#dc2626]/20 pr-3 pl-4 text-left text-white transition-colors hover:bg-[#dc2626]/32"
            >
              <span
                aria-hidden="true"
                className="absolute top-2 bottom-2 left-0 w-[2px] bg-[#ef4444]"
              />
              <span className="font-display text-lg font-bold tracking-[0.14em] uppercase">
                REANUDAR
              </span>
              <ChevronRight className="h-4 w-4 text-[#ef4444]" />
            </button>

            <button
              type="button"
              onClick={onRestartLevel}
              className="group relative flex h-11 items-center justify-between pr-3 pl-4 text-left text-[#b7a6cc] transition-colors hover:bg-white/[0.05] hover:text-white"
            >
              <span
                aria-hidden="true"
                className="absolute top-2 bottom-2 left-0 w-[2px] bg-[#c084fc] opacity-0 transition-opacity group-hover:opacity-100"
              />
              <span className="font-display text-sm font-semibold tracking-[0.12em] uppercase">
                REINICIAR SECTOR
              </span>
            </button>

            <button
              type="button"
              onClick={onReturnTitle}
              className="group relative flex h-11 items-center justify-between pr-3 pl-4 text-left text-[#b7a6cc] transition-colors hover:bg-white/[0.05] hover:text-white"
            >
              <span
                aria-hidden="true"
                className="absolute top-2 bottom-2 left-0 w-[2px] bg-[#c084fc] opacity-0 transition-opacity group-hover:opacity-100"
              />
              <span className="font-display text-sm font-semibold tracking-[0.12em] uppercase">
                SALIR AL MENÚ PRINCIPAL
              </span>
            </button>
          </nav>

          {/* Inline Settings Controls */}
          <div className="space-y-4 border-t border-white/10 pt-5">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label
                  htmlFor="sens-slider"
                  className="tracking-wider text-[#9d8ab3] uppercase"
                >
                  Sensibilidad
                </label>
                <span className="font-display font-bold text-white tabular-nums">
                  {sensitivity.toFixed(1)}x
                </span>
              </div>
              <input
                id="sens-slider"
                type="range"
                min={0.4}
                max={2.4}
                step={0.1}
                value={sensitivity}
                onChange={(e) => onChangeSensitivity(Number(e.target.value))}
                className="w-full accent-[#dc2626]"
              />
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="tracking-wider text-[#9d8ab3] uppercase">
                Audio
              </span>
              <button
                type="button"
                onClick={onToggleMute}
                className="flex items-center gap-1.5 font-medium text-[#e5d9f5] transition-colors hover:text-white"
              >
                {muted ? (
                  <VolumeX className="h-3.5 w-3.5 text-[#ef4444]" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-[#c084fc]" />
                )}
                <span>{muted ? 'Silenciado' : 'Activo'}</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Right Side: Quiet Live Sector Status */}
        <div className="hidden flex-1 flex-col justify-between p-10 md:flex">
          <div className="flex justify-end gap-8 text-right text-xs tabular-nums">
            <div>
              <div className="tracking-widest text-[#9482ab] uppercase">
                Tiempo
              </div>
              <div className="font-display mt-0.5 text-xl font-bold text-white">
                {formatTime(hud.elapsedSeconds)}
              </div>
            </div>
            <div>
              <div className="tracking-widest text-[#9482ab] uppercase">
                Bajas
              </div>
              <div className="font-display mt-0.5 text-xl font-bold text-white">
                {hud.kills}/{hud.totalEnemies} ({killsPct}%)
              </div>
            </div>
            <div>
              <div className="tracking-widest text-[#9482ab] uppercase">
                Secretos
              </div>
              <div className="font-display mt-0.5 text-xl font-bold text-[#c084fc]">
                {hud.secrets}/{hud.totalSecrets}
              </div>
            </div>
            <div>
              <div className="tracking-widest text-[#9482ab] uppercase">
                Puntuación
              </div>
              <div className="font-display mt-0.5 text-xl font-bold text-[#f59e0b]">
                {hud.score}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-6 text-[11px] tracking-wider text-[#a998be]/80 uppercase">
            <span>WASD Mover</span>
            <span>Shift / Clic Der. Dash</span>
            <span>1–5 Armas</span>
            <span>E Abrir</span>
            <span>Tab Mapa</span>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // GAME OVER ("HAS CAÍDO") — Full-bleed AAA cinematic death band (no box modal)
  // =========================================================================
  if (hud.phase === 'dead') {
    const killsPct =
      hud.totalEnemies > 0
        ? Math.round((hud.kills / hud.totalEnemies) * 100)
        : 0;

    return (
      <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-gradient-to-b from-[#090306]/82 via-[#17040a]/92 to-[#090306]/96 px-6 text-center">
        {/* Full-width cinematic death band */}
        <div className="w-full max-w-3xl">
          <div className="text-xs font-semibold tracking-[0.26em] text-[#fca5a5]/85 uppercase">
            {hud.levelName} · {hud.levelSubtitle}
          </div>

          <div className="my-4 h-px w-full bg-gradient-to-r from-transparent via-[#dc2626]/70 to-transparent" />

          <h2 className="font-display text-5xl font-bold tracking-[0.24em] text-[#ef4444] uppercase sm:text-7xl">
            HAS CAÍDO
          </h2>

          <div className="my-4 h-px w-full bg-gradient-to-r from-transparent via-[#dc2626]/70 to-transparent" />

          {/* Clean floating horizontal run metrics */}
          <div className="mx-auto mt-6 flex flex-wrap items-center justify-center gap-x-10 gap-y-4 text-center tabular-nums">
            <div>
              <div className="text-[11px] tracking-[0.18em] text-[#b58d99] uppercase">
                Bajas
              </div>
              <div className="font-display mt-0.5 text-2xl font-bold text-white">
                {hud.kills}/{hud.totalEnemies}
                <span className="ml-1.5 text-sm font-medium text-[#b58d99]">
                  ({killsPct}%)
                </span>
              </div>
            </div>

            <div aria-hidden="true" className="hidden h-8 w-px bg-white/10 sm:block" />

            <div>
              <div className="text-[11px] tracking-[0.18em] text-[#b58d99] uppercase">
                Secretos
              </div>
              <div className="font-display mt-0.5 text-2xl font-bold text-[#c084fc]">
                {hud.secrets}/{hud.totalSecrets}
              </div>
            </div>

            <div aria-hidden="true" className="hidden h-8 w-px bg-white/10 sm:block" />

            <div>
              <div className="text-[11px] tracking-[0.18em] text-[#b58d99] uppercase">
                Tiempo
              </div>
              <div className="font-display mt-0.5 text-2xl font-bold text-white">
                {formatTime(hud.elapsedSeconds)}
              </div>
            </div>

            <div aria-hidden="true" className="hidden h-8 w-px bg-white/10 sm:block" />

            <div>
              <div className="text-[11px] tracking-[0.18em] text-[#b58d99] uppercase">
                Puntuación
              </div>
              <div className="font-display mt-0.5 text-2xl font-bold text-[#f59e0b]">
                {hud.score}
              </div>
            </div>
          </div>

          {/* Clean AAA action row */}
          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={onRestartLevel}
              className="font-display h-12 min-w-[230px] border border-[#ef4444] bg-[#dc2626] px-8 text-sm font-bold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#ef4444]"
            >
              Reintentar sector
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="font-display h-12 min-w-[200px] border border-white/15 bg-white/[0.04] px-7 text-sm font-semibold tracking-[0.16em] text-[#d6c2cb] uppercase transition-colors hover:border-white/35 hover:text-white"
            >
              Menú principal
            </button>
          </div>

          <div className="mt-6 text-[11px] tracking-[0.2em] text-[#9e7682] uppercase">
            Pulsa R o Enter para reintentar
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // SECTOR COMPLETE — Full-bleed AAA mission debriefing screen
  // =========================================================================
  if (hud.phase === 'level_complete' && hud.lastLevelStats) {
    const st = hud.lastLevelStats;
    const killsPct =
      st.totalEnemies > 0
        ? Math.round((st.kills / st.totalEnemies) * 100)
        : 100;
    const secretsPct =
      st.totalSecrets > 0
        ? Math.round((st.secrets / st.totalSecrets) * 100)
        : 100;
    const rank = computeArcadeRank(killsPct, secretsPct, st.elapsedSeconds);
    const rec = records[st.levelIndex];

    return (
      <div className="absolute inset-0 z-30 flex items-center justify-center bg-gradient-to-b from-[#09060d]/92 via-[#0e0917]/95 to-[#09060d]/96 px-6">
        <div className="w-full max-w-3xl">
          <div className="flex items-end justify-between gap-6 border-b border-white/15 pb-5">
            <div>
              <div className="text-xs font-semibold tracking-[0.22em] text-[#c084fc] uppercase">
                Sector 0{st.levelIndex + 1} Completado
              </div>
              <h2 className="font-display mt-1 text-4xl font-bold tracking-[0.06em] text-white uppercase sm:text-5xl">
                {st.levelName}
              </h2>
            </div>

            <div className="text-right">
              <div className="text-[11px] tracking-[0.2em] text-[#9c89b5] uppercase">
                Rango · {rank.label}
              </div>
              <div
                className="font-display text-6xl leading-none font-bold"
                style={{ color: rank.color }}
              >
                {rank.grade}
              </div>
            </div>
          </div>

          {/* Horizontal Stat Ledger */}
          <div className="divide-y divide-white/10 py-2 text-sm tabular-nums">
            <div className="flex items-center justify-between py-3.5">
              <span className="tracking-wider text-[#a795bc] uppercase">
                Enemigos eliminados
              </span>
              <span className="font-display text-xl font-bold text-white">
                {st.kills}/{st.totalEnemies}{' '}
                <span className="text-sm text-[#ef4444]">({killsPct}%)</span>
              </span>
            </div>
            <div className="flex items-center justify-between py-3.5">
              <span className="tracking-wider text-[#a795bc] uppercase">
                Secretos descubiertos
              </span>
              <span className="font-display text-xl font-bold text-[#c084fc]">
                {st.secrets}/{st.totalSecrets}{' '}
                <span className="text-sm text-[#d8b4fe]">({secretsPct}%)</span>
              </span>
            </div>
            <div className="flex items-center justify-between py-3.5">
              <span className="tracking-wider text-[#a795bc] uppercase">
                Tiempo del sector
              </span>
              <span className="font-display text-xl font-bold text-white">
                {formatTime(st.elapsedSeconds)}
                {rec && (
                  <span className="ml-3 text-xs font-normal text-[#9683ad]">
                    Mejor {formatTime(rec.bestTime)}
                  </span>
                )}
              </span>
            </div>
            <div className="flex items-center justify-between py-3.5">
              <span className="tracking-wider text-[#a795bc] uppercase">
                Puntuación acumulada
              </span>
              <span className="font-display text-xl font-bold text-[#f59e0b]">
                {st.score}
              </span>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-6">
            <button
              type="button"
              onClick={onReturnTitle}
              className="font-display h-11 border border-white/15 bg-white/[0.03] px-6 text-xs font-semibold tracking-[0.16em] text-[#c5b4db] uppercase transition-colors hover:border-white/35 hover:text-white"
            >
              Menú principal
            </button>
            <button
              type="button"
              onClick={onNextLevel}
              className="font-display h-12 min-w-[230px] border border-[#ef4444] bg-[#dc2626] px-8 text-sm font-bold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#ef4444]"
            >
              Siguiente sector
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // CAMPAIGN VICTORY — Full-bleed AAA campaign completion ledger
  // =========================================================================
  const totalTime = hud.campaignStats.reduce(
    (acc, s) => acc + s.elapsedSeconds,
    0,
  );
  const totalKills = hud.campaignStats.reduce((acc, s) => acc + s.kills, 0);
  const totalPossible = hud.campaignStats.reduce(
    (acc, s) => acc + s.totalEnemies,
    0,
  );
  const totalSecrets = hud.campaignStats.reduce((acc, s) => acc + s.secrets, 0);
  const totalPossibleSecrets = hud.campaignStats.reduce(
    (acc, s) => acc + s.totalSecrets,
    0,
  );
  const overallKillsPct =
    totalPossible > 0 ? Math.round((totalKills / totalPossible) * 100) : 100;
  const overallSecretsPct =
    totalPossibleSecrets > 0
      ? Math.round((totalSecrets / totalPossibleSecrets) * 100)
      : 100;
  const finalRank = computeArcadeRank(
    overallKillsPct,
    overallSecretsPct,
    totalTime / Math.max(1, hud.campaignStats.length),
  );

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-gradient-to-b from-[#09060d]/92 via-[#10091c]/95 to-[#09060d]/97 px-6">
      <div className="w-full max-w-3xl">
        <div className="flex items-end justify-between gap-6 border-b border-white/15 pb-5">
          <div>
            <div className="text-xs font-semibold tracking-[0.24em] text-[#f59e0b] uppercase">
              Campaña Completada
            </div>
            <h2 className="font-display mt-1 text-4xl font-bold tracking-[0.08em] text-white uppercase sm:text-5xl">
              ABISMO PURGADO
            </h2>
            <p className="mt-1.5 text-xs text-[#cfc3de] sm:text-sm">
              El Ciber-Arconte ha caído y el portal del Sanctum ha sido sellado.
            </p>
          </div>

          <div className="text-right">
            <div className="text-[11px] tracking-[0.2em] text-[#9c89b5] uppercase">
              Rango Final
            </div>
            <div
              className="font-display text-6xl leading-none font-bold"
              style={{ color: finalRank.color }}
            >
              {finalRank.grade}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 border-b border-white/10 py-5 sm:grid-cols-4 tabular-nums">
          <div>
            <div className="text-[11px] tracking-wider text-[#9c89b5] uppercase">
              Bajas totales
            </div>
            <div className="font-display mt-1 text-2xl font-bold text-[#ef4444]">
              {totalKills}/{totalPossible}
            </div>
          </div>
          <div>
            <div className="text-[11px] tracking-wider text-[#9c89b5] uppercase">
              Secretos
            </div>
            <div className="font-display mt-1 text-2xl font-bold text-[#c084fc]">
              {totalSecrets}/{totalPossibleSecrets}
            </div>
          </div>
          <div>
            <div className="text-[11px] tracking-wider text-[#9c89b5] uppercase">
              Tiempo total
            </div>
            <div className="font-display mt-1 text-2xl font-bold text-white">
              {formatTime(totalTime)}
            </div>
          </div>
          <div>
            <div className="text-[11px] tracking-wider text-[#9c89b5] uppercase">
              Puntuación final
            </div>
            <div className="font-display mt-1 text-2xl font-bold text-[#f59e0b]">
              {hud.score}
            </div>
          </div>
        </div>

        <div className="divide-y divide-white/10 py-3 text-xs tabular-nums">
          {hud.campaignStats.map((s) => {
            const rec = records[s.levelIndex];
            return (
              <div
                key={s.levelIndex}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <span className="font-display text-sm font-bold text-white">
                  {s.levelName}
                </span>
                <span className="text-[#c5b5db]">
                  {formatTime(s.elapsedSeconds)} · {s.kills}/{s.totalEnemies}{' '}
                  bajas · {s.secrets}/{s.totalSecrets} secretos
                  {rec ? ` · Récord ${formatTime(rec.bestTime)}` : ''}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-7 flex justify-end border-t border-white/15 pt-6">
          <button
            type="button"
            onClick={onReturnTitle}
            className="font-display h-12 min-w-[240px] border border-[#ef4444] bg-[#dc2626] px-8 text-sm font-bold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#ef4444]"
          >
            Volver al menú principal
          </button>
        </div>
      </div>
    </div>
  );
}
