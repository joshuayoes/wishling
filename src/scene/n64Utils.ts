import * as THREE from 'three';

/**
 * Deterministic PRNG (Mulberry32) so procedural N64 textures and facet tinting
 * are stable across mounts and platforms (Web + iOS/Android).
 */
export function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex: number): [number, number, number] {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

/**
 * Converts a BufferGeometry to non-indexed flat facets and assigns per-triangle
 * vertex colors with subtle tonal variation for that unmistakable faceted N64 look.
 */
export function createFacetedGeometry(
  source: THREE.BufferGeometry,
  baseHex: number,
  options?: {
    variance?: number;
    seed?: number;
    topTintHex?: number;
    bottomTintHex?: number;
    displace?: number;
  }
): THREE.BufferGeometry {
  const variance = options?.variance ?? 0.08;
  const seed = options?.seed ?? 1337;
  const rand = createSeededRandom(seed);

  // Optional subtle organic vertex jitter BEFORE splitting faces so shared vertices stay welded
  if (options?.displace && options.displace > 0) {
    const pos = source.attributes.position;
    const seen = new Map<string, [number, number, number]>();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const key = `${Math.round(x * 1000)},${Math.round(y * 1000)},${Math.round(z * 1000)}`;
      let offset = seen.get(key);
      if (!offset) {
        const d = options.displace;
        offset = [(rand() - 0.5) * 2 * d, (rand() - 0.5) * 2 * d, (rand() - 0.5) * 2 * d];
        seen.set(key, offset);
      }
      pos.setXYZ(i, x + offset[0], y + offset[1], z + offset[2]);
    }
    pos.needsUpdate = true;
  }

  const geom = source.index ? source.toNonIndexed() : source.clone();
  if (source !== geom) {
    source.dispose();
  }
  geom.computeVertexNormals();
  geom.computeBoundingBox();

  const pos = geom.attributes.position;
  const count = pos.count;
  const colors = new Float32Array(count * 3);

  const baseColor = new THREE.Color(baseHex);
  const topColor = options?.topTintHex !== undefined ? new THREE.Color(options.topTintHex) : null;
  const bottomColor =
    options?.bottomTintHex !== undefined ? new THREE.Color(options.bottomTintHex) : null;
  const minY = geom.boundingBox?.min.y ?? -1;
  const maxY = geom.boundingBox?.max.y ?? 1;
  const spanY = Math.max(0.0001, maxY - minY);

  const triColor = new THREE.Color();

  for (let i = 0; i < count; i += 3) {
    const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const ny = Math.max(0, Math.min(1, (cy - minY) / spanY));

    triColor.copy(baseColor);
    if (bottomColor && topColor) {
      triColor.copy(bottomColor).lerp(topColor, ny);
    } else if (topColor) {
      triColor.lerp(topColor, ny * 0.65);
    } else if (bottomColor) {
      triColor.lerp(bottomColor, (1 - ny) * 0.65);
    }

    const jitter = (rand() - 0.5) * 2 * variance;
    triColor.offsetHSL(jitter * 0.12, jitter * 0.25, jitter);

    for (let v = 0; v < 3 && i + v < count; v++) {
      const idx = (i + v) * 3;
      colors[idx] = triColor.r;
      colors[idx + 1] = triColor.g;
      colors[idx + 2] = triColor.b;
    }
  }

  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geom;
}

/**
 * Helper to create a pure-JS DataTexture (no DOM canvas needed — works identically on
 * Web, iOS, and Android via expo-gl) with classic N64 low-res texel feel.
 */
function buildDataTexture(
  width: number,
  height: number,
  pixelFn: (x: number, y: number, rand: () => number) => [number, number, number, number],
  options?: {
    seed?: number;
    repeatX?: number;
    repeatY?: number;
    nearest?: boolean;
  }
): THREE.DataTexture {
  const data = new Uint8Array(width * height * 4);
  const rand = createSeededRandom(options?.seed ?? 42);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = pixelFn(x, y, rand);
      const i = (y * width + x) * 4;
      data[i] = clampByte(r);
      data[i + 1] = clampByte(g);
      data[i + 2] = clampByte(b);
      data[i + 3] = clampByte(a);
    }
  }

  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = options?.nearest ? THREE.NearestFilter : THREE.LinearFilter;
  tex.minFilter = options?.nearest ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = !options?.nearest;
  if (options?.repeatX !== undefined || options?.repeatY !== undefined) {
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Sunlit warm checkered grass lawn texture matching the cozy N64 yard look.
 */
export function createGrassTexture(): THREE.DataTexture {
  const cLight = hexToRgb(0x95bc49);
  const cDark = hexToRgb(0x7fa93d);
  const cWarm = hexToRgb(0xa4c654);

  return buildDataTexture(
    64,
    64,
    (x, y, rand) => {
      const tileX = Math.floor(x / 8);
      const tileY = Math.floor(y / 8);
      const checker = (tileX + tileY) % 2 === 0;
      const base = checker ? cLight : cDark;

      // Subtle mottled warmth + fine grass blade stipple
      const wave = Math.sin(x * 0.25) * Math.cos(y * 0.25) * 0.5 + 0.5;
      const noise = (rand() - 0.5) * 14;
      const mixWarm = checker ? wave * 0.22 : wave * 0.08;

      const r = base[0] * (1 - mixWarm) + cWarm[0] * mixWarm + noise;
      const g = base[1] * (1 - mixWarm) + cWarm[1] * mixWarm + noise;
      const b = base[2] * (1 - mixWarm) + cWarm[2] * mixWarm + noise * 0.6;
      return [r, g, b, 255];
    },
    { seed: 101, repeatX: 3.5, repeatY: 4, nearest: true }
  );
}

/**
 * Iconic checkered terracotta roof shingle texture from the reference cottage.
 */
export function createRoofTileTexture(): THREE.DataTexture {
  const cA = hexToRgb(0xc66953);
  const cB = hexToRgb(0xab5342);
  const cC = hexToRgb(0xd47961);
  const cSeam = hexToRgb(0x964536);

  return buildDataTexture(
    64,
    64,
    (x, y, rand) => {
      const row = Math.floor(y / 16);
      const col = Math.floor(x / 16);
      const lx = x % 16;
      const ly = y % 16;

      if (ly === 0) {
        return [cSeam[0], cSeam[1], cSeam[2], 255];
      }

      const pattern = (row + col) % 3;
      const base = pattern === 0 ? cA : pattern === 1 ? cB : cC;
      const bevel = ly === 15 ? -7 : ly === 1 ? 7 : lx === 0 ? -5 : 0;
      const grain = (rand() - 0.5) * 6;
      return [base[0] + bevel + grain, base[1] + bevel + grain, base[2] + bevel + grain, 255];
    },
    { seed: 202, repeatX: 1.5, repeatY: 1.25, nearest: true }
  );
}

/**
 * Horizontal yellow clapboard wood siding texture for the cozy cottage.
 */
export function createSidingTexture(): THREE.DataTexture {
  const cMain = hexToRgb(0xf1cf66);
  const cTop = hexToRgb(0xf8dc7d);
  const cShadow = hexToRgb(0xcda43c);

  return buildDataTexture(
    32,
    64,
    (_x, y, rand) => {
      const ly = y % 8;
      const noise = (rand() - 0.5) * 7;
      if (ly === 0) {
        return [cShadow[0] + noise, cShadow[1] + noise, cShadow[2] + noise, 255];
      }
      if (ly === 1) {
        return [cTop[0] + noise, cTop[1] + noise, cTop[2] + noise, 255];
      }
      const grad = (ly / 8) * -8;
      return [cMain[0] + grad + noise, cMain[1] + grad + noise, cMain[2] + grad + noise, 255];
    },
    { seed: 303, repeatX: 3, repeatY: 2, nearest: true }
  );
}

/**
 * Warm cedar wood plank texture for porch deck, fence, and raised garden bed.
 */
export function createWoodPlankTexture(baseHex = 0xc98b4e): THREE.DataTexture {
  const [br, bg, bb] = hexToRgb(baseHex);

  return buildDataTexture(
    64,
    32,
    (x, y, rand) => {
      const ly = y % 8;
      if (ly === 0) {
        return [br * 0.68, bg * 0.65, bb * 0.62, 255];
      }
      const plankIdx = Math.floor(y / 8);
      const plankShift = ((plankIdx * 17) % 13) - 6;
      const streak = Math.sin(x * 0.35 + plankIdx * 2.1) * 6;
      const grain = (rand() - 0.5) * 8;
      return [br + plankShift + streak + grain, bg + plankShift + streak + grain, bb + plankShift * 0.8 + grain, 255];
    },
    { seed: 404, repeatX: 2, repeatY: 2, nearest: true }
  );
}

/**
 * Red-and-white gingham checkered cushion texture for the porch bench.
 */
export function createGinghamTexture(): THREE.DataTexture {
  const cWhite = hexToRgb(0xfbf2e4);
  const cPink = hexToRgb(0xe28a79);
  const cRed = hexToRgb(0xc64e3e);

  return buildDataTexture(
    32,
    32,
    (x, y, rand) => {
      const gx = Math.floor(x / 4) % 2;
      const gy = Math.floor(y / 4) % 2;
      const base = gx === 0 && gy === 0 ? cWhite : gx === 1 && gy === 1 ? cRed : cPink;
      const n = (rand() - 0.5) * 6;
      return [base[0] + n, base[1] + n, base[2] + n, 255];
    },
    { seed: 505, repeatX: 1.5, repeatY: 1.5, nearest: true }
  );
}

/**
 * Flagstone sidewalk paver texture outside the front picket fence.
 */
export function createSidewalkTexture(): THREE.DataTexture {
  const cStoneA = hexToRgb(0xc3b5b9);
  const cStoneB = hexToRgb(0xb4a4aa);
  const cStoneC = hexToRgb(0xcbc0c3);
  const cGap = hexToRgb(0x887c82);

  return buildDataTexture(
    64,
    64,
    (x, y, rand) => {
      const row = Math.floor(y / 16);
      const offsetX = (row % 2) * 16;
      const sx = (x + offsetX) % 32;
      const sy = y % 16;

      if (sx <= 1 || sy <= 1) {
        return [cGap[0], cGap[1], cGap[2], 255];
      }

      const col = Math.floor((x + offsetX) / 32);
      const pick = (row * 3 + col) % 3;
      const base = pick === 0 ? cStoneA : pick === 1 ? cStoneB : cStoneC;
      const n = (rand() - 0.5) * 10;
      return [base[0] + n, base[1] + n, base[2] + n, 255];
    },
    { seed: 606, repeatX: 3, repeatY: 1, nearest: true }
  );
}

/**
 * Classic striped red-and-cream beach ball texture.
 */
export function createBeachBallTexture(): THREE.DataTexture {
  const cRed = hexToRgb(0xc7473c);
  const cCream = hexToRgb(0xf7ead1);

  return buildDataTexture(
    64,
    32,
    (x, y) => {
      const pole = y < 4 || y > 27;
      if (pole) {
        return [cCream[0], cCream[1], cCream[2], 255];
      }
      const stripe = Math.floor((x / 64) * 6) % 2;
      const base = stripe === 0 ? cRed : cCream;
      return [base[0], base[1], base[2], 255];
    },
    { seed: 707, repeatX: 1, repeatY: 1, nearest: true }
  );
}

/**
 * Woven straw doormat texture.
 */
export function createDoormatTexture(): THREE.DataTexture {
  const cA = hexToRgb(0xdca959);
  const cB = hexToRgb(0xb9853b);

  return buildDataTexture(
    32,
    32,
    (x, y, rand) => {
      const border = x < 3 || x > 28 || y < 3 || y > 28;
      const weave = (Math.floor(x / 4) + Math.floor(y / 4)) % 2 === 0;
      const base = border ? cB : weave ? cA : cB;
      const n = (rand() - 0.5) * 10;
      return [base[0] + n, base[1] + n, base[2] + n, 255];
    },
    { seed: 808, repeatX: 1, repeatY: 1, nearest: true }
  );
}
