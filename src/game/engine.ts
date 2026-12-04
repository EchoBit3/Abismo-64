import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import { CELL_SIZE, LEVELS, WALL_HEIGHT } from './levels';
import {
  buildCompositeBarrelMesh,
  createSharedBarrelAssets,
  type SharedBarrelAssets,
} from './props3d';
import {
  createEnemyShaderMaterial,
  createPostProcessPipeline,
  type PostProcessPipeline,
} from './shaders';
import {
  createSpriteLibrary,
  type ProjectileSpriteKind,
  type SpriteFrameTex,
  type SpriteLibrary,
} from './sprites';
import { saveLevelRecord } from './storage';
import { createWorldMaterials, type WorldMaterialSet } from './textures';
import type {
  AmmoType,
  AutomapEntity,
  AutomapSnapshot,
  Difficulty,
  EnemyType,
  GamePhase,
  HudSnapshot,
  HudWeaponAnimState,
  KeyColor,
  LevelDef,
  LevelStats,
  PickupType,
  PropType,
  WeaponId,
} from './types';
import {
  createWeaponAssets,
  createWeaponPickupBillboard,
  FirstPersonWeaponRig,
  type WeaponAssetSet,
} from './weaponModels';
import {
  AMMO_CAPS,
  rollRandomWeaponPickup,
  WEAPON_ORDER,
  WEAPON_RULE_BY_PICKUP,
  WEAPONS,
} from './weapons';

// Pre-allocated math helpers outside the render loop (zero GC)
const _v1 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _ambColor = new THREE.Color();

interface DoorRuntime {
  gx: number;
  gz: number;
  kind: 'door' | 'secret' | 'exit';
  keyRequired: KeyColor | null;
  mesh: THREE.Mesh;
  openProgress: number;
  targetOpen: number;
  autoCloseTimer: number;
  discovered: boolean;
}

interface EnemyRuntime {
  id: number;
  type: EnemyType;
  x: number;
  z: number;
  y: number;
  radius: number;
  height: number;
  hp: number;
  maxHp: number;
  speed: number;
  state: 'idle' | 'chase' | 'windup' | 'attack' | 'pain' | 'dead';
  stateTimer: number;
  windupDuration: number;
  deathTimer: number;
  attackCooldown: number;
  animTimer: number;
  lungeTimer: number;
  lungeDirX: number;
  lungeDirZ: number;
  burstRemaining: number;
  burstTimer: number;
  strafeSign: number;
  hitFlash: number;
  windupGlow: number;
  attackFlash: number;
  attackScale: number;
  dissolve: number;
  pathTimer: number;
  waypointX: number;
  waypointZ: number;
  hasWaypoint: boolean;
  dodgeTimer: number;
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  shadowMesh: THREE.Mesh;
  phase: 1 | 2;
  attackCycle: number;
  ambientSoundTimer: number;
  painSoundCooldown: number;
}

interface PickupRuntime {
  type: PickupType;
  x: number;
  z: number;
  baseY: number;
  collected: boolean;
  isWeaponBillboard: boolean;
  mesh: THREE.Object3D;
  material?: THREE.SpriteMaterial;
  disposeExtra?: () => void;
}

interface PropRuntime {
  type: PropType;
  x: number;
  z: number;
  hp: number;
  destroyed: boolean;
  mesh: THREE.Object3D;
  material?: THREE.SpriteMaterial;
}

interface ProjectileRuntime {
  active: boolean;
  fromPlayer: boolean;
  kind: ProjectileSpriteKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  splashRadius: number;
  splashDamage: number;
  life: number;
  trailTimer: number;
  mesh: THREE.Sprite;
  material: THREE.SpriteMaterial;
}

interface EffectBillboardRuntime {
  active: boolean;
  kind: 'explosion' | 'teleport';
  x: number;
  y: number;
  z: number;
  timer: number;
  duration: number;
  mesh: THREE.Sprite;
  material: THREE.SpriteMaterial;
}

interface ParticleRuntime {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
}

interface FlickerLight {
  light: THREE.PointLight;
  baseIntensity: number;
  phase: number;
  flicker: boolean;
}

const ENEMY_CONFIG: Record<
  EnemyType,
  {
    hp: number;
    speed: number;
    radius: number;
    height: number;
    scale: number;
    hoverY: number;
    score: number;
    windup: number;
    cooldown: number;
  }
> = {
  zombie: {
    hp: 55,
    speed: 3.1,
    radius: 0.68,
    height: 2.35,
    scale: 2.55,
    hoverY: 0,
    score: 120,
    windup: 0.36,
    cooldown: 1.12,
  },
  imp: {
    hp: 105,
    speed: 3.9,
    radius: 0.72,
    height: 2.45,
    scale: 2.7,
    hoverY: 0,
    score: 220,
    windup: 0.36,
    cooldown: 1.08,
  },
  pinky: {
    hp: 170,
    speed: 5.5,
    radius: 0.86,
    height: 2.45,
    scale: 2.85,
    hoverY: 0,
    score: 340,
    windup: 0.26,
    cooldown: 0.72,
  },
  cacodemon: {
    hp: 245,
    speed: 3.8,
    radius: 0.92,
    height: 2.65,
    scale: 3.0,
    hoverY: 0.85,
    score: 520,
    windup: 0.4,
    cooldown: 1.12,
  },
  boss: {
    hp: 1450,
    speed: 4.1,
    radius: 1.35,
    height: 4.2,
    scale: 4.6,
    hoverY: 0,
    score: 4000,
    windup: 0.42,
    cooldown: 0.96,
  },
};

const BASE_FOV = 76;
const DASH_COOLDOWN = 1.1;
const DASH_DURATION = 0.15;
const COMBO_WINDOW = 4.6;

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onAutomapUpdate: (snapshot: AutomapSnapshot) => void;
  onWebglError?: (message: string) => void;
}

export class Doom64Engine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;

  private isSoftwareGl: boolean;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private worldMats!: WorldMaterialSet;
  private sprites!: SpriteLibrary;
  private weaponAssets!: WeaponAssetSet;
  private weaponRig!: FirstPersonWeaponRig;
  private postProcess: PostProcessPipeline | null = null;
  private enemyGeos!: Record<EnemyType, THREE.PlaneGeometry>;
  private sound = new SoundEngine();

  private levelGroup = new THREE.Group();
  private levelDisposables: Array<
    THREE.BufferGeometry | THREE.Material | THREE.Texture
  > = [];
  private barrelAssets!: SharedBarrelAssets;
  private muzzleLight!: THREE.PointLight;
  private playerLight!: THREE.PointLight;
  private flickerLights: FlickerLight[] = [];

  private frameId = 0;
  private destroyed = false;
  private lastTimestamp = 0;
  private hudSyncAccum = 0;
  private automapOpen = false;

  // Game state
  private phase: GamePhase = 'title';
  private difficulty: Difficulty = 'standard';
  private sensitivity = 1.0;
  private levelIndex = 0;
  private levelDef: LevelDef = LEVELS[0];
  private gridWidth = 0;
  private gridHeight = 0;
  private visited: boolean[] = [];

  // Entities
  private doors: DoorRuntime[] = [];
  private doorMap = new Map<string, DoorRuntime>();
  private enemies: EnemyRuntime[] = [];
  private pickups: PickupRuntime[] = [];
  private props: PropRuntime[] = [];
  private projectiles: ProjectileRuntime[] = [];
  private effects: EffectBillboardRuntime[] = [];
  private particles: ParticleRuntime[] = [];
  private shadowGeo = new THREE.CircleGeometry(0.65, 12);
  private shadowMat = new THREE.MeshBasicMaterial({
    color: 0x050208,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });

  // Player state
  private playerX = 0;
  private playerZ = 0;
  private playerYaw = 0;
  private playerPitch = 0;
  private playerVx = 0;
  private playerVz = 0;
  private playerRoll = 0;
  private currentFov = BASE_FOV;
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashDirX = 0;
  private dashDirZ = 0;

  private health = 100;
  private readonly maxHealth = 100;
  private armor = 0;
  private activeWeapon: WeaponId = 'pistol';
  private pendingWeapon: WeaponId | null = null;
  private emptyPistolAttempts = 0;
  private ownedWeapons: Record<WeaponId, boolean> = {
    pistol: true,
    shotgun: false,
    superShotgun: false,
    plasma: false,
    rocket: false,
  };
  private ammo: Record<AmmoType, number> = {
    bullets: 65,
    shells: 10,
    cells: 0,
    rockets: 0,
  };
  private keys: Record<KeyColor, boolean> = {
    red: false,
    blue: false,
    yellow: false,
  };

  // Combat feel, shaders & frenzy streak
  private weaponAnim: HudWeaponAnimState = {
    weaponId: 'pistol',
    fireTimer: 0,
    fireDuration: 0.16,
    bobPhase: 0,
    bobAmount: 0,
    swayX: 0,
    switchProgress: 1,
  };
  private fireCooldown = 0;
  private muzzleTimer = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private recoilPitch = 0;
  private damageFlash = 0;
  private damageIndicatorAlpha = 0;
  private damageSourceX = 0;
  private damageSourceZ = 0;
  private hasDamageSource = false;
  private pickupFlash = 0;
  private hitMarker = 0;
  private chromaPulse = 0;
  private comboCount = 0;
  private comboTimer = 0;

  // Stats & messaging
  private kills = 0;
  private totalEnemies = 0;
  private secrets = 0;
  private totalSecrets = 0;
  private score = 0;
  private elapsedSeconds = 0;
  private lastLevelStats: LevelStats | null = null;
  private campaignStats: LevelStats[] = [];
  private message = '';
  private messageTimer = 0;
  private messageAccent: HudSnapshot['messageAccent'] = 'neutral';
  private canInteractHint: string | null = null;

  private titleTime = 0;

  // Input state
  private heldKeys = new Set<string>();
  private mouseDown = false;
  private pointerLocked = false;
  private isDraggingLook = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private nextEnemyId = 1;
  private enemyVocalCooldown = 0;

  constructor(
    container: HTMLElement,
    callbacks: EngineCallbacks,
    initialSettings: { sensitivity: number; muted: boolean },
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.sensitivity = initialSettings.sensitivity;
    this.sound.setMuted(initialSettings.muted);
    this.isSoftwareGl = detectSoftwareGl();

    this.initThree();
    this.initPools();
    this.loadLevel(0, true);
    this.bindEvents();
    this.emitHud(true);

    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  public setAutomapOpen(open: boolean) {
    this.automapOpen = open;
    if (open) {
      this.emitAutomap();
    }
  }

  public setDifficulty(diff: Difficulty) {
    this.difficulty = diff;
  }

  public setSensitivity(sens: number) {
    this.sensitivity = Math.min(2.5, Math.max(0.4, sens));
  }

  public setMuted(muted: boolean) {
    this.sound.setMuted(muted);
  }

  public isMusicPlaying(): boolean {
    return this.sound.isMusicPlaying();
  }

  public justUnlockedFromGesture(): boolean {
    return this.sound.justUnlockedFromGesture();
  }

  public unlockAudio() {
    this.sound.unlock();
  }

  public startNewCampaign(difficulty: Difficulty, startLevelIndex = 0) {
    this.sound.unlock();
    this.difficulty = difficulty;
    this.campaignStats = [];
    this.lastLevelStats = null;
    this.score = 0;
    this.resetPlayerFull();

    const targetIdx = Math.max(0, Math.min(LEVELS.length - 1, startLevelIndex));
    if (targetIdx >= 1) {
      this.armor = 15;
      this.ownedWeapons.shotgun = true;
      this.ammo.shells = 6;
    }
    if (targetIdx >= 2) {
      this.armor = 25;
      this.ownedWeapons.superShotgun = true;
      this.ownedWeapons.plasma = true;
      this.ammo.shells = 8;
      this.ammo.cells = 18;
    }

    this.loadLevel(targetIdx, false);
    this.phase = 'playing';
    this.sound.setDroneLevel(true);
    const intro =
      targetIdx === 0
        ? 'Encuentra la Llave Roja · Shift o Clic Der. para Dash'
        : targetIdx === 1
          ? 'Busca la Llave Azul y desbloquea el Laboratorio de Plasma'
          : 'Enfrenta al Ciber-Arconte en el Sanctum del Abismo';
    this.showMessage(`${this.levelDef.name} — ${intro}`, 'violet', 4.0);
    this.requestPointerLock();
    this.emitHud(true);
  }

  public nextLevel() {
    this.sound.unlock();
    const nextIdx = this.levelIndex + 1;
    if (nextIdx >= LEVELS.length) {
      this.phase = 'victory';
      this.releasePointerLock();
      this.emitHud(true);
      return;
    }
    this.loadLevel(nextIdx, false);
    this.phase = 'playing';
    this.sound.setDroneLevel(true);
    const objective =
      nextIdx === 1
        ? 'Busca la Llave Azul y desbloquea el Laboratorio de Plasma'
        : 'Consigue el Lanzacohetes y destruye al Ciber-Arconte';
    this.showMessage(`${this.levelDef.name} — ${objective}`, 'crimson', 4.5);
    this.requestPointerLock();
    this.emitHud(true);
  }

  public restartCurrentLevel() {
    this.sound.unlock();
    this.health = 100;
    this.armor = Math.max(this.armor, this.levelIndex === 1 ? 15 : this.levelIndex >= 2 ? 25 : 0);
    this.ammo.bullets = Math.max(this.ammo.bullets, 45);
    this.emptyPistolAttempts = 0;
    if (this.levelIndex >= 1) {
      this.ownedWeapons.shotgun = true;
      this.ammo.shells = Math.max(this.ammo.shells, 6);
    }
    if (this.levelIndex >= 2) {
      this.ownedWeapons.superShotgun = true;
      this.ownedWeapons.plasma = true;
      this.ammo.shells = Math.max(this.ammo.shells, 8);
      this.ammo.cells = Math.max(this.ammo.cells, 18);
    }
    this.loadLevel(this.levelIndex, false);
    this.phase = 'playing';
    this.sound.setDroneLevel(true);
    this.requestPointerLock();
    this.emitHud(true);
  }

  public resumeGame() {
    if (this.phase !== 'paused') return;
    this.sound.unlock();
    this.phase = 'playing';
    this.sound.setDroneLevel(true);
    this.requestPointerLock();
    this.emitHud(true);
  }

  public pauseGame() {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.clearInputs();
    this.sound.setDroneLevel(false);
    this.releasePointerLock();
    this.emitHud(true);
  }

  public returnToTitle() {
    this.phase = 'title';
    this.clearInputs();
    this.sound.setDroneLevel(false);
    this.releasePointerLock();
    this.loadLevel(0, true);
    this.emitHud(true);
  }

  public requestPointerLock() {
    const el = this.renderer?.domElement;
    if (!el || document.pointerLockElement === el) return;
    try {
      const maybePromise = el.requestPointerLock?.() as
        | Promise<void>
        | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {});
      }
    } catch {
      // Fallback drag/keyboard look stays active
    }
  }

  private releasePointerLock() {
    try {
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    } catch {
      // ignore
    }
  }

  private resetPlayerFull() {
    this.health = 100;
    this.armor = 0;
    this.emptyPistolAttempts = 0;
    this.ownedWeapons = {
      pistol: true,
      shotgun: false,
      superShotgun: false,
      plasma: false,
      rocket: false,
    };
    this.ammo = {
      bullets: 45,
      shells: 0,
      cells: 0,
      rockets: 0,
    };
    this.activeWeapon = 'pistol';
    this.pendingWeapon = null;
    this.weaponAnim.weaponId = 'pistol';
    this.weaponAnim.switchProgress = 1;
    this.weaponAnim.fireTimer = 0;
  }

  private initThree() {
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(BASE_FOV, w / h, 0.1, 260);
    this.camera.rotation.order = 'YXZ';

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      this.callbacks.onWebglError?.(
        'No se pudo inicializar WebGL en este navegador.',
      );
      return;
    }

    const dpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(w, h);

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    this.container.innerHTML = '';
    this.container.appendChild(canvas);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04,
    ).texture;
    // Restrained studio IBL so gritty 90s pixel metal keeps deep shadows instead of looking plasticky
    this.scene.environmentIntensity = 0.24;
    pmremGenerator.dispose();

    this.worldMats = createWorldMaterials(this.renderer);
    this.barrelAssets = createSharedBarrelAssets(this.renderer);
    this.sprites = createSpriteLibrary();
    this.weaponAssets = createWeaponAssets();

    this.weaponRig = new FirstPersonWeaponRig(this.weaponAssets);
    this.weaponRig.resize(w / h);

    if (!this.isSoftwareGl) {
      this.postProcess = createPostProcessPipeline(
        Math.round(w * dpr),
        Math.round(h * dpr),
      );
    }

    // One PlaneGeometry per enemy class matched to each Freedoom sprite's natural aspect ratio
    this.enemyGeos = {
      zombie: new THREE.PlaneGeometry(
        ENEMY_CONFIG.zombie.scale * this.sprites.enemySets.zombie.aspect,
        ENEMY_CONFIG.zombie.scale,
      ),
      imp: new THREE.PlaneGeometry(
        ENEMY_CONFIG.imp.scale * this.sprites.enemySets.imp.aspect,
        ENEMY_CONFIG.imp.scale,
      ),
      pinky: new THREE.PlaneGeometry(
        ENEMY_CONFIG.pinky.scale * this.sprites.enemySets.pinky.aspect,
        ENEMY_CONFIG.pinky.scale,
      ),
      cacodemon: new THREE.PlaneGeometry(
        ENEMY_CONFIG.cacodemon.scale * this.sprites.enemySets.cacodemon.aspect,
        ENEMY_CONFIG.cacodemon.scale,
      ),
      boss: new THREE.PlaneGeometry(
        ENEMY_CONFIG.boss.scale * this.sprites.enemySets.boss.aspect,
        ENEMY_CONFIG.boss.scale,
      ),
    };

    this.muzzleLight = new THREE.PointLight(0xff9944, 0, 24, 1.4);
    this.playerLight = new THREE.PointLight(0xebd8b8, 2.6, 26, 1.35);
    this.scene.add(this.muzzleLight, this.playerLight);
    this.scene.add(this.levelGroup);

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.pauseGame();
    });
  }

  private initPools() {
    // 60 projectile slots for frantic demon hordes & Cyber-Archon bullet hell
    for (let i = 0; i < 60; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.sprites.projectiles.imp[0],
        transparent: true,
        depthWrite: false,
      });
      const mesh = new THREE.Sprite(mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.projectiles.push({
        active: false,
        fromPlayer: false,
        kind: 'imp',
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        damage: 0,
        splashRadius: 0,
        splashDamage: 0,
        life: 0,
        trailTimer: 0,
        mesh,
        material: mat,
      });
    }

    // Explosion + Teleport rift billboard pool (18 slots)
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.sprites.explosionFrames[0],
        transparent: true,
        depthWrite: false,
      });
      const mesh = new THREE.Sprite(mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.effects.push({
        active: false,
        kind: 'explosion',
        x: 0,
        y: 0,
        z: 0,
        timer: 0,
        duration: 0.42,
        mesh,
        material: mat,
      });
    }

    // Pixel particle pool (96 cubes)
    const pGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    for (let i = 0; i < 96; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
      const mesh = new THREE.Mesh(pGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.4,
        mesh,
        material: mat,
      });
    }
  }

  private clearLevelScene() {
    while (this.levelGroup.children.length > 0) {
      this.levelGroup.remove(this.levelGroup.children[0]);
    }
    this.levelDisposables.forEach((d) => d.dispose());
    this.levelDisposables = [];

    for (const e of this.enemies) e.material.dispose();
    for (const p of this.pickups) {
      if (p.material) {
        p.material.dispose();
      }
      p.disposeExtra?.();
    }
    for (const pr of this.props) {
      pr.material?.dispose();
    }

    this.doors = [];
    this.doorMap.clear();
    this.enemies = [];
    this.pickups = [];
    this.props = [];
    this.flickerLights = [];

    for (const proj of this.projectiles) {
      proj.active = false;
      proj.mesh.visible = false;
    }
    for (const eff of this.effects) {
      eff.active = false;
      eff.mesh.visible = false;
    }
    for (const part of this.particles) {
      part.active = false;
      part.mesh.visible = false;
    }
  }

  private gridToWorld(gx: number, gz: number): { x: number; z: number } {
    return {
      x: (gx + 0.5) * CELL_SIZE,
      z: (gz + 0.5) * CELL_SIZE,
    };
  }

  private worldToGrid(x: number, z: number): { gx: number; gz: number } {
    return {
      gx: Math.floor(x / CELL_SIZE),
      gz: Math.floor(z / CELL_SIZE),
    };
  }

  private spawnEnemyAt(
    type: EnemyType,
    gx: number,
    gz: number,
    wakeImmediately = false,
  ): EnemyRuntime {
    const p = this.gridToWorld(gx, gz);
    const cfg = ENEMY_CONFIG[type];
    const hpScale = this.difficulty === 'nightmare' ? 1.28 : 1.0;
    const speedScale = this.difficulty === 'nightmare' ? 1.24 : 1.0;

    const mat = createEnemyShaderMaterial(
      this.sprites.enemySets[type].walk[0].tex,
      this.levelDef.fogColor,
      this.levelDef.fogDensity,
      cfg.scale,
    );
    const mesh = new THREE.Mesh(this.enemyGeos[type], mat);
    mesh.frustumCulled = false; // Billboard vertex shader expands in view-space
    const y = cfg.scale * 0.5 + cfg.hoverY;
    mesh.position.set(p.x, y, p.z);
    this.levelGroup.add(mesh);

    const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.setScalar(cfg.radius * 1.45);
    shadow.position.set(p.x, 0.03, p.z);
    this.levelGroup.add(shadow);

    const maxHp = Math.round(cfg.hp * hpScale);
    const enemy: EnemyRuntime = {
      id: this.nextEnemyId++,
      type,
      x: p.x,
      z: p.z,
      y,
      radius: cfg.radius,
      height: cfg.height,
      hp: maxHp,
      maxHp,
      speed: cfg.speed * speedScale,
      state: wakeImmediately ? 'chase' : 'idle',
      stateTimer: 0,
      windupDuration: cfg.windup,
      deathTimer: 0,
      attackCooldown: wakeImmediately ? 0.3 : 0.25 + Math.random() * 0.4,
      animTimer: Math.random() * 4,
      lungeTimer: 0,
      lungeDirX: 0,
      lungeDirZ: 0,
      burstRemaining: 0,
      burstTimer: 0,
      strafeSign: Math.random() < 0.5 ? 1 : -1,
      hitFlash: 0,
      windupGlow: 0,
      attackFlash: 0,
      attackScale: 1.0,
      dissolve: 0,
      pathTimer: Math.random() * 0.25,
      waypointX: p.x,
      waypointZ: p.z,
      hasWaypoint: false,
      dodgeTimer: 0,
      mesh,
      material: mat,
      shadowMesh: shadow,
      phase: 1,
      attackCycle: 0,
      ambientSoundTimer: 1.6 + Math.random() * 6.5,
      painSoundCooldown: 0,
    };

    this.enemies.push(enemy);
    this.totalEnemies += 1;
    return enemy;
  }

  private spawnPickupAtWorld(type: PickupType, x: number, z: number) {
    if (type.startsWith('weapon_')) {
      const weaponId = type.replace('weapon_', '') as WeaponId;
      const { group, dispose } = createWeaponPickupBillboard(
        weaponId,
        this.weaponAssets,
      );
      group.position.set(x, 0, z);
      this.levelGroup.add(group);
      this.pickups.push({
        type,
        x,
        z,
        baseY: 0,
        collected: false,
        isWeaponBillboard: true,
        mesh: group,
        disposeExtra: dispose,
      });
      return;
    }

    const entry = this.sprites.pickups[type];
    const mat = new THREE.SpriteMaterial({
      map: entry.frames[0],
      transparent: true,
      alphaTest: 0.2,
    });
    const sprite = new THREE.Sprite(mat);
    const isKey = type.startsWith('key_');
    let h = 0.95;
    let baseY = 0.56;
    if (isKey) {
      h = 1.48;
      baseY = 0.95;
    } else if (type === 'soulsphere') {
      h = 1.42;
      baseY = 0.92;
    } else if (type === 'armor' || type === 'megaArmor') {
      h = 1.24;
      baseY = 0.78;
    } else if (type === 'stimpack') {
      h = 0.72;
      baseY = h * 0.55;
    } else if (type === 'shells') {
      h = 0.78;
      baseY = h * 0.55;
    } else {
      h = 0.95;
      baseY = h * 0.55;
    }
    const w = h * entry.aspect;
    sprite.scale.set(w, h, 1);
    sprite.position.set(x, baseY, z);
    this.levelGroup.add(sprite);

    this.pickups.push({
      type,
      x,
      z,
      baseY,
      collected: false,
      isWeaponBillboard: false,
      mesh: sprite,
      material: mat,
    });
  }

  private loadLevel(index: number, isTitlePreview: boolean) {
    this.clearLevelScene();
    this.levelIndex = index;
    this.sound.setLevelMusic(index);
    const def = LEVELS[index];
    this.levelDef = def;
    this.gridHeight = def.grid.length;
    this.gridWidth = def.grid[0].length;
    this.visited = new Array(this.gridWidth * this.gridHeight).fill(false);

    this.keys = { red: false, blue: false, yellow: false };
    this.kills = 0;
    this.totalEnemies = 0;
    this.enemyVocalCooldown = 1.2;
    this.secrets = 0;
    this.totalSecrets = 0;
    this.elapsedSeconds = 0;
    this.playerVx = 0;
    this.playerVz = 0;
    this.playerPitch = 0;
    this.playerRoll = 0;
    this.currentFov = BASE_FOV;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.damageFlash = 0;
    this.damageIndicatorAlpha = 0;
    this.hasDamageSource = false;
    this.pickupFlash = 0;
    this.hitMarker = 0;
    this.chromaPulse = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.shakeIntensity = 0;
    this.recoilPitch = 0;
    this.canInteractHint = null;

    this.scene.background = new THREE.Color(def.fogColor);
    this.scene.fog = new THREE.FogExp2(def.fogColor, def.fogDensity);

    // Cohesive grimdark Doom/Freedoom atmospheric lighting rig (carves strong light/shadow pools)
    const hemi = new THREE.HemisphereLight(def.hemiSky, def.hemiGround, 1.15);
    this.levelGroup.add(hemi);

    const keyColor =
      def.wallTheme === 'industrial'
        ? 0xe8d5b5
        : def.wallTheme === 'foundry'
          ? 0xffcba4
          : 0xebb4a4;
    const keyDir = new THREE.DirectionalLight(keyColor, 0.78);
    keyDir.position.set(22, 36, 16);
    this.levelGroup.add(keyDir);

    const fillColor =
      def.wallTheme === 'industrial'
        ? 0x6f7c6b
        : def.wallTheme === 'foundry'
          ? 0x7c4e38
          : 0x683634;
    const fillDir = new THREE.DirectionalLight(fillColor, 0.36);
    fillDir.position.set(-20, 20, -18);
    this.levelGroup.add(fillDir);

    // Pick sector-authentic Freedoom wall, floor, ceiling, and hazard-trench materials
    const primaryWallMat =
      def.wallTheme === 'industrial'
        ? this.worldMats.wallIndustrial
        : def.wallTheme === 'foundry'
          ? this.worldMats.wallFoundry
          : this.worldMats.wallSanctum;
    const secondaryWallMat =
      def.wallTheme === 'sanctum'
        ? this.worldMats.stoneSanctum
        : this.worldMats.stoneBrick;
    const techOrShrineMat =
      def.wallTheme === 'sanctum'
        ? this.worldMats.shrineMarble
        : this.worldMats.techConsole;
    const floorBaseMat =
      def.wallTheme === 'industrial'
        ? this.worldMats.floorIndustrial
        : def.wallTheme === 'foundry'
          ? this.worldMats.floorFoundry
          : this.worldMats.floorCathedral;
    const ceilBaseMat =
      def.wallTheme === 'sanctum'
        ? this.worldMats.ceilingSanctum
        : this.worldMats.ceilingIndustrial;
    const trenchMat =
      def.wallTheme === 'industrial'
        ? this.worldMats.trenchSludge
        : def.wallTheme === 'foundry'
          ? this.worldMats.trenchLava
          : this.worldMats.trenchBlood;

    const worldW = this.gridWidth * CELL_SIZE;
    const worldH = this.gridHeight * CELL_SIZE;
    const floorGeo = new THREE.PlaneGeometry(worldW, worldH);
    floorGeo.rotateX(-Math.PI / 2);
    this.levelDisposables.push(floorGeo);

    const floorRepeatX = this.gridWidth * 2;
    const floorRepeatY = this.gridHeight * 2;
    const floorTex = floorBaseMat.map!.clone();
    floorTex.repeat.set(floorRepeatX, floorRepeatY);
    floorTex.needsUpdate = true;
    const floorBump = floorBaseMat.bumpMap?.clone() ?? null;
    if (floorBump) {
      floorBump.repeat.set(floorRepeatX, floorRepeatY);
      floorBump.needsUpdate = true;
    }
    const floorRough = floorBaseMat.roughnessMap?.clone() ?? null;
    if (floorRough) {
      floorRough.repeat.set(floorRepeatX, floorRepeatY);
      floorRough.needsUpdate = true;
    }
    const floorMat = floorBaseMat.clone();
    floorMat.map = floorTex;
    floorMat.bumpMap = floorBump;
    floorMat.roughnessMap = floorRough;
    this.levelDisposables.push(floorMat, floorTex);
    if (floorBump) this.levelDisposables.push(floorBump);
    if (floorRough) this.levelDisposables.push(floorRough);

    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.set(worldW / 2, 0, worldH / 2);
    this.levelGroup.add(floorMesh);

    const ceilGeo = new THREE.PlaneGeometry(worldW, worldH);
    ceilGeo.rotateX(Math.PI / 2);
    this.levelDisposables.push(ceilGeo);

    // 1x coffered ceiling panel per 5.0m structural bay so overhead girders align cleanly!
    const ceilTex = ceilBaseMat.map!.clone();
    ceilTex.repeat.set(this.gridWidth, this.gridHeight);
    ceilTex.needsUpdate = true;
    const ceilBump = ceilBaseMat.bumpMap?.clone() ?? null;
    if (ceilBump) {
      ceilBump.repeat.set(this.gridWidth, this.gridHeight);
      ceilBump.needsUpdate = true;
    }
    const ceilMat = ceilBaseMat.clone();
    ceilMat.map = ceilTex;
    ceilMat.bumpMap = ceilBump;
    this.levelDisposables.push(ceilMat, ceilTex);
    if (ceilBump) this.levelDisposables.push(ceilBump);

    const ceilMesh = new THREE.Mesh(ceilGeo, ceilMat);
    ceilMesh.position.set(worldW / 2, WALL_HEIGHT, worldH / 2);
    this.levelGroup.add(ceilMesh);

    const primaryCells: Array<[number, number]> = [];
    const secondaryCells: Array<[number, number]> = [];
    const crimsonCells: Array<[number, number]> = [];
    const techCells: Array<[number, number]> = [];
    const pillarCells: Array<[number, number]> = [];
    const walkwayCells: Array<[number, number]> = [];

    const isWallChar = (c: string) =>
      c === '#' || c === 'G' || c === 'C' || c === 'V';
    const isWalkChar = (c: string) => c === '.' || c === '@';

    const doorGeo = new THREE.BoxGeometry(CELL_SIZE, WALL_HEIGHT, CELL_SIZE);
    const doorLintelGeo = new THREE.BoxGeometry(
      CELL_SIZE + 0.34,
      0.56,
      CELL_SIZE + 0.34,
    );
    const doorJambGeo = new THREE.BoxGeometry(0.46, WALL_HEIGHT, 0.46);
    const doorThreshGeo = new THREE.PlaneGeometry(CELL_SIZE, CELL_SIZE + 0.6);
    doorThreshGeo.rotateX(-Math.PI / 2);
    const doorBeaconGeo = new THREE.BoxGeometry(
      CELL_SIZE * 0.48,
      0.16,
      CELL_SIZE + 0.4,
    );
    const doorCageGeo = new THREE.BoxGeometry(
      CELL_SIZE * 0.56,
      0.22,
      CELL_SIZE + 0.36,
    );
    this.levelDisposables.push(
      doorGeo,
      doorLintelGeo,
      doorJambGeo,
      doorThreshGeo,
      doorBeaconGeo,
      doorCageGeo,
    );

    const centerCol = Math.floor(this.gridWidth / 2);

    for (let gz = 0; gz < this.gridHeight; gz++) {
      const row = def.grid[gz];
      for (let gx = 0; gx < this.gridWidth; gx++) {
        const ch = row[gx];
        const pos = this.gridToWorld(gx, gz);

        if (ch === '@') {
          this.playerX = pos.x;
          this.playerZ = pos.z;
          this.playerYaw = def.startYaw;
          walkwayCells.push([gx, gz]);
        } else if (
          ch === '.' &&
          gx === centerCol &&
          gz > 1 &&
          gz < this.gridHeight - 2
        ) {
          walkwayCells.push([gx, gz]);
        } else if (ch === '#') {
          primaryCells.push([gx, gz]);
        } else if (ch === 'G') {
          secondaryCells.push([gx, gz]);
        } else if (ch === 'C') {
          crimsonCells.push([gx, gz]);
        } else if (ch === 'V') {
          techCells.push([gx, gz]);
        } else if (ch === 'P') {
          pillarCells.push([gx, gz]);
        } else if (
          ch === 'D' ||
          ch === 'R' ||
          ch === 'B' ||
          ch === 'Y' ||
          ch === 'S' ||
          ch === 'X'
        ) {
          let mat = this.worldMats.doorNeutral;
          let keyRequired: KeyColor | null = null;
          let kind: DoorRuntime['kind'] = 'door';
          let beaconHex: number | null = null;

          if (ch === 'R') {
            mat = this.worldMats.doorRed;
            keyRequired = 'red';
            beaconHex = 0xdc2626;
          } else if (ch === 'B') {
            mat = this.worldMats.doorBlue;
            keyRequired = 'blue';
            beaconHex = 0x2563eb;
          } else if (ch === 'Y') {
            mat = this.worldMats.doorYellow;
            keyRequired = 'yellow';
            beaconHex = 0xd97706;
          } else if (ch === 'S') {
            mat = this.worldMats.secretWall;
            kind = 'secret';
            this.totalSecrets++;
          } else if (ch === 'X') {
            mat = this.worldMats.exitDoor;
            kind = 'exit';
            beaconHex = 0xdc2626;
          }

          const mesh = new THREE.Mesh(doorGeo, mat);
          mesh.position.set(pos.x, WALL_HEIGHT / 2, pos.z);
          this.levelGroup.add(mesh);

          // Sculpted armored bulkhead frame: jamb pillars + heavy lintel + floor hazard threshold + beacon
          if (kind !== 'secret') {
            const lintel = new THREE.Mesh(
              doorLintelGeo,
              this.worldMats.trimIron,
            );
            lintel.position.set(pos.x, WALL_HEIGHT - 0.28, pos.z);
            this.levelGroup.add(lintel);

            const thresh = new THREE.Mesh(
              doorThreshGeo,
              this.worldMats.thresholdHazard,
            );
            const wallLeft = gx > 0 && isWallChar(def.grid[gz][gx - 1]);
            const wallRight =
              gx < this.gridWidth - 1 && isWallChar(def.grid[gz][gx + 1]);
            const northSouthPassage = wallLeft || wallRight;
            if (!northSouthPassage) {
              thresh.rotation.y = Math.PI / 2;
            }
            thresh.position.set(pos.x, 0.025, pos.z);
            this.levelGroup.add(thresh);

            // 4 armored iron corner jambs anchoring the blast door into surrounding walls
            const half = CELL_SIZE * 0.5;
            const jambOffsets: Array<[number, number]> = [
              [-half + 0.14, -half + 0.14],
              [half - 0.14, -half + 0.14],
              [-half + 0.14, half - 0.14],
              [half - 0.14, half - 0.14],
            ];
            for (const [jx, jz] of jambOffsets) {
              const jamb = new THREE.Mesh(
                doorJambGeo,
                this.worldMats.trimIron,
              );
              jamb.position.set(pos.x + jx, WALL_HEIGHT / 2, pos.z + jz);
              this.levelGroup.add(jamb);
            }

            if (beaconHex !== null) {
              const cage = new THREE.Mesh(
                doorCageGeo,
                this.worldMats.trimIron,
              );
              cage.position.set(pos.x, WALL_HEIGHT - 0.44, pos.z);
              this.levelGroup.add(cage);

              const beaconMat = new THREE.MeshStandardMaterial({
                color: beaconHex,
                emissive: new THREE.Color(beaconHex),
                emissiveIntensity: 1.65,
                roughness: 0.3,
              });
              this.levelDisposables.push(beaconMat);
              const beacon = new THREE.Mesh(doorBeaconGeo, beaconMat);
              beacon.position.set(pos.x, WALL_HEIGHT - 0.48, pos.z);
              this.levelGroup.add(beacon);
            }
          }

          const door: DoorRuntime = {
            gx,
            gz,
            kind,
            keyRequired,
            mesh,
            openProgress: 0,
            targetOpen: 0,
            autoCloseTimer: 0,
            discovered: false,
          };
          this.doors.push(door);
          this.doorMap.set(`${gx},${gz}`, door);
        }
      }
    }

    const wallGeo = new THREE.BoxGeometry(CELL_SIZE, WALL_HEIGHT, CELL_SIZE);
    this.levelDisposables.push(wallGeo);

    const buildWallBatch = (
      cells: Array<[number, number]>,
      mat: THREE.Material,
    ) => {
      if (cells.length === 0) return;
      const inst = new THREE.InstancedMesh(wallGeo, mat, cells.length);
      _scale.set(1, 1, 1);
      _quat.identity();
      cells.forEach(([gx, gz], i) => {
        const p = this.gridToWorld(gx, gz);
        _v1.set(p.x, WALL_HEIGHT / 2, p.z);
        _mat4.compose(_v1, _quat, _scale);
        inst.setMatrixAt(i, _mat4);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      this.levelGroup.add(inst);
    };

    buildWallBatch(primaryCells, primaryWallMat);
    buildWallBatch(secondaryCells, secondaryWallMat);
    buildWallBatch(crimsonCells, this.worldMats.crimsonPanel);
    buildWallBatch(techCells, techOrShrineMat);

    // =========================================================================
    // LAYERED 3D ARCHITECTURAL DETAIL PASS (Instanced for 60fps performance!)
    // 1. Riveted Iron Baseboards & Ceiling Cornices
    // 2. Protruding Vertical Wall Buttresses (I-Beams) + Overhead Corbel Brackets
    // 3. Horizontal Rusted Industrial Conduits / Ceiling Pipes
    // 4. Vaulted Overhead Ceiling Cross-Girders spanning corridors
    // 5. Recessed Glowing Floor Trenches alongside accent walls ('C'/'V')
    // =========================================================================
    const trimWalls: Array<[number, number]> = [];
    const buttressTransforms: Array<{ x: number; z: number; rotY: number }> = [];
    const pipeTransforms: Array<{ x: number; z: number; rotY: number }> = [];
    const girderTransforms: Array<{ x: number; z: number; rotY: number }> = [];
    const trenchTransforms: Array<{ x: number; z: number; rotY: number }> = [];

    const allWalls = [
      ...primaryCells,
      ...secondaryCells,
      ...crimsonCells,
      ...techCells,
    ];
    const halfCell = CELL_SIZE * 0.5;

    for (const [gx, gz] of allWalls) {
      const p = this.gridToWorld(gx, gz);
      const nWalk = gz > 0 && isWalkChar(def.grid[gz - 1][gx]);
      const sWalk =
        gz < this.gridHeight - 1 && isWalkChar(def.grid[gz + 1][gx]);
      const wWalk = gx > 0 && isWalkChar(def.grid[gz][gx - 1]);
      const eWalk = gx < this.gridWidth - 1 && isWalkChar(def.grid[gz][gx + 1]);

      if (nWalk || sWalk || wWalk || eWalk) {
        trimWalls.push([gx, gz]);
      }

      const addButtress = (gx + gz) % 2 === 0;
      const cellCh = def.grid[gz][gx];

      // Place protruding vertical structural I-beams & overhead pipes along exposed interior wall faces
      if (nWalk) {
        if (addButtress) {
          buttressTransforms.push({ x: p.x, z: p.z - halfCell - 0.12, rotY: 0 });
        }
        pipeTransforms.push({ x: p.x, z: p.z - halfCell - 0.14, rotY: 0 });
        if (cellCh === 'C' || cellCh === 'V') {
          trenchTransforms.push({ x: p.x, z: p.z - halfCell - 0.72, rotY: 0 });
        }
      }
      if (sWalk) {
        if (addButtress) {
          buttressTransforms.push({
            x: p.x,
            z: p.z + halfCell + 0.12,
            rotY: Math.PI,
          });
        }
        pipeTransforms.push({ x: p.x, z: p.z + halfCell + 0.14, rotY: 0 });
        if (cellCh === 'C' || cellCh === 'V') {
          trenchTransforms.push({ x: p.x, z: p.z + halfCell + 0.72, rotY: 0 });
        }
      }
      if (wWalk) {
        if (addButtress) {
          buttressTransforms.push({
            x: p.x - halfCell - 0.12,
            z: p.z,
            rotY: Math.PI / 2,
          });
        }
        pipeTransforms.push({
          x: p.x - halfCell - 0.14,
          z: p.z,
          rotY: Math.PI / 2,
        });
        if (cellCh === 'C' || cellCh === 'V') {
          trenchTransforms.push({
            x: p.x - halfCell - 0.72,
            z: p.z,
            rotY: Math.PI / 2,
          });
        }
      }
      if (eWalk) {
        if (addButtress) {
          buttressTransforms.push({
            x: p.x + halfCell + 0.12,
            z: p.z,
            rotY: -Math.PI / 2,
          });
        }
        pipeTransforms.push({
          x: p.x + halfCell + 0.14,
          z: p.z,
          rotY: Math.PI / 2,
        });
        if (cellCh === 'C' || cellCh === 'V') {
          trenchTransforms.push({
            x: p.x + halfCell + 0.72,
            z: p.z,
            rotY: Math.PI / 2,
          });
        }
      }
    }

    // Overhead structural ceiling cross-girders spanning walkable bays every 2 cells
    for (let gz = 1; gz < this.gridHeight - 1; gz++) {
      for (let gx = 1; gx < this.gridWidth - 1; gx++) {
        if (!isWalkChar(def.grid[gz][gx])) continue;
        const p = this.gridToWorld(gx, gz);
        if (gz % 2 === 0) {
          girderTransforms.push({ x: p.x, z: p.z, rotY: 0 });
        }
        if (gx % 3 === 0 && gz % 2 === 1) {
          girderTransforms.push({ x: p.x, z: p.z, rotY: Math.PI / 2 });
        }
      }
    }

    // 1. Baseboards & Ceiling Cornices (Riveted Iron — zero smooth plastic!)
    if (trimWalls.length > 0) {
      const trimGeo = new THREE.BoxGeometry(
        CELL_SIZE + 0.18,
        0.36,
        CELL_SIZE + 0.18,
      );
      this.levelDisposables.push(trimGeo);
      const trimInst = new THREE.InstancedMesh(
        trimGeo,
        this.worldMats.trimIron,
        trimWalls.length * 2,
      );
      _scale.set(1, 1, 1);
      _quat.identity();
      trimWalls.forEach(([gx, gz], i) => {
        const p = this.gridToWorld(gx, gz);
        _v1.set(p.x, 0.18, p.z);
        _mat4.compose(_v1, _quat, _scale);
        trimInst.setMatrixAt(i * 2, _mat4);
        _v1.set(p.x, WALL_HEIGHT - 0.18, p.z);
        _mat4.compose(_v1, _quat, _scale);
        trimInst.setMatrixAt(i * 2 + 1, _mat4);
      });
      trimInst.instanceMatrix.needsUpdate = true;
      trimInst.computeBoundingSphere();
      this.levelGroup.add(trimInst);
    }

    // 2. Protruding Wall Buttresses (Vertical I-Beam Ribs + Top Corbel Brackets)
    if (buttressTransforms.length > 0) {
      const ribGeo = new THREE.BoxGeometry(0.46, WALL_HEIGHT, 0.34);
      const corbelGeo = new THREE.BoxGeometry(0.56, 0.62, 0.68);
      this.levelDisposables.push(ribGeo, corbelGeo);

      const ribInst = new THREE.InstancedMesh(
        ribGeo,
        this.worldMats.trimIron,
        buttressTransforms.length,
      );
      const corbelInst = new THREE.InstancedMesh(
        corbelGeo,
        this.worldMats.trimIron,
        buttressTransforms.length,
      );
      _scale.set(1, 1, 1);

      buttressTransforms.forEach((b, i) => {
        _euler.set(0, b.rotY, 0);
        _quat.setFromEuler(_euler);
        _v1.set(b.x, WALL_HEIGHT / 2, b.z);
        _mat4.compose(_v1, _quat, _scale);
        ribInst.setMatrixAt(i, _mat4);

        const offX = -Math.sin(b.rotY) * 0.22;
        const offZ = -Math.cos(b.rotY) * 0.22;
        _v1.set(b.x + offX, WALL_HEIGHT - 0.45, b.z + offZ);
        _mat4.compose(_v1, _quat, _scale);
        corbelInst.setMatrixAt(i, _mat4);
      });
      ribInst.instanceMatrix.needsUpdate = true;
      ribInst.computeBoundingSphere();
      corbelInst.instanceMatrix.needsUpdate = true;
      corbelInst.computeBoundingSphere();
      this.levelGroup.add(ribInst, corbelInst);
    }

    // 3. Horizontal Rusted Industrial Conduits / Wall Pipes near upper wall cornice
    if (pipeTransforms.length > 0) {
      const pipeGeo = new THREE.CylinderGeometry(0.11, 0.11, CELL_SIZE, 6);
      pipeGeo.rotateZ(Math.PI / 2);
      this.levelDisposables.push(pipeGeo);
      const pipeInst = new THREE.InstancedMesh(
        pipeGeo,
        this.worldMats.pipeRust,
        pipeTransforms.length,
      );
      _scale.set(1, 1, 1);
      pipeTransforms.forEach((pt, i) => {
        _euler.set(0, pt.rotY, 0);
        _quat.setFromEuler(_euler);
        _v1.set(pt.x, WALL_HEIGHT - 0.68, pt.z);
        _mat4.compose(_v1, _quat, _scale);
        pipeInst.setMatrixAt(i, _mat4);
      });
      pipeInst.instanceMatrix.needsUpdate = true;
      pipeInst.computeBoundingSphere();
      this.levelGroup.add(pipeInst);
    }

    // 4. Overhead Vaulted Ceiling Steel Girders (breaks up the flat ceiling plane!)
    if (girderTransforms.length > 0) {
      const girderGeo = new THREE.BoxGeometry(CELL_SIZE + 0.08, 0.42, 0.36);
      this.levelDisposables.push(girderGeo);
      const girderInst = new THREE.InstancedMesh(
        girderGeo,
        this.worldMats.trimIron,
        girderTransforms.length,
      );
      _scale.set(1, 1, 1);
      girderTransforms.forEach((g, i) => {
        _euler.set(0, g.rotY, 0);
        _quat.setFromEuler(_euler);
        _v1.set(g.x, WALL_HEIGHT - 0.21, g.z);
        _mat4.compose(_v1, _quat, _scale);
        girderInst.setMatrixAt(i, _mat4);
      });
      girderInst.instanceMatrix.needsUpdate = true;
      girderInst.computeBoundingSphere();
      this.levelGroup.add(girderInst);
    }

    // 5. Recessed Glowing Grated Floor Trenches (sludge / lava / blood) along accent walls
    if (trenchTransforms.length > 0) {
      const trenchGeo = new THREE.PlaneGeometry(CELL_SIZE - 0.25, 1.18);
      trenchGeo.rotateX(-Math.PI / 2);
      this.levelDisposables.push(trenchGeo);
      const trenchInst = new THREE.InstancedMesh(
        trenchGeo,
        trenchMat,
        trenchTransforms.length,
      );
      _scale.set(1, 1, 1);
      trenchTransforms.forEach((tr, i) => {
        _euler.set(0, tr.rotY, 0);
        _quat.setFromEuler(_euler);
        _v1.set(tr.x, 0.022, tr.z);
        _mat4.compose(_v1, _quat, _scale);
        trenchInst.setMatrixAt(i, _mat4);
      });
      trenchInst.instanceMatrix.needsUpdate = true;
      trenchInst.computeBoundingSphere();
      this.levelGroup.add(trenchInst);
    }

    // 6. Gritty Bolted Steel Catwalk Grate along central main spine
    if (walkwayCells.length > 0) {
      const walkGeo = new THREE.PlaneGeometry(CELL_SIZE * 0.7, CELL_SIZE);
      walkGeo.rotateX(-Math.PI / 2);
      this.levelDisposables.push(walkGeo);
      const walkInst = new THREE.InstancedMesh(
        walkGeo,
        this.worldMats.walkwayGrate,
        walkwayCells.length,
      );
      _scale.set(1, 1, 1);
      _quat.identity();
      walkwayCells.forEach(([gx, gz], i) => {
        const p = this.gridToWorld(gx, gz);
        _v1.set(p.x, 0.02, p.z);
        _mat4.compose(_v1, _quat, _scale);
        walkInst.setMatrixAt(i, _mat4);
      });
      walkInst.instanceMatrix.needsUpdate = true;
      walkInst.computeBoundingSphere();
      this.levelGroup.add(walkInst);
    }

    // 7. Environmental Storytelling Floor Decals (dried blood pools & scorch craters)
    const decalGeo = new THREE.PlaneGeometry(2.4, 2.4);
    decalGeo.rotateX(-Math.PI / 2);
    this.levelDisposables.push(decalGeo);

    const bloodPoints: Array<{ x: number; z: number; s: number; r: number }> = [];
    const scorchPoints: Array<{ x: number; z: number; s: number; r: number }> = [];
    def.enemies.forEach((sp, i) => {
      if (i % 2 === 0) {
        const p = this.gridToWorld(sp.gx, sp.gz);
        const h = ((sp.gx * 19 + sp.gz * 31 + i * 7) % 100) / 100;
        bloodPoints.push({
          x: p.x + (h - 0.5) * 1.4,
          z: p.z + (((h * 3.7) % 1) - 0.5) * 1.4,
          s: 0.72 + h * 0.55,
          r: h * Math.PI * 2,
        });
      }
    });
    def.props.forEach((pr, i) => {
      if (pr.type === 'barrel') {
        const p = this.gridToWorld(pr.gx, pr.gz);
        scorchPoints.push({
          x: p.x + ((i % 2 === 0 ? 1 : -1) * 0.65),
          z: p.z + 0.55,
          s: 0.95 + (i % 3) * 0.25,
          r: i * 1.4,
        });
      }
    });

    if (bloodPoints.length > 0) {
      const bloodInst = new THREE.InstancedMesh(
        decalGeo,
        this.worldMats.decalBlood,
        bloodPoints.length,
      );
      bloodPoints.forEach((b, i) => {
        _euler.set(0, b.r, 0);
        _quat.setFromEuler(_euler);
        _scale.set(b.s, 1, b.s);
        _v1.set(b.x, 0.028, b.z);
        _mat4.compose(_v1, _quat, _scale);
        bloodInst.setMatrixAt(i, _mat4);
      });
      bloodInst.instanceMatrix.needsUpdate = true;
      bloodInst.computeBoundingSphere();
      this.levelGroup.add(bloodInst);
    }

    if (scorchPoints.length > 0) {
      const scorchInst = new THREE.InstancedMesh(
        decalGeo,
        this.worldMats.decalScorch,
        scorchPoints.length,
      );
      scorchPoints.forEach((sc, i) => {
        _euler.set(0, sc.r, 0);
        _quat.setFromEuler(_euler);
        _scale.set(sc.s, 1, sc.s);
        _v1.set(sc.x, 0.027, sc.z);
        _mat4.compose(_v1, _quat, _scale);
        scorchInst.setMatrixAt(i, _mat4);
      });
      scorchInst.instanceMatrix.needsUpdate = true;
      scorchInst.computeBoundingSphere();
      this.levelGroup.add(scorchInst);
    }

    // 8. Composite 10-part industrial/gothic pillars with riveted iron ribs & ember/toxic grilles
    if (pillarCells.length > 0) {
      const plinthGeo = new THREE.BoxGeometry(2.3, 0.46, 2.3);
      const subPlinthGeo = new THREE.BoxGeometry(1.86, 0.26, 1.86);
      const shaftGeo = new THREE.CylinderGeometry(
        0.78,
        0.86,
        WALL_HEIGHT - 1.1,
        8,
      );
      const cornerRibGeo = new THREE.BoxGeometry(0.2, WALL_HEIGHT - 0.8, 0.2);
      const capGeo = new THREE.BoxGeometry(2.3, 0.46, 2.3);
      const bandGeo = new THREE.CylinderGeometry(0.92, 0.92, 0.16, 8);
      const bandColor =
        def.wallTheme === 'industrial'
          ? 0xd97706
          : def.wallTheme === 'foundry'
            ? 0xea580c
            : 0xb91c1c;
      const bandMat = new THREE.MeshStandardMaterial({
        color: 0x2a140c,
        emissive: new THREE.Color(bandColor),
        emissiveIntensity: 1.25,
        roughness: 0.45,
        metalness: 0.55,
      });
      this.levelDisposables.push(
        plinthGeo,
        subPlinthGeo,
        shaftGeo,
        cornerRibGeo,
        capGeo,
        bandGeo,
        bandMat,
      );

      for (const [gx, gz] of pillarCells) {
        const p = this.gridToWorld(gx, gz);
        const group = new THREE.Group();
        group.position.set(p.x, 0, p.z);

        const plinth = new THREE.Mesh(plinthGeo, this.worldMats.trimIron);
        plinth.position.y = 0.23;
        const subPlinth = new THREE.Mesh(subPlinthGeo, primaryWallMat);
        subPlinth.position.y = 0.58;
        const shaft = new THREE.Mesh(shaftGeo, this.worldMats.pillar);
        shaft.position.y = WALL_HEIGHT / 2;
        const cap = new THREE.Mesh(capGeo, this.worldMats.trimIron);
        cap.position.y = WALL_HEIGHT - 0.23;
        const lowerBand = new THREE.Mesh(bandGeo, bandMat);
        lowerBand.position.y = 1.4;
        const upperBand = new THREE.Mesh(bandGeo, bandMat);
        upperBand.position.y = WALL_HEIGHT - 1.4;

        group.add(plinth, subPlinth, shaft, cap, lowerBand, upperBand);

        // 4 vertical iron corner buttress straps bolting the pillar shaft
        const rOff = 0.78;
        for (const [rx, rz] of [
          [rOff, 0],
          [-rOff, 0],
          [0, rOff],
          [0, -rOff],
        ]) {
          const rib = new THREE.Mesh(cornerRibGeo, this.worldMats.trimIron);
          rib.position.set(rx, WALL_HEIGHT / 2, rz);
          group.add(rib);
        }

        this.levelGroup.add(group);
      }
    }

    // 9. Caged Industrial Bulkhead Ceiling Lamps + Volumetric Light-Cone Haze
    const lampMountGeo = new THREE.BoxGeometry(1.55, 0.2, 1.55);
    const lampCageGeo = new THREE.CylinderGeometry(0.68, 0.76, 0.28, 8, 1, true);
    const lampBarGeo = new THREE.BoxGeometry(1.48, 0.08, 0.1);
    const lampBulbGeo = new THREE.CylinderGeometry(0.54, 0.58, 0.14, 8);
    const lampConeGeo = new THREE.CylinderGeometry(0.45, 2.35, 3.6, 12, 1, true);
    this.levelDisposables.push(
      lampMountGeo,
      lampCageGeo,
      lampBarGeo,
      lampBulbGeo,
      lampConeGeo,
    );

    def.lights.forEach((l, idx) => {
      const p = this.gridToWorld(l.gx, l.gz);
      const light = new THREE.PointLight(
        l.color,
        l.intensity * 2.05,
        l.distance,
        1.3,
      );
      light.position.set(p.x, WALL_HEIGHT - 0.85, p.z);
      this.levelGroup.add(light);
      this.flickerLights.push({
        light,
        baseIntensity: l.intensity * 2.05,
        phase: idx * 2.13,
        flicker: Boolean(l.flicker),
      });

      const fixture = new THREE.Group();
      fixture.position.set(p.x, WALL_HEIGHT - 0.1, p.z);
      const mount = new THREE.Mesh(lampMountGeo, this.worldMats.trimIron);
      const cage = new THREE.Mesh(lampCageGeo, this.worldMats.trimIron);
      cage.position.y = -0.22;
      const barA = new THREE.Mesh(lampBarGeo, this.worldMats.trimIron);
      barA.position.y = -0.34;
      const barB = new THREE.Mesh(lampBarGeo, this.worldMats.trimIron);
      barB.position.y = -0.34;
      barB.rotation.y = Math.PI / 2;

      const bulbMat = new THREE.MeshStandardMaterial({
        color: l.color,
        emissive: new THREE.Color(l.color),
        emissiveIntensity: 2.0,
        roughness: 0.25,
      });
      const coneMat = new THREE.MeshBasicMaterial({
        color: l.color,
        transparent: true,
        opacity: 0.055,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.levelDisposables.push(bulbMat, coneMat);

      const bulbMesh = new THREE.Mesh(lampBulbGeo, bulbMat);
      bulbMesh.position.y = -0.18;
      const coneMesh = new THREE.Mesh(lampConeGeo, coneMat);
      coneMesh.position.y = -2.0;

      fixture.add(mount, cage, barA, barB, bulbMesh, coneMesh);
      this.levelGroup.add(fixture);
    });

    def.enemies.forEach((spawn) => {
      this.spawnEnemyAt(spawn.type, spawn.gx, spawn.gz, false);
    });

    let weaponPadIndex = 0;
    const placedWeapons = new Set<PickupType>();
    def.pickups.forEach((spawn) => {
      const p = this.gridToWorld(spawn.gx, spawn.gz);
      if (spawn.type === 'weapon_random') {
        const currentPad = weaponPadIndex++;
        if (currentPad > 0 && Math.random() > 0.6) {
          return;
        }
        const rolled = rollRandomWeaponPickup(placedWeapons);
        placedWeapons.add(rolled.pickupType);
        this.spawnPickupAtWorld(rolled.pickupType, p.x, p.z);
        return;
      }
      this.spawnPickupAtWorld(spawn.type, p.x, p.z);
    });

    def.props.forEach((spawn) => {
      const p = this.gridToWorld(spawn.gx, spawn.gz);
      if (spawn.type === 'barrel') {
        // Composite 8-part 3D toxic explosive barrel with glowing animated slime
        const barrelGroup = buildCompositeBarrelMesh(this.barrelAssets);
        barrelGroup.position.set(p.x, 0, p.z);
        barrelGroup.rotation.y =
          (spawn.gx * 1.7 + spawn.gz * 2.3) % (Math.PI * 2);
        this.levelGroup.add(barrelGroup);

        this.props.push({
          type: 'barrel',
          x: p.x,
          z: p.z,
          hp: 20,
          destroyed: false,
          mesh: barrelGroup,
        });
        return;
      }

      const entry = this.sprites.props[spawn.type];
      const mat = new THREE.SpriteMaterial({
        map: entry.frames[0],
        transparent: true,
        alphaTest: 0.2,
      });
      const sprite = new THREE.Sprite(mat);
      const h = 3.55;
      const w = h * entry.aspect * 1.15;
      sprite.scale.set(w, h, 1);
      sprite.position.set(p.x, h * 0.5, p.z);
      this.levelGroup.add(sprite);

      this.props.push({
        type: spawn.type,
        x: p.x,
        z: p.z,
        hp: 9999,
        destroyed: false,
        mesh: sprite,
        material: mat,
      });
    });

    this.markVisited(this.playerX, this.playerZ);

    if (!this.isSoftwareGl && !isTitlePreview) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.updateCameraTransform(0);
  }

  private markVisited(x: number, z: number) {
    const { gx, gz } = this.worldToGrid(x, z);
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const nx = gx + dx;
        const nz = gz + dz;
        if (nx >= 0 && nx < this.gridWidth && nz >= 0 && nz < this.gridHeight) {
          this.visited[nz * this.gridWidth + nx] = true;
        }
      }
    }
  }

  private isCellSolid(gx: number, gz: number): boolean {
    if (gx < 0 || gx >= this.gridWidth || gz < 0 || gz >= this.gridHeight) {
      return true;
    }
    const ch = this.levelDef.grid[gz][gx];
    if (ch === '#' || ch === 'G' || ch === 'C' || ch === 'V' || ch === 'P') {
      return true;
    }
    if (
      ch === 'D' ||
      ch === 'R' ||
      ch === 'B' ||
      ch === 'Y' ||
      ch === 'S' ||
      ch === 'X'
    ) {
      const door = this.doorMap.get(`${gx},${gz}`);
      return !door || door.openProgress < 0.72;
    }
    return false;
  }

  private isCellNavigableForAI(gx: number, gz: number): boolean {
    if (gx < 0 || gx >= this.gridWidth || gz < 0 || gz >= this.gridHeight) {
      return false;
    }
    const ch = this.levelDef.grid[gz][gx];
    if (ch === '#' || ch === 'G' || ch === 'C' || ch === 'V' || ch === 'P') {
      return false;
    }
    // Demons can path through open doors or normal unlocked blast doors ('D')
    if (ch === 'D') return true;
    if (ch === 'R' || ch === 'B' || ch === 'Y' || ch === 'S' || ch === 'X') {
      const door = this.doorMap.get(`${gx},${gz}`);
      return Boolean(door && door.openProgress >= 0.72);
    }
    return true;
  }

  /**
   * Bounded Grid BFS pathfinder so demons navigate corners, pillars & blast doors
   * relentlessly instead of getting snagged on walls.
   */
  private findNextPathStep(
    startGx: number,
    startGz: number,
    goalGx: number,
    goalGz: number,
  ): { x: number; z: number } | null {
    if (startGx === goalGx && startGz === goalGz) return null;

    const w = this.gridWidth;
    const h = this.gridHeight;
    const startIdx = startGz * w + startGx;
    const goalIdx = goalGz * w + goalGx;
    const visited = new Uint8Array(w * h);
    const parent = new Int32Array(w * h).fill(-1);
    const queue: number[] = [startIdx];
    visited[startIdx] = 1;

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    let found = false;
    let expanded = 0;
    let head = 0;

    while (head < queue.length && expanded < 240) {
      const curr = queue[head++];
      expanded++;
      if (curr === goalIdx) {
        found = true;
        break;
      }
      const cx = curr % w;
      const cz = Math.floor(curr / w);
      for (const [dx, dz] of dirs) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nx >= w || nz < 0 || nz >= h) continue;
        const nIdx = nz * w + nx;
        if (visited[nIdx]) continue;
        if (!this.isCellNavigableForAI(nx, nz)) continue;
        visited[nIdx] = 1;
        parent[nIdx] = curr;
        queue.push(nIdx);
      }
    }

    if (!found) return null;

    let stepIdx = goalIdx;
    while (parent[stepIdx] !== -1 && parent[stepIdx] !== startIdx) {
      stepIdx = parent[stepIdx];
    }

    const sgx = stepIdx % w;
    const sgz = Math.floor(stepIdx / w);
    return this.gridToWorld(sgx, sgz);
  }

  private canMoveTo(nx: number, nz: number, radius: number): boolean {
    const offsets = [
      [-radius, -radius],
      [radius, -radius],
      [-radius, radius],
      [radius, radius],
    ];
    for (const [ox, oz] of offsets) {
      const { gx, gz } = this.worldToGrid(nx + ox, nz + oz);
      if (this.isCellSolid(gx, gz)) return false;
    }
    for (const prop of this.props) {
      if (prop.type === 'barrel' && !prop.destroyed) {
        const dx = nx - prop.x;
        const dz = nz - prop.z;
        if (dx * dx + dz * dz < (radius + 0.45) * (radius + 0.45)) {
          return false;
        }
      }
    }
    return true;
  }

  private hasLineOfSight(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
  ): boolean {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const dist = Math.hypot(dx, dz);
    const steps = Math.ceil(dist / 0.45);
    if (steps <= 1) return true;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const { gx, gz } = this.worldToGrid(x0 + dx * t, z0 + dz * t);
      if (this.isCellSolid(gx, gz)) return false;
    }
    return true;
  }

  private showMessage(
    text: string,
    accent: HudSnapshot['messageAccent'] = 'neutral',
    duration = 2.8,
  ) {
    this.message = text;
    this.messageAccent = accent;
    this.messageTimer = duration;
    this.emitHud(true);
  }

  private switchWeapon(weaponId: WeaponId) {
    if (!this.ownedWeapons[weaponId]) return;
    if (this.activeWeapon === weaponId && !this.pendingWeapon) return;
    this.pendingWeapon = weaponId;
  }

  private cycleWeapon(dir: 1 | -1) {
    const owned = WEAPON_ORDER.filter((w) => this.ownedWeapons[w]);
    if (owned.length <= 1) return;
    const curIdx = owned.indexOf(this.pendingWeapon ?? this.activeWeapon);
    const nextIdx = (curIdx + dir + owned.length) % owned.length;
    this.switchWeapon(owned[nextIdx]);
  }

  private tryDash() {
    if (this.dashCooldown > 0 || this.dashTimer > 0) return;

    let forward = 0;
    let strafe = 0;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) forward += 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown'))
      forward -= 1;
    if (this.heldKeys.has('KeyD')) strafe += 1;
    if (this.heldKeys.has('KeyA')) strafe -= 1;
    if (forward === 0 && strafe === 0) forward = 1;

    const len = Math.hypot(forward, strafe) || 1;
    forward /= len;
    strafe /= len;

    const fx = -Math.sin(this.playerYaw);
    const fz = -Math.cos(this.playerYaw);
    const rx = Math.cos(this.playerYaw);
    const rz = -Math.sin(this.playerYaw);

    this.dashDirX = fx * forward + rx * strafe;
    this.dashDirZ = fz * forward + rz * strafe;
    this.dashTimer = DASH_DURATION;
    this.dashCooldown = DASH_COOLDOWN;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.028);
    this.chromaPulse = Math.max(this.chromaPulse, 0.55);
    this.sound.playDash();
    this.emitHud(true);
  }

  private triggerKeyAmbush(color: KeyColor) {
    const spawns = this.levelDef.keyAmbushes?.[color];
    if (!spawns || spawns.length === 0) return;

    this.sound.playTeleport();
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.095);
    this.chromaPulse = Math.max(this.chromaPulse, 0.85);

    for (const s of spawns) {
      const enemy = this.spawnEnemyAt(s.type, s.gx, s.gz, true);
      this.spawnEffect('teleport', enemy.x, enemy.y, enemy.z, 2.8);
      this.spawnParticles(enemy.x, enemy.y, enemy.z, 0xa855f7, 12);
    }

    this.showMessage(
      '¡EMBOSCADA DEMONÍACA! ¡Oleada teletransportada!',
      'crimson',
      3.5,
    );
  }

  private alertNearbyEnemies(
    cx: number,
    cz: number,
    radius: number,
    requireLos: boolean,
  ) {
    for (const enemy of this.enemies) {
      if (enemy.state !== 'idle') continue;
      const d = Math.hypot(enemy.x - cx, enemy.z - cz);
      if (
        d <= radius &&
        (!requireLos || this.hasLineOfSight(cx, cz, enemy.x, enemy.z))
      ) {
        enemy.state = 'chase';
      }
    }
  }

  private maybeSpawnCombatDrop(enemy: EnemyRuntime) {
    if (enemy.type === 'boss') return;
    // Scarce survival drops: only 14% of killed demons drop anything at all!
    if (Math.random() > 0.14) return;

    let dropType: PickupType = 'shells';
    // Only non-basic enemies can rarely drop a probabilistic weapon (4% of drops)
    if (enemy.type !== 'zombie' && Math.random() < 0.04) {
      dropType = rollRandomWeaponPickup().pickupType;
    } else if (this.health <= 40 && Math.random() < 0.45) {
      dropType = 'stimpack';
    } else {
      const r = Math.random();
      if (this.ownedWeapons.rocket && r < 0.1) {
        dropType = 'rockets';
      } else if (this.ownedWeapons.plasma && r < 0.34) {
        dropType = 'cells';
      } else {
        dropType = 'shells';
      }
    }

    this.spawnPickupAtWorld(dropType, enemy.x, enemy.z);
  }

  private tryFireWeapon() {
    if (this.fireCooldown > 0 || this.pendingWeapon) return;
    const def = WEAPONS[this.activeWeapon];

    if (def.ammoType && this.ammo[def.ammoType] < def.ammoPerShot) {
      this.sound.playEmptyClick(this.activeWeapon);
      this.fireCooldown = 0.28;
      this.recoilPitch = Math.min(0.05, this.recoilPitch + 0.008);

      if (this.activeWeapon === 'pistol') {
        if (this.emptyPistolAttempts === 0) {
          this.emptyPistolAttempts = 1;
          this.showMessage(
            '¡Sin balas! Pulsa de nuevo para cargador de emergencia',
            'amber',
            1.8,
          );
        } else {
          this.emptyPistolAttempts = 0;
          this.ammo.bullets = 12;
          this.sound.playPickup('item');
          this.showMessage('Cargador de emergencia (+12 balas)', 'amber', 1.6);
        }
      } else {
        this.showMessage(
          `Sin munición · ${def.shortName} (1–5 para cambiar)`,
          'amber',
          1.7,
        );
      }
      this.emitHud(true);
      return;
    }
    this.emptyPistolAttempts = 0;

    if (def.ammoType) {
      this.ammo[def.ammoType] = Math.max(
        0,
        this.ammo[def.ammoType] - def.ammoPerShot,
      );
    }

    this.fireCooldown = def.cooldown;
    this.weaponAnim.fireTimer = def.cooldown;
    this.weaponAnim.fireDuration = def.cooldown;
    this.muzzleTimer = 0.085;
    this.muzzleLight.color.setHex(def.muzzleColor);
    this.muzzleLight.intensity = 12;
    this.recoilPitch = Math.min(0.16, this.recoilPitch + def.recoilKick);
    this.shakeIntensity = Math.max(this.shakeIntensity, def.shakeAmount);
    this.chromaPulse = Math.max(
      this.chromaPulse,
      def.id === 'superShotgun' || def.id === 'rocket' ? 0.68 : 0.25,
    );
    this.sound.playWeapon(def.id);

    const forwardX = -Math.sin(this.playerYaw) * Math.cos(this.playerPitch);
    const forwardY = Math.sin(this.playerPitch);
    const forwardZ = -Math.cos(this.playerYaw) * Math.cos(this.playerPitch);

    if (def.projectileSpeed) {
      const spreadX = (Math.random() - 0.5) * def.spread;
      const dirX = forwardX + Math.cos(this.playerYaw) * spreadX;
      const dirZ = forwardZ - Math.sin(this.playerYaw) * spreadX;
      const len = Math.hypot(dirX, forwardY, dirZ) || 1;
      const speed = def.projectileSpeed;

      this.spawnProjectile({
        fromPlayer: true,
        kind: def.id === 'rocket' ? 'rocket' : 'plasma',
        x: this.playerX + (dirX / len) * 0.65,
        y: 1.52,
        z: this.playerZ + (dirZ / len) * 0.65,
        vx: (dirX / len) * speed,
        vy: (forwardY / len) * speed,
        vz: (dirZ / len) * speed,
        damage: def.damage,
        splashRadius: def.splashRadius ?? 0,
        splashDamage: def.splashDamage ?? 0,
      });
    } else {
      let anyHit = false;
      for (let i = 0; i < def.pellets; i++) {
        const angle = this.playerYaw + (Math.random() - 0.5) * def.spread * 2;
        const rx = -Math.sin(angle);
        const rz = -Math.cos(angle);
        if (
          this.castHitscanRay(this.playerX, this.playerZ, rx, rz, def.damage)
        ) {
          anyHit = true;
        }
      }
      if (anyHit) {
        this.hitMarker = 1.0;
        if (def.hitstopMs > 0) {
          this.hitstopTimer = Math.max(this.hitstopTimer, def.hitstopMs / 1000);
        }
      }
    }

    // Gunfire alerts demons aggressively across nearby chambers!
    this.alertNearbyEnemies(this.playerX, this.playerZ, 28, true);
    this.alertNearbyEnemies(this.playerX, this.playerZ, 16, false);

    this.emitHud(true);
  }

  private castHitscanRay(
    ox: number,
    oz: number,
    dx: number,
    dz: number,
    damage: number,
  ): boolean {
    const maxDist = 80;
    let wallDist = maxDist;
    const step = 0.22;
    for (let d = 0.3; d < maxDist; d += step) {
      const px = ox + dx * d;
      const pz = oz + dz * d;
      const { gx, gz } = this.worldToGrid(px, pz);
      if (this.isCellSolid(gx, gz)) {
        wallDist = d;
        break;
      }
    }

    let bestDist = wallDist;
    let hitEnemy: EnemyRuntime | null = null;
    let hitBarrel: PropRuntime | null = null;

    for (const enemy of this.enemies) {
      if (enemy.state === 'dead') continue;
      const ex = enemy.x - ox;
      const ez = enemy.z - oz;
      const proj = ex * dx + ez * dz;
      if (proj <= 0.2 || proj >= bestDist) continue;
      const perpSq = ex * ex + ez * ez - proj * proj;
      const hitRad = enemy.radius * 1.18;
      if (perpSq <= hitRad * hitRad) {
        bestDist = proj;
        hitEnemy = enemy;
        hitBarrel = null;
      }
    }

    for (const prop of this.props) {
      if (prop.type !== 'barrel' || prop.destroyed) continue;
      const bx = prop.x - ox;
      const bz = prop.z - oz;
      const proj = bx * dx + bz * dz;
      if (proj <= 0.2 || proj >= bestDist) continue;
      const perpSq = bx * bx + bz * bz - proj * proj;
      if (perpSq <= 0.56 * 0.56) {
        bestDist = proj;
        hitBarrel = prop;
        hitEnemy = null;
      }
    }

    const hitX = ox + dx * bestDist;
    const hitZ = oz + dz * bestDist;

    if (hitEnemy) {
      this.damageEnemy(hitEnemy, damage, dx, dz);
      this.spawnParticles(hitX, hitEnemy.y, hitZ, 0xdc2626, 7);
      return true;
    }

    if (hitBarrel) {
      this.damageBarrel(hitBarrel, damage);
      this.spawnParticles(hitX, 0.9, hitZ, 0xf97316, 6);
      return true;
    }

    if (wallDist < maxDist) {
      this.spawnParticles(hitX, 1.55, hitZ, 0xc4b5fd, 3);
    }
    return false;
  }

  private damageEnemy(
    enemy: EnemyRuntime,
    damage: number,
    dirX: number,
    dirZ: number,
  ) {
    if (enemy.state === 'dead') return;
    enemy.hp -= damage;
    enemy.hitFlash = 1.0;

    // Alert packmates & trigger tactical reactive evasive strafe
    this.alertNearbyEnemies(enemy.x, enemy.z, 18, false);
    if (enemy.type !== 'pinky') {
      enemy.strafeSign *= -1;
      enemy.dodgeTimer = 0.55;
    }

    const kb = enemy.type === 'boss' ? 0.06 : 0.26;
    const nx = enemy.x + dirX * kb;
    const nz = enemy.z + dirZ * kb;
    if (this.canMoveTo(nx, nz, enemy.radius * 0.85)) {
      enemy.x = nx;
      enemy.z = nz;
    }

    // Boss phase 2 transition at 55% HP: rage + crimson aura + teleport vanguard!
    if (
      enemy.type === 'boss' &&
      enemy.phase === 1 &&
      enemy.hp <= enemy.maxHp * 0.55 &&
      enemy.hp > 0
    ) {
      enemy.phase = 2;
      enemy.speed *= 1.32;
      enemy.material.uniforms.uPhaseTint.value.setRGB(1.38, 0.72, 0.88);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.13);
      this.chromaPulse = Math.max(this.chromaPulse, 1.0);
      this.sound.playEnemyAttack('boss');
      this.sound.playTeleport();

      const flankSpots: Array<[number, number]> = [
        [6, 5],
        [18, 5],
        [12, 7],
      ];
      for (const [gx, gz] of flankSpots) {
        const minion = this.spawnEnemyAt('imp', gx, gz, true);
        this.spawnEffect('teleport', minion.x, minion.y, minion.z, 2.8);
      }

      this.showMessage(
        '¡FURIA ABISAL! ¡El Ciber-Arconte entra en sobrecarga!',
        'crimson',
        4.0,
      );
    }

    if (enemy.hp <= 0) {
      enemy.hp = 0;
      enemy.state = 'dead';
      enemy.deathTimer = 0;
      enemy.dissolve = 0;
      enemy.windupGlow = 0;
      enemy.attackFlash = 0;
      enemy.burstRemaining = 0;
      enemy.lungeTimer = 0;
      enemy.shadowMesh.visible = false;
      this.kills++;

      // Frenzy / Racha streak!
      this.comboCount++;
      this.comboTimer = COMBO_WINDOW;
      const streakBonus = this.comboCount >= 2 ? this.comboCount * 35 : 0;
      this.score += ENEMY_CONFIG[enemy.type].score + streakBonus;
      this.chromaPulse = Math.max(this.chromaPulse, 0.48);

      const dPlayer = Math.hypot(
        enemy.x - this.playerX,
        enemy.z - this.playerZ,
      );
      this.sound.playEnemyDeath(enemy.type, dPlayer);
      this.spawnParticles(enemy.x, enemy.y, enemy.z, 0xdc2626, 18);
      this.maybeSpawnCombatDrop(enemy);

      if (enemy.type === 'boss') {
        this.spawnEffect('explosion', enemy.x, 1.8, enemy.z, 4.4);
        this.shakeIntensity = 0.18;
        this.chromaPulse = 1.0;
        this.hitstopTimer = 0.085;
        this.showMessage(
          '¡CIBER-ARCONTE ANIQUILADO! Cruza el Portal del Abismo',
          'violet',
          6.0,
        );
      }
      this.emitHud(true);
    } else {
      const dPlayer = Math.hypot(
        enemy.x - this.playerX,
        enemy.z - this.playerZ,
      );
      if (enemy.painSoundCooldown <= 0) {
        this.sound.playEnemyPain(enemy.type, dPlayer);
        enemy.painSoundCooldown = enemy.type === 'boss' ? 0.65 : 0.42;
      }
      const painChance =
        enemy.type === 'boss'
          ? 0.08
          : enemy.type === 'pinky'
            ? 0.2
            : 0.3;
      if (Math.random() < painChance && enemy.state !== 'pain') {
        enemy.state = 'pain';
        enemy.stateTimer = 0.11;
      } else if (enemy.state === 'idle') {
        enemy.state = 'chase';
      }
    }
  }

  private damageBarrel(barrel: PropRuntime, damage: number) {
    if (barrel.destroyed) return;
    barrel.hp -= damage;
    if (barrel.hp <= 0) {
      barrel.destroyed = true;
      barrel.mesh.visible = false;
      this.spawnParticles(barrel.x, 1.15, barrel.z, 0x4ade80, 14);
      this.triggerExplosion(barrel.x, 0.9, barrel.z, 5.1, 155);
    } else {
      this.spawnParticles(barrel.x, 1.0, barrel.z, 0x84cc16, 6);
    }
  }

  private triggerExplosion(
    x: number,
    y: number,
    z: number,
    radius: number,
    maxDamage: number,
  ) {
    const distToPlayer = Math.hypot(this.playerX - x, this.playerZ - z);
    this.sound.playExplosion(distToPlayer);
    this.spawnEffect('explosion', x, y, z, radius * 0.72);
    this.spawnParticles(x, y, z, 0xf97316, 22);
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
    this.chromaPulse = Math.max(this.chromaPulse, 0.92);

    if (distToPlayer < radius * 2.6) {
      const shake = (1 - distToPlayer / (radius * 2.6)) * 0.13;
      this.shakeIntensity = Math.max(this.shakeIntensity, shake);
    }

    if (distToPlayer < radius) {
      const falloff = 1 - distToPlayer / radius;
      this.damagePlayer(Math.round(maxDamage * 0.58 * falloff), x, z);
    }

    for (const enemy of this.enemies) {
      if (enemy.state === 'dead') continue;
      const d = Math.hypot(enemy.x - x, enemy.z - z);
      if (d < radius) {
        const falloff = 1 - d / radius;
        const dirX = (enemy.x - x) / (d || 1);
        const dirZ = (enemy.z - z) / (d || 1);
        this.damageEnemy(
          enemy,
          Math.max(20, Math.round(maxDamage * falloff)),
          dirX,
          dirZ,
        );
        this.hitMarker = 1.0;
      }
    }

    for (const prop of this.props) {
      if (prop.type === 'barrel' && !prop.destroyed) {
        const d = Math.hypot(prop.x - x, prop.z - z);
        if (d < radius * 0.95) {
          this.damageBarrel(prop, 999);
        }
      }
    }
  }

  private damagePlayer(amount: number, sourceX?: number, sourceZ?: number) {
    if (this.phase !== 'playing' || amount <= 0) return;
    // I-frame forgiveness during peak evasive dash
    if (this.dashTimer > DASH_DURATION * 0.42) {
      return;
    }

    const scaled =
      this.difficulty === 'nightmare' ? Math.round(amount * 1.3) : amount;

    let remaining = scaled;
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, Math.ceil(remaining * 0.5));
      this.armor -= absorbed;
      remaining -= absorbed;
    }

    this.health = Math.max(0, this.health - remaining);
    this.damageFlash = Math.min(1, this.damageFlash + 0.75);
    if (sourceX !== undefined && sourceZ !== undefined) {
      this.damageSourceX = sourceX;
      this.damageSourceZ = sourceZ;
      this.hasDamageSource = true;
      this.damageIndicatorAlpha = 1.0;
    }
    this.chromaPulse = Math.max(this.chromaPulse, 0.78);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.068);

    if (this.health <= 0) {
      this.phase = 'dead';
      this.clearInputs();
      this.sound.playPlayerDeath();
      this.sound.setDroneLevel(false);
      this.releasePointerLock();
    } else {
      this.sound.playPlayerPain();
    }

    this.emitHud(true);
  }

  private spawnProjectile(opts: {
    fromPlayer: boolean;
    kind: ProjectileSpriteKind;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    damage: number;
    splashRadius: number;
    splashDamage: number;
  }) {
    const slot = this.projectiles.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.fromPlayer = opts.fromPlayer;
    slot.kind = opts.kind;
    slot.x = opts.x;
    slot.y = opts.y;
    slot.z = opts.z;
    slot.vx = opts.vx;
    slot.vy = opts.vy;
    slot.vz = opts.vz;
    slot.damage = opts.damage;
    slot.splashRadius = opts.splashRadius;
    slot.splashDamage = opts.splashDamage;
    slot.life = 4.2;
    slot.trailTimer = 0;
    slot.material.map = this.sprites.projectiles[opts.kind][0];
    slot.material.needsUpdate = true;
    const s =
      opts.kind === 'bossRocket'
        ? 1.5
        : opts.kind === 'bossPlasma'
          ? 1.38
          : opts.kind === 'caco'
            ? 1.32
            : opts.kind === 'imp'
              ? 1.22
              : opts.kind === 'rocket'
                ? 1.15
                : opts.kind === 'zombieBullet'
                  ? 0.92
                  : 0.96;
    slot.mesh.scale.set(s, s, 1);
    slot.mesh.position.set(opts.x, opts.y, opts.z);
    slot.mesh.visible = true;
  }

  private spawnEffect(
    kind: 'explosion' | 'teleport',
    x: number,
    y: number,
    z: number,
    scale: number,
  ) {
    const slot = this.effects.find((e) => !e.active);
    if (!slot) return;
    slot.active = true;
    slot.kind = kind;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.timer = 0;
    slot.duration = kind === 'teleport' ? 0.36 : 0.42;
    slot.mesh.scale.set(scale, scale, 1);
    slot.mesh.position.set(x, y, z);
    slot.material.map =
      kind === 'teleport'
        ? this.sprites.teleportFrames[0]
        : this.sprites.explosionFrames[0];
    slot.material.needsUpdate = true;
    slot.mesh.visible = true;
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    color: number,
    count: number,
  ) {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.25;
      p.y = y + (Math.random() - 0.5) * 0.25;
      p.z = z + (Math.random() - 0.5) * 0.25;
      p.vx = (Math.random() - 0.5) * 6.8;
      p.vy = 1.8 + Math.random() * 4.0;
      p.vz = (Math.random() - 0.5) * 6.8;
      p.maxLife = 0.26 + Math.random() * 0.26;
      p.life = p.maxLife;
      p.material.color.setHex(color);
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.visible = true;
      spawned++;
      if (spawned >= count) break;
    }
  }

  private findNearbyInteractableDoor(): DoorRuntime | null {
    const fx = -Math.sin(this.playerYaw);
    const fz = -Math.cos(this.playerYaw);
    let best: DoorRuntime | null = null;
    let bestDist = 4.9;

    for (const door of this.doors) {
      const p = this.gridToWorld(door.gx, door.gz);
      const dx = p.x - this.playerX;
      const dz = p.z - this.playerZ;
      const dist = Math.hypot(dx, dz);
      if (dist > bestDist) continue;
      const dot = (dx * fx + dz * fz) / (dist || 1);
      if (dot > 0.35) {
        best = door;
        bestDist = dist;
      }
    }
    return best;
  }

  private tryInteract() {
    const door = this.findNearbyInteractableDoor();
    if (!door) return;

    if (door.kind === 'exit') {
      const aliveBoss = this.enemies.find(
        (e) => e.type === 'boss' && e.state !== 'dead',
      );
      if (aliveBoss) {
        this.sound.playDoorLocked();
        this.showMessage(
          'Destruye al Ciber-Arconte antes de cruzar el portal',
          'crimson',
          2.6,
        );
        return;
      }
      this.completeCurrentLevel();
      return;
    }

    if (door.kind === 'secret') {
      if (!door.discovered) {
        door.discovered = true;
        door.targetOpen = 1;
        this.secrets++;
        this.score += 500;
        this.sound.playSecret();
        this.showMessage('¡ZONA SECRETA DESCUBIERTA! (+500)', 'violet', 3.2);
        this.emitHud(true);
      }
      return;
    }

    if (door.keyRequired && !this.keys[door.keyRequired]) {
      this.sound.playDoorLocked();
      const label =
        door.keyRequired === 'red'
          ? 'Llave Roja'
          : door.keyRequired === 'blue'
            ? 'Llave Azul'
            : 'Llave Amarilla';
      this.showMessage(
        `Acceso denegado — Requiere ${label}`,
        door.keyRequired === 'red' ? 'crimson' : 'amber',
        2.4,
      );
      return;
    }

    if (door.targetOpen < 0.5) {
      door.targetOpen = 1;
      door.autoCloseTimer = 6.5;
      this.sound.playDoorOpen();
      const dp = this.gridToWorld(door.gx, door.gz);
      this.alertNearbyEnemies(dp.x, dp.z, 18, false);
      if (door.keyRequired) {
        const label =
          door.keyRequired === 'red'
            ? 'Puerta Roja desbloqueada'
            : door.keyRequired === 'blue'
              ? 'Puerta Azul desbloqueada'
              : 'Puerta Amarilla desbloqueada';
        this.showMessage(label, 'violet', 2.2);
      }
    }
  }

  private completeCurrentLevel() {
    this.sound.playLevelComplete();
    this.clearInputs();
    this.sound.setDroneLevel(false);
    this.releasePointerLock();

    const stats: LevelStats = {
      levelIndex: this.levelIndex,
      levelName: this.levelDef.name,
      kills: this.kills,
      totalEnemies: this.totalEnemies,
      secrets: this.secrets,
      totalSecrets: this.totalSecrets,
      elapsedSeconds: Math.round(this.elapsedSeconds),
      score: this.score,
    };
    this.lastLevelStats = stats;
    this.campaignStats = [
      ...this.campaignStats.filter((s) => s.levelIndex !== this.levelIndex),
      stats,
    ];
    saveLevelRecord(stats);

    this.phase =
      this.levelIndex >= LEVELS.length - 1 ? 'victory' : 'level_complete';
    this.emitHud(true);
  }

  private updatePickups(timeSec: number) {
    for (const item of this.pickups) {
      if (item.collected) continue;

      if (item.isWeaponBillboard) {
        const weaponSprite = item.mesh.userData.weaponSprite as
          | THREE.Object3D
          | undefined;
        const spriteMat = item.mesh.userData.spriteMat as
          | THREE.ShaderMaterial
          | undefined;
        const ringMesh = item.mesh.userData.ringMesh as
          | THREE.Object3D
          | undefined;
        const floorGlow = item.mesh.userData.floorGlow as
          | THREE.Object3D
          | undefined;
        const beamMat = item.mesh.userData.beamMat as
          | THREE.ShaderMaterial
          | undefined;
        const pointLight = item.mesh.userData.pointLight as
          | THREE.PointLight
          | undefined;
        const motes = item.mesh.userData.motes as THREE.Mesh[] | undefined;

        const phase = timeSec * 3.6 + item.z * 0.7;
        if (weaponSprite) {
          weaponSprite.position.y = 1.08 + Math.sin(phase) * 0.14;
        }
        if (spriteMat) {
          spriteMat.uniforms.uTime.value = timeSec;
        }
        if (beamMat) {
          beamMat.uniforms.uTime.value = timeSec;
        }
        if (ringMesh) {
          const pulse = 1 + Math.sin(timeSec * 4.5 + item.x) * 0.1;
          ringMesh.scale.setScalar(pulse);
        }
        if (floorGlow) {
          floorGlow.rotation.z = timeSec * 0.45;
          const gp = 0.95 + Math.sin(timeSec * 4.0 + item.x) * 0.1;
          floorGlow.scale.setScalar(gp);
        }
        if (pointLight) {
          pointLight.intensity = 7.8 + Math.sin(timeSec * 4.2 + item.x) * 2.2;
        }
        if (motes) {
          motes.forEach((m, idx) => {
            const off = (m.userData.offset as number) ?? idx * 2.1;
            const cycle = (timeSec * 0.65 + idx * 0.33) % 1;
            const angle = timeSec * 1.9 + off;
            const radius = 0.46 * (1 - cycle * 0.45);
            m.position.set(
              Math.cos(angle) * radius,
              0.24 + cycle * 2.1,
              Math.sin(angle) * radius,
            );
            m.scale.setScalar(Math.sin(cycle * Math.PI) * 1.25);
          });
        }
      } else {
        item.mesh.position.y =
          item.baseY + Math.sin(timeSec * 3.6 + item.x) * 0.11;
        if (item.material) {
          const frames = this.sprites.pickups[item.type].frames;
          if (frames.length > 1) {
            const idx = Math.floor(timeSec * 5.5 + item.x) % frames.length;
            const target = frames[idx];
            if (item.material.map !== target) {
              item.material.map = target;
              item.material.needsUpdate = true;
            }
          }
        }
      }

      const d = Math.hypot(item.x - this.playerX, item.z - this.playerZ);
      if (d > 1.65) continue;

      let picked = false;
      let kind: 'item' | 'weapon' | 'key' = 'item';
      let msg = '';
      let accent: HudSnapshot['messageAccent'] = 'neutral';
      let ambushKey: KeyColor | null = null;

      switch (item.type) {
        case 'stimpack':
          if (this.health < this.maxHealth) {
            this.health = Math.min(this.maxHealth, this.health + 10);
            picked = true;
            msg = 'Estimulante (+10 Salud)';
          }
          break;
        case 'medkit':
          if (this.health < this.maxHealth) {
            this.health = Math.min(this.maxHealth, this.health + 22);
            picked = true;
            msg = 'Botiquín (+22 Salud)';
          }
          break;
        case 'soulsphere':
          this.health = Math.min(125, this.health + 35);
          picked = true;
          msg = 'Esfera del Alma (+35 Salud)';
          accent = 'violet';
          break;
        case 'armor':
          if (this.armor < 100) {
            this.armor = Math.min(100, this.armor + 25);
            picked = true;
            msg = 'Armadura Táctica (+25)';
          }
          break;
        case 'megaArmor':
          if (this.armor < 125) {
            this.armor = Math.min(125, this.armor + 55);
            picked = true;
            msg = 'Mega Armadura Abisal (+55)';
            accent = 'violet';
          }
          break;
        case 'shells':
          this.ammo.shells = Math.min(AMMO_CAPS.shells, this.ammo.shells + 4);
          picked = true;
          msg = '+4 Cartuchos de Escopeta';
          accent = 'amber';
          break;
        case 'cells':
          this.ammo.cells = Math.min(AMMO_CAPS.cells, this.ammo.cells + 12);
          picked = true;
          msg = '+12 Células de Plasma';
          accent = 'violet';
          break;
        case 'rockets':
          this.ammo.rockets = Math.min(AMMO_CAPS.rockets, this.ammo.rockets + 1);
          picked = true;
          msg = '+1 Cohete Explosivo';
          accent = 'crimson';
          break;
        case 'key_red':
          this.keys.red = true;
          picked = true;
          kind = 'key';
          ambushKey = 'red';
          msg = 'Llave Roja obtenida';
          accent = 'crimson';
          break;
        case 'key_blue':
          this.keys.blue = true;
          picked = true;
          kind = 'key';
          ambushKey = 'blue';
          msg = 'Llave Azul obtenida';
          accent = 'violet';
          break;
        case 'key_yellow':
          this.keys.yellow = true;
          picked = true;
          kind = 'key';
          ambushKey = 'yellow';
          msg = 'Llave Amarilla obtenida';
          accent = 'amber';
          break;
        case 'weapon_shotgun': {
          const had = this.ownedWeapons.shotgun;
          const rule = WEAPON_RULE_BY_PICKUP.weapon_shotgun!;
          this.ownedWeapons.shotgun = true;
          this.ammo.shells = Math.min(
            AMMO_CAPS.shells,
            this.ammo.shells + rule.pickupAmmo,
          );
          if (!had) this.switchWeapon('shotgun');
          picked = true;
          kind = 'weapon';
          msg = `¡Escopeta Táctica [${rule.rarityLabel} · ${rule.chancePct}%] (+${rule.pickupAmmo} Cart.)!`;
          accent = 'amber';
          break;
        }
        case 'weapon_superShotgun': {
          const had = this.ownedWeapons.superShotgun;
          const rule = WEAPON_RULE_BY_PICKUP.weapon_superShotgun!;
          this.ownedWeapons.superShotgun = true;
          this.ammo.shells = Math.min(
            AMMO_CAPS.shells,
            this.ammo.shells + rule.pickupAmmo,
          );
          if (!had) this.switchWeapon('superShotgun');
          picked = true;
          kind = 'weapon';
          msg = `¡Super Escopeta [${rule.rarityLabel} · ${rule.chancePct}%] (+${rule.pickupAmmo} Cart.)!`;
          accent = 'crimson';
          break;
        }
        case 'weapon_plasma': {
          const had = this.ownedWeapons.plasma;
          const rule = WEAPON_RULE_BY_PICKUP.weapon_plasma!;
          this.ownedWeapons.plasma = true;
          this.ammo.cells = Math.min(
            AMMO_CAPS.cells,
            this.ammo.cells + rule.pickupAmmo,
          );
          if (!had) this.switchWeapon('plasma');
          picked = true;
          kind = 'weapon';
          msg = `¡Rifle de Plasma [${rule.rarityLabel} · ${rule.chancePct}%] (+${rule.pickupAmmo} Cél.)!`;
          accent = 'violet';
          break;
        }
        case 'weapon_rocket': {
          const had = this.ownedWeapons.rocket;
          const rule = WEAPON_RULE_BY_PICKUP.weapon_rocket!;
          this.ownedWeapons.rocket = true;
          this.ammo.rockets = Math.min(
            AMMO_CAPS.rockets,
            this.ammo.rockets + rule.pickupAmmo,
          );
          if (!had) this.switchWeapon('rocket');
          picked = true;
          kind = 'weapon';
          msg = `¡Lanzacohetes Abisal [${rule.rarityLabel} · ${rule.chancePct}%] (+${rule.pickupAmmo} Cohetes)!`;
          accent = 'crimson';
          break;
        }
      }

      if (picked) {
        item.collected = true;
        item.mesh.visible = false;
        const pointLight = item.mesh.userData.pointLight as
          | THREE.PointLight
          | undefined;
        if (pointLight) {
          pointLight.intensity = 0;
        }
        this.pickupFlash = kind === 'weapon' ? 0.72 : 0.52;
        if (kind === 'weapon') {
          this.chromaPulse = Math.max(this.chromaPulse, 0.45);
          this.spawnParticles(item.x, 0.85, item.z, 0xa855f7, 14);
        }
        this.score += kind === 'key' ? 250 : kind === 'weapon' ? 150 : 50;
        this.sound.playPickup(kind);
        this.showMessage(msg, accent, 2.4);
        if (ambushKey) {
          this.triggerKeyAmbush(ambushKey);
        }
      }
    }
  }

  private updateDoors(dt: number) {
    for (const door of this.doors) {
      if (door.kind === 'door' && door.targetOpen === 1) {
        door.autoCloseTimer -= dt;
        const p = this.gridToWorld(door.gx, door.gz);
        const playerNear =
          Math.hypot(this.playerX - p.x, this.playerZ - p.z) < 3.2;
        const enemyNear = this.enemies.some(
          (e) =>
            e.state !== 'dead' && Math.hypot(e.x - p.x, e.z - p.z) < 3.4,
        );
        if (door.autoCloseTimer <= 0 && !playerNear && !enemyNear) {
          door.targetOpen = 0;
        }
      }

      door.openProgress = THREE.MathUtils.damp(
        door.openProgress,
        door.targetOpen,
        7.8,
        dt,
      );

      if (door.kind === 'secret') {
        door.mesh.position.y =
          WALL_HEIGHT / 2 - door.openProgress * (WALL_HEIGHT - 0.05);
      } else if (door.kind === 'door') {
        door.mesh.position.y =
          WALL_HEIGHT / 2 + door.openProgress * (WALL_HEIGHT - 0.18);
      }
    }

    const nearDoor = this.findNearbyInteractableDoor();
    if (!nearDoor) {
      this.canInteractHint = null;
    } else if (nearDoor.kind === 'exit') {
      const aliveBoss = this.enemies.some(
        (e) => e.type === 'boss' && e.state !== 'dead',
      );
      this.canInteractHint = aliveBoss
        ? 'Portal sellado — Derrota al Ciber-Arconte'
        : '[E] Cruzar Portal de Salida';
    } else if (nearDoor.kind === 'secret' && !nearDoor.discovered) {
      this.canInteractHint = '[E] Inspeccionar muro sospechoso';
    } else if (nearDoor.kind === 'door' && nearDoor.openProgress < 0.6) {
      if (nearDoor.keyRequired && !this.keys[nearDoor.keyRequired]) {
        const lbl =
          nearDoor.keyRequired === 'red'
            ? 'Llave Roja'
            : nearDoor.keyRequired === 'blue'
              ? 'Llave Azul'
              : 'Llave Amarilla';
        this.canInteractHint = `Cerrada — Requiere ${lbl}`;
      } else {
        this.canInteractHint = '[E] Abrir compuerta';
      }
    } else {
      this.canInteractHint = null;
    }
  }

  /**
   * Samples real local lighting at (x, z) from sector ambient + nearby flickering PointLights
   * + player helmet lamp + weapon muzzle flash so Freedoom enemy sprites catch the exact same
   * light colors and shadow depth as the walls and floor around them.
   */
  private sampleWorldLightAt(x: number, z: number, out: THREE.Color) {
    _ambColor.setHex(this.levelDef.hemiSky);
    out.setRGB(
      0.44 + _ambColor.r * 0.34,
      0.42 + _ambColor.g * 0.34,
      0.40 + _ambColor.b * 0.32,
    );

    for (const fl of this.flickerLights) {
      const lp = fl.light.position;
      const dx = x - lp.x;
      const dz = z - lp.z;
      const maxD = fl.light.distance || 30;
      const dSq = dx * dx + dz * dz + 4.0;
      if (dSq >= maxD * maxD) continue;
      const atten = Math.max(0, 1 - Math.sqrt(dSq) / maxD);
      const contrib = atten * atten * (fl.light.intensity / 28);
      const c = fl.light.color;
      out.r += c.r * contrib;
      out.g += c.g * contrib;
      out.b += c.b * contrib;
    }

    // Player tactical lamp & live muzzle flash illumination on nearby monsters
    const pdx = x - this.playerX;
    const pdz = z - this.playerZ;
    const pDist = Math.hypot(pdx, pdz);
    if (pDist < 22) {
      const pAtt = 1 - pDist / 22;
      const pContrib = pAtt * pAtt * 0.36;
      out.r += 0.92 * pContrib;
      out.g += 0.85 * pContrib;
      out.b += 0.72 * pContrib;
      if (this.muzzleLight.intensity > 0.2) {
        const mContrib = pAtt * (this.muzzleLight.intensity / 18) * 0.65;
        const mc = this.muzzleLight.color;
        out.r += mc.r * mContrib;
        out.g += mc.g * mContrib;
        out.b += mc.b * mContrib;
      }
    }
  }

  private updateEnemies(dt: number, timeSec: number) {
    const playerGrid = this.worldToGrid(this.playerX, this.playerZ);
    const pForwardX = -Math.sin(this.playerYaw);
    const pForwardZ = -Math.cos(this.playerYaw);
    this.enemyVocalCooldown = Math.max(0, this.enemyVocalCooldown - dt);

    const corpsesToDispose: EnemyRuntime[] = [];

    for (const enemy of this.enemies) {
      const u = enemy.material.uniforms;
      const spriteSet = this.sprites.enemySets[enemy.type];
      u.uTime.value = timeSec;
      this.sampleWorldLightAt(enemy.x, enemy.z, u.uLightColor.value);

      // Multi-frame Freedoom death collapse -> grounded corpse -> melt & memory cleanup!
      if (enemy.state === 'dead') {
        enemy.deathTimer += dt;
        const deathFrames = spriteSet.death;
        const frameIdx = Math.min(
          deathFrames.length - 1,
          Math.floor((enemy.deathTimer / 0.55) * deathFrames.length),
        );
        const df = deathFrames[frameIdx];
        u.uMap.value = df.tex;
        u.uFrameWidthScale.value = df.widthScale;
        u.uFrameHeightScale.value = df.heightScale;
        u.uHitFlash.value = 0;
        u.uWindup.value = 0;
        u.uAttackFlash.value = 0;
        u.uWalkAmp.value = 0;
        u.uAttackScale.value = 1.0;

        // Floating cacodemon drops cleanly onto the exact floor (bottom edge y = 0)
        if (enemy.type === 'cacodemon') {
          const floorY = ENEMY_CONFIG.cacodemon.scale * 0.5;
          enemy.y = THREE.MathUtils.damp(enemy.y, floorY, 7, dt);
          enemy.mesh.position.set(enemy.x, enemy.y, enemy.z);
        }

        // Once collapse animation finishes, melt the corpse into the floor and free memory
        // once the player looks away (or after melting visibly if they keep watching).
        if (enemy.deathTimer >= 0.65) {
          const toX = enemy.x - this.playerX;
          const toZ = enemy.z - this.playerZ;
          const dCorpse = Math.hypot(toX, toZ) || 0.001;
          const lookDot =
            (toX / dCorpse) * pForwardX + (toZ / dCorpse) * pForwardZ;
          const playerLooking =
            lookDot > 0.28 &&
            dCorpse < 26 &&
            this.hasLineOfSight(this.playerX, this.playerZ, enemy.x, enemy.z);

          // Begin melting right away once looked away, or smoothly after 1.1s if watched
          if (!playerLooking || enemy.deathTimer >= 1.1 || enemy.dissolve > 0) {
            const meltSpeed = playerLooking ? 0.85 : 2.2;
            enemy.dissolve = Math.min(1, enemy.dissolve + dt * meltSpeed);
          }

          u.uDissolve.value = enemy.dissolve;

          // Remove from Three.js scene and dispose GPU material once melted or out of sight
          if (enemy.dissolve >= 1.0 || (!playerLooking && enemy.deathTimer >= 0.85)) {
            corpsesToDispose.push(enemy);
          }
        } else {
          u.uDissolve.value = 0;
        }
        continue;
      }

      const cfg = ENEMY_CONFIG[enemy.type];
      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt * 6.5);
      enemy.attackFlash = Math.max(0, enemy.attackFlash - dt * 4.5);
      enemy.attackScale = THREE.MathUtils.damp(enemy.attackScale, 1.0, 11, dt);
      enemy.dodgeTimer = Math.max(0, enemy.dodgeTimer - dt);

      const dx = this.playerX - enemy.x;
      const dz = this.playerZ - enemy.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const dirX = dx / dist;
      const dirZ = dz / dist;
      const seesPlayer =
        dist < 52 &&
        this.hasLineOfSight(enemy.x, enemy.z, this.playerX, this.playerZ);

      enemy.attackCooldown = Math.max(0, enemy.attackCooldown - dt);
      enemy.painSoundCooldown = Math.max(0, enemy.painSoundCooldown - dt);
      enemy.animTimer += dt;

      // Active Pinky Lunge Charge movement
      if (enemy.lungeTimer > 0) {
        enemy.lungeTimer -= dt;
        enemy.attackScale = 1.14;
        const lungeSpeed = this.difficulty === 'nightmare' ? 11.8 : 10.2;
        const sx = enemy.lungeDirX * lungeSpeed * dt;
        const sz = enemy.lungeDirZ * lungeSpeed * dt;
        if (this.canMoveTo(enemy.x + sx, enemy.z, enemy.radius)) enemy.x += sx;
        if (this.canMoveTo(enemy.x, enemy.z + sz, enemy.radius)) enemy.z += sz;
        enemy.mesh.position.set(enemy.x, enemy.y, enemy.z);
        enemy.shadowMesh.position.set(enemy.x, 0.03, enemy.z);
        if (dist < 2.15) {
          this.damagePlayer(24, enemy.x, enemy.z);
          enemy.lungeTimer = 0;
          enemy.attackCooldown = 0.72;
        }
      }

      // Active Zombie 3-round visible tracer burst follow-up shots
      if (enemy.burstRemaining > 0) {
        enemy.burstTimer -= dt;
        if (enemy.burstTimer <= 0) {
          enemy.burstRemaining--;
          enemy.burstTimer = 0.14;
          enemy.attackFlash = 1.0;
          enemy.state = 'attack';
          enemy.stateTimer = 0.22;
          this.fireZombieShot(enemy, dirX, dirZ, dist);
        }
      }

      // Periodic demonic screeches, groans, and eerie laments echoing across corridors
      enemy.ambientSoundTimer -= dt;
      if (enemy.ambientSoundTimer <= 0) {
        enemy.ambientSoundTimer =
          enemy.state === 'chase'
            ? 3.8 + Math.random() * 4.8
            : 5.0 + Math.random() * 6.8;
        if (dist < 44 && this.enemyVocalCooldown <= 0) {
          this.sound.playEnemyAmbient(enemy.type, dist);
          this.enemyVocalCooldown = 1.4 + Math.random() * 1.2;
        }
      }

      let walkAmp = 0.32;
      let activeFrame: SpriteFrameTex = spriteSet.walk[0];

      if (enemy.state === 'idle') {
        if (seesPlayer && dist < 42) {
          enemy.state = 'chase';
          if (enemy.type === 'boss') {
            this.sound.playEnemySight('boss', dist);
            this.showMessage(
              '¡EL CIBER-ARCONTE TE HA DETECTADO!',
              'crimson',
              3.2,
            );
          } else if (this.enemyVocalCooldown <= 0.4) {
            this.sound.playEnemySight(enemy.type, dist);
            this.enemyVocalCooldown = 0.85;
          }
        }
        enemy.windupGlow = 0;
        walkAmp = 0.32;
        const idleFrameIdx =
          Math.floor(enemy.animTimer * 2.8) % spriteSet.walk.length;
        activeFrame = spriteSet.walk[idleFrameIdx];
        if (enemy.type === 'cacodemon') {
          const hoverOffset = Math.sin(timeSec * 4.5 + enemy.id) * 0.22;
          enemy.y = cfg.scale * 0.5 + cfg.hoverY + hoverOffset;
          enemy.mesh.position.set(enemy.x, enemy.y, enemy.z);
        }
      } else if (enemy.state === 'pain') {
        enemy.stateTimer -= dt;
        enemy.windupGlow = 0;
        walkAmp = 0.12;
        activeFrame = spriteSet.pain;
        if (enemy.stateTimer <= 0) {
          enemy.state = 'chase';
        }
      } else if (enemy.state === 'windup') {
        enemy.stateTimer -= dt;
        enemy.windupGlow = 1.0;
        enemy.attackScale = 1.07;
        walkAmp = 0.16;
        const wProg = Math.max(
          0,
          Math.min(0.99, 1 - enemy.stateTimer / Math.max(0.05, enemy.windupDuration)),
        );
        const wIdx = Math.floor(wProg * spriteSet.windup.length);
        activeFrame = spriteSet.windup[wIdx] ?? spriteSet.windup[0];

        if (enemy.stateTimer <= 0) {
          enemy.windupGlow = 0;
          enemy.attackFlash = 1.0;
          enemy.attackScale = 1.15;
          this.executeEnemyAttack(enemy, dirX, dirZ, dist);
          enemy.state = 'attack';
          enemy.stateTimer = 0.28;
          activeFrame = spriteSet.attack;
        }
      } else if (enemy.state === 'attack') {
        enemy.stateTimer -= dt;
        enemy.windupGlow = 0;
        walkAmp = 0.1;
        activeFrame = spriteSet.attack;
        if (enemy.stateTimer <= 0) {
          enemy.state = 'chase';
          const diffMult = this.difficulty === 'nightmare' ? 0.76 : 0.95;
          const phaseMult =
            enemy.type === 'boss' && enemy.phase === 2 ? 0.68 : 1.0;
          enemy.attackCooldown = cfg.cooldown * phaseMult * diffMult;
        }
      } else {
        // CHASE state: Tactical BFS hunting + reactive flanking weave
        enemy.windupGlow = 0;
        walkAmp = 1.0;
        const walkFps =
          enemy.type === 'pinky'
            ? 10.0
            : enemy.type === 'cacodemon'
              ? 4.8
              : 8.5;
        const walkFrame =
          Math.floor(enemy.animTimer * walkFps) % spriteSet.walk.length;
        activeFrame = spriteSet.walk[walkFrame];

        const attackRange =
          enemy.type === 'pinky'
            ? 10.5
            : enemy.type === 'zombie'
              ? 34
              : enemy.type === 'boss'
                ? 48
                : 38;

        if (seesPlayer && dist <= attackRange && enemy.attackCooldown <= 0) {
          enemy.state = 'windup';
          const dur =
            cfg.windup *
            (enemy.type === 'boss' && enemy.phase === 2 ? 0.75 : 1.0) *
            (this.difficulty === 'nightmare' ? 0.88 : 1.0);
          enemy.windupDuration = dur;
          enemy.stateTimer = dur;
          activeFrame = spriteSet.windup[0];
        } else {
          // Decide steering vector: direct chase/weave when visible, BFS waypoint when blocked!
          let targetX = this.playerX;
          let targetZ = this.playerZ;

          if (!seesPlayer) {
            enemy.pathTimer -= dt;
            if (enemy.pathTimer <= 0) {
              enemy.pathTimer = 0.32 + Math.random() * 0.14;
              const eg = this.worldToGrid(enemy.x, enemy.z);
              const nextStep = this.findNextPathStep(
                eg.gx,
                eg.gz,
                playerGrid.gx,
                playerGrid.gz,
              );
              if (nextStep) {
                enemy.waypointX = nextStep.x;
                enemy.waypointZ = nextStep.z;
                enemy.hasWaypoint = true;
              } else {
                enemy.hasWaypoint = false;
              }
            }
            if (enemy.hasWaypoint) {
              targetX = enemy.waypointX;
              targetZ = enemy.waypointZ;
              // Open unlocked blast doors ('D') along the demon's hunting path!
              const wg = this.worldToGrid(targetX, targetZ);
              const door = this.doorMap.get(`${wg.gx},${wg.gz}`);
              if (
                door &&
                door.kind === 'door' &&
                !door.keyRequired &&
                door.targetOpen < 0.5 &&
                Math.hypot(targetX - enemy.x, targetZ - enemy.z) < 4.8
              ) {
                door.targetOpen = 1;
                door.autoCloseTimer = 5.5;
                this.sound.playDoorOpen();
              }
            }
          } else {
            enemy.hasWaypoint = false;
          }

          const tdx = targetX - enemy.x;
          const tdz = targetZ - enemy.z;
          const tDist = Math.hypot(tdx, tdz) || 0.001;
          const steerX = tdx / tDist;
          const steerZ = tdz / tDist;

          // Detect if player is aiming directly at this ranged demon to trigger evasive sidestep!
          const aimDot = -(dirX * pForwardX + dirZ * pForwardZ);
          const underAim = seesPlayer && aimDot > 0.94 && dist < 24;

          const minComfortDist = enemy.type === 'pinky' ? 1.5 : 6.5;
          let moveX = 0;
          let moveZ = 0;

          if (dist > minComfortDist || !seesPlayer) {
            moveX = steerX;
            moveZ = steerZ;
            if (enemy.type !== 'pinky' && seesPlayer) {
              const weaveStrength =
                enemy.dodgeTimer > 0 || underAim ? 0.95 : 0.58;
              const weave =
                (enemy.dodgeTimer > 0
                  ? 1
                  : Math.sin(timeSec * 3.1 + enemy.id * 1.9)) *
                enemy.strafeSign;
              moveX += -dirZ * weave * weaveStrength;
              moveZ += dirX * weave * weaveStrength;
            }
          } else if (enemy.type !== 'pinky') {
            moveX = -dirZ * enemy.strafeSign * 1.1;
            moveZ = dirX * enemy.strafeSign * 1.1;
          }

          // Pack separation so demon hordes fan out and surround the player cleanly
          for (const other of this.enemies) {
            if (other === enemy || other.state === 'dead') continue;
            const sx = enemy.x - other.x;
            const sz = enemy.z - other.z;
            const sd = Math.hypot(sx, sz);
            const minSep = enemy.radius + other.radius + 0.36;
            if (sd > 0.001 && sd < minSep) {
              moveX += (sx / sd) * 1.45;
              moveZ += (sz / sd) * 1.45;
            }
          }

          const mLen = Math.hypot(moveX, moveZ);
          if (mLen > 0.01) {
            const speedBoost = enemy.dodgeTimer > 0 ? 1.28 : 1.0;
            const stepX = (moveX / mLen) * enemy.speed * speedBoost * dt;
            const stepZ = (moveZ / mLen) * enemy.speed * speedBoost * dt;

            if (this.canMoveTo(enemy.x + stepX, enemy.z, enemy.radius)) {
              enemy.x += stepX;
            }
            if (this.canMoveTo(enemy.x, enemy.z + stepZ, enemy.radius)) {
              enemy.z += stepZ;
            }
          }

          const hoverOffset =
            enemy.type === 'cacodemon'
              ? Math.sin(timeSec * 4.5 + enemy.id) * 0.22
              : 0;
          enemy.y = cfg.scale * 0.5 + cfg.hoverY + hoverOffset;
          enemy.mesh.position.set(enemy.x, enemy.y, enemy.z);
          enemy.shadowMesh.position.set(enemy.x, 0.03, enemy.z);
        }
      }

      // Sync active Freedoom sprite frame & GPU GLSL shader uniforms!
      u.uMap.value = activeFrame.tex;
      u.uFrameWidthScale.value = activeFrame.widthScale;
      u.uFrameHeightScale.value = activeFrame.heightScale;
      u.uDissolve.value = 0;
      u.uHitFlash.value = enemy.hitFlash;
      u.uWindup.value = enemy.windupGlow;
      u.uAttackFlash.value = enemy.attackFlash;
      u.uWalkPhase.value = enemy.animTimer * (enemy.type === 'pinky' ? 11.5 : 8.8);
      u.uWalkAmp.value = walkAmp;
      u.uAttackScale.value = enemy.attackScale;
    }

    // Purge melted / out-of-view corpses from scene graph and free GPU ShaderMaterial memory
    if (corpsesToDispose.length > 0) {
      const disposeSet = new Set(corpsesToDispose);
      for (const dead of corpsesToDispose) {
        this.levelGroup.remove(dead.mesh);
        this.levelGroup.remove(dead.shadowMesh);
        dead.material.dispose();
      }
      this.enemies = this.enemies.filter((e) => !disposeSet.has(e));
    }
  }

  private fireZombieShot(
    enemy: EnemyRuntime,
    dirX: number,
    dirZ: number,
    dist: number,
  ) {
    this.sound.playEnemyAttack('zombie', dist);
    const muzzleX = enemy.x + dirX * 0.72;
    const muzzleY = 1.65;
    const muzzleZ = enemy.z + dirZ * 0.72;

    // Bright muzzle-flash sparks at the trooper's rifle barrel
    this.spawnParticles(muzzleX, muzzleY, muzzleZ, 0xfde047, 6);

    // Visible, dodgeable bright golden-orange tracer bolt (no more invisible hitscan!)
    const speed = this.difficulty === 'nightmare' ? 26.0 : 22.5;
    const spread = (Math.random() - 0.5) * 0.11;
    const baseAngle = Math.atan2(dirZ, dirX) + spread;
    const vy = (1.65 - muzzleY) * (speed / Math.max(dist, 3));

    this.spawnProjectile({
      fromPlayer: false,
      kind: 'zombieBullet',
      x: muzzleX,
      y: muzzleY,
      z: muzzleZ,
      vx: Math.cos(baseAngle) * speed,
      vy,
      vz: Math.sin(baseAngle) * speed,
      damage: 8,
      splashRadius: 0,
      splashDamage: 0,
    });
  }

  private executeEnemyAttack(
    enemy: EnemyRuntime,
    dirX: number,
    dirZ: number,
    dist: number,
  ) {
    switch (enemy.type) {
      case 'zombie': {
        this.fireZombieShot(enemy, dirX, dirZ, dist);
        enemy.burstRemaining = 1;
        enemy.burstTimer = 0.16;
        break;
      }
      case 'pinky': {
        this.sound.playEnemyAttack('pinky', dist);
        if (dist <= 2.55) {
          this.damagePlayer(24, enemy.x, enemy.z);
        } else {
          enemy.lungeDirX = dirX;
          enemy.lungeDirZ = dirZ;
          enemy.lungeTimer = 0.36;
        }
        break;
      }
      case 'imp': {
        this.sound.playEnemyAttack('imp', dist);
        this.spawnParticles(
          enemy.x + dirX * 0.75,
          1.72,
          enemy.z + dirZ * 0.75,
          0xf97316,
          7,
        );
        const speed = this.difficulty === 'nightmare' ? 16.5 : 14.2;
        const leadTime = Math.min(0.42, dist / speed) * 0.58;
        const tx = this.playerX + this.playerVx * leadTime - enemy.x;
        const tz = this.playerZ + this.playerVz * leadTime - enemy.z;
        const baseAngle = Math.atan2(tz, tx);
        const spreads = this.difficulty === 'nightmare' ? [-0.1, 0.1] : [0];
        for (const off of spreads) {
          const a = baseAngle + off;
          this.spawnProjectile({
            fromPlayer: false,
            kind: 'imp',
            x: enemy.x + Math.cos(a) * 0.85,
            y: 1.72,
            z: enemy.z + Math.sin(a) * 0.85,
            vx: Math.cos(a) * speed,
            vy: 0,
            vz: Math.sin(a) * speed,
            damage: 18,
            splashRadius: 0,
            splashDamage: 0,
          });
        }
        break;
      }
      case 'cacodemon': {
        this.sound.playEnemyAttack('cacodemon', dist);
        const speed = this.difficulty === 'nightmare' ? 17.5 : 15.2;
        const baseAngle = Math.atan2(dirZ, dirX);
        const offsets = [-0.17, 0, 0.17];
        for (const off of offsets) {
          const a = baseAngle + off;
          this.spawnProjectile({
            fromPlayer: false,
            kind: 'caco',
            x: enemy.x + Math.cos(a) * 0.85,
            y: enemy.y,
            z: enemy.z + Math.sin(a) * 0.85,
            vx: Math.cos(a) * speed,
            vy: (1.5 - enemy.y) * (speed / Math.max(dist, 2.5)),
            vz: Math.sin(a) * speed,
            damage: 28,
            splashRadius: 0,
            splashDamage: 0,
          });
        }
        break;
      }
      case 'boss': {
        this.sound.playEnemyAttack('boss', dist);
        enemy.attackCycle++;

        // Phase 2 tactical sanctum teleport every 3rd cycle to keep arena chaotic!
        if (enemy.phase === 2 && enemy.attackCycle % 3 === 0) {
          const anchors: Array<[number, number]> = [
            [5, 4],
            [19, 4],
            [12, 2],
            [12, 7],
          ];
          const best = anchors
            .map(([gx, gz]) => this.gridToWorld(gx, gz))
            .sort(
              (a, b) =>
                Math.hypot(b.x - this.playerX, b.z - this.playerZ) -
                Math.hypot(a.x - this.playerX, a.z - this.playerZ),
            )[0];
          this.spawnEffect('teleport', enemy.x, enemy.y, enemy.z, 3.8);
          enemy.x = best.x;
          enemy.z = best.z;
          enemy.mesh.position.set(enemy.x, enemy.y, enemy.z);
          enemy.shadowMesh.position.set(enemy.x, 0.03, enemy.z);
          this.spawnEffect('teleport', enemy.x, enemy.y, enemy.z, 3.8);
          this.sound.playTeleport();
        }

        const leadTime = Math.min(0.35, dist / 18) * 0.55;
        const tx = this.playerX + this.playerVx * leadTime - enemy.x;
        const tz = this.playerZ + this.playerVz * leadTime - enemy.z;
        const baseAngle = Math.atan2(tz, tx);

        if (enemy.attackCycle % 2 === 0) {
          const offsets =
            enemy.phase === 2
              ? [-0.32, -0.16, 0, 0.16, 0.32]
              : [-0.15, 0, 0.15];
          const speed = enemy.phase === 2 ? 19.0 : 16.8;
          for (const off of offsets) {
            const a = baseAngle + off;
            this.spawnProjectile({
              fromPlayer: false,
              kind: 'bossRocket',
              x: enemy.x + Math.cos(a) * 1.45,
              y: 2.0,
              z: enemy.z + Math.sin(a) * 1.45,
              vx: Math.cos(a) * speed,
              vy: 0,
              vz: Math.sin(a) * speed,
              damage: 42,
              splashRadius: 3.8,
              splashDamage: 28,
            });
          }
        } else {
          const offsets =
            enemy.phase === 2
              ? [-0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45]
              : [-0.32, -0.16, 0, 0.16, 0.32];
          const speed = enemy.phase === 2 ? 17.5 : 15.5;
          for (const off of offsets) {
            const a = baseAngle + off;
            this.spawnProjectile({
              fromPlayer: false,
              kind: 'bossPlasma',
              x: enemy.x + Math.cos(a) * 1.25,
              y: 1.75,
              z: enemy.z + Math.sin(a) * 1.25,
              vx: Math.cos(a) * speed,
              vy: 0,
              vz: Math.sin(a) * speed,
              damage: 26,
              splashRadius: 0,
              splashDamage: 0,
            });
          }
        }
        break;
      }
    }
  }

  private updateProjectiles(dt: number, timeSec: number) {
    for (const proj of this.projectiles) {
      if (!proj.active) continue;
      proj.life -= dt;
      if (proj.life <= 0) {
        proj.active = false;
        proj.mesh.visible = false;
        continue;
      }

      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      proj.z += proj.vz * dt;
      proj.mesh.position.set(proj.x, proj.y, proj.z);

      // Animate multi-frame Freedoom fireball/plasma/tracer sprites
      const pFrames = this.sprites.projectiles[proj.kind];
      if (pFrames.length > 1) {
        const targetMap = pFrames[Math.floor(timeSec * 12) % pFrames.length];
        if (proj.material.map !== targetMap) {
          proj.material.map = targetMap;
          proj.material.needsUpdate = true;
        }
      }

      // Emit bright trailing sparks behind incoming enemy shots & rockets so they're unmistakable
      proj.trailTimer += dt;
      if (proj.trailTimer >= 0.055) {
        proj.trailTimer = 0;
        const trailColor =
          proj.kind === 'zombieBullet'
            ? 0xfde047
            : proj.kind === 'caco' || proj.kind === 'plasma'
              ? 0x38bdf8
              : proj.kind === 'bossPlasma'
                ? 0xf43f5e
                : 0xf97316;
        this.spawnParticles(proj.x, proj.y, proj.z, trailColor, 1);
      }

      const { gx, gz } = this.worldToGrid(proj.x, proj.z);
      if (
        this.isCellSolid(gx, gz) ||
        proj.y < 0.15 ||
        proj.y > WALL_HEIGHT - 0.15
      ) {
        if (proj.splashRadius > 0) {
          this.triggerExplosion(
            proj.x - proj.vx * dt,
            Math.max(0.6, proj.y),
            proj.z - proj.vz * dt,
            proj.splashRadius,
            proj.splashDamage,
          );
        } else {
          this.spawnParticles(
            proj.x,
            proj.y,
            proj.z,
            proj.kind === 'plasma' || proj.kind === 'caco'
              ? 0xa855f7
              : 0xf97316,
            5,
          );
        }
        proj.active = false;
        proj.mesh.visible = false;
        continue;
      }

      if (proj.fromPlayer) {
        let hit = false;
        for (const enemy of this.enemies) {
          if (enemy.state === 'dead') continue;
          const d = Math.hypot(enemy.x - proj.x, enemy.z - proj.z);
          if (d < enemy.radius + 0.55) {
            const speed = Math.hypot(proj.vx, proj.vz) || 1;
            this.damageEnemy(
              enemy,
              proj.damage,
              proj.vx / speed,
              proj.vz / speed,
            );
            this.hitMarker = 1.0;
            hit = true;
            break;
          }
        }
        if (!hit) {
          for (const prop of this.props) {
            if (prop.type === 'barrel' && !prop.destroyed) {
              if (Math.hypot(prop.x - proj.x, prop.z - proj.z) < 0.78) {
                this.damageBarrel(prop, proj.damage);
                hit = true;
                break;
              }
            }
          }
        }

        if (hit) {
          if (proj.splashRadius > 0) {
            this.triggerExplosion(
              proj.x,
              proj.y,
              proj.z,
              proj.splashRadius,
              proj.splashDamage,
            );
          } else {
            this.spawnParticles(proj.x, proj.y, proj.z, 0x38bdf8, 6);
          }
          proj.active = false;
          proj.mesh.visible = false;
        }
      } else {
        const d = Math.hypot(this.playerX - proj.x, this.playerZ - proj.z);
        if (d < 0.78) {
          if (proj.splashRadius > 0) {
            this.triggerExplosion(
              proj.x,
              proj.y,
              proj.z,
              proj.splashRadius,
              proj.splashDamage,
            );
          } else {
            this.damagePlayer(proj.damage, proj.x, proj.z);
          }
          proj.active = false;
          proj.mesh.visible = false;
        }
      }
    }
  }

  private updateEffects(dt: number, timeSec: number) {
    for (const eff of this.effects) {
      if (!eff.active) continue;
      eff.timer += dt;
      if (eff.timer >= eff.duration) {
        eff.active = false;
        eff.mesh.visible = false;
        continue;
      }
      const frames =
        eff.kind === 'teleport'
          ? this.sprites.teleportFrames
          : this.sprites.explosionFrames;
      const idx = Math.min(
        frames.length - 1,
        Math.floor((eff.timer / eff.duration) * frames.length),
      );
      eff.material.map = frames[idx];
      eff.material.needsUpdate = true;
    }

    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 12.5 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.06, p.y + p.vy * dt);
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);
      const s = Math.max(0.2, p.life / p.maxLife);
      p.mesh.scale.setScalar(s);
    }

    for (const pr of this.props) {
      if (pr.destroyed) continue;
      if (pr.type === 'barrel') {
        // Animate bubbling toxic radioactive slime on top of the 3D barrel
        const bubbles = pr.mesh.userData.bubbles as THREE.Mesh[] | undefined;
        if (bubbles) {
          bubbles.forEach((b) => {
            const ph = (b.userData.phase as number) ?? 0;
            const wave = 0.5 + 0.5 * Math.sin(timeSec * 4.8 + ph + pr.x);
            b.scale.setScalar(0.55 + wave * 0.75);
            b.position.y = 1.55 + wave * 0.055;
          });
        }
        continue;
      }
      if (!pr.material) continue;
      const frames = this.sprites.props[pr.type].frames;
      const frameIdx = Math.floor(timeSec * 8.5 + pr.x) % frames.length;
      const target = frames[frameIdx];
      if (pr.material.map !== target) {
        pr.material.map = target;
        pr.material.needsUpdate = true;
      }
    }

    for (const fl of this.flickerLights) {
      if (fl.flicker) {
        const wave =
          Math.sin(timeSec * 15 + fl.phase) * Math.sin(timeSec * 5.7 + fl.phase);
        fl.light.intensity =
          fl.baseIntensity * (wave > 0.65 ? 0.35 : 0.92 + wave * 0.14);
      } else {
        fl.light.intensity =
          fl.baseIntensity * (0.95 + Math.sin(timeSec * 2.1 + fl.phase) * 0.05);
      }
    }

    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      this.muzzleLight.position.set(
        this.playerX - Math.sin(this.playerYaw) * 0.8,
        1.55,
        this.playerZ - Math.cos(this.playerYaw) * 0.8,
      );
      if (this.muzzleTimer <= 0) {
        this.muzzleLight.intensity = 0;
      }
    }

    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.3);
    this.damageIndicatorAlpha = Math.max(
      0,
      this.damageIndicatorAlpha - dt * 1.15,
    );
    this.pickupFlash = Math.max(0, this.pickupFlash - dt * 2.8);
    this.hitMarker = Math.max(0, this.hitMarker - dt * 5.0);
    this.chromaPulse = Math.max(0, this.chromaPulse - dt * 3.8);
    this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 12, dt);
    this.recoilPitch = THREE.MathUtils.damp(this.recoilPitch, 0, 16, dt);

    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer <= 0) {
        this.comboCount = 0;
      }
    }

    if (this.messageTimer > 0) {
      this.messageTimer -= dt;
      if (this.messageTimer <= 0) {
        this.message = '';
      }
    }
  }

  private updatePlayer(dt: number) {
    const turnSpeed = 2.4;
    if (this.heldKeys.has('ArrowLeft')) this.playerYaw += turnSpeed * dt;
    if (this.heldKeys.has('ArrowRight')) this.playerYaw -= turnSpeed * dt;

    if (this.dashCooldown > 0) {
      this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    }

    let forward = 0;
    let strafe = 0;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) forward += 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown'))
      forward -= 1;
    if (this.heldKeys.has('KeyD')) strafe += 1;
    if (this.heldKeys.has('KeyA')) strafe -= 1;

    const len = Math.hypot(forward, strafe);
    if (len > 0) {
      forward /= len;
      strafe /= len;
    }

    // Balanced Doom 64 run speed + subtle frenzy momentum boost
    const frenzyBoost = this.comboCount >= 4 ? 1.06 : 1.0;
    const moveSpeed = 9.0 * frenzyBoost;
    const fx = -Math.sin(this.playerYaw);
    const fz = -Math.cos(this.playerYaw);
    const rx = Math.cos(this.playerYaw);
    const rz = -Math.sin(this.playerYaw);

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      const dashSpeed = 17.5;
      this.playerVx = this.dashDirX * dashSpeed;
      this.playerVz = this.dashDirZ * dashSpeed;
    } else {
      const targetVx = (fx * forward + rx * strafe) * moveSpeed;
      const targetVz = (fz * forward + rz * strafe) * moveSpeed;
      this.playerVx = THREE.MathUtils.damp(this.playerVx, targetVx, 20, dt);
      this.playerVz = THREE.MathUtils.damp(this.playerVz, targetVz, 20, dt);
    }

    const pRadius = 0.72;
    const nx = this.playerX + this.playerVx * dt;
    const nz = this.playerZ + this.playerVz * dt;

    if (this.canMoveTo(nx, this.playerZ, pRadius)) {
      this.playerX = nx;
    } else {
      this.playerVx = 0;
    }
    if (this.canMoveTo(this.playerX, nz, pRadius)) {
      this.playerZ = nz;
    } else {
      this.playerVz = 0;
    }

    this.markVisited(this.playerX, this.playerZ);

    const speedMag = Math.hypot(this.playerVx, this.playerVz);
    const speedNorm = Math.min(1, speedMag / moveSpeed);
    const targetFov =
      this.dashTimer > 0 ? BASE_FOV + 8 : BASE_FOV + speedNorm * 3.0;
    this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 14, dt);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    const targetRoll = -strafe * 0.024;
    this.playerRoll = THREE.MathUtils.damp(this.playerRoll, targetRoll, 12, dt);

    if (speedNorm > 0.08) {
      this.weaponAnim.bobPhase += dt * 10.5 * (0.45 + speedNorm * 0.55);
    }
    this.weaponAnim.bobAmount = THREE.MathUtils.damp(
      this.weaponAnim.bobAmount,
      speedNorm,
      12,
      dt,
    );
    this.weaponAnim.swayX = THREE.MathUtils.damp(
      this.weaponAnim.swayX,
      0,
      12,
      dt,
    );

    // Lightning-fast weapon quick-swap
    if (this.pendingWeapon) {
      this.weaponAnim.switchProgress = Math.max(
        0,
        this.weaponAnim.switchProgress - dt * 16,
      );
      if (this.weaponAnim.switchProgress <= 0.01) {
        this.activeWeapon = this.pendingWeapon;
        this.weaponAnim.weaponId = this.pendingWeapon;
        this.pendingWeapon = null;
        this.weaponAnim.fireTimer = 0;
        this.fireCooldown = 0.04;
        this.emitHud(true);
      }
    } else {
      this.weaponAnim.switchProgress = Math.min(
        1,
        this.weaponAnim.switchProgress + dt * 16,
      );
    }

    if (this.fireCooldown > 0) {
      this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    }
    if (this.weaponAnim.fireTimer > 0) {
      this.weaponAnim.fireTimer = Math.max(0, this.weaponAnim.fireTimer - dt);
    }

    if (
      this.mouseDown ||
      this.heldKeys.has('KeyF') ||
      this.heldKeys.has('ControlLeft')
    ) {
      this.tryFireWeapon();
    }
  }

  private updateCameraTransform(timeSec: number) {
    if (this.phase === 'title') {
      const centerX = this.playerX;
      const zTravel =
        this.playerZ -
        1.5 * CELL_SIZE -
        (Math.sin(timeSec * 0.2) * 0.5 + 0.5) * 9.5 * CELL_SIZE;
      const swayX = Math.sin(timeSec * 0.4) * 1.6;
      this.camera.position.set(centerX + swayX, 2.25, zTravel);
      _euler.set(
        Math.sin(timeSec * 0.28) * 0.032,
        Math.sin(timeSec * 0.22) * 0.34,
        Math.sin(timeSec * 0.4) * 0.016,
      );
      this.camera.quaternion.setFromEuler(_euler);
      this.playerLight.position.copy(this.camera.position);
      return;
    }

    const bobY =
      Math.sin(this.weaponAnim.bobPhase * 2) *
      0.068 *
      this.weaponAnim.bobAmount;
    const shakeX = (Math.random() - 0.5) * this.shakeIntensity;
    const shakeY = (Math.random() - 0.5) * this.shakeIntensity;

    const eyeHeight = this.phase === 'dead' ? 0.65 : 1.85 + bobY;
    this.camera.position.set(
      this.playerX + shakeX,
      eyeHeight + shakeY,
      this.playerZ,
    );

    const pitch = THREE.MathUtils.clamp(
      this.playerPitch + this.recoilPitch,
      -0.44,
      0.44,
    );
    _euler.set(
      this.phase === 'dead' ? 0.28 : pitch,
      this.playerYaw,
      this.phase === 'dead' ? 0.32 : this.playerRoll,
    );
    this.camera.quaternion.setFromEuler(_euler);
    this.playerLight.position.copy(this.camera.position);
  }

  private tick = () => {
    if (this.destroyed || !this.renderer) return;

    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.titleTime += dt;
    this.worldMats.sharedTimeUniform.value = this.titleTime;

    if (this.phase === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.elapsedSeconds += dt;
        this.updatePlayer(dt);
        this.updateDoors(dt);
        this.updatePickups(this.titleTime);
        this.updateEnemies(dt, this.titleTime);
        this.updateProjectiles(dt, this.titleTime);
        this.updateEffects(dt, this.titleTime);
      }
      this.weaponRig.update(this.weaponAnim, this.titleTime);
    } else if (this.phase === 'title') {
      this.updatePickups(this.titleTime);
      this.updateEffects(dt, this.titleTime);
      for (const e of this.enemies) {
        const spriteSet = this.sprites.enemySets[e.type];
        const wf =
          spriteSet.walk[
            Math.floor(this.titleTime * 6.5 + e.id) % spriteSet.walk.length
          ];
        e.material.uniforms.uTime.value = this.titleTime;
        this.sampleWorldLightAt(e.x, e.z, e.material.uniforms.uLightColor.value);
        e.material.uniforms.uMap.value = wf.tex;
        e.material.uniforms.uFrameWidthScale.value = wf.widthScale;
        e.material.uniforms.uFrameHeightScale.value = wf.heightScale;
        e.material.uniforms.uDissolve.value = 0;
        e.material.uniforms.uWalkPhase.value = this.titleTime * 7.5 + e.id;
        e.material.uniforms.uWalkAmp.value = 0.72;
      }
    }

    this.updateCameraTransform(this.titleTime);

    const dashIntensity = Math.min(1, this.dashTimer / DASH_DURATION);
    const frenzyIntensity =
      this.comboCount >= 2
        ? Math.min(1, (this.comboCount - 1) / 5) *
          Math.min(1, this.comboTimer / COMBO_WINDOW)
        : 0;

    if (this.postProcess) {
      this.renderer.setRenderTarget(this.postProcess.target);
      this.renderer.autoClear = true;
      this.renderer.render(this.scene, this.camera);

      if (this.phase === 'playing') {
        this.renderer.autoClear = false;
        this.renderer.clearDepth();
        this.renderer.render(this.weaponRig.scene, this.weaponRig.camera);
        this.renderer.autoClear = true;
      }

      this.postProcess.render(this.renderer, {
        time: this.titleTime,
        chroma: this.chromaPulse,
        dash: dashIntensity,
        damage: this.damageFlash,
        frenzy: frenzyIntensity,
      });
    } else {
      this.renderer.setRenderTarget(null);
      this.renderer.autoClear = true;
      this.renderer.render(this.scene, this.camera);

      if (this.phase === 'playing') {
        this.renderer.autoClear = false;
        this.renderer.clearDepth();
        this.renderer.render(this.weaponRig.scene, this.weaponRig.camera);
        this.renderer.autoClear = true;
      }
    }

    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.055) {
      this.hudSyncAccum = 0;
      if (this.phase === 'playing') {
        this.emitHud(false);
        if (this.automapOpen) {
          this.emitAutomap();
        }
      }
    }

    this.scheduleNextFrame();
  };

  private scheduleNextFrame() {
    if (this.destroyed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private emitHud(force: boolean) {
    if (!force && this.phase !== 'playing') return;
    const boss = this.enemies.find(
      (e) => e.type === 'boss' && e.state !== 'dead' && e.state !== 'idle',
    );

    let damageIndicatorAngle = 0;
    if (this.hasDamageSource && this.damageIndicatorAlpha > 0.01) {
      const fx = -Math.sin(this.playerYaw);
      const fz = -Math.cos(this.playerYaw);
      const rx = Math.cos(this.playerYaw);
      const rz = -Math.sin(this.playerYaw);
      const ax = this.damageSourceX - this.playerX;
      const az = this.damageSourceZ - this.playerZ;
      const fwdDot = ax * fx + az * fz;
      const rightDot = ax * rx + az * rz;
      damageIndicatorAngle = Math.atan2(rightDot, fwdDot) * (180 / Math.PI);
    }

    this.callbacks.onHudUpdate({
      phase: this.phase,
      levelIndex: this.levelIndex,
      levelName: this.levelDef.name,
      levelSubtitle: this.levelDef.subtitle,
      health: this.health,
      maxHealth: this.maxHealth,
      armor: this.armor,
      activeWeapon: this.activeWeapon,
      ownedWeapons: { ...this.ownedWeapons },
      ammo: { ...this.ammo },
      keys: { ...this.keys },
      kills: this.kills,
      totalEnemies: this.totalEnemies,
      secrets: this.secrets,
      totalSecrets: this.totalSecrets,
      score: this.score,
      elapsedSeconds: this.elapsedSeconds,
      damageFlash: this.damageFlash,
      damageIndicatorAngle,
      damageIndicatorAlpha: this.damageIndicatorAlpha,
      pickupFlash: this.pickupFlash,
      hitMarker: this.hitMarker,
      message: this.message,
      messageAccent: this.messageAccent,
      boss: boss
        ? {
            name: 'Ciber-Arconte',
            hp: boss.hp,
            maxHp: boss.maxHp,
            phase: boss.phase,
          }
        : null,
      dashCharge: Math.max(
        0,
        Math.min(1, 1 - this.dashCooldown / DASH_COOLDOWN),
      ),
      comboCount: this.comboCount,
      comboTimer: Math.max(0, Math.min(1, this.comboTimer / COMBO_WINDOW)),
      pointerLocked: this.pointerLocked,
      canInteractHint: this.canInteractHint,
      lastLevelStats: this.lastLevelStats,
      campaignStats: this.campaignStats,
    });
  }

  private emitAutomap() {
    const entities: AutomapEntity[] = [];
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const { gx, gz } = this.worldToGrid(e.x, e.z);
      if (this.visited[gz * this.gridWidth + gx]) {
        entities.push({
          x: e.x / CELL_SIZE,
          z: e.z / CELL_SIZE,
          kind: 'enemy',
          color: e.type === 'boss' ? '#facc15' : '#ef4444',
        });
      }
    }
    for (const p of this.pickups) {
      if (p.collected || !p.type.startsWith('key_')) continue;
      entities.push({
        x: p.x / CELL_SIZE,
        z: p.z / CELL_SIZE,
        kind: 'key',
        color:
          p.type === 'key_red'
            ? '#ef4444'
            : p.type === 'key_blue'
              ? '#3b82f6'
              : '#f59e0b',
      });
    }

    const openDoors = this.doors
      .filter((d) => d.openProgress > 0.6)
      .map((d) => `${d.gx},${d.gz}`);

    this.callbacks.onAutomapUpdate({
      width: this.gridWidth,
      height: this.gridHeight,
      grid: this.levelDef.grid,
      visited: this.visited,
      openDoors,
      playerX: this.playerX / CELL_SIZE,
      playerZ: this.playerZ / CELL_SIZE,
      playerYaw: this.playerYaw,
      entities,
    });
  }

  private clearInputs() {
    this.heldKeys.clear();
    this.mouseDown = false;
    this.isDraggingLook = false;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.phase === 'playing') {
      if (
        e.code === 'Space' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'Tab'
      ) {
        e.preventDefault();
      }
    }

    const alreadyHeld = this.heldKeys.has(e.code);
    this.heldKeys.add(e.code);

    if (alreadyHeld) return;

    if (this.phase === 'playing') {
      if (e.code === 'KeyP' || e.code === 'Escape') {
        this.pauseGame();
        return;
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this.tryDash();
        return;
      }
      if (e.code === 'KeyE' || e.code === 'Space') {
        this.tryInteract();
        return;
      }
      if (e.code === 'Digit1') this.switchWeapon('pistol');
      if (e.code === 'Digit2') this.switchWeapon('shotgun');
      if (e.code === 'Digit3') this.switchWeapon('superShotgun');
      if (e.code === 'Digit4') this.switchWeapon('plasma');
      if (e.code === 'Digit5') this.switchWeapon('rocket');
      if (e.code === 'KeyQ') this.cycleWeapon(1);
    } else if (
      this.phase === 'paused' &&
      (e.code === 'KeyP' || e.code === 'Escape')
    ) {
      this.resumeGame();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    if (this.pointerLocked) {
      const sens = 0.0021 * this.sensitivity;
      this.playerYaw -= e.movementX * sens;
      this.playerPitch = THREE.MathUtils.clamp(
        this.playerPitch - e.movementY * sens * 0.72,
        -0.4,
        0.4,
      );
      this.weaponAnim.swayX = THREE.MathUtils.clamp(
        this.weaponAnim.swayX - e.movementX * 0.003,
        -1.2,
        1.2,
      );
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      const sens = 0.0034 * this.sensitivity;
      this.playerYaw -= dx * sens;
      this.playerPitch = THREE.MathUtils.clamp(
        this.playerPitch - dy * sens * 0.72,
        -0.4,
        0.4,
      );
    }
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    if (e.target !== this.renderer.domElement) return;
    this.sound.unlock();
    if (!this.pointerLocked) {
      this.requestPointerLock();
      this.isDraggingLook = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    }
    if (e.button === 0) {
      this.mouseDown = true;
      this.tryFireWeapon();
    } else if (e.button === 2) {
      this.tryDash();
    }
  };

  private onContextMenu = (e: MouseEvent) => {
    if (this.phase === 'playing') {
      e.preventDefault();
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      this.mouseDown = false;
    }
    this.isDraggingLook = false;
  };

  private onWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing') return;
    if (Math.abs(e.deltaY) < 4) return;
    this.cycleWeapon(e.deltaY > 0 ? 1 : -1);
  };

  private onPointerLockChange = () => {
    this.pointerLocked =
      document.pointerLockElement === this.renderer?.domElement;
    if (!this.pointerLocked && this.phase === 'playing') {
      this.mouseDown = false;
    }
    this.emitHud(true);
  };

  private onBlur = () => {
    this.clearInputs();
    if (this.phase === 'playing') {
      this.pauseGame();
    }
  };

  private onResize = () => {
    if (!this.renderer || !this.container) return;
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    const dpr = this.renderer.getPixelRatio();
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.weaponRig?.resize(w / h);
    this.renderer.setSize(w, h);
    this.postProcess?.resize(Math.round(w * dpr), Math.round(h * dpr));
  };

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);
  }

  public dispose() {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('wheel', this.onWheel);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onResize);

    this.releasePointerLock();
    this.clearLevelScene();
    this.shadowGeo.dispose();
    this.shadowMat.dispose();
    if (this.enemyGeos) {
      Object.values(this.enemyGeos).forEach((g) => g.dispose());
    }
    this.postProcess?.dispose();
    this.weaponRig?.dispose();
    this.weaponAssets?.dispose();
    this.barrelAssets?.dispose();
    this.worldMats?.dispose();
    this.sprites?.dispose();
    this.sound.dispose();
    this.renderer?.dispose();
  }
}
