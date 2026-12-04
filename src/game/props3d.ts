import * as THREE from 'three';

/**
 * Shared procedural 3D Toxic Explosive Barrel factory (Composite 8-part PBR model):
 * - Ribbed weathered gunmetal drum with diagonal hazard chevrons & explosive warning band
 * - Auto-derived bump & roughness maps for realistic metallic sheen
 * - 3 raised dark brushed-steel reinforcement hoops + beveled top & bottom rims
 * - Glowing bubbling radioactive green slime pool recessed in the top + animated bubbles
 * - Grounded radial contact shadow + green floor aura pool
 */
export interface SharedBarrelAssets {
  drumGeo: THREE.CylinderGeometry;
  hoopGeo: THREE.TorusGeometry;
  lipGeo: THREE.CylinderGeometry;
  slimeGeo: THREE.CircleGeometry;
  bubbleGeo: THREE.SphereGeometry;
  shadowGeo: THREE.PlaneGeometry;
  drumMat: THREE.MeshStandardMaterial;
  hoopMat: THREE.MeshStandardMaterial;
  slimeMat: THREE.MeshStandardMaterial;
  bubbleMat: THREE.MeshStandardMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  textures: THREE.Texture[];
  dispose: () => void;
}

function createBarrelTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  slimeMap: THREE.CanvasTexture;
  shadowMap: THREE.CanvasTexture;
} {
  // 1. Industrial ribbed hazard drum color + bump + roughness maps (128x128 crisp pixel-art style)
  const W = 128;
  const H = 128;

  const colCanvas = document.createElement('canvas');
  colCanvas.width = W;
  colCanvas.height = H;
  const ctx = colCanvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  // Base gunmetal olive-steel body with vertical cylindrical shading grit
  ctx.fillStyle = '#333b35';
  ctx.fillRect(0, 0, W, H);

  for (let x = 0; x < W; x += 2) {
    const grit = ((x * 37) % 19) - 9;
    const base = 54 + grit;
    ctx.fillStyle = `rgb(${base - 4}, ${base + 4}, ${base - 6})`;
    ctx.fillRect(x, 0, 2, H);
  }

  // Dark upper/lower grime bands
  ctx.fillStyle = 'rgba(14, 18, 15, 0.55)';
  ctx.fillRect(0, 0, W, 14);
  ctx.fillRect(0, H - 16, W, 16);

  // Welded vertical seam & rivet line
  ctx.fillStyle = '#1b211c';
  ctx.fillRect(62, 0, 4, H);
  ctx.fillStyle = '#627065';
  for (let y = 6; y < H; y += 12) {
    ctx.fillRect(60, y, 2, 2);
    ctx.fillRect(66, y, 2, 2);
  }

  // Central explosive red/amber hazard chevron belt
  ctx.fillStyle = '#141218';
  ctx.fillRect(0, 44, W, 38);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 46, W, 4);
  ctx.fillRect(0, 76, W, 4);

  // Diagonal yellow-amber warning chevrons
  ctx.fillStyle = '#d97706';
  for (let x = -32; x < W + 32; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 74);
    ctx.lineTo(x + 8, 74);
    ctx.lineTo(x + 18, 52);
    ctx.lineTo(x + 10, 52);
    ctx.closePath();
    ctx.fill();
  }

  // Radioactive green slime drips running down from top lip
  ctx.fillStyle = '#4ade80';
  const drips = [10, 28, 45, 78, 96, 114];
  drips.forEach((dx, i) => {
    const len = 10 + ((i * 7) % 16);
    ctx.fillRect(dx, 2, 3, len);
    ctx.fillStyle = '#86efac';
    ctx.fillRect(dx + 1, 2, 1, Math.max(4, len - 3));
    ctx.fillStyle = '#4ade80';
  });

  // Bump map for ribbed metal + grime
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = W;
  bumpCanvas.height = H;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, W, H);
  bCtx.fillStyle = '#383838';
  bCtx.fillRect(62, 0, 4, H);
  bCtx.fillStyle = '#d8d8d8';
  bCtx.fillRect(0, 44, W, 3);
  bCtx.fillRect(0, 79, W, 3);
  for (let y = 6; y < H; y += 12) {
    bCtx.fillRect(60, y, 2, 2);
    bCtx.fillRect(66, y, 2, 2);
  }

  // Roughness map (glossy slime drips & painted belt, rougher rusted bottom)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = W;
  roughCanvas.height = H;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#808080';
  rCtx.fillRect(0, 0, W, H);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, H - 20, W, 20);
  rCtx.fillStyle = '#525252';
  rCtx.fillRect(0, 46, W, 34);
  rCtx.fillStyle = '#242424';
  drips.forEach((dx, i) => {
    rCtx.fillRect(dx, 2, 3, 10 + ((i * 7) % 16));
  });

  // 2. Bubbling toxic green slime pool texture
  const slimeCanvas = document.createElement('canvas');
  slimeCanvas.width = 64;
  slimeCanvas.height = 64;
  const sCtx = slimeCanvas.getContext('2d')!;
  const sGrad = sCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
  sGrad.addColorStop(0, '#d9f99d');
  sGrad.addColorStop(0.45, '#4ade80');
  sGrad.addColorStop(0.85, '#15803d');
  sGrad.addColorStop(1, '#052e16');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 64, 64);

  // Pixelated toxic foam swirls
  sCtx.fillStyle = '#ecfccb';
  sCtx.fillRect(20, 22, 6, 6);
  sCtx.fillRect(38, 34, 5, 5);
  sCtx.fillRect(26, 42, 4, 4);

  // 3. Soft contact shadow + subtle toxic green floor spill
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 64;
  shadowCanvas.height = 64;
  const shCtx = shadowCanvas.getContext('2d')!;
  const shGrad = shCtx.createRadialGradient(32, 32, 8, 32, 32, 31);
  shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  shGrad.addColorStop(0.58, 'rgba(5, 18, 8, 0.45)');
  shGrad.addColorStop(0.82, 'rgba(74, 222, 128, 0.16)');
  shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 64, 64);

  const prep = (c: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = Math.min(anisotropy, 4);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: prep(colCanvas, true),
    bumpMap: prep(bumpCanvas, false),
    roughnessMap: prep(roughCanvas, false),
    slimeMap: prep(slimeCanvas, true),
    shadowMap: prep(shadowCanvas, true),
  };
}

export function createSharedBarrelAssets(
  renderer: THREE.WebGLRenderer,
): SharedBarrelAssets {
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const texs = createBarrelTextures(aniso);

  const drumGeo = new THREE.CylinderGeometry(0.56, 0.58, 1.54, 16, 1, false);
  const hoopGeo = new THREE.TorusGeometry(0.585, 0.048, 8, 16);
  hoopGeo.rotateX(Math.PI / 2);

  // Recessed hollow top rim
  const lipGeo = new THREE.CylinderGeometry(0.59, 0.59, 0.14, 16, 1, true);
  const slimeGeo = new THREE.CircleGeometry(0.52, 16);
  slimeGeo.rotateX(-Math.PI / 2);
  const bubbleGeo = new THREE.SphereGeometry(0.085, 8, 6);
  const shadowGeo = new THREE.PlaneGeometry(2.15, 2.15);
  shadowGeo.rotateX(-Math.PI / 2);

  const drumMat = new THREE.MeshStandardMaterial({
    map: texs.map,
    bumpMap: texs.bumpMap,
    bumpScale: 0.1,
    roughnessMap: texs.roughnessMap,
    roughness: 0.9,
    metalness: 0.58,
  });

  // Gritty dark iron hoops matching Freedoom's oxidized metal palette
  const hoopMat = new THREE.MeshStandardMaterial({
    color: 0x24231f,
    roughness: 0.46,
    metalness: 0.58,
  });

  const slimeMat = new THREE.MeshStandardMaterial({
    map: texs.slimeMap,
    emissive: new THREE.Color(0x4ade80),
    emissiveMap: texs.slimeMap,
    emissiveIntensity: 1.55,
    roughness: 0.16,
    metalness: 0.08,
  });

  const bubbleMat = new THREE.MeshStandardMaterial({
    color: 0xd9f99d,
    emissive: new THREE.Color(0x84cc16),
    emissiveIntensity: 1.85,
    roughness: 0.12,
    metalness: 0.05,
  });

  const shadowMat = new THREE.MeshBasicMaterial({
    map: texs.shadowMap,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const textures = [
    texs.map,
    texs.bumpMap,
    texs.roughnessMap,
    texs.slimeMap,
    texs.shadowMap,
  ];

  return {
    drumGeo,
    hoopGeo,
    lipGeo,
    slimeGeo,
    bubbleGeo,
    shadowGeo,
    drumMat,
    hoopMat,
    slimeMat,
    bubbleMat,
    shadowMat,
    textures,
    dispose() {
      drumGeo.dispose();
      hoopGeo.dispose();
      lipGeo.dispose();
      slimeGeo.dispose();
      bubbleGeo.dispose();
      shadowGeo.dispose();
      drumMat.dispose();
      hoopMat.dispose();
      slimeMat.dispose();
      bubbleMat.dispose();
      shadowMat.dispose();
      textures.forEach((t) => t.dispose());
    },
  };
}

/**
 * Builds an 8-part composite 3D explosive barrel grounded firmly at y = 0.
 */
export function buildCompositeBarrelMesh(
  assets: SharedBarrelAssets,
): THREE.Group {
  const group = new THREE.Group();

  // Ground contact shadow + subtle toxic spill
  const shadow = new THREE.Mesh(assets.shadowGeo, assets.shadowMat);
  shadow.position.y = 0.02;
  group.add(shadow);

  // Main ribbed steel drum
  const drum = new THREE.Mesh(assets.drumGeo, assets.drumMat);
  drum.position.y = 0.77;
  group.add(drum);

  // 3 raised brushed steel structural hoops
  const hoopYs = [0.1, 0.78, 1.48];
  for (const hy of hoopYs) {
    const hoop = new THREE.Mesh(assets.hoopGeo, assets.hoopMat);
    hoop.position.y = hy;
    group.add(hoop);
  }

  // Top collar rim
  const lip = new THREE.Mesh(assets.lipGeo, assets.hoopMat);
  lip.position.y = 1.56;
  group.add(lip);

  // Glowing radioactive toxic slime pool inside top rim
  const slime = new THREE.Mesh(assets.slimeGeo, assets.slimeMat);
  slime.position.y = 1.55;
  group.add(slime);

  // 3 animated toxic slime bubbles
  const bubbles: THREE.Mesh[] = [];
  const offsets: Array<[number, number, number]> = [
    [-0.18, 1.57, -0.1],
    [0.16, 1.56, 0.14],
    [0.02, 1.58, -0.22],
  ];
  offsets.forEach(([bx, by, bz], idx) => {
    const b = new THREE.Mesh(assets.bubbleGeo, assets.bubbleMat);
    b.position.set(bx, by, bz);
    b.userData.phase = idx * 2.1;
    group.add(b);
    bubbles.push(b);
  });

  group.userData.bubbles = bubbles;
  group.userData.slime = slime;
  return group;
}
