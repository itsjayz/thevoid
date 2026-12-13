import { ClampToEdgeWrapping, Data3DTexture, DataTexture, DataUtils, HalfFloatType, LinearFilter, RedFormat, RepeatWrapping, RGBAFormat } from 'three';

const CELLS = 8;
const STEPS = 16;
const SIZE = CELLS * STEPS;

/** Fixed seeds, so the splash looks the same on every visit. */
function seeded(state: number) {
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/**
 * Tiling 3D value noise, smooth enough to derive surface normals from. Reading it
 * from a texture is far cheaper than computing noise at every raymarching step.
 */
export function createNoiseTexture() {
  const random = seeded(20090);
  const lattice = Float32Array.from({ length: CELLS ** 3 }, random);
  const at = (x: number, y: number, z: number) =>
    lattice[(x % CELLS) + CELLS * ((y % CELLS) + CELLS * (z % CELLS))];
  const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;

  const data = new Uint16Array(SIZE ** 3);
  for (let k = 0, i = 0; k < SIZE; k++) {
    const z = Math.floor(k / STEPS);
    const w = ease((k % STEPS) / STEPS);
    for (let j = 0; j < SIZE; j++) {
      const y = Math.floor(j / STEPS);
      const v = ease((j % STEPS) / STEPS);
      for (let h = 0; h < SIZE; h++, i++) {
        const x = Math.floor(h / STEPS);
        const u = ease((h % STEPS) / STEPS);
        const plane = (d: number) =>
          mix(mix(at(x, y, d), at(x + 1, y, d), u), mix(at(x, y + 1, d), at(x + 1, y + 1, d), u), v);
        data[i] = DataUtils.toHalfFloat(mix(plane(z), plane(z + 1), w));
      }
    }
  }

  const texture = new Data3DTexture(data, SIZE, SIZE, SIZE);
  texture.format = RedFormat;
  texture.type = HalfFloatType;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}

const TURNS = 512;

/**
 * The torn edges of both sheets around a full turn: one row per sheet, holding
 * outer radius, hole radius and rim weight. Baked once, because working them out
 * in the shader at every raymarching step was the most expensive part of the burst.
 */
export function createOutlineTexture() {
  const data = new Uint16Array(TURNS * 2 * 4);
  for (let row = 0; row < 2; row++) {
    const random = seeded(row ? 7919 : 4241);
    // Smooth periodic curve, roughly -1 to 1, built from a range of frequencies.
    const curve = (from: number, to: number) => {
      const waves = Array.from({ length: to - from + 1 }, (_, i) => ({
        frequency: from + i,
        phase: random() * Math.PI * 2,
        size: 0.5 + random(),
      }));
      const total = Math.sqrt(waves.reduce((sum, w) => sum + w.size ** 2, 0)) * 1.3;
      return (a: number) => waves.reduce((sum, w) => sum + w.size * Math.sin(w.frequency * a + w.phase), 0) / total;
    };
    const lobes = curve(1, 4);
    const fingers = curve(3, 8);
    const frill = curve(9, 17);
    const hole = curve(1, 5);
    for (let i = 0; i < TURNS; i++) {
      const a = (i / TURNS) * Math.PI * 2;
      const finger = Math.max(0, fingers(a));
      const texel = (row * TURNS + i) * 4;
      data[texel] = DataUtils.toHalfFloat(0.84 + 0.2 * lobes(a) + 0.5 * finger ** 2 + 0.035 * frill(a));
      data[texel + 1] = DataUtils.toHalfFloat(1 + 0.45 * hole(a));
      data[texel + 2] = DataUtils.toHalfFloat(0.8 + 0.9 * finger);
      data[texel + 3] = DataUtils.toHalfFloat(1);
    }
  }
  const texture = new DataTexture(data, TURNS, 2, RGBAFormat, HalfFloatType);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}
