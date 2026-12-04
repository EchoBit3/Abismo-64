import { Map as MapIcon, Volume2, VolumeX } from 'lucide-react';
import type { HudSnapshot, KeyColor } from '../game/types';
import { WEAPON_ORDER, WEAPONS } from '../game/weapons';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  automapOpen: boolean;
  onToggleMute: () => void;
  onToggleAutomap: () => void;
  onRequestLock: () => void;
}

function KeySigil({ color }: { color: KeyColor }) {
  const fill =
    color === 'red' ? '#ef4444' : color === 'blue' ? '#3b82f6' : '#f59e0b';
  const stroke =
    color === 'red' ? '#fca5a5' : color === 'blue' ? '#93c5fd' : '#fde68a';
  const title =
    color === 'red'
      ? 'Llave Roja'
      : color === 'blue'
        ? 'Llave Azul'
        : 'Llave Amarilla';

  return (
    <div
      className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#f4eef8] hud-text-shadow"
      title={title}
    >
      <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden="true">
        {color === 'red' && (
          <polygon
            points="10,2 18,10 10,18 2,10"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.5"
          />
        )}
        {color === 'blue' && (
          <polygon
            points="6,2 14,2 18,10 14,18 6,18 2,10"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.5"
          />
        )}
        {color === 'yellow' && (
          <polygon
            points="10,2 18,7 15,18 5,18 2,7"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.5"
          />
        )}
        <circle cx="10" cy="10" r="2.2" fill="#09060d" />
      </svg>
      <span>{color === 'red' ? 'ROJA' : color === 'blue' ? 'AZUL' : 'AMARILLA'}</span>
    </div>
  );
}

export function GameHud({
  hud,
  muted,
  automapOpen,
  onToggleMute,
  onToggleAutomap,
  onRequestLock,
}: GameHudProps) {
  const activeDef = WEAPONS[hud.activeWeapon];
  const activeAmmo = activeDef.ammoType ? hud.ammo[activeDef.ammoType] : 0;

  const messageColor =
    hud.messageAccent === 'crimson'
      ? 'text-[#fca5a5]'
      : hud.messageAccent === 'violet'
        ? 'text-[#e9d5ff]'
        : hud.messageAccent === 'amber'
          ? 'text-[#fde68a]'
          : 'text-[#f4eef8]';

  const ownedKeys = (['red', 'blue', 'yellow'] as KeyColor[]).filter(
    (k) => hud.keys[k],
  );

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {/* Damage & pickup edge flashes (compositor opacity only) */}
      <div
        className="absolute inset-0 transition-opacity duration-75"
        style={{
          opacity: hud.damageFlash * 0.72,
          boxShadow: 'inset 0 0 110px 28px rgba(220, 38, 38, 0.92)',
        }}
      />
      <div
        className="absolute inset-0 transition-opacity duration-100"
        style={{
          opacity: hud.pickupFlash * 0.45,
          boxShadow: 'inset 0 0 80px 16px rgba(168, 85, 247, 0.65)',
        }}
      />

      {/* Top-Left: Quiet level identifier + transient pickup/door messages */}
      <div className="absolute left-5 top-4 flex flex-col gap-1.5">
        <div className="flex items-center gap-2 text-xs text-[#b7a8c9] hud-text-shadow">
          <span className="font-display font-bold tracking-wider text-[#e5d9f5]">
            {hud.levelName}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            Bajas {hud.kills}/{hud.totalEnemies}
          </span>
          {hud.totalSecrets > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                Secretos {hud.secrets}/{hud.totalSecrets}
              </span>
            </>
          )}
        </div>
        {hud.message && (
          <div
            className={`font-display text-sm font-semibold tracking-wide hud-text-shadow ${messageColor}`}
          >
            {hud.message}
          </div>
        )}
        {hud.comboCount >= 2 && hud.comboTimer > 0.02 && (
          <div className="mt-1 flex flex-col gap-1">
            <div className="flex items-baseline gap-2 hud-text-shadow">
              <span className="font-display text-2xl font-bold leading-none text-[#ef4444] tabular-nums hud-crimson-glow">
                ×{hud.comboCount}
              </span>
              <span className="font-display text-xs font-bold tracking-widest text-[#e9d5ff]">
                {hud.comboCount >= 6
                  ? 'CARNICERÍA ABISAL'
                  : hud.comboCount >= 4
                    ? 'FRENESÍ DEMONÍACO'
                    : 'RACHA LETAL'}
              </span>
            </div>
            <div className="h-1 w-32 bg-[#09060d]/85">
              <div
                className="h-full origin-left bg-[#ef4444]"
                style={{
                  transform: `scaleX(${Math.max(0, Math.min(1, hud.comboTimer))})`,
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Top-Center: Boss Health Bar (only during Cyber-Archon fight) */}
      {hud.boss && (
        <div className="absolute left-1/2 top-4 w-full max-w-md -translate-x-1/2 px-4">
          <div className="mb-1 flex items-baseline justify-between text-xs hud-text-shadow">
            <span className="font-display font-bold tracking-wider text-[#fca5a5]">
              {hud.boss.name}
            </span>
            <span className="text-[#d8b4fe] tabular-nums">
              {hud.boss.phase === 2 ? 'Fase 2 · Furia Abisal' : 'Fase 1'} ·{' '}
              {hud.boss.hp}/{hud.boss.maxHp}
            </span>
          </div>
          <div className="h-2.5 w-full border border-[#592338] bg-[#09060d]/90">
            <div
              className="h-full transition-transform duration-100 origin-left"
              style={{
                transform: `scaleX(${Math.max(0, Math.min(1, hud.boss.hp / hud.boss.maxHp))})`,
                backgroundColor: hud.boss.phase === 2 ? '#ef4444' : '#a855f7',
              }}
            />
          </div>
        </div>
      )}

      {/* Top-Right: Discreet audio & automap buttons */}
      <div className="pointer-events-auto absolute right-5 top-4 flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleAutomap}
          className={`flex h-9 items-center gap-1.5 border px-2.5 text-xs font-medium transition-colors ${
            automapOpen
              ? 'border-[#a855f7] bg-[#2a1840]/95 text-white'
              : 'border-[#3a2b4d] bg-[#140f1d]/85 text-[#c7b8d9] hover:border-[#a855f7] hover:text-white'
          }`}
          title="Automapa (Tab)"
        >
          <MapIcon className="h-3.5 w-3.5" />
          <span className="whitespace-nowrap">Mapa</span>
        </button>
        <button
          type="button"
          onClick={onToggleMute}
          className="flex h-9 w-9 items-center justify-center border border-[#3a2b4d] bg-[#140f1d]/85 text-[#c7b8d9] transition-colors hover:border-[#a855f7] hover:text-white"
          title={muted ? 'Activar audio (M)' : 'Silenciar audio (M)'}
          aria-label={muted ? 'Activar audio' : 'Silenciar audio'}
        >
          {muted ? (
            <VolumeX className="h-4 w-4 text-[#dc2626]" />
          ) : (
            <Volume2 className="h-4 w-4 text-[#a855f7]" />
          )}
        </button>
      </div>

      {/* Center Precision Crosshair + Directional Damage Arc + Hit-marker */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        {hud.damageIndicatorAlpha > 0.04 && (
          <svg
            viewBox="0 0 120 120"
            className="pointer-events-none absolute left-1/2 top-1/2 h-32 w-32 -translate-x-1/2 -translate-y-1/2"
            style={{
              opacity: Math.min(1, hud.damageIndicatorAlpha),
              transform: `rotate(${hud.damageIndicatorAngle}deg)`,
            }}
            aria-hidden="true"
          >
            <path
              d="M 32 18 A 48 48 0 0 1 88 18"
              fill="none"
              stroke="#ef4444"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <polygon points="60,4 52,16 68,16" fill="#fca5a5" />
          </svg>
        )}
        <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden="true">
          <line x1="16" y1="6" x2="16" y2="12" stroke="#f4eef8" strokeOpacity="0.82" strokeWidth="1.6" />
          <line x1="16" y1="20" x2="16" y2="26" stroke="#f4eef8" strokeOpacity="0.82" strokeWidth="1.6" />
          <line x1="6" y1="16" x2="12" y2="16" stroke="#f4eef8" strokeOpacity="0.82" strokeWidth="1.6" />
          <line x1="20" y1="16" x2="26" y2="16" stroke="#f4eef8" strokeOpacity="0.82" strokeWidth="1.6" />
          <circle cx="16" cy="16" r="1.4" fill="#ef4444" />
          {hud.hitMarker > 0.05 && (
            <g stroke="#ef4444" strokeWidth="2.2" strokeOpacity={hud.hitMarker}>
              <line x1="9" y1="9" x2="13" y2="13" />
              <line x1="23" y1="9" x2="19" y2="13" />
              <line x1="9" y1="23" x2="13" y2="19" />
              <line x1="23" y1="23" x2="19" y2="19" />
            </g>
          )}
        </svg>
      </div>

      {hud.canInteractHint && (
        <div className="absolute left-1/2 top-[58%] -translate-x-1/2 text-center">
          <span className="font-display bg-[#09060d]/85 border border-[#3a2b4d] px-3 py-1 text-xs font-semibold tracking-wide text-[#f4eef8]">
            {hud.canInteractHint}
          </span>
        </div>
      )}

      {!hud.pointerLocked && (
        <div className="pointer-events-auto absolute left-1/2 top-14 -translate-x-1/2">
          <button
            type="button"
            onClick={onRequestLock}
            className="border border-[#593575] bg-[#140f1d]/90 px-3.5 py-1.5 text-xs font-medium text-[#e5d9f5] transition-colors hover:border-[#a855f7] hover:text-white whitespace-nowrap"
          >
            Haz clic en la vista para fijar la puntería (o usa flechas ←/→)
          </button>
        </div>
      )}

      {/* 3D First-Person Weapon renders directly inside the WebGL viewport */}

      {/* Minimal Doom 64 Bottom-Left HUD: Health & Armor */}
      <div className="absolute bottom-5 left-6 flex items-end gap-8">
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-widest text-[#c9b7db] hud-text-shadow">
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
              <path d="M6 2h4v4h4v4h-4v4H6v-4H2V6h4z" fill="#dc2626" />
            </svg>
            <span>SALUD</span>
          </div>
          <div
            className={`font-display text-5xl font-bold leading-none tabular-nums sm:text-6xl ${
              hud.health <= 25
                ? 'text-[#ff3b3b] hud-crimson-glow'
                : 'text-[#ef4444] hud-crimson-glow'
            }`}
          >
            {hud.health}
          </div>
        </div>

        <div className="flex flex-col">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-widest text-[#c9b7db] hud-text-shadow">
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
              <path
                d="M8 1.5L14 4v4.2c0 3.2-2.4 5.4-6 6.3-3.6-.9-6-3.1-6-6.3V4l6-2.5z"
                fill="#a855f7"
              />
            </svg>
            <span>ARMADURA</span>
          </div>
          <div className="font-display text-4xl font-bold leading-none text-[#c084fc] tabular-nums hud-violet-glow sm:text-5xl">
            {hud.armor}
          </div>
        </div>

        <div className="hidden flex-col pb-1 sm:flex">
          <span className="mb-1.5 text-[10px] font-semibold tracking-widest text-[#b7a8c9] hud-text-shadow">
            DASH · SHIFT
          </span>
          <div className="h-2 w-20 border border-[#3a2b4d] bg-[#09060d]/85">
            <div
              className="h-full origin-left transition-transform duration-75"
              style={{
                transform: `scaleX(${hud.dashCharge})`,
                backgroundColor: hud.dashCharge >= 0.99 ? '#c084fc' : '#6b21a8',
              }}
            />
          </div>
        </div>
      </div>

      {/* Minimal Doom 64 Bottom-Right HUD: Keys, Weapon Strip & Active Ammo */}
      <div className="absolute bottom-5 right-6 flex flex-col items-end gap-2">
        {ownedKeys.length > 0 && (
          <div className="flex items-center gap-4">
            {ownedKeys.map((k) => (
              <KeySigil key={k} color={k} />
            ))}
          </div>
        )}

        <div className="flex items-end gap-6">
          {/* Compact 1-5 weapon ownership indicator */}
          <div className="hidden items-center gap-2 pb-1 sm:flex">
            {WEAPON_ORDER.map((wId) => {
              const def = WEAPONS[wId];
              const owned = hud.ownedWeapons[wId];
              const active = hud.activeWeapon === wId;
              return (
                <span
                  key={wId}
                  className={`font-display text-sm font-bold tabular-nums hud-text-shadow ${
                    active
                      ? 'text-[#f59e0b]'
                      : owned
                        ? 'text-[#c9b7db]'
                        : 'text-[#4e4063]'
                  }`}
                >
                  {def.slot}
                </span>
              );
            })}
          </div>

          {/* Active ammo counter */}
          <div className="flex flex-col items-end">
            <span className="text-[11px] font-semibold tracking-widest text-[#d4c4e8] hud-text-shadow">
              {activeDef.shortName}
            </span>
            <div className="font-display text-5xl font-bold leading-none text-[#f59e0b] tabular-nums hud-amber-glow sm:text-6xl">
              {activeAmmo}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
