const SIZE = 48;
const COLOURS = 5;

const toLinear = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);

type Colour = [number, number, number];

const chroma = (c: Colour) => Math.max(...c) - Math.min(...c);

/** Position on the colour wheel, 0 to 1. */
function hue([r, g, b]: Colour) {
  const most = Math.max(r, g, b);
  const range = most - Math.min(r, g, b) || 1;
  const sector = most === r ? (g - b) / range : most === g ? 2 + (b - r) / range : 4 + (r - g) / range;
  return (sector / 6 + 1) % 1;
}

/**
 * For covers with four or more clearly different hues, whose average would be
 * mud: the hues themselves, in colour wheel order so that neighbours blend
 * cleanly, then the cover's light tone. Null for all other covers.
 */
function rainbow(pixels: Colour[]): Colour[] | null {
  const BINS = 12;
  const bins = Array.from({ length: BINS }, () => [0, 0, 0, 0, 0]);
  let total = 0;
  for (const c of pixels) {
    if (chroma(c) < 0.2) continue;
    const weight = chroma(c);
    const bin = bins[Math.round(hue(c) * BINS) % BINS];
    // The most vivid pixels set the colour; its area sets how much it counts.
    const say = weight ** 3;
    for (let k = 0; k < 3; k++) bin[k] += c[k] * say;
    bin[4] += say;
    bin[3] += weight;
    total += weight;
  }
  const picked: number[] = [];
  const bySize = bins.map((_, i) => i).sort((a, b) => bins[b][3] - bins[a][3]);
  for (const i of bySize) {
    const apart = picked.every((j) => Math.min(Math.abs(i - j), BINS - Math.abs(i - j)) > 1);
    // Orange to yellow turns brown and olive on the black theme.
    if (i >= 1 && i <= 3) continue;
    if (apart && bins[i][3] > total * 0.015 && picked.length < 4) picked.push(i);
  }
  if (picked.length < 4) return null;

  // Cut the wheel at its widest gap, so the two colours furthest apart never meet.
  picked.sort((a, b) => a - b);
  const gap = (n: number) => (picked[n] - picked[(n + 3) % 4] + BINS) % BINS;
  const first = [0, 1, 2, 3].reduce((best, n) => (gap(n) > gap(best) ? n : best), 0);
  const hues = [0, 1, 2, 3].map((n) => {
    const [r, g, b, , say] = bins[picked[(first + n) % 4]];
    return [r / say, g / say, b / say] as Colour;
  });
  const lightest = [...pixels].sort((a, b) => Math.min(...b) - Math.min(...a))[Math.floor(pixels.length * 0.1)];
  return [...hues, lightest];
}

/**
 * The main colours of an album cover in linear RGB, usually from dark to light. Vivid
 * areas count for more, so a mostly white or grey cover still gives its colour.
 */
export async function readPalette(src: string): Promise<Colour[]> {
  const image = new Image();
  image.src = src;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('No 2D canvas');
  context.drawImage(image, 0, 0, SIZE, SIZE);
  const { data } = context.getImageData(0, 0, SIZE, SIZE);

  const pixels: { colour: Colour; weight: number }[] = [];
  for (let i = 0; i < data.length; i += 4) {
    const colour: Colour = [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255];
    pixels.push({ colour, weight: 0.06 + chroma(colour) });
  }

  const hues = rainbow(pixels.map(({ colour }) => colour));
  if (hues) return hues.map((c) => c.map(toLinear) as Colour);

  // k-means, started from evenly spaced brightness levels so it is repeatable.
  const light = (c: Colour) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
  const sorted = [...pixels].sort((a, b) => light(a.colour) - light(b.colour));
  let centres = Array.from({ length: COLOURS }, (_, i) => sorted[Math.floor(((i + 0.5) / COLOURS) * sorted.length)].colour);
  for (let round = 0; round < 12; round++) {
    const sums = centres.map(() => [0, 0, 0, 0]);
    for (const { colour, weight } of pixels) {
      let best = 0;
      let nearest = Infinity;
      centres.forEach((c, i) => {
        const distance = (c[0] - colour[0]) ** 2 + (c[1] - colour[1]) ** 2 + (c[2] - colour[2]) ** 2;
        if (distance < nearest) [best, nearest] = [i, distance];
      });
      for (let k = 0; k < 3; k++) sums[best][k] += colour[k] * weight;
      sums[best][3] += weight;
    }
    centres = centres.map((c, i) => (sums[i][3] ? (sums[i].slice(0, 3).map((v) => v / sums[i][3]) as Colour) : c));
  }

  return centres
    .sort((a, b) => light(a) - light(b))
    .map((c) => {
      // Averaging dulls colours; give some of the saturation back.
      // A black and white cover stays black and white: no tint from JPEG noise.
      const grey = light(c);
      const vivid = chroma(c) < 0.06 ? 0 : 1.45;
      return c.map((v) => toLinear(Math.min(1, Math.max(0, grey + (v - grey) * vivid)))) as Colour;
    });
}
