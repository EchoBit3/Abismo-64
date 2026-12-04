import * as THREE from 'three';
import { applyDoom64WorldShader } from './shaders';

/**
 * 100% Cohesive Open-Source (BSD-3-Clause) Freedoom Pixel-Art Environment Materials.
 * Uses the complete authentic Freedoom texture library (wall_tech, wall_stone, wall_brick,
 * wall_crimson, wall_marble, wall_skull, wall_steel, floor_stone, floor_industrial,
 * floor_cathedral, door_metal, door_heavy, door_exit, pillar_metal) paired with
 * auto-derived pixel relief bump/roughness maps and matching grimy 90s riveted-iron
 * architectural trim, hazard trenches, and combat floor decals so every room feels
 * forged from the exact same grimdark universe as the Freedoom enemy sprites.
 */

const tUrl = (file: string) =>
  new URL(`../assets/textures/${file}`, import.meta.url).href;

export interface WorldMaterialSet {
  // Primary sector walls (chosen per wallTheme so each sector has a distinct cohesive identity)
  wallIndustrial: THREE.MeshStandardMaterial;
  wallFoundry: THREE.MeshStandardMaterial;
  wallSanctum: THREE.MeshStandardMaterial;
  // Secondary masonry / stone walls ('G')
  stoneBrick: THREE.MeshStandardMaterial;
  stoneSanctum: THREE.MeshStandardMaterial;
  // Accent walls ('C' flesh/furnace, 'V' bio-tech console / demon shrine)
  crimsonPanel: THREE.MeshStandardMaterial;
  techConsole: THREE.MeshStandardMaterial;
  shrineMarble: THREE.MeshStandardMaterial;
  // Doors & secret walls
  secretWall: THREE.MeshStandardMaterial;
  doorNeutral: THREE.MeshStandardMaterial;
  doorRed: THREE.MeshStandardMaterial;
  doorBlue: THREE.MeshStandardMaterial;
  doorYellow: THREE.MeshStandardMaterial;
  exitDoor: THREE.MeshStandardMaterial;
  // Pillars, floors, ceilings
  pillar: THREE.MeshStandardMaterial;
  floorIndustrial: THREE.MeshStandardMaterial;
  floorFoundry: THREE.MeshStandardMaterial;
  floorCathedral: THREE.MeshStandardMaterial;
  ceilingIndustrial: THREE.MeshStandardMaterial;
  ceilingSanctum: THREE.MeshStandardMaterial;
  // Sculpted 3D architectural hardware (pixel-art riveted rusted iron — zero smooth plastic)
  trimIron: THREE.MeshStandardMaterial;
  pipeRust: THREE.MeshStandardMaterial;
  walkwayGrate: THREE.MeshStandardMaterial;
  thresholdHazard: THREE.MeshStandardMaterial;
  // Recessed glowing floor trenches per sector theme
  trenchSludge: THREE.MeshStandardMaterial;
  trenchLava: THREE.MeshStandardMaterial;
  trenchBlood: THREE.MeshStandardMaterial;
  // Environmental storytelling floor decals
  decalBlood: THREE.MeshBasicMaterial;
  decalScorch: THREE.MeshBasicMaterial;
  sharedTimeUniform: { value: number };
  textures: THREE.Texture[];
  dispose: () => void;
}

function configurePixelTexture(
  tex: THREE.Texture,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
): THREE.Texture {
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(anisotropy, 8);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Derives paired pixel-art bump & roughness maps from any Freedoom PNG
 * so recessed seams, mortar, and grime stay matte while raised iron edges glint subtly.
 */
function createDerivedReliefMaps(
  file: string,
  anisotropy: number,
  rx: number,
  ry: number,
  roughMin: number,
  roughMax: number,
): { bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 64;
  bumpCanvas.height = 64;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 64, 64);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 64;
  roughCanvas.height = 64;
  const rCtx = roughCanvas.getContext('2d')!;
  const midRough = Math.round(((roughMin + roughMax) * 0.5) * 255);
  rCtx.fillStyle = `rgb(${midRough},${midRough},${midRough})`;
  rCtx.fillRect(0, 0, 64, 64);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  configurePixelTexture(bumpMap, anisotropy, rx, ry, false);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  configurePixelTexture(roughnessMap, anisotropy, rx, ry, false);

  const img = new Image();
  img.onload = () => {
    const w = Math.max(16, Math.min(256, img.naturalWidth));
    const h = Math.max(16, Math.min(256, img.naturalHeight));
    bumpCanvas.width = w;
    bumpCanvas.height = h;
    roughCanvas.width = w;
    roughCanvas.height = h;

    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = w;
    srcCanvas.height = h;
    const sCtx = srcCanvas.getContext('2d')!;
    sCtx.imageSmoothingEnabled = false;
    sCtx.drawImage(img, 0, 0, w, h);

    const srcData = sCtx.getImageData(0, 0, w, h).data;
    const bImg = bCtx.createImageData(w, h);
    const rImg = rCtx.createImageData(w, h);

    for (let i = 0; i < srcData.length; i += 4) {
      const lum =
        (srcData[i] * 0.299 + srcData[i + 1] * 0.587 + srcData[i + 2] * 0.114) /
        255;
      const height = Math.max(0, Math.min(1, (lum - 0.1) * 1.42));
      const bVal = Math.round(height * 255);
      bImg.data[i] = bVal;
      bImg.data[i + 1] = bVal;
      bImg.data[i + 2] = bVal;
      bImg.data[i + 3] = 255;

      const rNorm = roughMax - height * (roughMax - roughMin);
      const rVal = Math.round(Math.max(0.18, Math.min(0.98, rNorm)) * 255);
      rImg.data[i] = rVal;
      rImg.data[i + 1] = rVal;
      rImg.data[i + 2] = rVal;
      rImg.data[i + 3] = 255;
    }

    bCtx.putImageData(bImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    bumpMap.needsUpdate = true;
    roughnessMap.needsUpdate = true;
  };
  img.src = tUrl(file);

  return { bumpMap, roughnessMap };
}

/**
 * Loads a real Freedoom PNG onto a crisp 128x128 pixel canvas and composites
 * authentic iron frames, rivets, key-lock jambs, or secondary Freedoom art on top.
 */
function createCompositedFreedoomTexture(
  baseFile: string,
  anisotropy: number,
  tileBaseX: number,
  overlay?: (ctx: CanvasRenderingContext2D, s: number) => void,
  secondaryFile?: string,
  drawSecondary?: (
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    s: number,
  ) => void,
): THREE.CanvasTexture {
  const s = 128;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#1a1916';
  ctx.fillRect(0, 0, s, s);
  if (overlay) overlay(ctx, s);

  const tex = new THREE.CanvasTexture(canvas);
  configurePixelTexture(tex, anisotropy, 1, 1, true);

  let baseImg: HTMLImageElement | null = null;
  let secImg: HTMLImageElement | null = null;

  const redraw = () => {
    ctx.imageSmoothingEnabled = false;
    if (baseImg && baseImg.naturalWidth > 0) {
      const tileW = Math.floor(s / tileBaseX);
      for (let i = 0; i < tileBaseX; i++) {
        ctx.drawImage(baseImg, i * tileW, 0, tileW, s);
      }
    }
    if (secImg && secImg.naturalWidth > 0 && drawSecondary) {
      drawSecondary(ctx, secImg, s);
    }
    if (overlay) overlay(ctx, s);
    tex.needsUpdate = true;
  };

  const img1 = new Image();
  img1.onload = () => {
    baseImg = img1;
    redraw();
  };
  img1.src = tUrl(baseFile);

  if (secondaryFile) {
    const img2 = new Image();
    img2.onload = () => {
      secImg = img2;
      redraw();
    };
    img2.src = tUrl(secondaryFile);
  }

  return tex;
}

function drawRivetedIronBorder(
  ctx: CanvasRenderingContext2D,
  s: number,
  rustTint = false,
) {
  // Heavy riveted dark-iron structural framing that unifies walls with Freedoom doors & enemies
  ctx.fillStyle = rustTint ? '#2a1d17' : '#21221e';
  ctx.fillRect(0, 0, s, 10);
  ctx.fillRect(0, s - 12, s, 12);
  ctx.fillRect(0, 0, 8, s);
  ctx.fillRect(s - 8, 0, 8, s);

  // Dark inner bevel crease
  ctx.fillStyle = '#0c0b09';
  ctx.fillRect(8, 10, s - 16, 2);
  ctx.fillRect(8, s - 14, s - 16, 2);
  ctx.fillRect(8, 10, 2, s - 22);
  ctx.fillRect(s - 10, 10, 2, s - 22);

  // Subtle weathered highlight bevel
  ctx.fillStyle = rustTint ? '#543a2c' : '#4a4d44';
  ctx.fillRect(0, 1, s, 1);
  ctx.fillRect(0, s - 11, s, 1);

  // Rivets along top & bottom flanges
  for (let x = 10; x < s - 8; x += 16) {
    ctx.fillStyle = '#0c0b09';
    ctx.fillRect(x + 1, 5, 3, 3);
    ctx.fillRect(x + 1, s - 7, 3, 3);
    ctx.fillStyle = rustTint ? '#7c5640' : '#6e7366';
    ctx.fillRect(x, 4, 2, 2);
    ctx.fillRect(x, s - 8, 2, 2);
  }
}

function drawKeyDoorOverlay(
  ctx: CanvasRenderingContext2D,
  s: number,
  stripeColor: string,
  glowColor: string,
) {
  // Industrial armored key-lock jambs
  ctx.fillStyle = '#0d0c0a';
  ctx.fillRect(4, 10, 10, s - 20);
  ctx.fillRect(s - 14, 10, 10, s - 20);
  ctx.fillStyle = stripeColor;
  ctx.fillRect(6, 14, 6, s - 28);
  ctx.fillRect(s - 12, 14, 6, s - 28);
  ctx.fillStyle = glowColor;
  ctx.fillRect(8, 18, 2, s - 36);
  ctx.fillRect(s - 10, 18, 2, s - 36);

  // Center armored lock plate
  ctx.fillStyle = '#0d0c0a';
  ctx.fillRect(48, 48, 32, 32);
  ctx.fillStyle = stripeColor;
  ctx.fillRect(52, 52, 24, 24);
  ctx.fillStyle = glowColor;
  ctx.fillRect(58, 58, 12, 12);
}

function makeEmissiveCanvas(
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  anisotropy: number,
): THREE.CanvasTexture {
  const s = 128;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, s, s);
  draw(ctx, s);
  const tex = new THREE.CanvasTexture(canvas);
  configurePixelTexture(tex, anisotropy, 1, 1, true);
  return tex;
}

/**
 * Gritty pixel-art riveted dark-iron architectural trim (for wall ribs, ceiling girders,
 * baseboards, door frames, and caged lamps — matches Freedoom's exact iron/rust palette).
 */
function createRivetedIronTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const s = 64;
  const col = document.createElement('canvas');
  col.width = s;
  col.height = s;
  const ctx = col.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = '#2b2a26';
  ctx.fillRect(0, 0, s, s);

  // Gritty pixel noise + oxidized rust streaks
  for (let y = 0; y < s; y += 2) {
    for (let x = 0; x < s; x += 2) {
      const n = ((x * 73 + y * 139) ^ (x * 17)) & 31;
      if (n < 7) {
        ctx.fillStyle = '#1c1b18';
        ctx.fillRect(x, y, 2, 2);
      } else if (n > 25) {
        ctx.fillStyle = '#3f3e37';
        ctx.fillRect(x, y, 2, 2);
      } else if (n === 15) {
        ctx.fillStyle = '#4a3123'; // subtle rust fleck
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }

  // Welded steel plate seams & bevel highlights
  ctx.fillStyle = '#12110f';
  ctx.fillRect(0, 0, s, 3);
  ctx.fillRect(0, s - 3, s, 3);
  ctx.fillRect(30, 0, 3, s);
  ctx.fillStyle = '#525046';
  ctx.fillRect(0, 3, s, 2);
  ctx.fillRect(33, 0, 2, s);

  // Industrial rivets
  for (let x = 6; x < s; x += 14) {
    for (const y of [8, s - 10]) {
      ctx.fillStyle = '#11100d';
      ctx.fillRect(x + 1, y + 1, 3, 3);
      ctx.fillStyle = '#6b685c';
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const bump = document.createElement('canvas');
  bump.width = s;
  bump.height = s;
  const bCtx = bump.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, s, s);
  bCtx.fillStyle = '#282828';
  bCtx.fillRect(0, 0, s, 3);
  bCtx.fillRect(0, s - 3, s, 3);
  bCtx.fillRect(30, 0, 3, s);
  bCtx.fillStyle = '#dedede';
  for (let x = 6; x < s; x += 14) {
    for (const y of [8, s - 10]) {
      bCtx.fillRect(x, y, 3, 3);
    }
  }

  const mapTex = new THREE.CanvasTexture(col);
  configurePixelTexture(mapTex, anisotropy, 1, 1, true);
  const bumpTex = new THREE.CanvasTexture(bump);
  configurePixelTexture(bumpTex, anisotropy, 1, 1, false);
  return { map: mapTex, bump: bumpTex };
}

/**
 * Gritty olive-gunmetal bolted steel catwalk with weathered yellow-black industrial
 * hazard edges (matches Freedoom's barrels, doors, and zombie trooper armor).
 */
function createWalkwayGrateTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const s = 128;
  const col = document.createElement('canvas');
  col.width = s;
  col.height = s;
  const ctx = col.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = '#1d1e19';
  ctx.fillRect(0, 0, s, s);

  // Outer bolted gunmetal rails
  ctx.fillStyle = '#383a32';
  ctx.fillRect(0, 0, 14, s);
  ctx.fillRect(s - 14, 0, 14, s);
  ctx.fillStyle = '#55584c';
  ctx.fillRect(2, 0, 3, s);
  ctx.fillRect(s - 5, 0, 3, s);

  // Weathered yellow/black industrial caution edging
  ctx.fillStyle = '#12120f';
  ctx.fillRect(14, 0, 6, s);
  ctx.fillRect(s - 20, 0, 6, s);
  ctx.fillStyle = '#a16207';
  for (let y = 0; y < s; y += 16) {
    ctx.fillRect(15, y, 4, 8);
    ctx.fillRect(s - 19, y, 4, 8);
  }

  // Heavy ribbed floor tread plates + rust grime
  ctx.fillStyle = '#2d2e27';
  for (let y = 0; y < s; y += 8) {
    ctx.fillRect(22, y, s - 44, 4);
  }
  ctx.fillStyle = '#47493e';
  for (let y = 2; y < s; y += 16) {
    for (let x = 26; x < s - 28; x += 16) {
      ctx.fillRect(x, y, 6, 2);
      ctx.fillRect(x + 8, y + 8, 6, 2);
    }
  }
  // Oil & rust wear specks
  ctx.fillStyle = 'rgba(72, 36, 18, 0.35)';
  ctx.fillRect(36, 18, 18, 22);
  ctx.fillRect(72, 74, 22, 16);

  // Rail bolts
  ctx.fillStyle = '#7c806f';
  for (let y = 8; y < s; y += 32) {
    ctx.fillRect(6, y, 3, 3);
    ctx.fillRect(s - 9, y, 3, 3);
  }

  const bump = document.createElement('canvas');
  bump.width = s;
  bump.height = s;
  const bCtx = bump.getContext('2d')!;
  bCtx.fillStyle = '#383838';
  bCtx.fillRect(0, 0, s, s);
  bCtx.fillStyle = '#dcdcdc';
  bCtx.fillRect(0, 0, 14, s);
  bCtx.fillRect(s - 14, 0, 14, s);
  for (let y = 0; y < s; y += 8) {
    bCtx.fillRect(22, y, s - 44, 4);
  }

  const mapTex = new THREE.CanvasTexture(col);
  configurePixelTexture(mapTex, anisotropy, 1, 1, true);
  const bumpTex = new THREE.CanvasTexture(bump);
  configurePixelTexture(bumpTex, anisotropy, 1, 1, false);
  return { map: mapTex, bump: bumpTex };
}

/**
 * Diagonal weathered yellow/black industrial doorway threshold plate.
 */
function createHazardThresholdTexture(anisotropy: number): THREE.CanvasTexture {
  const s = 64;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = '#181713';
  ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = '#9a6715';
  for (let x = -s; x < s * 2; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, s);
    ctx.lineTo(x + 8, s);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x + 16, 0);
    ctx.closePath();
    ctx.fill();
  }
  // Scuff grime across hazard plate so it isn't pristine paint
  ctx.fillStyle = 'rgba(18, 16, 13, 0.45)';
  for (let y = 0; y < s; y += 4) {
    for (let x = 0; x < s; x += 4) {
      if (((x * 31 + y * 57) & 7) < 3) {
        ctx.fillRect(x, y, 4, 4);
      }
    }
  }
  ctx.fillStyle = '#2d2c26';
  ctx.fillRect(0, 0, s, 6);
  ctx.fillRect(0, s - 6, s, 6);

  const tex = new THREE.CanvasTexture(canvas);
  configurePixelTexture(tex, anisotropy, 2, 1, true);
  return tex;
}

/**
 * Pixel-art coffered dark-iron ceiling panels (replaces flat muddy brown ceiling flat).
 */
function createCofferedCeilingTextures(
  anisotropy: number,
  sanctum: boolean,
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const s = 128;
  const col = document.createElement('canvas');
  col.width = s;
  col.height = s;
  const ctx = col.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  // Outer heavy structural beam grid
  ctx.fillStyle = sanctum ? '#291f1c' : '#262823';
  ctx.fillRect(0, 0, s, s);

  // Recessed dark interior coffer
  ctx.fillStyle = sanctum ? '#16100e' : '#141613';
  ctx.fillRect(14, 14, s - 28, s - 28);

  // Inner cross-ribs
  ctx.fillStyle = sanctum ? '#221815' : '#20221d';
  ctx.fillRect(60, 14, 8, s - 28);
  ctx.fillRect(14, 60, s - 28, 8);

  // Grime & rivet pixel grit
  for (let y = 0; y < s; y += 4) {
    for (let x = 0; x < s; x += 4) {
      const h = (x * 19 + y * 37) & 15;
      if (h === 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(x, y, 4, 4);
      } else if (h === 1) {
        ctx.fillStyle = sanctum
          ? 'rgba(84, 46, 36, 0.25)'
          : 'rgba(84, 90, 74, 0.22)';
        ctx.fillRect(x, y, 4, 4);
      }
    }
  }

  // Corner bolt plates
  ctx.fillStyle = sanctum ? '#4b362e' : '#4a4e43';
  const corners = [
    [4, 4],
    [s - 10, 4],
    [4, s - 10],
    [s - 10, s - 10],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillRect(cx, cy, 6, 6);
  }

  const bump = document.createElement('canvas');
  bump.width = s;
  bump.height = s;
  const bCtx = bump.getContext('2d')!;
  bCtx.fillStyle = '#dcdcdc';
  bCtx.fillRect(0, 0, s, s);
  bCtx.fillStyle = '#303030';
  bCtx.fillRect(14, 14, s - 28, s - 28);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(60, 14, 8, s - 28);
  bCtx.fillRect(14, 60, s - 28, 8);

  const mapTex = new THREE.CanvasTexture(col);
  configurePixelTexture(mapTex, anisotropy, 1, 1, true);
  const bumpTex = new THREE.CanvasTexture(bump);
  configurePixelTexture(bumpTex, anisotropy, 1, 1, false);
  return { map: mapTex, bump: bumpTex };
}

/**
 * Recessed hazard trench liquid (toxic radioactive sludge, molten furnace slag, or arterial blood)
 * framed with heavy iron grate bars overhead.
 */
function createHazardTrenchTexture(
  anisotropy: number,
  palette: [string, string, string],
): THREE.CanvasTexture {
  const s = 64;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = palette[0];
  ctx.fillRect(0, 0, s, s);

  // Bubbling pixel-art liquid mottling
  for (let y = 0; y < s; y += 4) {
    for (let x = 0; x < s; x += 4) {
      const h = (x * 29 + y * 53 + ((x * y) >> 3)) & 15;
      if (h < 5) {
        ctx.fillStyle = palette[1];
        ctx.fillRect(x, y, 4, 4);
      } else if (h > 12) {
        ctx.fillStyle = palette[2];
        ctx.fillRect(x, y, 3, 3);
      }
    }
  }

  // Heavy dark iron grate bars laid over the trench
  ctx.fillStyle = '#181815';
  ctx.fillRect(0, 0, s, 6);
  ctx.fillRect(0, s - 6, s, 6);
  for (let x = 0; x < s; x += 12) {
    ctx.fillRect(x, 0, 3, s);
  }
  ctx.fillStyle = '#383830';
  ctx.fillRect(0, 1, s, 2);
  ctx.fillRect(0, s - 5, s, 2);

  const tex = new THREE.CanvasTexture(canvas);
  configurePixelTexture(tex, anisotropy, 2, 1, true);
  return tex;
}

/**
 * Pixel-art combat floor decal (dried blood pool or blast scorch mark).
 */
function createFloorDecalTexture(
  anisotropy: number,
  kind: 'blood' | 'scorch',
): THREE.CanvasTexture {
  const s = 64;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, s, s);

  const cx = 32;
  const cy = 32;
  for (let y = 0; y < s; y += 2) {
    for (let x = 0; x < s; x += 2) {
      const dx = (x - cx) / 28;
      const dy = (y - cy) / 28;
      const angle = Math.atan2(dy, dx);
      const lobe =
        0.72 +
        0.22 * Math.sin(angle * 3.0 + 0.7) +
        0.14 * Math.cos(angle * 5.0 - 1.1);
      const d = Math.hypot(dx, dy) / lobe;
      const noise = (((x * 41 + y * 83) ^ (x * 13)) & 15) / 15;
      if (d < 0.88 - noise * 0.22) {
        if (kind === 'blood') {
          ctx.fillStyle =
            d < 0.42
              ? 'rgba(72, 10, 12, 0.82)'
              : d < 0.68
                ? 'rgba(104, 16, 18, 0.68)'
                : 'rgba(54, 8, 10, 0.44)';
        } else {
          ctx.fillStyle =
            d < 0.45
              ? 'rgba(10, 9, 8, 0.76)'
              : 'rgba(22, 18, 15, 0.42)';
        }
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }

  // Pixelated splatter droplets around main puddle
  const drops = [
    [10, 18, 4],
    [52, 22, 3],
    [48, 50, 4],
    [16, 48, 3],
    [28, 8, 2],
  ];
  ctx.fillStyle =
    kind === 'blood' ? 'rgba(92, 14, 16, 0.65)' : 'rgba(14, 12, 10, 0.48)';
  for (const [dx, dy, sz] of drops) {
    ctx.fillRect(dx, dy, sz, sz);
  }

  const tex = new THREE.CanvasTexture(canvas);
  configurePixelTexture(tex, anisotropy, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createWorldMaterials(
  renderer: THREE.WebGLRenderer,
): WorldMaterialSet {
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const textures: THREE.Texture[] = [];
  const sharedTimeUniform = { value: 0 };
  const loader = new THREE.TextureLoader();

  const loadTex = (file: string, rx = 1, ry = 1): THREE.Texture => {
    const tex = loader.load(tUrl(file));
    configurePixelTexture(tex, aniso, rx, ry, true);
    textures.push(tex);
    return tex;
  };

  const loadRelief = (
    file: string,
    rx: number,
    ry: number,
    rMin: number,
    rMax: number,
  ) => {
    const pair = createDerivedReliefMaps(file, aniso, rx, ry, rMin, rMax);
    textures.push(pair.bumpMap, pair.roughnessMap);
    return pair;
  };

  // --- SECTOR-COHESIVE AUTHENTIC FREEDOOM WALLS ---
  // Sector 1 Industrial: Real Freedoom wall_tech.png (industrial consoles/vents) framed in dark riveted iron!
  const indWallMap = createCompositedFreedoomTexture(
    'wall_tech.png',
    aniso,
    1,
    (ctx, s) => {
      drawRivetedIronBorder(ctx, s, false);
    },
  );
  const indWallRelief = loadRelief('wall_tech.png', 1, 1, 0.44, 0.86);
  textures.push(indWallMap);

  // Sector 2 Foundry: Real Freedoom wall_steel.png tiled cleanly + heavy rusted bolted cross-braces & hazard trim!
  const foundryWallMap = createCompositedFreedoomTexture(
    'wall_steel.png',
    aniso,
    2,
    (ctx, s) => {
      // Warm rust-soot glaze over bare grey steel so it fits Foundry furnaces & Freedoom palette
      ctx.fillStyle = 'rgba(46, 26, 16, 0.34)';
      ctx.fillRect(0, 0, s, s);
      drawRivetedIronBorder(ctx, s, true);
      // Mid-wall horizontal steel girder strap + bolts
      ctx.fillStyle = '#241a15';
      ctx.fillRect(8, 58, s - 16, 12);
      ctx.fillStyle = '#0c0908';
      ctx.fillRect(8, 58, s - 16, 2);
      ctx.fillRect(8, 69, s - 16, 2);
      ctx.fillStyle = '#6c4935';
      for (let x = 14; x < s - 12; x += 14) {
        ctx.fillRect(x, 63, 3, 3);
      }
      // Subtle weathered yellow/black bottom kick-strip
      ctx.fillStyle = '#854d0e';
      for (let x = 10; x < s - 12; x += 12) {
        ctx.fillRect(x, s - 18, 6, 4);
      }
    },
  );
  const foundryWallRelief = loadRelief('wall_steel.png', 2, 1, 0.46, 0.88);
  textures.push(foundryWallMap);

  // Sector 3 Sanctum: Real Freedoom wall_stone.png (heavy carved stone masonry blocks!)
  const sanctumWallMap = loadTex('wall_stone.png', 1.5, 1.5);
  const sanctumWallRelief = loadRelief('wall_stone.png', 1.5, 1.5, 0.65, 0.96);

  // Secondary Masonry ('G'): Real Freedoom wall_brick.png & wall_marble.png
  const brickMap = loadTex('wall_brick.png', 1.5, 1.5);
  const brickRelief = loadRelief('wall_brick.png', 1.5, 1.5, 0.66, 0.96);

  const sanctumMarbleMap = createCompositedFreedoomTexture(
    'wall_marble.png',
    aniso,
    1,
    (ctx, s) => {
      drawRivetedIronBorder(ctx, s, true);
    },
  );
  const sanctumMarbleRelief = loadRelief('wall_marble.png', 1, 1, 0.52, 0.92);
  textures.push(sanctumMarbleMap);

  // Accent 'C': Authentic Freedoom wall_crimson.png (sculpted hell-flesh skulls) framed in heavy dark iron (ZERO neon bars!)
  const crimsonMap = createCompositedFreedoomTexture(
    'wall_crimson.png',
    aniso,
    1,
    (ctx, s) => {
      drawRivetedIronBorder(ctx, s, true);
    },
  );
  const crimsonRelief = loadRelief('wall_crimson.png', 1, 1, 0.5, 0.88);
  textures.push(crimsonMap);

  // Accent 'V' Industrial/Foundry: Authentic Freedoom wall_tech.png illuminated CRT screens & amber status LEDs
  const techConsoleMap = createCompositedFreedoomTexture(
    'wall_tech.png',
    aniso,
    1,
    (ctx, s) => {
      drawRivetedIronBorder(ctx, s, false);
    },
  );
  const techConsoleEm = makeEmissiveCanvas((ctx) => {
    // Matches the exact 4 recessed CRT monitor windows inside Freedoom's wall_tech.png!
    ctx.fillStyle = '#d97706';
    ctx.fillRect(24, 30, 32, 22);
    ctx.fillRect(72, 30, 32, 22);
    ctx.fillStyle = '#65a30d';
    ctx.fillRect(24, 66, 32, 20);
    ctx.fillRect(72, 66, 32, 20);
    // Crisp dark scanline bars so monitors look like grimy 90s CRTs
    ctx.fillStyle = '#000000';
    for (let y = 30; y < 90; y += 4) {
      ctx.fillRect(22, y, 86, 2);
    }
  }, aniso);
  textures.push(techConsoleMap, techConsoleEm);

  // Accent 'V' Sanctum: Authentic Freedoom wall_marble.png + inlaid carved Freedoom wall_skull.png demon mask!
  const shrineMap = createCompositedFreedoomTexture(
    'wall_marble.png',
    aniso,
    1,
    (ctx, s) => {
      drawRivetedIronBorder(ctx, s, true);
    },
    'wall_skull.png',
    (ctx, skull, s) => {
      const pad = 28;
      ctx.fillStyle = '#0c0a09';
      ctx.fillRect(pad - 4, pad - 4, s - (pad - 4) * 2, s - (pad - 4) * 2);
      ctx.drawImage(skull, pad, pad, s - pad * 2, s - pad * 2);
    },
  );
  const shrineEm = makeEmissiveCanvas((ctx) => {
    // Subtle eerie ember glow inside the demon mask's eyes
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(42, 62, 12, 8);
    ctx.fillRect(74, 62, 12, 8);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(60, 44, 8, 8);
  }, aniso);
  textures.push(shrineMap, shrineEm);

  // Secret wall: closely matches surrounding masonry with subtle recessed hairline seam
  const secretMap = createCompositedFreedoomTexture(
    'wall_brick.png',
    aniso,
    1,
    (ctx, s) => {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
      ctx.fillRect(2, 0, 3, s);
      ctx.fillRect(s - 5, 0, 3, s);
      ctx.fillStyle = 'rgba(180, 130, 70, 0.28)';
      ctx.fillRect(61, 56, 6, 2);
      ctx.fillRect(63, 52, 2, 10);
    },
  );
  textures.push(secretMap);

  // Doors: Authentic Freedoom door_metal.png & door_heavy.png + door_exit.png
  const doorNeutralMap = loadTex('door_metal.png', 1, 1);
  const doorRelief = loadRelief('door_metal.png', 1, 1, 0.36, 0.78);
  const doorRedMap = createCompositedFreedoomTexture(
    'door_metal.png',
    aniso,
    1,
    (ctx, s) => drawKeyDoorOverlay(ctx, s, '#b91c1c', '#fca5a5'),
  );
  const doorBlueMap = createCompositedFreedoomTexture(
    'door_metal.png',
    aniso,
    1,
    (ctx, s) => drawKeyDoorOverlay(ctx, s, '#1d4ed8', '#93c5fd'),
  );
  const doorYellowMap = createCompositedFreedoomTexture(
    'door_metal.png',
    aniso,
    1,
    (ctx, s) => drawKeyDoorOverlay(ctx, s, '#b45309', '#fde047'),
  );
  textures.push(doorRedMap, doorBlueMap, doorYellowMap);

  // Exit Portal Door: Authentic Freedoom door_heavy.png (iron-bound skull door) + real Freedoom door_exit.png neon sign!
  const exitMap = createCompositedFreedoomTexture(
    'door_heavy.png',
    aniso,
    1,
    (ctx, s) => {
      drawRivetedIronBorder(ctx, s, true);
    },
    'door_exit.png',
    (ctx, exitSign, s) => {
      ctx.fillStyle = '#090707';
      ctx.fillRect(26, 16, s - 52, 28);
      ctx.drawImage(exitSign, 30, 19, s - 60, 22);
    },
  );
  const exitRelief = loadRelief('door_heavy.png', 1, 1, 0.38, 0.84);
  const exitEm = makeEmissiveCanvas((ctx, s) => {
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(30, 19, s - 60, 22);
  }, aniso);
  textures.push(exitMap, exitEm);

  // Pillar: Authentic Freedoom pillar_metal.png
  const pillarMap = loadTex('pillar_metal.png', 3, 1);
  const pillarRelief = loadRelief('pillar_metal.png', 3, 1, 0.38, 0.82);

  // Floors: Distinct authentic Freedoom floor per sector!
  const floorIndMap = loadTex('floor_stone.png', 1, 1); // Crisp ribbed iron floor plates!
  const floorIndRelief = loadRelief('floor_stone.png', 1, 1, 0.46, 0.88);

  const floorFndMap = loadTex('floor_industrial.png', 1, 1); // Heavy dark hex iron deck!
  const floorFndRelief = loadRelief('floor_industrial.png', 1, 1, 0.44, 0.86);

  const floorCathMap = loadTex('floor_cathedral.png', 1, 1); // Mossy gothic temple flagstones!
  const floorCathRelief = loadRelief('floor_cathedral.png', 1, 1, 0.58, 0.94);

  // Coffered riveted ceilings (replaces flat muddy dirt flat!)
  const ceilIndPair = createCofferedCeilingTextures(aniso, false);
  const ceilSanctumPair = createCofferedCeilingTextures(aniso, true);
  textures.push(
    ceilIndPair.map,
    ceilIndPair.bump,
    ceilSanctumPair.map,
    ceilSanctumPair.bump,
  );

  // Pixel-art riveted iron trim, catwalk grate, hazard threshold, trenches, and floor decals
  const ironPair = createRivetedIronTextures(aniso);
  const walkwayPair = createWalkwayGrateTextures(aniso);
  const hazardTex = createHazardThresholdTexture(aniso);
  const sludgeTex = createHazardTrenchTexture(aniso, ['#143812', '#3f8a1e', '#a3e635']);
  const lavaTex = createHazardTrenchTexture(aniso, ['#451208', '#c2410c', '#fbbf24']);
  const bloodTex = createHazardTrenchTexture(aniso, ['#2b0708', '#7f1d1d', '#dc2626']);
  const decalBloodTex = createFloorDecalTexture(aniso, 'blood');
  const decalScorchTex = createFloorDecalTexture(aniso, 'scorch');
  textures.push(
    ironPair.map,
    ironPair.bump,
    walkwayPair.map,
    walkwayPair.bump,
    hazardTex,
    sludgeTex,
    lavaTex,
    bloodTex,
    decalBloodTex,
    decalScorchTex,
  );

  // Materials (matte-industrial roughness range matching 90s pixel art — no glossy plastic!)
  const wallIndustrial = new THREE.MeshStandardMaterial({
    map: indWallMap,
    bumpMap: indWallRelief.bumpMap,
    bumpScale: 0.16,
    roughnessMap: indWallRelief.roughnessMap,
    roughness: 1.0,
    metalness: 0.34,
  });
  const wallFoundry = new THREE.MeshStandardMaterial({
    map: foundryWallMap,
    bumpMap: foundryWallRelief.bumpMap,
    bumpScale: 0.18,
    roughnessMap: foundryWallRelief.roughnessMap,
    roughness: 1.0,
    metalness: 0.38,
  });
  const wallSanctum = new THREE.MeshStandardMaterial({
    map: sanctumWallMap,
    bumpMap: sanctumWallRelief.bumpMap,
    bumpScale: 0.24,
    roughnessMap: sanctumWallRelief.roughnessMap,
    roughness: 1.0,
    metalness: 0.08,
  });
  const stoneBrick = new THREE.MeshStandardMaterial({
    map: brickMap,
    bumpMap: brickRelief.bumpMap,
    bumpScale: 0.24,
    roughnessMap: brickRelief.roughnessMap,
    roughness: 1.0,
    metalness: 0.08,
  });
  const stoneSanctum = new THREE.MeshStandardMaterial({
    map: sanctumMarbleMap,
    bumpMap: sanctumMarbleRelief.bumpMap,
    bumpScale: 0.2,
    roughnessMap: sanctumMarbleRelief.roughnessMap,
    roughness: 1.0,
    metalness: 0.14,
  });
  const crimsonPanel = new THREE.MeshStandardMaterial({
    map: crimsonMap,
    bumpMap: crimsonRelief.bumpMap,
    bumpScale: 0.22,
    roughnessMap: crimsonRelief.roughnessMap,
    roughness: 1.0,
    metalness: 0.14,
  });
  const techConsole = new THREE.MeshStandardMaterial({
    map: techConsoleMap,
    bumpMap: indWallRelief.bumpMap,
    bumpScale: 0.15,
    roughnessMap: indWallRelief.roughnessMap,
    emissiveMap: techConsoleEm,
    emissive: new THREE.Color(0xffb454),
    emissiveIntensity: 0.95,
    roughness: 1.0,
    metalness: 0.34,
  });
  const shrineMarble = new THREE.MeshStandardMaterial({
    map: shrineMap,
    bumpMap: sanctumMarbleRelief.bumpMap,
    bumpScale: 0.2,
    roughnessMap: sanctumMarbleRelief.roughnessMap,
    emissiveMap: shrineEm,
    emissive: new THREE.Color(0xef4444),
    emissiveIntensity: 1.15,
    roughness: 1.0,
    metalness: 0.18,
  });
  const secretWall = new THREE.MeshStandardMaterial({
    map: secretMap,
    bumpMap: brickRelief.bumpMap,
    bumpScale: 0.22,
    roughness: 0.88,
    metalness: 0.08,
  });
  const doorNeutral = new THREE.MeshStandardMaterial({
    map: doorNeutralMap,
    bumpMap: doorRelief.bumpMap,
    bumpScale: 0.18,
    roughnessMap: doorRelief.roughnessMap,
    roughness: 1.0,
    metalness: 0.44,
  });
  const doorRed = new THREE.MeshStandardMaterial({
    map: doorRedMap,
    bumpMap: doorRelief.bumpMap,
    bumpScale: 0.18,
    emissive: new THREE.Color(0x4a0b0b),
    emissiveIntensity: 0.55,
    roughness: 0.54,
    metalness: 0.44,
  });
  const doorBlue = new THREE.MeshStandardMaterial({
    map: doorBlueMap,
    bumpMap: doorRelief.bumpMap,
    bumpScale: 0.18,
    emissive: new THREE.Color(0x0b2259),
    emissiveIntensity: 0.55,
    roughness: 0.54,
    metalness: 0.44,
  });
  const doorYellow = new THREE.MeshStandardMaterial({
    map: doorYellowMap,
    bumpMap: doorRelief.bumpMap,
    bumpScale: 0.18,
    emissive: new THREE.Color(0x4c2d06),
    emissiveIntensity: 0.55,
    roughness: 0.54,
    metalness: 0.44,
  });
  const exitDoor = new THREE.MeshStandardMaterial({
    map: exitMap,
    bumpMap: exitRelief.bumpMap,
    bumpScale: 0.2,
    emissiveMap: exitEm,
    emissive: new THREE.Color(0xef4444),
    emissiveIntensity: 1.35,
    roughness: 0.62,
    metalness: 0.34,
  });
  const pillar = new THREE.MeshStandardMaterial({
    map: pillarMap,
    bumpMap: pillarRelief.bumpMap,
    bumpScale: 0.18,
    roughnessMap: pillarRelief.roughnessMap,
    roughness: 1.0,
    metalness: 0.38,
  });
  const floorIndustrial = new THREE.MeshStandardMaterial({
    map: floorIndMap,
    bumpMap: floorIndRelief.bumpMap,
    bumpScale: 0.16,
    roughnessMap: floorIndRelief.roughnessMap,
    roughness: 1.0,
    metalness: 0.32,
  });
  const floorFoundry = new THREE.MeshStandardMaterial({
    map: floorFndMap,
    bumpMap: floorFndRelief.bumpMap,
    bumpScale: 0.16,
    roughnessMap: floorFndRelief.roughnessMap,
    roughness: 1.0,
    metalness: 0.34,
  });
  const floorCathedral = new THREE.MeshStandardMaterial({
    map: floorCathMap,
    bumpMap: floorCathRelief.bumpMap,
    bumpScale: 0.2,
    roughnessMap: floorCathRelief.roughnessMap,
    roughness: 1.0,
    metalness: 0.14,
  });
  const ceilingIndustrial = new THREE.MeshStandardMaterial({
    map: ceilIndPair.map,
    bumpMap: ceilIndPair.bump,
    bumpScale: 0.18,
    roughness: 0.78,
    metalness: 0.32,
  });
  const ceilingSanctum = new THREE.MeshStandardMaterial({
    map: ceilSanctumPair.map,
    bumpMap: ceilSanctumPair.bump,
    bumpScale: 0.2,
    roughness: 0.84,
    metalness: 0.18,
  });
  const trimIron = new THREE.MeshStandardMaterial({
    map: ironPair.map,
    bumpMap: ironPair.bump,
    bumpScale: 0.14,
    roughness: 0.66,
    metalness: 0.48,
  });
  const pipeRust = new THREE.MeshStandardMaterial({
    color: 0x5c3a28,
    map: ironPair.map,
    bumpMap: ironPair.bump,
    bumpScale: 0.12,
    roughness: 0.76,
    metalness: 0.36,
  });
  const walkwayGrate = new THREE.MeshStandardMaterial({
    map: walkwayPair.map,
    bumpMap: walkwayPair.bump,
    bumpScale: 0.14,
    roughness: 0.62,
    metalness: 0.44,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const thresholdHazard = new THREE.MeshStandardMaterial({
    map: hazardTex,
    roughness: 0.72,
    metalness: 0.36,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const trenchSludge = new THREE.MeshStandardMaterial({
    map: sludgeTex,
    emissiveMap: sludgeTex,
    emissive: new THREE.Color(0x65a30d),
    emissiveIntensity: 0.95,
    roughness: 0.28,
    metalness: 0.12,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const trenchLava = new THREE.MeshStandardMaterial({
    map: lavaTex,
    emissiveMap: lavaTex,
    emissive: new THREE.Color(0xea580c),
    emissiveIntensity: 1.15,
    roughness: 0.32,
    metalness: 0.1,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const trenchBlood = new THREE.MeshStandardMaterial({
    map: bloodTex,
    emissiveMap: bloodTex,
    emissive: new THREE.Color(0x991b1b),
    emissiveIntensity: 0.72,
    roughness: 0.24,
    metalness: 0.1,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const decalBlood = new THREE.MeshBasicMaterial({
    map: decalBloodTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const decalScorch = new THREE.MeshBasicMaterial({
    map: decalScorchTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });

  // Grounded architectural vertical AO & earthy Doom-style wall shading (ZERO neon purple wash!)
  applyDoom64WorldShader(wallIndustrial, sharedTimeUniform, {
    floorTint: 0x22241d,
    ceilTint: 0x121411,
    isWall: true,
  });
  applyDoom64WorldShader(wallFoundry, sharedTimeUniform, {
    floorTint: 0x381c10,
    ceilTint: 0x16110e,
    isWall: true,
  });
  applyDoom64WorldShader(wallSanctum, sharedTimeUniform, {
    floorTint: 0x361412,
    ceilTint: 0x160f0e,
    isWall: true,
  });
  applyDoom64WorldShader(stoneBrick, sharedTimeUniform, {
    floorTint: 0x2e1a12,
    ceilTint: 0x161210,
    isWall: true,
  });
  applyDoom64WorldShader(stoneSanctum, sharedTimeUniform, {
    floorTint: 0x241d16,
    ceilTint: 0x141210,
    isWall: true,
  });
  applyDoom64WorldShader(crimsonPanel, sharedTimeUniform, {
    floorTint: 0x451010,
    ceilTint: 0x1d0a0a,
    isWall: true,
  });
  applyDoom64WorldShader(techConsole, sharedTimeUniform, {
    floorTint: 0x22261c,
    ceilTint: 0x141612,
    pulseStrength: 0.85,
    isWall: true,
  });
  applyDoom64WorldShader(shrineMarble, sharedTimeUniform, {
    floorTint: 0x381412,
    ceilTint: 0x151412,
    pulseStrength: 0.9,
    isWall: true,
  });
  applyDoom64WorldShader(exitDoor, sharedTimeUniform, {
    floorTint: 0x4a1010,
    ceilTint: 0x1c0b0b,
    pulseStrength: 1.0,
    isWall: true,
  });
  applyDoom64WorldShader(pillar, sharedTimeUniform, {
    floorTint: 0x261d17,
    ceilTint: 0x141311,
    isWall: true,
  });

  const allMats: THREE.Material[] = [
    wallIndustrial,
    wallFoundry,
    wallSanctum,
    stoneBrick,
    stoneSanctum,
    crimsonPanel,
    techConsole,
    shrineMarble,
    secretWall,
    doorNeutral,
    doorRed,
    doorBlue,
    doorYellow,
    exitDoor,
    pillar,
    floorIndustrial,
    floorFoundry,
    floorCathedral,
    ceilingIndustrial,
    ceilingSanctum,
    trimIron,
    pipeRust,
    walkwayGrate,
    thresholdHazard,
    trenchSludge,
    trenchLava,
    trenchBlood,
    decalBlood,
    decalScorch,
  ];

  return {
    wallIndustrial,
    wallFoundry,
    wallSanctum,
    stoneBrick,
    stoneSanctum,
    crimsonPanel,
    techConsole,
    shrineMarble,
    secretWall,
    doorNeutral,
    doorRed,
    doorBlue,
    doorYellow,
    exitDoor,
    pillar,
    floorIndustrial,
    floorFoundry,
    floorCathedral,
    ceilingIndustrial,
    ceilingSanctum,
    trimIron,
    pipeRust,
    walkwayGrate,
    thresholdHazard,
    trenchSludge,
    trenchLava,
    trenchBlood,
    decalBlood,
    decalScorch,
    sharedTimeUniform,
    textures,
    dispose() {
      textures.forEach((t) => t.dispose());
      allMats.forEach((m) => m.dispose());
    },
  };
}
