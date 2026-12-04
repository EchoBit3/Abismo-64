import type { EnemyType, WeaponId } from './types';

export type EnemyTier = 'basico' | 'intermedio' | 'alto' | 'jefe';

export interface BestiaryEntry {
  id: EnemyType;
  name: string;
  epithet: string;
  tier: EnemyTier;
  tierLabel: string;
  tierOrder: number;
  hp: number;
  damageLabel: string;
  attackPattern: string;
  habitat: string;
  lore: string;
  tacticalNote: string;
  spriteUrl: string;
  accentColor: string;
  borderColor: string;
}

const enemySprite = (file: string) =>
  new URL(`../assets/enemies/${file}`, import.meta.url).href;

const weaponSprite = (file: string) =>
  new URL(`../assets/weapons/${file}`, import.meta.url).href;

export const WEAPON_PREVIEW_SPRITES: Record<WeaponId, string> = {
  pistol: weaponSprite('pisga0.png'),
  shotgun: weaponSprite('shota0.png'),
  superShotgun: weaponSprite('sgn2a0.png'),
  plasma: weaponSprite('plasa0.png'),
  rocket: weaponSprite('launa0.png'),
};

export const BESTIARY: BestiaryEntry[] = [
  {
    id: 'zombie',
    name: 'Soldado Poseído',
    epithet: 'Guarnición Caída del Sector 01',
    tier: 'basico',
    tierLabel: 'Básico',
    tierOrder: 1,
    hp: 55,
    damageLabel: '8 daño / bala',
    attackPattern: 'Ráfaga trazadora de 2 disparos',
    habitat: 'Estación Purgatorio',
    lore: 'Antiguo marine de seguridad estacionado en los corredores de cuarentena cuando se rompió el sello dimensional. El pulso abisal calcinó su voluntad y dejó solo memoria muscular: patrulla sin descanso, gimiendo entre estática mientras dispara contra cualquier signo de vida.',
    tacticalNote: 'Bajo daño individual, pero peligroso en grupos abiertos. Abátelo rápido con pistola o escopeta.',
    spriteUrl: enemySprite('possa1.png'),
    accentColor: '#cbd5e1',
    borderColor: '#475569',
  },
  {
    id: 'imp',
    name: 'Diablillo del Crisol',
    epithet: 'Acechador Ígneo',
    tier: 'intermedio',
    tierLabel: 'Intermedio',
    tierOrder: 2,
    hp: 105,
    damageLabel: '18 daño / esfera',
    attackPattern: 'Bola de fuego guiada predictiva',
    habitat: 'Corredores y Fundición',
    lore: 'Criatura de piel correosa y espinas calcificadas surgida de las grietas térmicas bajo la Fundición Carmesí. Caza coordinándose con otros de su camada: mientras uno distrae en el pasillo, otro concentra escoria ardiente entre sus garras y calcula la trayectoria de su presa.',
    tacticalNote: 'Anticipa tu movimiento al lanzar fuego. Usa desplazamiento lateral o Dash al ver el destello naranja.',
    spriteUrl: enemySprite('trooa1.png'),
    accentColor: '#f59e0b',
    borderColor: '#b45309',
  },
  {
    id: 'pinky',
    name: 'Espectro Voraz',
    epithet: 'Sabueso de Carne y Hierro',
    tier: 'intermedio',
    tierLabel: 'Intermedio',
    tierOrder: 2,
    hp: 170,
    damageLabel: '24 daño / embestida',
    attackPattern: 'Carga veloz y mordida cuerpo a cuerpo',
    habitat: 'Celdas de Reactores',
    lore: 'Depredador bípedo criado en las fosas de sacrificio del abismo. Su cráneo macizo carece de instinto de supervivencia: cuando fija el olor de la sangre, embiste a través de pasillos estrechos con un bramido gutural capaz de destrozar blindaje táctico de un solo impacto.',
    tacticalNote: 'Te acorrala con rapidez brutal. Detén su carga a quemarropa con la Super Escopeta o evade con Dash.',
    spriteUrl: enemySprite('sarga1.png'),
    accentColor: '#fb7185',
    borderColor: '#be123c',
  },
  {
    id: 'cacodemon',
    name: 'Cacodemonio Abisal',
    epithet: 'Ojo de la Brecha',
    tier: 'alto',
    tierLabel: 'Alto',
    tierOrder: 3,
    hp: 245,
    damageLabel: '28 daño / orbe ×3',
    attackPattern: 'Abanico triple de plasma corrupto',
    habitat: 'Cámaras Altas y Sanctum',
    lore: 'Esfera aberrante sostenida en el aire por gases sulfurosos y energía del vacío. Su único ojo ciclópeo atraviesa la penumbra y coordina a las hordas menores; al abrir sus fauces libera descargas triples de plasma violeta que convierten cualquier sala amplia en una zona de ejecución.',
    tacticalNote: 'Prioridad máxima en combates múltiples. El Rifle de Plasma interrumpe su presión aérea con eficacia.',
    spriteUrl: enemySprite('heada1.png'),
    accentColor: '#c084fc',
    borderColor: '#7e22ce',
  },
  {
    id: 'boss',
    name: 'Ciber-Arconte',
    epithet: 'Soberano del Sanctum',
    tier: 'jefe',
    tierLabel: 'Jefe',
    tierOrder: 4,
    hp: 1450,
    damageLabel: '42 cohete · 26 plasma',
    attackPattern: 'Salvas de cohetes, ráfagas y teletransporte (Fase 2)',
    habitat: 'Trono del Sanctum del Abismo',
    lore: 'Culminación herética del programa de fusión biomecánica abandonado por la colonia. Los ingenieros intentaron encadenar a un señor abisal dentro de un chasis de artillería pesada; la entidad absorbió el metal y convirtió la catedral entera en su matadero personal. Al perder la mitad de su vitalidad sobrecarga el reactor y salta entre pilares.',
    tacticalNote: 'Nunca te detengas frente a un pilar ni en línea recta. Guarda tus cohetes y células para su Fase 2.',
    spriteUrl: enemySprite('cybra1.png'),
    accentColor: '#ef4444',
    borderColor: '#991b1b',
  },
];

export interface SectorSummary {
  index: number;
  code: string;
  name: string;
  subtitle: string;
  threat: string;
}

export const CAMPAIGN_SECTORS: SectorSummary[] = [
  {
    index: 0,
    code: 'SECTOR 01',
    name: 'Estación Purgatorio',
    subtitle: 'Corredores de Cuarentena',
    threat: 'Media',
  },
  {
    index: 1,
    code: 'SECTOR 02',
    name: 'Fundición Carmesí',
    subtitle: 'Reactores de Plasma',
    threat: 'Alta',
  },
  {
    index: 2,
    code: 'SECTOR 03',
    name: 'Sanctum del Abismo',
    subtitle: 'Trono del Ciber-Arconte',
    threat: 'Extrema',
  },
];
