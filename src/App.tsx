import { useCallback, useEffect, useRef, useState } from 'react';
import { AutomapOverlay } from './components/AutomapOverlay';
import { GameHud } from './components/GameHud';
import { GameModals } from './components/GameModals';
import { TitleScreen } from './components/TitleScreen';
import { Doom64Engine } from './game/engine';
import { loadRecords, loadSettings, saveSettings } from './game/storage';
import type {
  AutomapSnapshot,
  Difficulty,
  HudSnapshot,
  LevelRecord,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  levelIndex: 0,
  levelName: 'Estación Purgatorio',
  levelSubtitle: 'Sector 01 · Corredores de Cuarentena',
  health: 100,
  maxHealth: 100,
  armor: 0,
  activeWeapon: 'pistol',
  ownedWeapons: {
    pistol: true,
    shotgun: false,
    superShotgun: false,
    plasma: false,
    rocket: false,
  },
  ammo: { bullets: 45, shells: 0, cells: 0, rockets: 0 },
  keys: { red: false, blue: false, yellow: false },
  kills: 0,
  totalEnemies: 0,
  secrets: 0,
  totalSecrets: 0,
  score: 0,
  elapsedSeconds: 0,
  damageFlash: 0,
  damageIndicatorAngle: 0,
  damageIndicatorAlpha: 0,
  pickupFlash: 0,
  hitMarker: 0,
  message: '',
  messageAccent: 'neutral',
  boss: null,
  dashCharge: 1,
  comboCount: 0,
  comboTimer: 0,
  pointerLocked: false,
  canInteractHint: null,
  lastLevelStats: null,
  campaignStats: [],
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<Doom64Engine | null>(null);

  const [initialSettings] = useState(() => loadSettings());
  const [difficulty, setDifficulty] = useState<Difficulty>('standard');
  const [sensitivity, setSensitivity] = useState(initialSettings.sensitivity);
  const [muted, setMuted] = useState(initialSettings.muted);
  const [automapOpen, setAutomapOpen] = useState(false);
  const [automapData, setAutomapData] = useState<AutomapSnapshot | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [records, setRecords] = useState<Record<number, LevelRecord>>(() =>
    loadRecords(),
  );
  const [webglError, setWebglError] = useState<string | null>(null);

  // Mount isolated Three.js engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new Doom64Engine(
      mount,
      {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
          if (
            snapshot.phase === 'level_complete' ||
            snapshot.phase === 'victory'
          ) {
            setRecords(loadRecords());
          }
        },
        onAutomapUpdate: (mapSnap) => {
          setAutomapData(mapSnap);
        },
        onWebglError: (msg) => {
          setWebglError(msg);
        },
      },
      initialSettings,
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [initialSettings]);

  // Sync automap flag to engine
  useEffect(() => {
    engineRef.current?.setAutomapOpen(automapOpen);
  }, [automapOpen]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      if (
        !prev &&
        engineRef.current &&
        (!engineRef.current.isMusicPlaying() ||
          engineRef.current.justUnlockedFromGesture())
      ) {
        engineRef.current.unlockAudio();
        return false;
      }
      const next = !prev;
      engineRef.current?.setMuted(next);
      saveSettings({ sensitivity, muted: next });
      return next;
    });
  }, [sensitivity]);

  const handleChangeSensitivity = useCallback(
    (val: number) => {
      setSensitivity(val);
      engineRef.current?.setSensitivity(val);
      saveSettings({ sensitivity: val, muted });
    },
    [muted],
  );

  const handleStart = useCallback(
    (startLevelIndex = 0) => {
      setAutomapOpen(false);
      engineRef.current?.startNewCampaign(difficulty, startLevelIndex);
    },
    [difficulty],
  );

  const handleNextLevel = useCallback(() => {
    setAutomapOpen(false);
    engineRef.current?.nextLevel();
  }, []);

  const handleRestartLevel = useCallback(() => {
    setAutomapOpen(false);
    engineRef.current?.restartCurrentLevel();
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.resumeGame();
  }, []);

  const handleReturnTitle = useCallback(() => {
    setAutomapOpen(false);
    engineRef.current?.returnToTitle();
  }, []);

  const handleRequestLock = useCallback(() => {
    engineRef.current?.requestPointerLock();
  }, []);

  // Global keyboard shortcuts for shell transitions (Enter/Space on menus, Tab automap, M mute)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;

      if (e.code === 'KeyM') {
        handleToggleMute();
        return;
      }

      if (hud.phase === 'playing' && e.code === 'Tab') {
        e.preventDefault();
        setAutomapOpen((prev) => !prev);
        return;
      }

      if (
        hud.phase === 'level_complete' &&
        (e.code === 'Enter' || e.code === 'Space')
      ) {
        e.preventDefault();
        handleNextLevel();
      } else if (
        hud.phase === 'dead' &&
        (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyR')
      ) {
        e.preventDefault();
        handleRestartLevel();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    hud.phase,
    handleStart,
    handleNextLevel,
    handleRestartLevel,
    handleToggleMute,
  ]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#09060d]">
      {/* Isolated WebGL Viewport Container */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 h-full w-full"
        aria-label="Vista 3D de ABISMO 64"
      />

      {webglError && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#09060d] p-8 text-center">
          <div className="max-w-md border border-[#7f1d1d] bg-[#140f1d] p-6">
            <h1 className="font-display mb-2 text-2xl font-bold text-[#ef4444]">
              WebGL no disponible
            </h1>
            <p className="text-sm text-[#cfc3de]">{webglError}</p>
          </div>
        </div>
      )}

      {hud.phase === 'title' && (
        <TitleScreen
          difficulty={difficulty}
          onChangeDifficulty={setDifficulty}
          sensitivity={sensitivity}
          onChangeSensitivity={handleChangeSensitivity}
          onStart={handleStart}
          muted={muted}
          onToggleMute={handleToggleMute}
          records={records}
        />
      )}

      {hud.phase === 'playing' && (
        <>
          <GameHud
            hud={hud}
            muted={muted}
            automapOpen={automapOpen}
            onToggleMute={handleToggleMute}
            onToggleAutomap={() => setAutomapOpen((v) => !v)}
            onRequestLock={handleRequestLock}
          />
          {automapOpen && <AutomapOverlay data={automapData} />}
        </>
      )}

      <GameModals
        hud={hud}
        sensitivity={sensitivity}
        muted={muted}
        records={records}
        onChangeSensitivity={handleChangeSensitivity}
        onToggleMute={handleToggleMute}
        onResume={handleResume}
        onRestartLevel={handleRestartLevel}
        onNextLevel={handleNextLevel}
        onReturnTitle={handleReturnTitle}
      />
    </main>
  );
}
