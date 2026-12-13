import { Controller } from '@react-spring/three';
import { usePlayerStore } from '../../store/playerStore';
import { FORMS, MAX_SIZE, MIN_SIZE, PLATEAU, SWITCH, shapeAt, type Shape } from '../liquid/forms';

export type Point = { x: number; y: number };

// Below critical friction, so the liquid overshoots and settles. Width and height
// differ slightly: one gives way before the other, as a soft body would.
const WIDTH = { tension: 120, friction: 13 };
const HEIGHT = { tension: 95, friction: 12.5 };
const DETAIL = { tension: 110, friction: 22, clamp: true };
const MOVE = { tension: 190, friction: 21 };
const CONFIG: Record<string, object> = { halfWidth: WIDTH, halfHeight: HEIGHT, depth: HEIGHT, x: MOVE, y: MOVE };

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const centre = (points: Point[]): Point => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
});
const span = (points: Point[]) => Math.max(0.05, Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y));

/**
 * Size, form and position of the finished player. Every input ends up in one
 * `size` value (see forms.ts); React Spring carries the liquid there. Points are
 * in world units, in the plane of the player.
 */
export class ManipulationController {
  /** The live shape, read every frame by the shader and by the resize handle. */
  shape: Shape = shapeAt(0, 2);
  x = 0;
  y = 0;
  /** How stirred up the liquid is, 0 to 1. */
  agitation = 0;
  /** How far the edges trail behind while the body is moved. */
  lagX = 0;
  lagY = 0;
  /** True while a pointer holds the player. */
  active = false;

  private aspect = 2;
  private pause = 0;
  private size = 0;
  private place: Point = { x: 0, y: 0 };
  private springs = new Controller<Shape & Point>({ ...this.shape, x: 0, y: 0 });
  private grip = { points: 0, centre: { x: 0, y: 0 }, span: 1, size: 0, place: { x: 0, y: 0 } };

  resize(aspect: number) {
    this.aspect = aspect;
    this.moveTo(this.place.x, this.place.y);
    this.follow(true);
  }

  /** Call again whenever a finger is added or lifted. */
  hold(points: Point[]) {
    this.active = points.length > 0;
    if (!this.active) {
      this.settle();
      return;
    }
    this.grip = {
      points: points.length,
      centre: centre(points),
      span: points.length > 1 ? span(points) : 1,
      size: this.size,
      place: { ...this.place },
    };
  }

  /** One finger moves the player. Two also change its size, and so its form. */
  drag(points: Point[]) {
    const { grip } = this;
    if (points.length !== grip.points) return;
    const now = centre(points);
    this.moveTo(grip.place.x + now.x - grip.centre.x, grip.place.y + now.y - grip.centre.y);
    if (points.length > 1) this.setSize(grip.size + Math.log2(span(points) / grip.span) * 1.8);
    this.follow();
  }

  /** Dragging the corner handle: distance from the player's centre sets the size. */
  stretchFrom(point: Point) {
    this.active = true;
    this.grip = { ...this.grip, points: 0, span: this.reach(point), size: this.size };
  }

  stretchTo(point: Point) {
    this.setSize(this.grip.size + Math.log2(this.reach(point) / this.grip.span) * 2.4);
    this.follow();
  }

  /** Grow or shrink by a small amount, for keys. */
  grow(amount: number) {
    this.setSize(this.size + amount);
    this.settle();
  }

  /** Continuous scrolling may rest between two forms, so settle after a pause. */
  scroll(amount: number) {
    this.setSize(this.size + amount);
    this.follow();
    window.clearTimeout(this.pause);
    this.pause = window.setTimeout(() => {
      if (!this.active) this.settle();
    }, 180);
  }

  goTo(index: number) {
    window.clearTimeout(this.pause);
    this.size = clamp(index, 0, FORMS.length - 1);
    usePlayerStore.getState().setForm(FORMS[this.size]);
    this.follow();
    this.reportMoved();
  }

  reset(immediate = false) {
    this.active = false;
    this.place = { x: 0, y: 0 };
    this.goTo(0);
    if (immediate) {
      this.follow(true);
      this.agitation = 0;
    }
  }

  contains({ x, y }: Point) {
    const { halfWidth, halfHeight } = this.shape;
    return Math.abs(x - this.x) < halfWidth + 0.04 && Math.abs(y - this.y) < halfHeight + 0.04;
  }

  /** Called once per rendered frame. */
  step(delta: number) {
    const { x, y: rest, ...shape } = this.springs.get();
    const y = rest + shape.lift;
    if (delta > 0) {
      const morph =
        (Math.abs(shape.halfWidth - this.shape.halfWidth) + Math.abs(shape.halfHeight - this.shape.halfHeight)) / delta;
      const vx = (x - this.x) / delta;
      const vy = (y - this.y) / delta;
      const stir = Math.min(1, morph * 0.8 + Math.hypot(vx, vy) * 0.06);
      // Stirred quickly, calmed slowly.
      this.agitation += (stir - this.agitation) * (1 - Math.exp(-delta * (stir > this.agitation ? 14 : 3.2)));
      const ease = 1 - Math.exp(-delta * 10);
      this.lagX += (clamp(vx * 0.03, -0.07, 0.07) - this.lagX) * ease;
      this.lagY += (clamp(vy * 0.03, -0.07, 0.07) - this.lagY) * ease;
    }
    this.shape = shape;
    this.x = x;
    this.y = y;
  }

  private reach(point: Point) {
    return Math.max(0.08, Math.hypot(point.x - this.x, point.y - this.y));
  }

  private setSize(size: number) {
    this.size = clamp(size, MIN_SIZE, MAX_SIZE);
    const { form, setForm } = usePlayerStore.getState();
    const index = FORMS.indexOf(form);
    if (Math.abs(this.size - index) > SWITCH) setForm(FORMS[clamp(Math.round(this.size), 0, FORMS.length - 1)]);
  }

  private moveTo(x: number, y: number) {
    // The centre always stays on screen, so the player cannot get lost.
    const side = Math.max(0, this.aspect - 0.15);
    this.place = { x: clamp(x, -side, side), y: clamp(y, -0.7, 0.8) };
  }

  /** On release: rest in the nearest form, at the closest size it allows. */
  private settle() {
    this.active = false;
    const index = FORMS.indexOf(usePlayerStore.getState().form);
    this.size = clamp(this.size, index - PLATEAU, index + PLATEAU);
    this.follow();
    this.reportMoved();
  }

  private reportMoved() {
    usePlayerStore.getState().setMoved(this.size !== 0 || this.place.x !== 0 || this.place.y !== 0);
  }

  private follow(immediate = false) {
    void this.springs.start({
      ...shapeAt(this.size, this.aspect),
      ...this.place,
      immediate: immediate || window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      config: (key: string) => CONFIG[key] ?? DETAIL,
    });
  }
}
