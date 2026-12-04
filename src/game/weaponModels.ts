import * as THREE from 'three';
import { createWeaponSpriteShaderMaterial } from './shaders';
import type { HudWeaponAnimState, WeaponId } from './types';

/**
 * Open-Source (3-Clause BSD) Freedoom Pixel-Art Weapon Sprites & Multi-Frame Animations.
 * Source: https://github.com/freedoom/freedoom (Copyright Freedoom contributors, BSD-3-Clause).
 * Every frame uses Freedoom's exact buildcfg.txt Doom 320x168 sprite offsets so firing,
 * reloading, and muzzle-flash frames align pixel-perfectly.
 */

interface SpriteFrameSpec {
  url: string;
  w: number;
  h: number;
  /** Doom buildcfg.txt X offset (negative = pixels from left edge of 320px screen) */
  ox: number;
  /** Doom buildcfg.txt Y offset (negative = pixels from top edge of 168px viewport) */
  oy: number;
}

interface LoadedFrame {
  spec: SpriteFrameSpec;
  tex: THREE.Texture;
}

const wUrl = (file: string) =>
  new URL(`../assets/weapons/${file}`, import.meta.url).href;

const FRAME_SPECS = {
  // Pistol (idle, firing slide kickback & muzzle flash)
  pisga0: { url: wUrl('pisga0.png'), w: 56, h: 68, ox: -134, oy: -100 },
  pisgb0: { url: wUrl('pisgb0.png'), w: 60, h: 76, ox: -133, oy: -92 },
  pisgc0: { url: wUrl('pisgc0.png'), w: 58, h: 76, ox: -133, oy: -92 },
  pisgd0: { url: wUrl('pisgd0.png'), w: 60, h: 84, ox: -133, oy: -84 },
  pisfa0: { url: wUrl('pisfa0.png'), w: 32, h: 40, ox: -144, oy: -79 },

  // Shotgun (idle, full 3-stage pump-action rack & 2-stage flash)
  shtga0: { url: wUrl('shtga0.png'), w: 67, h: 62, ox: -122, oy: -107 },
  shtgb0: { url: wUrl('shtgb0.png'), w: 88, h: 128, ox: -73, oy: -59 },
  shtgc0: { url: wUrl('shtgc0.png'), w: 94, h: 143, ox: -34, oy: -27 },
  shtgd0: { url: wUrl('shtgd0.png'), w: 108, h: 129, ox: -42, oy: -49 },
  shtfa0: { url: wUrl('shtfa0.png'), w: 36, h: 47, ox: -142, oy: -98 },
  shtfb0: { url: wUrl('shtfb0.png'), w: 58, h: 55, ox: -131, oy: -90 },

  // Super Shotgun (idle, full 7-frame break-open shell reload & twin flash)
  sht2a0: { url: wUrl('sht2a0.png'), w: 78, h: 56, ox: -122, oy: -112 },
  sht2b0: { url: wUrl('sht2b0.png'), w: 90, h: 56, ox: -116, oy: -112 },
  sht2c0: { url: wUrl('sht2c0.png'), w: 69, h: 44, ox: -136, oy: -124 },
  sht2d0: { url: wUrl('sht2d0.png'), w: 132, h: 48, ox: -96, oy: -120 },
  sht2e0: { url: wUrl('sht2e0.png'), w: 112, h: 52, ox: -136, oy: -116 },
  sht2f0: { url: wUrl('sht2f0.png'), w: 92, h: 52, ox: -160, oy: -116 },
  sht2g0: { url: wUrl('sht2g0.png'), w: 92, h: 46, ox: -136, oy: -122 },
  sht2h0: { url: wUrl('sht2h0.png'), w: 90, h: 44, ox: -116, oy: -124 },
  sht2i0: { url: wUrl('sht2i0.png'), w: 48, h: 32, ox: -136, oy: -100 },
  sht2j0: { url: wUrl('sht2j0.png'), w: 72, h: 38, ox: -124, oy: -94 },

  // Plasma Rifle (idle, heat-venting cooldown & alternating electric flash)
  plsga0: { url: wUrl('plsga0.png'), w: 122, h: 64, ox: -118, oy: -104 },
  plsgb0: { url: wUrl('plsgb0.png'), w: 117, h: 70, ox: -73, oy: -98 },
  plsfa0: { url: wUrl('plsfa0.png'), w: 122, h: 73, ox: -118, oy: -95 },
  plsfb0: { url: wUrl('plsfb0.png'), w: 122, h: 82, ox: -118, oy: -86 },

  // Rocket Launcher (idle, firing recoil & 4-stage ignition blast flash)
  misga0: { url: wUrl('misga0.png'), w: 99, h: 64, ox: -111, oy: -104 },
  misgb0: { url: wUrl('misgb0.png'), w: 106, h: 62, ox: -107, oy: -106 },
  misfa0: { url: wUrl('misfa0.png'), w: 100, h: 63, ox: -110, oy: -99 },
  misfb0: { url: wUrl('misfb0.png'), w: 100, h: 68, ox: -110, oy: -94 },
  misfc0: { url: wUrl('misfc0.png'), w: 98, h: 64, ox: -111, oy: -96 },
  misfd0: { url: wUrl('misfd0.png'), w: 90, h: 63, ox: -115, oy: -91 },

  // Side-profile world floor pickup sprites
  shota0: { url: wUrl('shota0.png'), w: 38, h: 13, ox: 21, oy: 13 },
  sgn2a0: { url: wUrl('sgn2a0.png'), w: 43, h: 14, ox: 22, oy: 14 },
  plasa0: { url: wUrl('plasa0.png'), w: 51, h: 16, ox: 29, oy: 16 },
  launa0: { url: wUrl('launa0.png'), w: 59, h: 20, ox: 30, oy: 20 },
} as const satisfies Record<string, SpriteFrameSpec>;

export type WeaponFrameKey = keyof typeof FRAME_SPECS;

export interface WeaponAssetSet {
  frames: Record<WeaponFrameKey, LoadedFrame>;
  dispose: () => void;
}

export function createWeaponAssets(): WeaponAssetSet {
  const loader = new THREE.TextureLoader();
  const frames = {} as Record<WeaponFrameKey, LoadedFrame>;

  (Object.keys(FRAME_SPECS) as WeaponFrameKey[]).forEach((key) => {
    const spec = FRAME_SPECS[key];
    const tex = loader.load(spec.url);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    frames[key] = { spec, tex };
  });

  return {
    frames,
    dispose() {
      Object.values(frames).forEach((f) => f.tex.dispose());
    },
  };
}

interface ActiveFrameSelection {
  body: WeaponFrameKey;
  flash: WeaponFrameKey | null;
  flashIntensity: number;
}

/**
 * Selects the exact Freedoom weapon body + muzzle-flash sprite frames for any
 * normalized firing/reloading animation progress (0..1, or < 0 when idle).
 */
function selectWeaponFrames(
  weaponId: WeaponId,
  progress: number,
  timeSec: number,
): ActiveFrameSelection {
  if (progress < 0) {
    switch (weaponId) {
      case 'pistol':
        return { body: 'pisga0', flash: null, flashIntensity: 0 };
      case 'shotgun':
        return { body: 'shtga0', flash: null, flashIntensity: 0 };
      case 'superShotgun':
        return { body: 'sht2a0', flash: null, flashIntensity: 0 };
      case 'plasma':
        return { body: 'plsga0', flash: null, flashIntensity: 0 };
      case 'rocket':
        return { body: 'misga0', flash: null, flashIntensity: 0 };
    }
  }

  switch (weaponId) {
    case 'pistol':
      if (progress < 0.24) {
        return { body: 'pisgb0', flash: 'pisfa0', flashIntensity: 1.0 };
      }
      if (progress < 0.54) {
        return { body: 'pisgc0', flash: null, flashIntensity: 0.25 };
      }
      if (progress < 0.8) {
        return { body: 'pisgd0', flash: null, flashIntensity: 0 };
      }
      return { body: 'pisgb0', flash: null, flashIntensity: 0 };

    case 'shotgun':
      if (progress < 0.11) {
        return { body: 'shtga0', flash: 'shtfa0', flashIntensity: 1.0 };
      }
      if (progress < 0.21) {
        return { body: 'shtga0', flash: 'shtfb0', flashIntensity: 0.78 };
      }
      if (progress < 0.34) {
        return { body: 'shtgb0', flash: null, flashIntensity: 0 };
      }
      if (progress < 0.5) {
        return { body: 'shtgc0', flash: null, flashIntensity: 0 };
      }
      if (progress < 0.68) {
        return { body: 'shtgd0', flash: null, flashIntensity: 0 };
      }
      if (progress < 0.84) {
        return { body: 'shtgc0', flash: null, flashIntensity: 0 };
      }
      return { body: 'shtgb0', flash: null, flashIntensity: 0 };

    case 'superShotgun':
      if (progress < 0.08) {
        return { body: 'sht2a0', flash: 'sht2i0', flashIntensity: 1.0 };
      }
      if (progress < 0.17) {
        return { body: 'sht2a0', flash: 'sht2j0', flashIntensity: 0.85 };
      }
      if (progress < 0.28) {
        return { body: 'sht2b0', flash: null, flashIntensity: 0 };
      }
      if (progress < 0.39) {
        return { body: 'sht2c0', flash: null, flashIntensity: 0 };
      }
      if (progress < 0.52) {
        return { body: 'sht2d0', flash: null, flashIntensity: 0 };
      }
      if (progress < 0.65) {
        return { body: 'sht2e0', flash: null, flashIntensity: 0 };
      }
      if (progress < 0.78) {
        return { body: 'sht2f0', flash: null, flashIntensity: 0 };
      }
      if (progress < 0.89) {
        return { body: 'sht2g0', flash: null, flashIntensity: 0 };
      }
      return { body: 'sht2h0', flash: null, flashIntensity: 0 };

    case 'plasma':
      if (progress < 0.55) {
        const alt = Math.floor(timeSec * 28) % 2 === 0;
        return {
          body: 'plsga0',
          flash: alt ? 'plsfa0' : 'plsfb0',
          flashIntensity: 0.95,
        };
      }
      return { body: 'plsgb0', flash: null, flashIntensity: 0.25 };

    case 'rocket':
      if (progress < 0.16) {
        return { body: 'misgb0', flash: 'misfa0', flashIntensity: 1.0 };
      }
      if (progress < 0.32) {
        return { body: 'misgb0', flash: 'misfb0', flashIntensity: 0.85 };
      }
      if (progress < 0.5) {
        return { body: 'misgb0', flash: 'misfc0', flashIntensity: 0.55 };
      }
      if (progress < 0.68) {
        return { body: 'misga0', flash: 'misfd0', flashIntensity: 0.3 };
      }
      return { body: 'misga0', flash: null, flashIntensity: 0 };
  }
}

/**
 * Doom-accurate Pixel-Art First-Person Weapon Viewmodel Renderer.
 * Places every Freedoom animation frame and muzzle-flash overlay using its exact
 * Doom 320x168 virtual coordinate offsets and 1.18x CRT pixel aspect ratio!
 */
export class FirstPersonWeaponRig {
  public readonly scene = new THREE.Scene();
  public readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  private readonly holder = new THREE.Group();
  private readonly unitQuadGeo: THREE.PlaneGeometry;
  private readonly bodyMat: THREE.ShaderMaterial;
  private readonly bodyMesh: THREE.Mesh;
  private readonly flashMat: THREE.ShaderMaterial;
  private readonly flashMesh: THREE.Mesh;
  private readonly assets: WeaponAssetSet;
  private aspect = 16 / 9;

  constructor(assets: WeaponAssetSet) {
    this.assets = assets;
    this.camera.position.z = 2;

    this.unitQuadGeo = new THREE.PlaneGeometry(1, 1);

    this.bodyMat = createWeaponSpriteShaderMaterial(assets.frames.pisga0.tex, {
      billboard: false,
      rimColor: 0x8b5cf6,
      isFlash: false,
    });
    this.bodyMesh = new THREE.Mesh(this.unitQuadGeo, this.bodyMat);
    this.bodyMesh.position.z = 0;

    this.flashMat = createWeaponSpriteShaderMaterial(assets.frames.pisfa0.tex, {
      billboard: false,
      isFlash: true,
    });
    this.flashMesh = new THREE.Mesh(this.unitQuadGeo, this.flashMat);
    this.flashMesh.position.z = 0.05;
    this.flashMesh.visible = false;

    this.holder.add(this.bodyMesh, this.flashMesh);
    this.scene.add(this.holder);
  }

  public resize(aspect: number) {
    this.aspect = Math.max(0.5, aspect);
    this.camera.left = -this.aspect;
    this.camera.right = this.aspect;
    this.camera.top = 1;
    this.camera.bottom = -1;
    this.camera.updateProjectionMatrix();
  }

  private placeDoomSprite(mesh: THREE.Mesh, frame: LoadedFrame, z: number) {
    // Classic Doom 320x168 play-window scale with authentic ~1.18x CRT pixel aspect
    const pxToWorldY = 2.0 / 152;
    const pxToWorldX = pxToWorldY / 1.18;
    const { w, h, ox, oy } = frame.spec;

    const leftPx = -ox;
    const topPx = -oy;
    const centerXPx = leftPx + w * 0.5 - 160;
    const centerYFromBottomPx = 168 - (topPx + h * 0.5);

    mesh.scale.set(w * pxToWorldX, h * pxToWorldY, 1);
    mesh.position.set(
      centerXPx * pxToWorldX,
      -1.0 + centerYFromBottomPx * pxToWorldY,
      z,
    );
  }

  public update(state: HudWeaponAnimState, timeSec: number) {
    const progress =
      state.fireTimer > 0 && state.fireDuration > 0
        ? 1 - state.fireTimer / state.fireDuration
        : -1;

    const sel = selectWeaponFrames(state.weaponId, progress, timeSec);
    const bodyFrame = this.assets.frames[sel.body];

    this.bodyMat.uniforms.uMap.value = bodyFrame.tex;
    this.bodyMat.uniforms.uTime.value = timeSec;
    this.bodyMat.uniforms.uMuzzleGlow.value = sel.flashIntensity;
    this.bodyMat.uniforms.uMuzzleColor.value.setHex(
      state.weaponId === 'plasma' ? 0x38bdf8 : 0xffb347,
    );
    this.placeDoomSprite(this.bodyMesh, bodyFrame, 0);

    if (sel.flash) {
      const flashFrame = this.assets.frames[sel.flash];
      this.flashMat.uniforms.uMap.value = flashFrame.tex;
      this.flashMat.uniforms.uTime.value = timeSec;
      this.placeDoomSprite(this.flashMesh, flashFrame, 0.05);
      this.flashMesh.visible = true;
    } else {
      this.flashMesh.visible = false;
    }

    // Classic Doom horizontal figure-8 walk bob + crisp weapon-switch lower/raise
    const bobX = Math.cos(state.bobPhase) * 0.065 * state.bobAmount;
    const bobY = Math.abs(Math.sin(state.bobPhase)) * 0.048 * state.bobAmount;
    const switchDrop = (1 - state.switchProgress) * 0.88;

    // Anchor slightly tucked (-0.045) so bottom edge never lifts off screen during bob
    this.holder.position.set(
      bobX + state.swayX * 0.05,
      -0.045 - bobY - switchDrop,
      0,
    );
  }

  public dispose() {
    this.unitQuadGeo.dispose();
    this.bodyMat.dispose();
    this.flashMat.dispose();
  }
}

/**
 * Creates a clear, unmistakable floating floor weapon pickup using Freedoom's
 * real side-profile pixel-art weapon sprite at its exact natural aspect ratio
 * above a glowing arcane ring & light column.
 */
function createFloorGlowTexture(accentHex: number): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const col = new THREE.Color(accentHex);
  const r = Math.round(col.r * 255);
  const g = Math.round(col.g * 255);
  const b = Math.round(col.b * 255);

  const grad = ctx.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
  grad.addColorStop(0, `rgba(255, 255, 255, 0.88)`);
  grad.addColorStop(0.22, `rgba(${r}, ${g}, ${b}, 0.78)`);
  grad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.28)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0.0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  // Crisp subtle inner reticle ticks
  ctx.strokeStyle = `rgba(255, 255, 255, 0.55)`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, 34, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates an unmistakable, dramatically lit floor weapon pickup:
 * - Real dynamic THREE.PointLight casting rarity-colored light onto nearby bumped floors & walls
 * - Soft radial floor glow pool + crisp pulsing metallic pedestal ring
 * - Custom Fresnel-faded volumetric light column shader (zero hard cylinder edges!)
 * - Rising glowing energy motes + Freedoom side-profile weapon sprite with live rim sheen
 */
export function createWeaponPickupBillboard(
  weaponId: WeaponId,
  assets: WeaponAssetSet,
): {
  group: THREE.Group;
  dispose: () => void;
} {
  const group = new THREE.Group();

  const accentHex =
    weaponId === 'plasma'
      ? 0xa855f7
      : weaponId === 'rocket'
        ? 0xef4444
        : weaponId === 'superShotgun'
          ? 0xf97316
          : 0xf59e0b;

  const pickupKey: WeaponFrameKey =
    weaponId === 'shotgun'
      ? 'shota0'
      : weaponId === 'superShotgun'
        ? 'sgn2a0'
        : weaponId === 'plasma'
          ? 'plasa0'
          : weaponId === 'rocket'
            ? 'launa0'
            : 'shota0';

  const frame = assets.frames[pickupKey];
  const spriteWidth = 2.45;
  const spriteHeight = spriteWidth * (frame.spec.h / frame.spec.w) * 1.15;

  // 1. Real PointLight illuminating the surrounding floor, walls, and pillars!
  const pointLight = new THREE.PointLight(accentHex, 8.8, 13.5, 1.55);
  pointLight.position.set(0, 1.25, 0);
  group.add(pointLight);

  // 2. Weapon billboard sprite with rarity rim + metallic sheen
  const planeGeo = new THREE.PlaneGeometry(spriteWidth, spriteHeight);
  const spriteMat = createWeaponSpriteShaderMaterial(frame.tex, {
    billboard: true,
    rimColor: accentHex,
    isFlash: false,
  });
  const weaponSprite = new THREE.Mesh(planeGeo, spriteMat);
  weaponSprite.frustumCulled = false;
  weaponSprite.position.y = 1.05;
  group.add(weaponSprite);

  // 3. Soft radial floor illumination pool
  const glowTex = createFloorGlowTexture(accentHex);
  const floorGlowGeo = new THREE.PlaneGeometry(3.2, 3.2);
  floorGlowGeo.rotateX(-Math.PI / 2);
  const floorGlowMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const floorGlow = new THREE.Mesh(floorGlowGeo, floorGlowMat);
  floorGlow.position.y = 0.03;
  group.add(floorGlow);

  // 4. Crisp pulsing floor ring + recessed dark steel pad base
  const padGeo = new THREE.CylinderGeometry(0.92, 1.04, 0.07, 16);
  const padMat = new THREE.MeshStandardMaterial({
    color: 0x1a1426,
    roughness: 0.35,
    metalness: 0.78,
  });
  const pad = new THREE.Mesh(padGeo, padMat);
  pad.position.y = 0.035;
  group.add(pad);

  const ringGeo = new THREE.RingGeometry(0.76, 0.94, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.08;
  group.add(ring);

  // 5. Soft Fresnel-faded vertical volumetric light column (no harsh polygon edges!)
  const beamGeo = new THREE.CylinderGeometry(0.42, 0.92, 2.8, 20, 1, true);
  const beamMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(accentHex) },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float verticalFade = smoothstep(0.0, 0.14, vUv.y) * pow(1.0 - vUv.y, 1.65);
        float edgeSoft = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.4);
        float shimmer = 0.82 + 0.18 * sin(vUv.y * 16.0 - uTime * 5.0);
        float alpha = verticalFade * edgeSoft * shimmer * 0.42;
        vec3 col = mix(uColor, vec3(1.0), (1.0 - vUv.y) * 0.32);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.y = 1.44;
  group.add(beam);

  // 6. 3 rising orbiting energy motes inside the beam
  const moteGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
  const moteMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(moteGeo, moteMat);
    m.userData.offset = (i / 3) * Math.PI * 2;
    group.add(m);
    motes.push(m);
  }

  group.userData.weaponSprite = weaponSprite;
  group.userData.spriteMat = spriteMat;
  group.userData.ringMesh = ring;
  group.userData.floorGlow = floorGlow;
  group.userData.beamMat = beamMat;
  group.userData.pointLight = pointLight;
  group.userData.motes = motes;

  return {
    group,
    dispose() {
      planeGeo.dispose();
      spriteMat.dispose();
      glowTex.dispose();
      floorGlowGeo.dispose();
      floorGlowMat.dispose();
      padGeo.dispose();
      padMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      beamGeo.dispose();
      beamMat.dispose();
      moteGeo.dispose();
      moteMat.dispose();
    },
  };
}
