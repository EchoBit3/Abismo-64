import * as THREE from 'three';

/**
 * Injects Doom 64's signature two-tone vertical sector gradient and animated
 * gothic-tech emissive pulse into PBR world materials WITHOUT darkening them.
 */
export function applyDoom64WorldShader(
  material: THREE.MeshStandardMaterial,
  sharedTimeUniform: { value: number },
  options: {
    floorTint?: number;
    ceilTint?: number;
    pulseStrength?: number;
    isWall?: boolean;
  } = {},
) {
  const floorTint = new THREE.Color(options.floorTint ?? 0x261812);
  const ceilTint = new THREE.Color(options.ceilTint ?? 0x161714);
  const pulseStrength = options.pulseStrength ?? 0.0;
  const isWall = options.isWall ?? true;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedTimeUniform;
    shader.uniforms.uFloorTint = { value: floorTint };
    shader.uniforms.uCeilTint = { value: ceilTint };
    shader.uniforms.uPulseStrength = { value: pulseStrength };
    shader.uniforms.uIsWall = { value: isWall ? 1.0 : 0.0 };

    shader.vertexShader =
      `varying vec3 vD64WorldPos;\n` +
      shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `
        #include <worldpos_vertex>
        vec4 d64Wp = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          d64Wp = instanceMatrix * d64Wp;
        #endif
        d64Wp = modelMatrix * d64Wp;
        vD64WorldPos = d64Wp.xyz;
        `,
      );

    shader.fragmentShader =
      `
      uniform float uTime;
      uniform vec3 uFloorTint;
      uniform vec3 uCeilTint;
      uniform float uPulseStrength;
      uniform float uIsWall;
      varying vec3 vD64WorldPos;
      ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
          #include <color_fragment>
          if (uIsWall > 0.5) {
            float hNorm = clamp(vD64WorldPos.y / 5.2, 0.0, 1.0);
            // Architectural crevice AO: darkened grime along floor junction & ceiling soot eaves
            float floorAo = mix(0.64, 1.0, smoothstep(0.0, 0.16, hNorm));
            float ceilAo = mix(1.0, 0.72, smoothstep(0.84, 1.0, hNorm));
            // Subtle large-scale weathering variance so repeated wall tiles never look flat/cloned
            float stain = 0.92 + 0.08 * sin(vD64WorldPos.x * 0.41 + vD64WorldPos.z * 0.29) * cos(vD64WorldPos.z * 0.37 - vD64WorldPos.y * 0.6);
            vec3 sectorGrad = mix(uFloorTint, uCeilTint, smoothstep(0.08, 0.92, hNorm));
            diffuseColor.rgb = diffuseColor.rgb * floorAo * ceilAo * stain * (0.92 + sectorGrad * 0.45) + sectorGrad * 0.025;
          }
          `,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
          #include <emissivemap_fragment>
          if (uPulseStrength > 0.01) {
            float pulse = 0.82 + 0.25 * sin(uTime * 3.6 + vD64WorldPos.x * 0.35 + vD64WorldPos.z * 0.35);
            totalEmissiveRadiance *= pulse;
          }
          `,
        );
  };

  material.customProgramCacheKey = () =>
    `d64_world_v3_${isWall ? 'w' : 'f'}_${pulseStrength.toFixed(2)}`;
}

/**
 * Custom GLSL Enemy Billboard ShaderMaterial for Open-Source Freedoom Sprites:
 * - Native PNG alpha transparency (no chroma-key halos or color distortion)
 * - Real dynamic world light integration (uLightColor) sampled from nearby sector lights,
 *   torches & muzzle flashes so pixel sprites belong physically to the 3D environment!
 * - Subtle bottom-to-top ground-contact shading so boots sit grounded in floor shadow
 * - Unmistakable pre-attack windup warning pulse + fullbright firing/muzzle-flash glow
 * - Crisp hit-flash feedback and subtle walk bob
 */
export function createEnemyShaderMaterial(
  texture: THREE.Texture,
  fogColor: number,
  fogDensity: number,
  baseHeight: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: texture },
      uTime: { value: 0 },
      uHitFlash: { value: 0 },
      uWindup: { value: 0 },
      uAttackFlash: { value: 0 },
      uDissolve: { value: 0 },
      uWalkPhase: { value: 0 },
      uWalkAmp: { value: 0 },
      uAttackScale: { value: 1.0 },
      uBaseHeight: { value: baseHeight },
      uFrameWidthScale: { value: 1.0 },
      uFrameHeightScale: { value: 1.0 },
      uPhaseTint: { value: new THREE.Color(0xffffff) },
      uLightColor: { value: new THREE.Color(0x9a968c) },
      uFogColor: { value: new THREE.Color(fogColor) },
      uFogDensity: { value: fogDensity },
    },
    vertexShader: `
      uniform float uWalkPhase;
      uniform float uWalkAmp;
      uniform float uAttackScale;
      uniform float uBaseHeight;
      uniform float uFrameWidthScale;
      uniform float uFrameHeightScale;
      uniform float uDissolve;
      varying vec2 vUv;
      varying float vFogDepth;

      void main() {
        vUv = uv;
        vec3 pos = position;

        float bounce = abs(sin(uWalkPhase)) * 0.065 * uWalkAmp;
        float sway = sin(uWalkPhase) * 0.07 * uWalkAmp * uv.y;

        // Anchor bottom edge firmly to the floor (-0.5 * uBaseHeight) so shorter death/corpse
        // frames sit flat on the ground and melt downward into a puddle without ever floating.
        float meltFlatten = mix(1.0, 0.16, smoothstep(0.0, 1.0, uDissolve));
        float meltSpread = 1.0 + uDissolve * 0.28;
        float bottomY = -0.5 * uBaseHeight;
        float frameH = uBaseHeight * uFrameHeightScale * meltFlatten;

        pos.x = pos.x * uAttackScale * uFrameWidthScale * meltSpread + sway;
        pos.y = bottomY + uv.y * frameH * (1.0 + bounce) + bounce * 0.18;

        // Cylindrical billboard facing camera horizontally
        vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        mvCenter.xy += pos.xy;
        vFogDepth = -mvCenter.z;
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uHitFlash;
      uniform float uWindup;
      uniform float uAttackFlash;
      uniform float uDissolve;
      uniform vec3 uPhaseTint;
      uniform vec3 uLightColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec2 vUv;
      varying float vFogDepth;

      void main() {
        vec2 sampleUv = vUv;
        float meltGlow = 0.0;

        // Retro Doom pixel-column melt & hell-ichor liquefy when corpse dissolves
        if (uDissolve > 0.005) {
          float pxCol = floor(vUv.x * 36.0);
          float colRand = fract(sin(pxCol * 127.1 + 311.7) * 43758.5453);
          float drop = clamp(uDissolve * 1.48 - colRand * 0.42, 0.0, 1.0);
          sampleUv.y = vUv.y + drop * 1.08;
          if (sampleUv.y > 1.0) {
            discard;
          }
          vec2 cell = floor(vUv * vec2(32.0, 24.0));
          float cellNoise = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
          if (uDissolve > 0.55 && cellNoise < (uDissolve - 0.55) / 0.45) {
            discard;
          }
          meltGlow = smoothstep(0.62, 1.0, sampleUv.y) * smoothstep(0.0, 0.25, uDissolve);
        }

        vec4 tex = texture2D(uMap, sampleUv);
        if (tex.a < 0.45) {
          discard;
        }
        vec3 col = tex.rgb;

        // Ground-contact AO & top overhead lamp falloff + real local world light color!
        float vertShade = mix(0.76, 1.08, smoothstep(0.0, 0.72, vUv.y));
        // Classic Doom distance depth-dimming so monsters recede naturally into shadowed corridors
        float distDim = mix(1.06, 0.62, clamp((vFogDepth - 4.0) / 36.0, 0.0, 1.0));
        vec3 worldLit = clamp(uLightColor, vec3(0.46), vec3(1.55));
        col = col * worldLit * vertShade * distDim * uPhaseTint;

        if (uDissolve > 0.005) {
          col = mix(col, vec3(0.42, 0.05, 0.06), uDissolve * 0.65);
          col += vec3(1.0, 0.24, 0.08) * meltGlow * 0.9;
        }

        // Clear visual telegraph during pre-attack aim/windup
        if (uWindup > 0.01) {
          float pulse = 0.6 + 0.4 * sin(uTime * 28.0);
          col += vec3(1.0, 0.52, 0.14) * uWindup * pulse * 0.65;
        }

        // Fullbright Doom muzzle-flash glow when actively firing/attacking!
        if (uAttackFlash > 0.01) {
          col = col * (1.0 + uAttackFlash * 0.48) + vec3(1.0, 0.78, 0.35) * uAttackFlash * 0.32;
        }

        if (uHitFlash > 0.01) {
          col = mix(col, vec3(1.0, 0.88, 0.85) * 1.42, clamp(uHitFlash, 0.0, 1.0));
        }

        // Exponential distance fog matched identically to Three.js FogExp2
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
        fogFactor = clamp(fogFactor, 0.0, 0.82) * (1.0 - uAttackFlash * 0.65);
        col = mix(col, uFogColor, fogFactor);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: false,
    toneMapped: true,
    depthTest: true,
    depthWrite: true,
    side: THREE.DoubleSide,
  });
}

/**
 * Custom GLSL Sprite Shader for Open-Source Freedoom Pixel-Art Weapons
 * (First-person viewmodel, authentic muzzle-flash overlays & floor pickups).
 * Uses native PNG alpha transparency (no chroma-key distortion) and crisp
 * nearest-neighbor pixel rendering with dynamic firing illumination.
 */
export function createWeaponSpriteShaderMaterial(
  texture: THREE.Texture,
  options: { billboard?: boolean; rimColor?: number; isFlash?: boolean } = {},
): THREE.ShaderMaterial {
  const isBillboard = options.billboard ?? false;
  const isFlash = options.isFlash ?? false;
  const rimColor = new THREE.Color(options.rimColor ?? 0xa855f7);

  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: texture },
      uMuzzleGlow: { value: 0 },
      uMuzzleColor: { value: new THREE.Color(0xffaa44) },
      uRimColor: { value: rimColor },
      uRimStrength: { value: isBillboard ? 0.28 : 0.06 },
      uIsFlash: { value: isFlash ? 1.0 : 0.0 },
      uTime: { value: 0 },
    },
    vertexShader: isBillboard
      ? `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          mvCenter.xy += position.xy;
          gl_Position = projectionMatrix * mvCenter;
        }
      `
      : `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uMuzzleGlow;
      uniform vec3 uMuzzleColor;
      uniform vec3 uRimColor;
      uniform float uRimStrength;
      uniform float uIsFlash;
      uniform float uTime;
      varying vec2 vUv;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.45) {
          discard;
        }

        vec3 col = tex.rgb;
        if (uIsFlash > 0.5) {
          // Full-bright Doom weapon muzzle-flash sprite
          col *= 1.45;
        } else {
          // Crisp readability + dynamic rarity rim glow & subtle metallic sheen sweep on floor pickups
          float rimPulse = 0.85 + 0.25 * sin(uTime * 4.2);
          float sheen = smoothstep(0.92, 1.0, sin((vUv.x * 3.4 - vUv.y * 1.2) - uTime * 2.8));
          col = col * 1.22 + uRimColor * uRimStrength * rimPulse * (0.28 + 0.72 * vUv.y);
          if (uRimStrength > 0.15) {
            col += (vec3(1.0) * 0.45 + uRimColor * 0.55) * sheen * 0.48;
          }
          if (uMuzzleGlow > 0.01) {
            float barrelMask = smoothstep(0.15, 0.88, vUv.y);
            col += uMuzzleColor * uMuzzleGlow * (0.24 + 0.62 * barrelMask);
          }
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: false,
    toneMapped: true,
    depthTest: isBillboard,
    depthWrite: isBillboard,
    side: THREE.DoubleSide,
  });
}

/**
 * Full-screen GLSL Retro Combat Post-Processing Pass:
 * Properly applies ACES Filmic Tone Mapping + sRGB output encoding so the scene
 * stays bright, sharp, and vivid while adding chromatic aberration on hits/shots,
 * dash speed streaks, and frenzy rim glow!
 */
export interface PostProcessPipeline {
  target: THREE.WebGLRenderTarget;
  scene: THREE.Scene;
  camera: THREE.OrthographicCamera;
  material: THREE.ShaderMaterial;
  resize: (width: number, height: number) => void;
  render: (
    renderer: THREE.WebGLRenderer,
    uniforms: {
      time: number;
      chroma: number;
      dash: number;
      damage: number;
      frenzy: number;
    },
  ) => void;
  dispose: () => void;
}

export function createPostProcessPipeline(
  width: number,
  height: number,
): PostProcessPipeline {
  const target = new THREE.WebGLRenderTarget(
    Math.max(1, width),
    Math.max(1, height),
    {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
    },
  );

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadGeo = new THREE.PlaneGeometry(2, 2);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: target.texture },
      uTime: { value: 0 },
      uChroma: { value: 0 },
      uDash: { value: 0 },
      uDamage: { value: 0 },
      uFrenzy: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float uTime;
      uniform float uChroma;
      uniform float uDash;
      uniform float uDamage;
      uniform float uFrenzy;
      varying vec2 vUv;

      void main() {
        vec2 centered = vUv - 0.5;
        float dist = length(centered);

        // Crisp dynamic radial chromatic aberration on heavy shots, dash & hits
        float caStrength = (0.0008 + uChroma * 0.009 + uDash * 0.008 + uDamage * 0.01) * dist;
        vec2 dir = dist > 0.0001 ? centered / dist : vec2(0.0);

        float r = texture2D(tDiffuse, vUv + dir * caStrength).r;
        float g = texture2D(tDiffuse, vUv).g;
        float b = texture2D(tDiffuse, vUv - dir * caStrength).b;
        vec3 col = vec3(r, g, b);

        // Subtle kinetic dash radial speed streaks (warm steel-amber burst)
        if (uDash > 0.01) {
          float angle = atan(centered.y, centered.x);
          float streak = pow(max(0.0, sin(angle * 24.0 + uTime * 32.0)), 6.0);
          float edgeMask = smoothstep(0.38, 0.76, dist);
          col += vec3(0.85, 0.52, 0.24) * (0.14 + streak * 0.28) * edgeMask * uDash;
        }

        // Subtle frenzy crimson rim glow
        if (uFrenzy > 0.01) {
          float edgeMask = smoothstep(0.48, 0.8, dist);
          col += vec3(0.65, 0.08, 0.16) * edgeMask * uFrenzy * 0.18;
        }

        // Gentle atmospheric vignette that never darkens the center playfield
        float vignette = smoothstep(0.96, 0.34, dist);
        col *= mix(0.84, 1.0, vignette);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    toneMapped: true,
    depthTest: false,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(quadGeo, material);
  scene.add(mesh);

  return {
    target,
    scene,
    camera,
    material,
    resize(w: number, h: number) {
      target.setSize(Math.max(1, w), Math.max(1, h));
    },
    render(renderer, u) {
      material.uniforms.uTime.value = u.time;
      material.uniforms.uChroma.value = u.chroma;
      material.uniforms.uDash.value = u.dash;
      material.uniforms.uDamage.value = u.damage;
      material.uniforms.uFrenzy.value = u.frenzy;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    },
    dispose() {
      target.dispose();
      quadGeo.dispose();
      material.dispose();
    },
  };
}
