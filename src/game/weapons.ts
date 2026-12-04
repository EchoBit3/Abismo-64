import type {
  AmmoType,
  HudWeaponAnimState,
  PickupType,
  WeaponDef,
  WeaponId,
} from './types';

export const WEAPON_ORDER: WeaponId[] = [
  'pistol',
  'shotgun',
  'superShotgun',
  'plasma',
  'rocket',
];

/**
 * Scarcer ammo caps for higher-damage, rarer weapons.
 */
export const AMMO_CAPS: Record<AmmoType, number> = {
  bullets: 120,
  shells: 28,
  cells: 72,
  rockets: 12,
};

export interface WeaponSpawnRule {
  weaponId: Exclude<WeaponId, 'pistol'>;
  pickupType:
    | 'weapon_shotgun'
    | 'weapon_superShotgun'
    | 'weapon_plasma'
    | 'weapon_rocket';
  chancePct: number;
  rarityLabel: string;
  rarityColor: string;
  rarityHex: number;
  pickupAmmo: number;
}

/**
 * Weighted random weapon spawn table (sums to 100%).
 * Stronger weapons are progressively rarer and grant less ammo.
 */
export const WEAPON_SPAWN_TABLE: WeaponSpawnRule[] = [
  {
    weaponId: 'shotgun',
    pickupType: 'weapon_shotgun',
    chancePct: 45,
    rarityLabel: 'Común',
    rarityColor: '#f59e0b',
    rarityHex: 0xf59e0b,
    pickupAmmo: 6,
  },
  {
    weaponId: 'superShotgun',
    pickupType: 'weapon_superShotgun',
    chancePct: 25,
    rarityLabel: 'Poco común',
    rarityColor: '#f97316',
    rarityHex: 0xf97316,
    pickupAmmo: 4,
  },
  {
    weaponId: 'plasma',
    pickupType: 'weapon_plasma',
    chancePct: 18,
    rarityLabel: 'Rara',
    rarityColor: '#a855f7',
    rarityHex: 0xa855f7,
    pickupAmmo: 18,
  },
  {
    weaponId: 'rocket',
    pickupType: 'weapon_rocket',
    chancePct: 12,
    rarityLabel: 'Muy rara',
    rarityColor: '#ef4444',
    rarityHex: 0xef4444,
    pickupAmmo: 2,
  },
];

export const WEAPON_RULE_BY_PICKUP: Partial<
  Record<PickupType, WeaponSpawnRule>
> = Object.fromEntries(WEAPON_SPAWN_TABLE.map((rule) => [rule.pickupType, rule]));

export function rollRandomWeaponPickup(
  preferExclude?: Set<PickupType>,
): WeaponSpawnRule {
  const pool =
    preferExclude && preferExclude.size > 0
      ? WEAPON_SPAWN_TABLE.filter((r) => !preferExclude.has(r.pickupType))
      : WEAPON_SPAWN_TABLE;
  const activePool = pool.length > 0 ? pool : WEAPON_SPAWN_TABLE;
  const total = activePool.reduce((sum, r) => sum + r.chancePct, 0);
  let roll = Math.random() * total;
  for (const rule of activePool) {
    roll -= rule.chancePct;
    if (roll <= 0) return rule;
  }
  return activePool[0];
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  pistol: {
    id: 'pistol',
    slot: 1,
    name: 'Pistola UAC-64',
    shortName: 'PISTOLA',
    ammoType: 'bullets',
    ammoPerShot: 1,
    cooldown: 0.22,
    damage: 15,
    pellets: 1,
    spread: 0.012,
    recoilKick: 0.025,
    hitstopMs: 0,
    shakeAmount: 0.014,
    muzzleColor: 0xfbbf24,
  },
  shotgun: {
    id: 'shotgun',
    slot: 2,
    name: 'Escopeta Táctica',
    shortName: 'ESCOPETA',
    ammoType: 'shells',
    ammoPerShot: 1,
    cooldown: 0.7,
    damage: 12, // 7 x 12 = 84 max damage
    pellets: 7,
    spread: 0.058,
    recoilKick: 0.062,
    hitstopMs: 24,
    shakeAmount: 0.04,
    muzzleColor: 0xf97316,
  },
  superShotgun: {
    id: 'superShotgun',
    slot: 3,
    name: 'Super Escopeta',
    shortName: 'SUPER ESC.',
    ammoType: 'shells',
    ammoPerShot: 2,
    cooldown: 1.05,
    damage: 14, // 14 x 14 = 196 devastating close-range damage
    pellets: 14,
    spread: 0.1,
    recoilKick: 0.1,
    hitstopMs: 42,
    shakeAmount: 0.068,
    muzzleColor: 0xef4444,
  },
  plasma: {
    id: 'plasma',
    slot: 4,
    name: 'Rifle de Plasma',
    shortName: 'PLASMA',
    ammoType: 'cells',
    ammoPerShot: 1,
    cooldown: 0.105,
    damage: 34, // High-DPS futuristic energy rifle
    pellets: 1,
    spread: 0.011,
    projectileSpeed: 42,
    recoilKick: 0.02,
    hitstopMs: 0,
    shakeAmount: 0.016,
    muzzleColor: 0xa855f7,
  },
  rocket: {
    id: 'rocket',
    slot: 5,
    name: 'Lanzacohetes Abisal',
    shortName: 'COHETES',
    ammoType: 'rockets',
    ammoPerShot: 1,
    cooldown: 0.78,
    damage: 150, // 150 direct + 120 splash = 270 massive damage!
    pellets: 1,
    spread: 0.004,
    projectileSpeed: 31,
    splashRadius: 4.8,
    splashDamage: 120,
    recoilKick: 0.1,
    hitstopMs: 52,
    shakeAmount: 0.085,
    muzzleColor: 0xef4444,
  },
};

function r(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawMuzzleStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  outer: string,
  inner: string,
) {
  const s = scale;
  r(ctx, cx - 10 * s, cy - 4 * s, 20 * s, 8 * s, outer);
  r(ctx, cx - 4 * s, cy - 11 * s, 8 * s, 22 * s, outer);
  r(ctx, cx - 7 * s, cy - 7 * s, 14 * s, 14 * s, outer);
  r(ctx, cx - 5 * s, cy - 5 * s, 10 * s, 10 * s, inner);
  r(ctx, cx - 2 * s, cy - 2 * s, 4 * s, 4 * s, '#ffffff');
}

/**
 * Renders the active first-person pixel-art weapon onto a low-res (160x104) canvas
 * which is displayed scaled up with `image-rendering: pixelated` for authentic Doom 64 grit.
 */
export function renderWeaponView(
  ctx: CanvasRenderingContext2D,
  state: HudWeaponAnimState,
) {
  const W = ctx.canvas.width; // 160
  const H = ctx.canvas.height; // 104
  ctx.clearRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = false;

  const bobX = Math.cos(state.bobPhase) * 4.5 * state.bobAmount + state.swayX * 5;
  const bobY =
    Math.abs(Math.sin(state.bobPhase)) * 4.5 * state.bobAmount +
    (1 - state.switchProgress) * 48;

  const progress =
    state.fireTimer > 0 && state.fireDuration > 0
      ? 1 - state.fireTimer / state.fireDuration
      : -1;
  const firing = progress >= 0 && progress < 0.24;
  const kickY =
    progress >= 0
      ? Math.sin(Math.min(progress * 3.2, 1) * Math.PI) * 9
      : 0;

  ctx.save();
  ctx.translate(Math.round(bobX), Math.round(bobY + kickY));

  switch (state.weaponId) {
    case 'pistol': {
      const bx = 66;
      const by = 48;
      if (firing) {
        drawMuzzleStar(ctx, bx + 14, by - 4, 0.9, '#f97316', '#fef08a');
      }
      // Barrel & slide
      r(ctx, bx + 8, by, 12, 24, '#272333');
      r(ctx, bx + 10, by + 1, 8, 22, '#474059');
      r(ctx, bx + 12, by + 2, 4, 18, '#6e6485');
      // Rear sight + crimson dot
      r(ctx, bx + 8, by + 16, 12, 4, '#1b1724');
      r(ctx, bx + 13, by + 16, 2, 2, '#ef4444');
      // Gloved hands
      r(ctx, bx + 4, by + 24, 20, 34, '#1f1a29');
      r(ctx, bx + 7, by + 26, 14, 26, '#3b3347');
      r(ctx, bx + 9, by + 27, 10, 6, '#524761');
      break;
    }

    case 'shotgun': {
      const bx = 60;
      const by = 40;
      const pumping = progress > 0.32 && progress < 0.82;
      const pumpOffset = pumping
        ? Math.sin(((progress - 0.32) / 0.5) * Math.PI) * 10
        : 0;

      if (firing) {
        drawMuzzleStar(ctx, bx + 20, by - 6, 1.35, '#ef4444', '#fef08a');
      }

      // Main barrel
      r(ctx, bx + 14, by, 12, 44, '#1b1724');
      r(ctx, bx + 16, by + 1, 8, 42, '#474157');
      r(ctx, bx + 18, by + 2, 3, 38, '#7a7091');
      // Front sight
      r(ctx, bx + 19, by - 2, 2, 3, '#ef4444');
      // Receiver & red tactical accent
      r(ctx, bx + 11, by + 34, 18, 22, '#241f30');
      r(ctx, bx + 13, by + 36, 14, 16, '#39324a');
      r(ctx, bx + 12, by + 40, 16, 2, '#dc2626');
      // Pump forend + left hand
      r(ctx, bx + 11, by + 20 + pumpOffset, 18, 12, '#6b2718');
      r(ctx, bx + 13, by + 22 + pumpOffset, 14, 8, '#9a3412');
      r(ctx, bx + 8, by + 28 + pumpOffset, 10, 18, '#2b2436');
      // Right support glove
      r(ctx, bx + 12, by + 50, 18, 20, '#1f1a29');
      r(ctx, bx + 15, by + 52, 12, 14, '#3d344a');
      break;
    }

    case 'superShotgun': {
      const bx = 52;
      const by = 42;
      const reloading = progress > 0.28 && progress < 0.9;
      const tilt = reloading
        ? Math.sin(((progress - 0.28) / 0.62) * Math.PI) * 18
        : 0;

      if (firing) {
        drawMuzzleStar(ctx, bx + 21, by - 6, 1.45, '#dc2626', '#fef08a');
        drawMuzzleStar(ctx, bx + 35, by - 6, 1.45, '#dc2626', '#fef08a');
      }

      ctx.save();
      ctx.translate(0, Math.round(tilt));
      // Twin heavy barrels
      r(ctx, bx + 14, by, 13, 38, '#1a1624');
      r(ctx, bx + 16, by + 1, 9, 36, '#484059');
      r(ctx, bx + 18, by + 2, 3, 32, '#817699');

      r(ctx, bx + 29, by, 13, 38, '#1a1624');
      r(ctx, bx + 31, by + 1, 9, 36, '#484059');
      r(ctx, bx + 33, by + 2, 3, 32, '#817699');

      // Center rib + skull rivets
      r(ctx, bx + 27, by + 2, 2, 34, '#0d0a12');
      r(ctx, bx + 27, by + 1, 2, 3, '#ef4444');

      // Breech & mahogany stock
      r(ctx, bx + 12, by + 35, 32, 14, '#362e45');
      r(ctx, bx + 14, by + 37, 28, 3, '#f59e0b'); // brass trim
      r(ctx, bx + 15, by + 46, 26, 24, '#5c1c1c');
      r(ctx, bx + 18, by + 48, 20, 18, '#7f1d1d');

      // Shell loading flash during reload
      if (reloading && progress > 0.45 && progress < 0.72) {
        r(ctx, bx + 17, by + 28, 6, 8, '#dc2626');
        r(ctx, bx + 17, by + 34, 6, 2, '#facc15');
        r(ctx, bx + 32, by + 28, 6, 8, '#dc2626');
        r(ctx, bx + 32, by + 34, 6, 2, '#facc15');
      }
      ctx.restore();
      break;
    }

    case 'plasma': {
      const bx = 54;
      const by = 40;
      const hot = firing || (progress >= 0 && progress < 0.65);

      if (firing) {
        drawMuzzleStar(ctx, bx + 26, by - 4, 1.25, '#a855f7', '#38bdf8');
      }

      // Main dark gothic-tech chassis
      r(ctx, bx + 10, by + 4, 32, 48, '#181321');
      r(ctx, bx + 13, by + 6, 26, 44, '#2d243d');

      // Cooling fins along barrel
      for (let fy = 8; fy < 36; fy += 5) {
        r(ctx, bx + 8, by + fy, 36, 3, '#3f3554');
        r(ctx, bx + 10, by + fy + 1, 32, 1, '#5d4f78');
      }

      // Glowing energy coils (violet -> electric cyan when firing)
      const coilOuter = hot ? '#c084fc' : '#6b21a8';
      const coilCore = hot ? '#e0f2fe' : '#38bdf8';
      r(ctx, bx + 20, by + 2, 12, 34, '#0c0814');
      r(ctx, bx + 22, by + 4, 8, 30, coilOuter);
      r(ctx, bx + 24, by + 6, 4, 26, coilCore);

      // Side capacitor tubes
      r(ctx, bx + 12, by + 38, 6, 16, '#7e22ce');
      r(ctx, bx + 34, by + 38, 6, 16, '#7e22ce');
      r(ctx, bx + 14, by + 40, 2, 12, hot ? '#ffffff' : '#c084fc');
      r(ctx, bx + 36, by + 40, 2, 12, hot ? '#ffffff' : '#c084fc');

      // Rear grip housing
      r(ctx, bx + 16, by + 48, 20, 20, '#16111f');
      break;
    }

    case 'rocket': {
      const bx = 50;
      const by = 36;
      if (firing) {
        drawMuzzleStar(ctx, bx + 30, by - 6, 1.7, '#dc2626', '#fef08a');
      }

      // Heavy circular launcher tube
      r(ctx, bx + 14, by, 32, 54, '#1b1724');
      r(ctx, bx + 17, by + 2, 26, 50, '#363042');
      r(ctx, bx + 21, by + 3, 18, 48, '#4e465e');
      r(ctx, bx + 25, by + 4, 8, 46, '#6e6382');

      // Muzzle collar with crimson hazard bands
      r(ctx, bx + 12, by + 2, 36, 8, '#261f30');
      r(ctx, bx + 14, by + 4, 32, 3, '#dc2626');
      r(ctx, bx + 16, by + 18, 28, 3, '#14101c');
      r(ctx, bx + 16, by + 34, 28, 4, '#a855f7');

      // Visible warhead nose inside launcher when loaded
      if (!firing) {
        r(ctx, bx + 24, by - 2, 12, 5, '#991b1b');
        r(ctx, bx + 27, by - 4, 6, 3, '#ef4444');
      }

      // Side optical sight
      r(ctx, bx + 44, by + 12, 8, 14, '#1e1929');
      r(ctx, bx + 46, by + 14, 4, 4, '#ef4444');

      // Support hand
      r(ctx, bx + 18, by + 48, 24, 22, '#1c1724');
      break;
    }
  }

  ctx.restore();
}
