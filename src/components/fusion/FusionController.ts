import { Controller } from '@react-spring/three';
import gsap from 'gsap';
import { Vector3, type PerspectiveCamera } from 'three';
import { usePlayerStore, type Theme } from '../../store/playerStore';
import { shapeAt } from '../liquid/forms';

export type DropId = 'clear' | 'black';

export interface Drop {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
}

export const CAMERA_FOV = 30;
/** At this distance the screen spans y = -1 to 1 in the plane of the drops. */
export const CAMERA_DISTANCE = 1 / Math.tan((CAMERA_FOV * Math.PI) / 360);

/** Values animated by GSAP and read by the shader every frame. */
const initialScene = () => ({
  radiusScale: 1,
  /** How readily both liquids join. Nearly zero until they have to. */
  blend: 0.008,
  fill: 0,
  slosh: 0,
  /** 0: pigment follows each drop. 1: evenly mixed. */
  mixed: 0,
  swirl: 0,
  themeMix: 0,
  split: 0,
  /** How far the winning colour has flooded over the other half. */
  flood: 0,
  /** Deformation along the line between both drops. Negative: pressed flat. */
  strain: 0,
  tremble: 0,
  /** Thickness of the sheets the drops burst into. 0: no sheets. */
  sheet: 0,
  clearOuter: 0,
  clearHole: 0,
  blackOuter: 0,
  blackHole: 0,
  /** How far each sheet has been carried past the other. */
  drift: 0,
  tear: 0,
  twist: 0,
  /** Thickness of the elastic band between the two cores. */
  jet: 0,
  dispersion: 1,
  yaw: 0,
  pitch: 0,
  distance: 1,
});

/** Positions of both drops while the timeline, not the user, is moving them. */
const initialOrbit = () => ({ x: 0, y: 0, distance: 0, angle: 0, depth: 0 });

const HOME_Y = 0.64;
const HOME = { clearX: 0, clearY: HOME_Y, blackX: 0, blackY: -HOME_Y };

// React Spring settings. Friction slightly under critical: thick liquid that
// overshoots a little before it settles.
const LEAD = { tension: 90, friction: 14 };
const FOLLOW = { tension: 26, friction: 7.3 };
const CAMERA = { tension: 30, friction: 13 };

/**
 * Owns the opening interaction. React Spring moves the drops while the user
 * drags; once they touch, one GSAP timeline takes over. Never both at once.
 */
export class FusionController {
  readonly drops: Record<DropId, Drop> = {
    clear: { x: 0, y: HOME_Y, z: 0, vx: 0, vy: 0 },
    black: { x: 0, y: -HOME_Y, z: 0, vx: 0, vy: 0 },
  };
  scene = initialScene();
  camera: PerspectiveCamera | null = null;
  /** False when there is no canvas to animate. */
  animated = true;
  radius = 0.18;
  private cardHalfHeight = 0.386;
  /** Size of the burst, reduced on narrow screens. */
  spread: number = 1;
  /** How close the drops are: 0 at rest, 1 at the moment of contact. */
  closeness = 0;

  private springs = new Controller(HOME);
  private view = new Controller({ x: 0, y: 0 });
  private orbit = initialOrbit();
  private dragging: DropId | null = null;
  private target = { x: 0, y: 0 };
  private timeline: gsap.core.Timeline | null = null;
  private point = new Vector3();
  private time = 0;

  resize(aspect: number) {
    this.radius = Math.min(0.18, aspect * 0.36);
    this.spread = Math.min(1, 0.45 + aspect * 0.5);
    this.cardHalfHeight = shapeAt(0, aspect).halfHeight;
  }

  /** While dragging, the drops reach for each other, then resist up close. */
  get strain() {
    const c = this.closeness;
    if (usePlayerStore.getState().stage !== 'opening') return this.scene.strain;
    return 0.9 * c * c * (1 - c) - 0.2 * c ** 8;
  }

  get isDragging() {
    return this.dragging !== null;
  }

  /** Screen position (-1 to 1) to the plane of the drops and the player. */
  toPlane(x: number, y: number) {
    if (!this.camera) return { x: 0, y: 0 };
    const eye = this.camera.position;
    const ray = this.point.set(x, y, 0.5).unproject(this.camera).sub(eye);
    const t = -eye.z / ray.z;
    return { x: eye.x + ray.x * t, y: eye.y + ray.y * t };
  }

  /** Screen position (-1 to 1) of a drop, for its DOM hit area. */
  toScreen(id: DropId) {
    const { x, y, z } = this.drops[id];
    return this.project(x, y, z);
  }

  /** World to screen position (-1 to 1). The next call reuses the result. */
  project(x: number, y: number, z: number) {
    this.point.set(x, y, z);
    if (this.camera) this.point.project(this.camera);
    return this.point;
  }

  grab(id: DropId, x: number, y: number) {
    if (usePlayerStore.getState().stage !== 'opening') return;
    this.dragging = id;
    this.target = this.toPlane(x, y);
  }

  move(x: number, y: number) {
    this.target = this.toPlane(x, y);
  }

  release() {
    if (!this.dragging) return;
    this.dragging = null;
    this.springs.start({ ...HOME, config: FOLLOW });
  }

  lookAt(x: number, y: number) {
    if (!this.dragging) this.view.start({ x, y, config: CAMERA });
  }

  /** Called once per rendered frame, before the shader reads any value. */
  step(delta: number) {
    this.time += delta;
    if (usePlayerStore.getState().stage === 'opening') this.followSprings(delta);
    else if (this.timeline) this.applyOrbit();
    this.placeCamera();
  }

  private followSprings(delta: number) {
    const { clear, black } = this.drops;
    if (this.dragging) {
      const other: DropId = this.dragging === 'clear' ? 'black' : 'clear';
      const lead = this.drops[this.dragging];
      const homeY = other === 'clear' ? HOME_Y : -HOME_Y;
      // The other drop is drawn in, more strongly the closer they get.
      const pull = 0.08 + 0.5 * this.closeness ** 2;
      this.springs.start({
        [`${this.dragging}X`]: this.target.x,
        [`${this.dragging}Y`]: this.target.y,
        [`${other}X`]: lead.x * pull,
        [`${other}Y`]: homeY + (lead.y - homeY) * pull,
        config: (key: string) => (key.startsWith(this.dragging!) ? LEAD : FOLLOW),
      });
    }

    const now = this.springs.get();
    for (const id of ['clear', 'black'] as const) {
      const drop = this.drops[id];
      const x = now[`${id}X`];
      const y = now[`${id}Y`];
      if (delta > 0) {
        drop.vx += ((x - drop.x) / delta - drop.vx) * 0.35;
        drop.vy += ((y - drop.y) / delta - drop.vy) * 0.35;
      }
      drop.x = x;
      drop.y = y;
      drop.z = 0;
    }

    const gap = Math.hypot(clear.x - black.x, clear.y - black.y);
    const contact = this.radius * 2.5;
    this.closeness = gsap.utils.clamp(0, 1, 1 - (gap - contact) / (HOME_Y * 2 - contact));
    if (this.dragging && gap < contact) this.fuse(this.dragging);
  }

  private applyOrbit() {
    const { x, y, distance, angle, depth } = this.orbit;
    const dx = (Math.cos(angle) * distance) / 2;
    const dy = (Math.sin(angle) * distance) / 2;
    // The orbit is tilted, so the drops pass in front of and behind each other.
    const dz = dx * depth;
    Object.assign(this.drops.clear, { x: x + dx, y: y + dy, z: dz, vx: 0, vy: 0 });
    Object.assign(this.drops.black, { x: x - dx, y: y - dy, z: -dz, vx: 0, vy: 0 });
  }

  private placeCamera() {
    if (!this.camera) return;
    const { x, y } = this.view.get();
    const { yaw, pitch, distance, fill } = this.scene;
    const drift = 0.06 * fill;
    const a = yaw + x * 0.16 + Math.sin(this.time * 0.4) * drift;
    const b = pitch + y * 0.1 + Math.sin(this.time * 0.31 + 1) * drift * 0.5;
    const d = CAMERA_DISTANCE * distance;
    this.camera.position.set(Math.sin(a) * Math.cos(b) * d, Math.sin(b) * d, Math.cos(a) * Math.cos(b) * d);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld();
  }

  fuse(lead: DropId) {
    const store = usePlayerStore.getState();
    if (store.stage !== 'opening') return;
    const theme: Theme = lead === 'black' ? 'black' : 'white';
    this.dragging = null;
    this.springs.stop();
    store.beginFusion(theme);

    if (!this.animated) {
      store.setStage('formed');
      return;
    }

    const { clear, black } = this.drops;
    const start = Math.atan2(clear.y - black.y, clear.x - black.x);
    // End with the clear drop on top, after at least two thirds of a turn.
    let end = Math.PI / 2;
    while (end - start < Math.PI * 1.35) end += Math.PI * 2;

    const s = this.scene;
    const o = this.orbit;
    const r = this.radius;
    o.x = (clear.x + black.x) / 2;
    o.y = (clear.y + black.y) / 2;
    o.distance = Math.hypot(clear.x - black.x, clear.y - black.y);
    o.angle = start;
    s.strain = -0.2 * this.closeness ** 8;

    const finish = () => {
      this.timeline = null;
      usePlayerStore.getState().setStage('formed');
    };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // Plain transition: no orbit, burst or camera movement.
      this.timeline = gsap
        .timeline({ onComplete: finish })
        .to(s, { radiusScale: 0, themeMix: 1, mixed: 1, duration: 0.6, ease: 'power1.inOut' })
        .set(s, { yaw: -0.38, pitch: 0.2 })
        .to(s, { fill: 1, duration: 0.6, ease: 'power1.inOut' });
      return;
    }

    this.timeline = gsap
      .timeline({ onComplete: finish })
      // Pull: two opposing forces spiral in, smaller and faster.
      .to(o, { angle: end, duration: 1.15, ease: 'power2.in' }, 0)
      .to(o, { depth: 1.1, duration: 0.4, ease: 'sine.inOut' }, 0)
      .to(o, { x: 0, y: 0, duration: 1, ease: 'power2.inOut' }, 0)
      .to(o, { distance: r * 3.1, duration: 0.4, ease: 'sine.out' }, 0)
      .to(o, { distance: r * 2.15, duration: 0.6, ease: 'power2.in' }, 0.4)
      .to(s, { distance: 1.3, pitch: 0.25, yaw: 0.2, duration: 1.15, ease: 'power2.inOut' }, 0)
      // Resist: they press against each other, shake, and are pushed apart.
      .to(s, { strain: -0.34, duration: 0.25, ease: 'power2.out' }, 0.8)
      .to(s, { tremble: 1, duration: 0.5, ease: 'power2.in' }, 0.65)
      .to(o, { distance: r * 2.75, duration: 0.3, ease: 'power2.out' }, 1.05)
      .to(s, { strain: 0.2, duration: 0.3, ease: 'power2.out' }, 1.1)
      // Slam.
      .addLabel('impact', 1.6)
      .to(o, { distance: r * 1.3, duration: 0.22, ease: 'power4.in' }, 'impact-=0.22')
      .to(s, { strain: -0.45, duration: 0.14, ease: 'power2.in' }, 'impact-=0.1')
      .to(s, { distance: 0.86, duration: 0.75, ease: 'expo.out' }, 'impact-=0.06')
      // Burst: each drop opens into a torn sheet, the black one inside the clear
      // one. The camera swings up to look down into the rings.
      .to(s, { pitch: 1.02, yaw: 0.35, duration: 0.52, ease: 'power2.out' }, 'impact-=0.12')
      .set(s, { sheet: 0.055 }, 'impact')
      .to(s, { sheet: 0.026, duration: 0.8, ease: 'power3.out' }, 'impact+=0.01')
      .to(s, { clearOuter: 1, duration: 1.1, ease: 'power4.out' }, 'impact')
      .to(s, { blackOuter: 0.66, duration: 1.08, ease: 'power4.out' }, 'impact+=0.03')
      .to(s, { clearHole: 0.56, duration: 1.05, ease: 'power2.out' }, 'impact+=0.12')
      .to(s, { blackHole: 0.27, duration: 0.98, ease: 'power2.out' }, 'impact+=0.2')
      .to(s, { tear: 1, duration: 1.1, ease: 'sine.in' }, 'impact+=0.1')
      .to(s, { radiusScale: 0.52, tremble: 0.3, duration: 0.2, ease: 'power3.out' }, 'impact')
      // Through: the cores shoot through each other and come out swapped, joined by
      // a band of liquid. It behaves like a rubber band: one stretch that slows as
      // the band tightens, then one release. No second swing.
      .to(s, { jet: 0.08, duration: 0.25, ease: 'sine.out' }, 'impact+=0.05')
      .to(o, { distance: -r * 7.4, duration: 1.2, ease: 'power3.out' }, 'impact')
      .to(s, { strain: 0.5, duration: 0.2, ease: 'sine.out' }, 'impact+=0.04')
      .to(s, { strain: 0.3, duration: 0.96, ease: 'sine.inOut' }, 'impact+=0.24')
      .to(s, { drift: 0.13, duration: 1.05, ease: 'power2.out' }, 'impact+=0.05')
      .to(s, { pitch: 0.1, yaw: 0.12, distance: 1.04, duration: 0.85, ease: 'sine.inOut' }, 'impact+=0.4')
      .to(s, { split: 1, duration: 0.45, ease: 'sine.inOut' }, 'impact+=0.6')
      // Return: the band lets go and snaps back, faster and faster, pulling the
      // cores and both sheets with it into one point.
      .addLabel('return', 'impact+=1.2')
      .to(s, { twist: 4, duration: 0.8, ease: 'power2.in' }, 'return-=0.24')
      .to(s, { clearOuter: 0.04, clearHole: 0, blackOuter: 0.03, blackHole: 0, drift: 0, duration: 0.56, ease: 'power2.in' }, 'return')
      .to(o, { distance: 0, duration: 0.56, ease: 'power2.in' }, 'return')
      .to(s, { tear: 0, duration: 0.5, ease: 'sine.in' }, 'return')
      .to(s, { jet: 0, duration: 0.2, ease: 'sine.in' }, 'return+=0.36')
      // The cores drink the sheets back in, so they swell while the sheets thin out.
      .to(s, { sheet: 0.004, duration: 0.5, ease: 'sine.in' }, 'return+=0.06')
      .to(s, { radiusScale: 0.82, strain: 0, duration: 0.5, ease: 'sine.in' }, 'return+=0.05')
      .to(s, { blend: 0.14, duration: 0.3, ease: 'sine.inOut' }, 'return+=0.26')
      // Birth: the two are one drop now. Behind it the winning colour rises or
      // pours over the other half like a liquid, and stays as the theme.
      .addLabel('birth', 'return+=0.56')
      .set(s, { sheet: 0 }, 'birth')
      .to(s, { flood: 1, duration: 1.25, ease: 'sine.inOut' }, 'birth-=0.3')
      .to(s, { themeMix: 1, duration: 0.9, ease: 'sine.inOut' }, 'birth-=0.1')
      .to(s, { split: 0, duration: 0.5, ease: 'sine.inOut' }, 'birth+=0.95')
      .to(s, { radiusScale: 1.28, duration: 1.1, ease: 'elastic.out(1, 0.5)' }, 'birth')
      .to(s, { tremble: 0, duration: 0.9, ease: 'power2.out' }, 'birth+=0.1')
      // Not before they have met: the swirl replaces each core's own colour.
      .to(s, { swirl: 1, duration: 1.5, ease: 'power2.out' }, 'birth')
      .to(s, { mixed: 1, duration: 0.9, ease: 'sine.inOut' }, 'birth+=0.8')
      // Formation: liquid is thrown into an invisible mould.
      .addLabel('form', 'birth+=1.05')
      .to(s, { yaw: -0.38, pitch: 0.2, distance: 1, duration: 1.8, ease: 'power2.inOut' }, 'form-=0.4')
      .to(s, { slosh: 1, duration: 0.2 }, 'form')
      .to(s, { fill: 1, duration: 1.35, ease: 'power2.inOut' }, 'form')
      .to(o, { y: -this.cardHalfHeight * 0.55, duration: 0.6, ease: 'power2.in' }, 'form')
      .to(s, { radiusScale: 0, duration: 0.75, ease: 'power2.in' }, 'form+=0.05')
      .to(s, { slosh: 0, duration: 1.3, ease: 'power2.inOut' }, 'form+=0.75');
  }

  skip() {
    this.timeline?.progress(1);
  }

  replay() {
    this.timeline?.kill();
    this.timeline = null;
    this.scene = initialScene();
    this.orbit = initialOrbit();
    this.closeness = 0;
    this.springs.stop();
    this.springs.set(HOME);
    usePlayerStore.getState().reset();
  }

  dispose() {
    // Finishing rather than killing keeps the store and scene consistent if
    // the component remounts (React StrictMode, hot reload).
    this.skip();
  }
}
