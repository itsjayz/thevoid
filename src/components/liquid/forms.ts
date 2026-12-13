import type { Form } from '../../store/playerStore';

/** Everything that shapes the body. Lengths are in world units: the screen is 2 high. */
export type Shape = {
  halfWidth: number;
  halfHeight: number;
  depth: number;
  corner: number;
  /** How much fuller the middle is than the edges. */
  bulge: number;
  /** Resting height above the centre of the screen. */
  lift: number;
  /** Moulded details, 0 to 1: wheel and screen, cassette window and keys, glass pane. */
  ipod: number;
  walkman: number;
  phone: number;
};

/** From smallest to largest. A form's index is its place on the size axis. */
export const FORMS: Form[] = ['card', 'ipod', 'walkman', 'phone'];
export const FORM_LABELS: Record<Form, string> = { card: 'Card', ipod: 'iPod', walkman: 'Walkman', phone: 'Phone' };

const SHAPES: Record<Form, Shape> = {
  card: { halfWidth: 0.56, halfHeight: 0.386, depth: 0.106, corner: 0.151, bulge: 0.26, lift: 0, ipod: 0, walkman: 0, phone: 0 },
  ipod: { halfWidth: 0.37, halfHeight: 0.6, depth: 0.085, corner: 0.09, bulge: 0.12, lift: 0.04, ipod: 1, walkman: 0, phone: 0 },
  walkman: { halfWidth: 0.66, halfHeight: 0.54, depth: 0.15, corner: 0.07, bulge: 0.06, lift: 0.02, ipod: 0, walkman: 1, phone: 0 },
  phone: { halfWidth: 0.385, halfHeight: 0.76, depth: 0.045, corner: 0.095, bulge: 0.05, lift: 0.07, ipod: 0, walkman: 0, phone: 1 },
};
const LENGTHS = ['halfWidth', 'halfHeight', 'depth', 'corner'] as const;

/** Within this distance of a form's index the player only grows or shrinks. */
export const PLATEAU = 0.3;
/** Past this distance the next form takes over. Above 0.5, so it cannot flicker. */
export const SWITCH = 0.55;
export const MIN_SIZE = -PLATEAU;
export const MAX_SIZE = FORMS.length - 1 + PLATEAU;
const GROWTH = 0.35;

function scaled(index: number, size: number, aspect: number): Shape {
  const shape = { ...SHAPES[FORMS[index]] };
  // Narrow screens shrink each form to fit, with a little room left to grow.
  const scale = Math.min(1, (aspect * 0.82) / shape.halfWidth) * (1 + GROWTH * (size - index));
  for (const key of LENGTHS) shape[key] *= scale;
  return shape;
}

/** The shape at any point on the size axis: whole numbers are the pure forms. */
export function shapeAt(size: number, aspect: number): Shape {
  const index = Math.min(FORMS.length - 2, Math.max(0, Math.floor(size)));
  const shape = scaled(index, size, aspect);
  const next = scaled(index + 1, size, aspect);
  const t = Math.min(1, Math.max(0, (size - index - PLATEAU) / (1 - 2 * PLATEAU)));
  const blend = t * t * (3 - 2 * t);
  for (const key of Object.keys(shape) as (keyof Shape)[]) shape[key] += (next[key] - shape[key]) * blend;
  return shape;
}
