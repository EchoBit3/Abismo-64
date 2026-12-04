export type GamePhase =
  | 'title'
  | 'playing'
  | 'paused'
  | 'level_complete'
  | 'dead'
  | 'victory';

export type Difficulty = 'standard' | 'nightmare';

export type WeaponId =
  | 'pistol'
  | 'shotgun'
  | 'superShotgun'
  | 'plasma'
  | 'rocket';

export type AmmoType = 'bullets' | 'shells' | 'cells' | 'rockets';

export type KeyColor = 'red' | 'blue' | 'yellow';

export type EnemyType = 'zombie' | 'imp' | 'pinky' | 'cacodemon' | 'boss';

export type PickupType =
  | 'medkit'
  | 'stimpack'
  | 'soulsphere'
  | 'armor'
  | 'megaArmor'
  | 'shells'
  | 'cells'
  | 'rockets'
  | 'key_red'
  | 'key_blue'
  | 'key_yellow'
  | 'weapon_shotgun'
  | 'weapon_superShotgun'
  | 'weapon_plasma'
  | 'weapon_rocket';

export type PropType = 'barrel' | 'torch_red' | 'torch_violet';

export interface WeaponDef {
  id: WeaponId;
  slot: number;
  name: string;
  shortName: string;
  ammoType: AmmoType | null;
  ammoPerShot: number;
  cooldown: number; // seconds
  damage: number;
  pellets: number;
  spread: number; // radians
  projectileSpeed?: number;
  splashRadius?: number;
  splashDamage?: number;
  recoilKick: number;
  hitstopMs: number;
  shakeAmount: number;
  muzzleColor: number;
}

export interface HudWeaponAnimState {
  weaponId: WeaponId;
  fireTimer: number; // > 0 during fire/reload animation
  fireDuration: number;
  bobPhase: number;
  bobAmount: number;
  swayX: number;
  switchProgress: number; // 0 = lowered, 1 = raised
}

export interface BossHudState {
  name: string;
  hp: number;
  maxHp: number;
  phase: 1 | 2;
}

export interface AutomapEntity {
  x: number;
  z: number;
  kind: 'enemy' | 'key' | 'exit' | 'door';
  color: string;
}

export interface AutomapSnapshot {
  width: number;
  height: number;
  grid: string[]; // original level layout rows
  visited: boolean[]; // width * height
  openDoors: string[]; // "gx,gz"
  playerX: number;
  playerZ: number;
  playerYaw: number;
  entities: AutomapEntity[];
}

export interface LevelStats {
  levelIndex: number;
  levelName: string;
  kills: number;
  totalEnemies: number;
  secrets: number;
  totalSecrets: number;
  elapsedSeconds: number;
  score: number;
}

export interface LevelRecord {
  bestTime: number;
  bestScore: number;
  bestKillsPct: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  levelIndex: number;
  levelName: string;
  levelSubtitle: string;
  health: number;
  maxHealth: number;
  armor: number;
  activeWeapon: WeaponId;
  ownedWeapons: Record<WeaponId, boolean>;
  ammo: Record<AmmoType, number>;
  keys: Record<KeyColor, boolean>;
  kills: number;
  totalEnemies: number;
  secrets: number;
  totalSecrets: number;
  score: number;
  elapsedSeconds: number;
  damageFlash: number; // 0..1
  damageIndicatorAngle: number; // degrees: 0 = ahead, +90 = right, -90 = left, 180 = behind
  damageIndicatorAlpha: number; // 0..1
  pickupFlash: number; // 0..1
  hitMarker: number; // 0..1
  message: string;
  messageAccent: 'neutral' | 'crimson' | 'violet' | 'amber';
  boss: BossHudState | null;
  dashCharge: number; // 0..1 (1 = ready)
  comboCount: number;
  comboTimer: number; // 0..1
  pointerLocked: boolean;
  canInteractHint: string | null;
  lastLevelStats: LevelStats | null;
  campaignStats: LevelStats[];
}

export interface LevelLightDef {
  gx: number;
  gz: number;
  color: number;
  intensity: number;
  distance: number;
  flicker?: boolean;
}

export interface LevelEnemySpawn {
  type: EnemyType;
  gx: number;
  gz: number;
}

export interface LevelPickupSpawn {
  type: PickupType | 'weapon_random';
  gx: number;
  gz: number;
}

export interface LevelPropSpawn {
  type: PropType;
  gx: number;
  gz: number;
}

export interface LevelDef {
  id: number;
  name: string;
  subtitle: string;
  ambientColor: number;
  hemiSky: number;
  hemiGround: number;
  fogColor: number;
  fogDensity: number;
  wallTheme: 'industrial' | 'foundry' | 'sanctum';
  startYaw: number;
  grid: string[];
  lights: LevelLightDef[];
  enemies: LevelEnemySpawn[];
  pickups: LevelPickupSpawn[];
  props: LevelPropSpawn[];
  keyAmbushes?: Partial<Record<KeyColor, LevelEnemySpawn[]>>;
}
