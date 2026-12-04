import * as THREE from 'three';
import type { EnemyType, PickupType, PropType } from './types';

/**
 * Open-Source (3-Clause BSD) Freedoom Animated Sprites for Enemies, Map Pickups,
 * Props (Barrels & Gothic Skull Braziers), Projectiles, Explosions, and Teleport Rifts.
 * Source: https://github.com/freedoom/freedoom (Copyright Freedoom contributors, BSD-3-Clause).
 */

const eUrl = (file: string) =>
  new URL(`../assets/enemies/${file}`, import.meta.url).href;

const oUrl = (file: string) =>
  new URL(`../assets/objects/${file}`, import.meta.url).href;

export type ProjectileSpriteKind =
  | 'zombieBullet'
  | 'imp'
  | 'caco'
  | 'plasma'
  | 'rocket'
  | 'bossPlasma'
  | 'bossRocket';

export interface SpriteFrameTex {
  tex: THREE.Texture;
  /** Width multiplier relative to the enemy's base standing width */
  widthScale: number;
  /** Height multiplier relative to the enemy's base standing height */
  heightScale: number;
}

export interface EnemySpriteSet {
  walk: SpriteFrameTex[];
  windup: SpriteFrameTex[];
  attack: SpriteFrameTex;
  pain: SpriteFrameTex;
  death: SpriteFrameTex[];
  /** Base width/height aspect ratio for the enemy geometry */
  aspect: number;
}

export interface AnimatedSpriteEntry {
  frames: THREE.Texture[];
  /** Natural width/height pixel aspect ratio so items & tall torches never stretch */
  aspect: number;
}

export interface SpriteLibrary {
  enemySets: Record<EnemyType, EnemySpriteSet>;
  pickups: Record<PickupType, AnimatedSpriteEntry>;
  props: Record<PropType, AnimatedSpriteEntry>;
  projectiles: Record<ProjectileSpriteKind, THREE.Texture[]>;
  explosionFrames: THREE.Texture[];
  teleportFrames: THREE.Texture[];
  dispose: () => void;
}

function makeSpriteTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  allTextures: THREE.Texture[],
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  draw(ctx, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  allTextures.push(tex);
  return tex;
}

function ellipsePx(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
) {
  ctx.fillStyle = color;
  const x0 = Math.floor(cx - rx);
  const x1 = Math.ceil(cx + rx);
  const y0 = Math.floor(cy - ry);
  const y1 = Math.ceil(cy + ry);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const nx = (x - cx) / rx;
      const ny = (y - cy) / ry;
      if (nx * nx + ny * ny <= 1) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

function drawTracerBolt(ctx: CanvasRenderingContext2D, alt: boolean) {
  ellipsePx(ctx, 12, 12, alt ? 10 : 9, alt ? 10 : 9, '#dc2626');
  ellipsePx(ctx, 12, 12, 7, 7, '#f97316');
  ellipsePx(ctx, 12, 12, 5, 5, '#fde047');
  ellipsePx(ctx, 12, 12, 3, 3, '#ffffff');
}

function drawBossOrb(ctx: CanvasRenderingContext2D, alt: boolean) {
  ellipsePx(ctx, 12, 12, alt ? 11 : 10, alt ? 11 : 10, '#7e22ce');
  ellipsePx(ctx, 12, 12, 8, 8, '#f43f5e');
  ellipsePx(ctx, 12, 12, 5, 5, '#fde047');
  ellipsePx(ctx, 12, 12, 3, 3, '#ffffff');
}

export function createSpriteLibrary(): SpriteLibrary {
  const all: THREE.Texture[] = [];
  const loader = new THREE.TextureLoader();

  const loadPixelPng = (url: string): THREE.Texture => {
    const tex = loader.load(url);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    all.push(tex);
    return tex;
  };

  const loadEnemyFrame = (
    file: string,
    baseW: number,
    baseH: number,
  ): SpriteFrameTex => {
    const entry: SpriteFrameTex = {
      tex: null as unknown as THREE.Texture,
      widthScale: 1,
      heightScale: 1,
    };
    const tex = loader.load(eUrl(file), (loaded) => {
      const im = loaded.image as HTMLImageElement | undefined;
      if (im && im.naturalWidth > 0 && im.naturalHeight > 0) {
        entry.widthScale = im.naturalWidth / baseW;
        entry.heightScale = im.naturalHeight / baseH;
      }
    });
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    all.push(tex);
    entry.tex = tex;
    const img = tex.image as HTMLImageElement | undefined;
    if (img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
      entry.widthScale = img.naturalWidth / baseW;
      entry.heightScale = img.naturalHeight / baseH;
    }
    return entry;
  };

  // Authentic Freedoom (BSD-3-Clause) multi-frame animated enemy sprite sets
  // Base pixel sizes come from each enemy's standing walk[0] sprite so every
  // attack, pain, and flat floor-corpse frame keeps authentic pixel proportions.
  const enemySets: Record<EnemyType, EnemySpriteSet> = {
    zombie: {
      walk: ['possa1.png', 'possb1.png', 'possc1.png', 'possd1.png'].map((f) =>
        loadEnemyFrame(f, 41, 57),
      ),
      windup: [loadEnemyFrame('posse1.png', 41, 57)],
      attack: loadEnemyFrame('possf1.png', 41, 57),
      pain: loadEnemyFrame('possg1.png', 41, 57),
      death: [
        'possh0.png',
        'possi0.png',
        'possj0.png',
        'possk0.png',
        'possl0.png',
      ].map((f) => loadEnemyFrame(f, 41, 57)),
      aspect: 41 / 57,
    },
    imp: {
      walk: ['trooa1.png', 'troob1.png', 'trooc1.png', 'trood1.png'].map((f) =>
        loadEnemyFrame(f, 48, 60),
      ),
      windup: [
        loadEnemyFrame('trooe1.png', 48, 60),
        loadEnemyFrame('troof1.png', 48, 60),
      ],
      attack: loadEnemyFrame('troog1.png', 48, 60),
      pain: loadEnemyFrame('trooh1.png', 48, 60),
      death: [
        'trooi0.png',
        'trooj0.png',
        'trook0.png',
        'trool0.png',
        'troom0.png',
      ].map((f) => loadEnemyFrame(f, 48, 60)),
      aspect: 48 / 60,
    },
    pinky: {
      walk: ['sarga1.png', 'sargb1.png', 'sargc1.png', 'sargd1.png'].map((f) =>
        loadEnemyFrame(f, 38, 59),
      ),
      windup: [
        loadEnemyFrame('sarge1.png', 38, 59),
        loadEnemyFrame('sargf1.png', 38, 59),
      ],
      attack: loadEnemyFrame('sargg1.png', 38, 59),
      pain: loadEnemyFrame('sargh1.png', 38, 59),
      death: [
        'sargi0.png',
        'sargj0.png',
        'sargk0.png',
        'sargl0.png',
        'sargm0.png',
        'sargn0.png',
      ].map((f) => loadEnemyFrame(f, 38, 59)),
      aspect: 38 / 59,
    },
    cacodemon: {
      // Animate floating tentacles/body smoothly between heada1 and headb1!
      walk: [
        loadEnemyFrame('heada1.png', 63, 66),
        loadEnemyFrame('headb1.png', 63, 66),
      ],
      windup: [
        loadEnemyFrame('headb1.png', 63, 66),
        loadEnemyFrame('headc1.png', 63, 66),
      ],
      attack: loadEnemyFrame('headd1.png', 63, 66),
      pain: loadEnemyFrame('heade1.png', 63, 66),
      death: [
        'headg0.png',
        'headh0.png',
        'headi0.png',
        'headj0.png',
        'headk0.png',
        'headl0.png',
      ].map((f) => loadEnemyFrame(f, 63, 66)),
      aspect: 63 / 66,
    },
    boss: {
      walk: ['cybra1.png', 'cybrb1.png', 'cybrc1.png', 'cybrd1.png'].map((f) =>
        loadEnemyFrame(f, 89, 102),
      ),
      windup: [loadEnemyFrame('cybre1.png', 89, 102)],
      attack: loadEnemyFrame('cybrf1.png', 89, 102),
      pain: loadEnemyFrame('cybrg1.png', 89, 102),
      death: [
        'cybrh0.png',
        'cybri0.png',
        'cybrj0.png',
        'cybrk0.png',
        'cybrl0.png',
        'cybrm0.png',
        'cybrn0.png',
        'cybro0.png',
        'cybrp0.png',
      ].map((f) => loadEnemyFrame(f, 89, 102)),
      aspect: 89 / 102,
    },
  };

  // Authentic Freedoom (BSD-3-Clause) animated map pickup sprites with exact natural aspect ratios
  const objEntry = (files: string[], w: number, h: number): AnimatedSpriteEntry => ({
    frames: files.map((f) => loadPixelPng(oUrl(f))),
    aspect: w / h,
  });

  const fallbackOrb = objEntry(['soula0.png'], 25, 25);
  const pickups: Record<PickupType, AnimatedSpriteEntry> = {
    medkit: objEntry(['media0.png'], 29, 20),
    stimpack: objEntry(['stima0.png'], 19, 10),
    soulsphere: objEntry(
      ['soula0.png', 'soulb0.png', 'soulc0.png', 'sould0.png'],
      25,
      25,
    ),
    armor: objEntry(['arm1a0.png', 'arm1b0.png'], 37, 28),
    megaArmor: objEntry(['arm2a0.png', 'arm2b0.png'], 37, 26),
    shells: objEntry(['sboxa0.png'], 34, 13),
    cells: objEntry(['celpa0.png'], 32, 20),
    rockets: objEntry(['broka0.png'], 52, 20),
    key_red: objEntry(['rkeya0.png', 'rkeyb0.png'], 14, 21),
    key_blue: objEntry(['bkeya0.png', 'bkeyb0.png'], 14, 21),
    key_yellow: objEntry(['ykeya0.png', 'ykeyb0.png'], 14, 21),
    // Weapon pickups use dedicated Freedoom floor sprites in weaponModels.ts
    weapon_shotgun: fallbackOrb,
    weapon_superShotgun: fallbackOrb,
    weapon_plasma: fallbackOrb,
    weapon_rocket: fallbackOrb,
  };

  // Authentic Freedoom animated explosive barrels & towering gothic skull torches!
  const props: Record<PropType, AnimatedSpriteEntry> = {
    barrel: objEntry(['bar1a0.png', 'bar1b0.png'], 23, 32),
    torch_red: objEntry(
      ['treda0.png', 'tredb0.png', 'tredc0.png', 'tredd0.png'],
      21,
      90,
    ),
    torch_violet: objEntry(
      ['tblua0.png', 'tblub0.png', 'tbluc0.png', 'tblud0.png'],
      24,
      94,
    ),
  };

  // Animated Freedoom projectile sprites + bright visible tracer bolt for zombies
  const misl = loadPixelPng(eUrl('misla1.png'));
  const projectiles: Record<ProjectileSpriteKind, THREE.Texture[]> = {
    zombieBullet: [
      makeSpriteTexture(24, 24, (ctx) => drawTracerBolt(ctx, false), all),
      makeSpriteTexture(24, 24, (ctx) => drawTracerBolt(ctx, true), all),
    ],
    imp: [loadPixelPng(eUrl('bal1a0.png')), loadPixelPng(eUrl('bal1b0.png'))],
    caco: [loadPixelPng(eUrl('bal2a0.png')), loadPixelPng(eUrl('bal2b0.png'))],
    plasma: [
      loadPixelPng(eUrl('plssa0.png')),
      loadPixelPng(eUrl('plssb0.png')),
    ],
    rocket: [misl],
    bossPlasma: [
      makeSpriteTexture(24, 24, (ctx) => drawBossOrb(ctx, false), all),
      makeSpriteTexture(24, 24, (ctx) => drawBossOrb(ctx, true), all),
    ],
    bossRocket: [misl],
  };

  // Real Freedoom fireball explosion & 6-frame teleport vortex sprites!
  const explosionFrames = ['mislb0.png', 'mislc0.png', 'misld0.png'].map((f) =>
    loadPixelPng(oUrl(f)),
  );
  const teleportFrames = [
    'tfoga0.png',
    'tfogb0.png',
    'tfogc0.png',
    'tfogd0.png',
    'tfoge0.png',
    'tfogf0.png',
  ].map((f) => loadPixelPng(oUrl(f)));

  return {
    enemySets,
    pickups,
    props,
    projectiles,
    explosionFrames,
    teleportFrames,
    dispose() {
      all.forEach((t) => t.dispose());
    },
  };
}
