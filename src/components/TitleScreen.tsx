import { useEffect, useState } from 'react';
import {
  ChevronRight,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  BESTIARY,
  CAMPAIGN_SECTORS,
  WEAPON_PREVIEW_SPRITES,
} from '../game/bestiary';
import type { Difficulty, EnemyType, LevelRecord } from '../game/types';
import {
  AMMO_CAPS,
  WEAPONS,
  WEAPON_ORDER,
  WEAPON_SPAWN_TABLE,
} from '../game/weapons';

interface TitleScreenProps {
  difficulty: Difficulty;
  onChangeDifficulty: (diff: Difficulty) => void;
  sensitivity: number;
  onChangeSensitivity: (val: number) => void;
  onStart: (startLevelIndex?: number) => void;
  muted: boolean;
  onToggleMute: () => void;
  records: Record<number, LevelRecord>;
}

type SidePanel = 'none' | 'sectors' | 'arsenal' | 'bestiary' | 'options';
type MenuActionId = 'play' | 'sectors' | 'arsenal' | 'bestiary' | 'options';

const MENU_ITEMS: Array<{ id: MenuActionId; label: string; hint: string }> = [
  { id: 'play', label: 'JUGAR', hint: 'Iniciar campaña desde el Sector 01' },
  {
    id: 'sectors',
    label: 'SELECCIÓN DE SECTOR',
    hint: 'Elegir sector y nivel de dificultad',
  },
  {
    id: 'arsenal',
    label: 'ARSENAL',
    hint: 'Daño, munición y probabilidades de aparición',
  },
  {
    id: 'bestiary',
    label: 'BESTIARIO',
    hint: 'Criaturas, jerarquía de daño y lore del abismo',
  },
  {
    id: 'options',
    label: 'OPCIONES',
    hint: 'Sensibilidad del ratón, audio y controles',
  },
];

const CONTROLS_LIST: Array<[string, string]> = [
  ['W A S D', 'Desplazamiento'],
  ['Ratón', 'Apuntar y girar cámara'],
  ['Clic Izquierdo', 'Disparar arma equipada'],
  ['Shift / Clic Der.', 'Dash evasivo'],
  ['1 – 5 / Rueda', 'Cambiar de arma'],
  ['E', 'Abrir puertas y muros secretos'],
  ['Tab', 'Mostrar / ocultar mapa'],
  ['Esc / M', 'Pausa / Silenciar audio'],
];

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function TitleScreen({
  difficulty,
  onChangeDifficulty,
  sensitivity,
  onChangeSensitivity,
  onStart,
  muted,
  onToggleMute,
  records,
}: TitleScreenProps) {
  const [activePanel, setActivePanel] = useState<SidePanel>('none');
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [selectedEnemyId, setSelectedEnemyId] = useState<EnemyType>('zombie');

  const completedCount = Object.keys(records).length;
  const selectedEnemy =
    BESTIARY.find((entry) => entry.id === selectedEnemyId) ?? BESTIARY[0];
  const spawnByWeapon = Object.fromEntries(
    WEAPON_SPAWN_TABLE.map((rule) => [rule.weaponId, rule]),
  );

  const activateMenuItem = (id: MenuActionId) => {
    if (id === 'play') {
      onStart(0);
      return;
    }
    setActivePanel((prev) => (prev === id ? 'none' : id));
  };

  // Standard PC FPS keyboard menu navigation (Up/Down, Enter, Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;

      if (e.code === 'Escape') {
        if (activePanel !== 'none') {
          e.preventDefault();
          setActivePanel('none');
        }
        return;
      }

      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        if (activePanel === 'none') {
          e.preventDefault();
          setFocusedIndex((prev) => (prev + 1) % MENU_ITEMS.length);
        }
        return;
      }

      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        if (activePanel === 'none') {
          e.preventDefault();
          setFocusedIndex(
            (prev) => (prev - 1 + MENU_ITEMS.length) % MENU_ITEMS.length,
          );
        }
        return;
      }

      if (e.code === 'Enter' && activePanel === 'none') {
        e.preventDefault();
        const item = MENU_ITEMS[focusedIndex];
        if (item) activateMenuItem(item.id);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePanel, focusedIndex]);

  return (
    <div className="absolute inset-0 z-20 flex overflow-hidden bg-gradient-to-r from-[#09060d]/95 via-[#09060d]/58 to-[#09060d]/18">
      {/* Subtle cinematic top/bottom vignette keeping the 3D scene open on the right */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#09060d]/55 via-transparent to-[#09060d]/72"
      />

      {/* LEFT RAIL: Industry-Standard AAA FPS Vertical Menu */}
      <aside className="relative z-10 flex h-full w-full max-w-[360px] shrink-0 flex-col justify-between px-7 py-8 sm:max-w-[400px] sm:px-12 sm:py-11">
        {/* Top Wordmark */}
        <div>
          <div className="mb-3 h-[2px] w-10 bg-[#dc2626]" />
          <h1 className="font-display text-5xl leading-none font-bold tracking-[0.06em] text-white sm:text-6xl">
            ABISMO <span className="text-[#dc2626]">64</span>
          </h1>
          <p className="mt-2.5 text-xs tracking-[0.2em] text-[#a795bc] uppercase">
            Campaña de Supervivencia · 3 Sectores
          </p>
        </div>

        {/* Vertical Command List */}
        <nav
          className="my-auto flex flex-col gap-1 py-6"
          aria-label="Menú principal"
        >
          {MENU_ITEMS.map((item, idx) => {
            const isPanelOpen = activePanel === item.id;
            const isPrimary = item.id === 'play';
            const isActive = isPanelOpen || (activePanel === 'none' && focusedIndex === idx);

            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setFocusedIndex(idx)}
                onFocus={() => setFocusedIndex(idx)}
                onClick={() => activateMenuItem(item.id)}
                className={`group relative flex h-12 items-center justify-between pr-3 pl-4 text-left transition-all duration-150 focus-visible:outline-none ${
                  isPrimary
                    ? isActive
                      ? 'bg-[#dc2626]/20 text-white'
                      : 'text-[#fca5a5] hover:bg-[#dc2626]/15 hover:text-white'
                    : isActive
                      ? 'bg-white/[0.06] text-white'
                      : 'text-[#a695ba] hover:bg-white/[0.04] hover:text-white'
                }`}
              >
                {/* Thin left selection bar */}
                <span
                  aria-hidden="true"
                  className={`absolute top-2 bottom-2 left-0 w-[2px] transition-opacity duration-150 ${
                    isPrimary ? 'bg-[#ef4444]' : 'bg-[#c084fc]'
                  } ${isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-60'}`}
                />

                <span
                  className={`font-display transition-transform duration-150 ${
                    isPrimary
                      ? 'text-xl font-bold tracking-[0.14em]'
                      : 'text-base font-semibold tracking-[0.12em]'
                  } ${isActive ? 'translate-x-1' : 'group-hover:translate-x-1'}`}
                >
                  {item.label}
                </span>

                <ChevronRight
                  className={`h-4 w-4 transition-all duration-150 ${
                    isPrimary ? 'text-[#ef4444]' : 'text-[#c084fc]'
                  } ${
                    isActive
                      ? 'translate-x-0 opacity-100'
                      : '-translate-x-1 opacity-0 group-hover:translate-x-0 group-hover:opacity-70'
                  }`}
                />
              </button>
            );
          })}

          {/* Contextual single-line description of hovered menu option */}
          <p className="mt-3 min-h-[18px] pl-4 text-xs text-[#9c8ab3]">
            {MENU_ITEMS[focusedIndex]?.hint}
          </p>
        </nav>

        {/* Bottom Restrained Quick Controls (Difficulty + Audio) */}
        <div className="space-y-3 border-t border-white/10 pt-4">
          <div className="flex items-center justify-between text-xs">
            <span className="tracking-wider text-[#9a88b0] uppercase">
              Dificultad
            </span>
            <button
              type="button"
              onClick={() =>
                onChangeDifficulty(
                  difficulty === 'standard' ? 'nightmare' : 'standard',
                )
              }
              className={`font-display text-xs font-bold tracking-wider uppercase transition-colors ${
                difficulty === 'nightmare'
                  ? 'text-[#ef4444] hover:text-[#fca5a5]'
                  : 'text-[#e5d9f5] hover:text-white'
              }`}
            >
              {difficulty === 'nightmare' ? 'Pesadilla (+30%)' : 'Estándar'}
            </button>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="tracking-wider text-[#9a88b0] uppercase">
              Audio
            </span>
            <button
              type="button"
              onClick={onToggleMute}
              className="flex items-center gap-1.5 text-xs font-medium text-[#d9cce8] transition-colors hover:text-white"
              aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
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

      {/* RIGHT STAGE: Unobstructed 3D Backdrop by default, or Clean Drawer Panel */}
      <section className="relative z-10 flex min-w-0 flex-1 flex-col justify-between p-6 sm:p-10">
        {activePanel === 'none' ? (
          <>
            {/* Top-right quiet campaign completion line */}
            <div className="flex justify-end">
              {completedCount > 0 && (
                <span className="text-xs tracking-wider text-[#cbbbe0]/90 uppercase tabular-nums">
                  Progreso de campaña · {completedCount}/3 sectores
                </span>
              )}
            </div>

            {/* Bottom-right subtle industry-standard prompt legend */}
            <div className="flex items-center justify-end gap-5 text-[11px] tracking-wider text-[#b9a8cf]/85 uppercase">
              <span>↑↓ Navegar</span>
              <span>Enter Seleccionar</span>
              <span>M Audio</span>
            </div>
          </>
        ) : (
          <div className="my-auto ml-auto flex max-h-full w-full max-w-3xl flex-col overflow-hidden border border-white/15 bg-[#0c0814]/92 backdrop-blur-md">
            {/* Shared Drawer Header */}
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
              <div>
                <h2 className="font-display text-xl font-bold tracking-[0.12em] text-white uppercase">
                  {activePanel === 'sectors' && 'Selección de Sector'}
                  {activePanel === 'arsenal' && 'Arsenal y Probabilidad'}
                  {activePanel === 'bestiary' && 'Bestiario del Abismo'}
                  {activePanel === 'options' && 'Opciones y Controles'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActivePanel('none')}
                className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium tracking-wider text-[#b5a3c9] uppercase transition-colors hover:text-white"
              >
                <span>Esc</span>
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Panel Body */}
            <div className="overflow-y-auto p-6">
              {activePanel === 'sectors' && (
                <div className="space-y-5">
                  {/* Difficulty Selector Row */}
                  <div>
                    <div className="mb-2 text-[11px] font-semibold tracking-widest text-[#9f8db5] uppercase">
                      Nivel de dificultad
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => onChangeDifficulty('standard')}
                        className={`border p-3.5 text-left transition-colors ${
                          difficulty === 'standard'
                            ? 'border-[#c084fc] bg-[#1e1330]'
                            : 'border-white/10 bg-white/[0.02] hover:border-white/25'
                        }`}
                      >
                        <div className="font-display text-sm font-bold tracking-wider text-white uppercase">
                          Estándar
                        </div>
                        <p className="mt-1 text-xs text-[#b7a5cc]">
                          Daño enemigo base (8–42) y suministros limitados.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => onChangeDifficulty('nightmare')}
                        className={`border p-3.5 text-left transition-colors ${
                          difficulty === 'nightmare'
                            ? 'border-[#ef4444] bg-[#2a0c13]'
                            : 'border-white/10 bg-white/[0.02] hover:border-white/25'
                        }`}
                      >
                        <div className="font-display text-sm font-bold tracking-wider text-[#fca5a5] uppercase">
                          Pesadilla
                        </div>
                        <p className="mt-1 text-xs text-[#d1b0b8]">
                          +30% de daño recibido, enemigos más rápidos y letales.
                        </p>
                      </button>
                    </div>
                  </div>

                  {/* 3 Sector Deployment Rows */}
                  <div>
                    <div className="mb-2 text-[11px] font-semibold tracking-widest text-[#9f8db5] uppercase">
                      Despliegue por sector
                    </div>
                    <div className="divide-y divide-white/10 border border-white/10">
                      {CAMPAIGN_SECTORS.map((sector) => {
                        const rec = records[sector.index];
                        return (
                          <div
                            key={sector.index}
                            className="flex flex-wrap items-center justify-between gap-4 bg-white/[0.02] px-4 py-3.5 transition-colors hover:bg-white/[0.04]"
                          >
                            <div>
                              <div className="flex items-center gap-2.5 text-[11px] font-semibold tracking-wider uppercase">
                                <span className="text-[#9d88b8]">
                                  {sector.code}
                                </span>
                                <span aria-hidden="true" className="text-white/20">
                                  ·
                                </span>
                                <span
                                  className={
                                    sector.index === 2
                                      ? 'text-[#ef4444]'
                                      : sector.index === 1
                                        ? 'text-[#f59e0b]'
                                        : 'text-[#c084fc]'
                                  }
                                >
                                  Amenaza {sector.threat}
                                </span>
                              </div>
                              <div className="font-display mt-0.5 text-base font-bold text-white">
                                {sector.name}
                              </div>
                              <div className="text-xs text-[#9b89b2] tabular-nums">
                                {rec
                                  ? `Mejor tiempo ${formatTime(rec.bestTime)} · Récord ${rec.bestScore} pts`
                                  : sector.subtitle}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => onStart(sector.index)}
                              className="font-display h-9 border border-[#ef4444]/80 bg-[#dc2626]/90 px-4 text-xs font-bold tracking-widest text-white uppercase transition-colors hover:bg-[#ef4444]"
                            >
                              Desplegar
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {activePanel === 'arsenal' && (
                <div className="space-y-4">
                  <p className="text-xs leading-relaxed text-[#b7a5cc]">
                    Cada sector genera 1 nodo de arma garantizado y hasta 2 nodos secundarios con 60% de aparición, ponderados por rareza. El aro luminoso del suelo indica el nivel de rareza.
                  </p>

                  <div className="divide-y divide-white/10 border border-white/10">
                    {WEAPON_ORDER.map((id) => {
                      const def = WEAPONS[id];
                      const rule = spawnByWeapon[id];
                      const accent = rule ? rule.rarityColor : '#94a3b8';
                      const maxDmg =
                        def.splashDamage && def.splashDamage > 0
                          ? `${def.damage} + ${def.splashDamage} área`
                          : `${def.damage * def.pellets}`;
                      const cap = def.ammoType ? AMMO_CAPS[def.ammoType] : 0;

                      return (
                        <div
                          key={id}
                          className="grid grid-cols-[64px_1fr_auto] items-center gap-4 bg-white/[0.02] px-4 py-3"
                        >
                          <div className="flex h-12 w-16 items-center justify-center border border-white/10 bg-[#150e20] px-1.5">
                            <img
                              src={WEAPON_PREVIEW_SPRITES[id]}
                              alt={def.name}
                              className="max-h-10 max-w-full object-contain"
                              style={{ imageRendering: 'pixelated' }}
                            />
                          </div>

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-display text-sm font-bold text-white">
                                {def.slot}. {def.name}
                              </span>
                              <span
                                className="text-[11px] font-semibold tracking-wider uppercase"
                                style={{ color: accent }}
                              >
                                {rule ? rule.rarityLabel : 'Inicial'}
                              </span>
                            </div>

                            <div className="mt-1.5 flex items-center gap-3">
                              <div className="h-1.5 w-32 bg-white/10">
                                <div
                                  className="h-full"
                                  style={{
                                    width: rule ? `${rule.chancePct}%` : '100%',
                                    backgroundColor: accent,
                                  }}
                                />
                              </div>
                              <span
                                className="text-xs font-semibold tabular-nums"
                                style={{ color: accent }}
                              >
                                {rule ? `${rule.chancePct}% aparición` : 'Equipada'}
                              </span>
                            </div>
                          </div>

                          <div className="text-right text-xs tabular-nums">
                            <div className="font-semibold text-white">
                              {maxDmg} daño
                            </div>
                            <div className="text-[11px] text-[#9c8ab3]">
                              {rule ? `+${rule.pickupAmmo} al recoger` : '45 inicio'} · máx. {cap}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {activePanel === 'bestiary' && (
                <div className="grid grid-cols-1 gap-5 md:grid-cols-[215px_1fr]">
                  {/* Creature selector list */}
                  <div className="flex flex-col gap-1.5">
                    {BESTIARY.map((monster) => {
                      const active = monster.id === selectedEnemy.id;
                      return (
                        <button
                          key={monster.id}
                          type="button"
                          onClick={() => setSelectedEnemyId(monster.id)}
                          className={`flex items-center gap-3 border px-3 py-2 text-left transition-colors ${
                            active
                              ? 'border-[#ef4444]/80 bg-[#24101a]'
                              : 'border-white/10 bg-white/[0.02] hover:border-white/25'
                          }`}
                        >
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-[#160f22]">
                            <img
                              src={monster.spriteUrl}
                              alt={monster.name}
                              className="max-h-8 max-w-8 object-contain"
                              style={{ imageRendering: 'pixelated' }}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-display text-xs font-bold text-white">
                              {monster.name}
                            </div>
                            <div
                              className="text-[10px] font-semibold tracking-wider uppercase"
                              style={{ color: monster.accentColor }}
                            >
                              {monster.tierLabel}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Creature Dossier */}
                  <div className="space-y-4">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                      <div
                        className="flex h-32 w-full shrink-0 items-center justify-center border bg-gradient-to-b from-[#1a1026] to-[#1d0a12] sm:h-34 sm:w-34"
                        style={{ borderColor: selectedEnemy.borderColor }}
                      >
                        <img
                          src={selectedEnemy.spriteUrl}
                          alt={selectedEnemy.name}
                          className="max-h-28 max-w-28 object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.8)]"
                          style={{ imageRendering: 'pixelated' }}
                        />
                      </div>

                      <div className="flex-1">
                        <div className="flex items-center justify-between text-[11px] font-semibold tracking-wider uppercase">
                          <span style={{ color: selectedEnemy.accentColor }}>
                            Nivel {selectedEnemy.tierLabel}
                          </span>
                          <span className="text-[#9683ad]">
                            {selectedEnemy.habitat}
                          </span>
                        </div>
                        <h3 className="font-display mt-1 text-2xl font-bold text-white">
                          {selectedEnemy.name}
                        </h3>
                        <div className="text-xs text-[#b5a3c9]">
                          {selectedEnemy.epithet}
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-3 border-y border-white/10 py-2.5 text-xs tabular-nums">
                          <div>
                            <div className="text-[10px] tracking-wider text-[#917fa8] uppercase">
                              Vitalidad
                            </div>
                            <div className="font-display text-base font-bold text-white">
                              {selectedEnemy.hp} PV
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] tracking-wider text-[#917fa8] uppercase">
                              Daño al jugador
                            </div>
                            <div
                              className="font-display text-base font-bold"
                              style={{ color: selectedEnemy.accentColor }}
                            >
                              {selectedEnemy.damageLabel}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2.5 text-xs leading-relaxed">
                      <p className="text-[#dbd0ea]">{selectedEnemy.lore}</p>
                      <div className="border-t border-white/10 pt-2.5 text-[#c8b5c5]">
                        <span className="font-semibold text-white">
                          Ataque:{' '}
                        </span>
                        {selectedEnemy.attackPattern}
                      </div>
                      <div className="text-[#d4bcc7]">
                        <span className="font-semibold text-[#fca5a5]">
                          Táctica:{' '}
                        </span>
                        {selectedEnemy.tacticalNote}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activePanel === 'options' && (
                <div className="space-y-6">
                  {/* Mouse Sensitivity */}
                  <div>
                    <div className="mb-2 flex items-center justify-between text-xs">
                      <label
                        htmlFor="title-sens-slider"
                        className="font-semibold tracking-wider text-[#cfc3de] uppercase"
                      >
                        Sensibilidad del ratón
                      </label>
                      <span className="font-display text-sm font-bold text-white tabular-nums">
                        {sensitivity.toFixed(1)}x
                      </span>
                    </div>
                    <input
                      id="title-sens-slider"
                      type="range"
                      min={0.4}
                      max={2.4}
                      step={0.1}
                      value={sensitivity}
                      onChange={(e) =>
                        onChangeSensitivity(Number(e.target.value))
                      }
                      className="w-full accent-[#dc2626]"
                    />
                  </div>

                  {/* Audio Toggle */}
                  <div className="flex items-center justify-between border-y border-white/10 py-3.5">
                    <div>
                      <div className="text-xs font-semibold tracking-wider text-white uppercase">
                        Audio maestro
                      </div>
                      <div className="text-xs text-[#9e8bb5]">
                        Música heavy metal, efectos de armas y voces demoníacas
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onToggleMute}
                      className="h-9 border border-white/15 bg-white/[0.04] px-4 text-xs font-semibold text-white transition-colors hover:border-[#c084fc]"
                    >
                      {muted ? 'Activar audio' : 'Silenciar'}
                    </button>
                  </div>

                  {/* Controls Mapping Table */}
                  <div>
                    <div className="mb-2.5 text-[11px] font-semibold tracking-widest text-[#9f8db5] uppercase">
                      Controles de combate
                    </div>
                    <div className="grid grid-cols-1 gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
                      {CONTROLS_LIST.map(([keyLabel, action]) => (
                        <div
                          key={keyLabel}
                          className="flex items-center justify-between border-b border-white/[0.07] pb-1.5"
                        >
                          <span className="text-[#b7a5cc]">{action}</span>
                          <span className="font-display font-bold text-white">
                            {keyLabel}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
