import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Matrix4, ShaderMaterial, Vector2, Vector3, Vector4, type CubeTexture, type PerspectiveCamera } from 'three';
import fragmentShader from '../../shaders/liquid.frag?raw';
import vertexShader from '../../shaders/liquid.vert?raw';
import { usePlayerStore, type Stage } from '../../store/playerStore';
import type { Drop, FusionController } from '../fusion/FusionController';
import type { ManipulationController } from '../player/ManipulationController';
import { readPalette } from '../../audio/coverPalette';
import { playlist } from '../../audio/tracks';
import { Ripples } from './Ripples';
import { createNoiseTexture, createOutlineTexture } from './noise';

const createUniforms = () => ({
  uRes: { value: new Vector2(1, 1) },
  uTime: { value: 0 },
  uZero: { value: 0 },
  uCamera: { value: new Matrix4() },
  uTan: { value: 0.27 },
  uLights: { value: null as CubeTexture | null },
  uClear: { value: new Vector4() },
  uBlack: { value: new Vector4() },
  uStretchClear: { value: new Vector4() },
  uStretchBlack: { value: new Vector4() },
  uSheetClear: { value: new Vector4() },
  uSheetBlack: { value: new Vector4() },
  uTear: { value: 0 },
  uTwist: { value: 0 },
  uJet: { value: 0 },
  uTremble: { value: 0 },
  uNoise: { value: createNoiseTexture() },
  uOutline: { value: createOutlineTexture() },
  uForm: { value: new Vector4(0.5, 0.35, 0.09, 0.12) },
  uSkin: { value: new Vector4(0.26, 0, 0, 0) },
  uPlace: { value: new Vector3() },
  uLag: { value: new Vector2() },
  uPalette: { value: Array.from({ length: 5 }, () => new Vector3(0.5, 0.5, 0.5)) },
  uCover: { value: 0 },
  uPulses: { value: [] as Vector2[] },
  uReel: { value: 0 },
  uPress: { value: 0 },
  uBlend: { value: 0.07 },
  uFill: { value: 0 },
  uSlosh: { value: 0 },
  uMixed: { value: 0 },
  uSwirl: { value: 0 },
  uWhite: { value: 0 },
  uThemeMix: { value: 0 },
  uSplit: { value: 0 },
  uFlood: { value: 0 },
  uDispersion: { value: 1 },
  uBox: { value: new Vector3(1, 1, 1) },
});

const lag = new Vector3();
const boxPart = new Vector3();
const MIN_DPR = 0.55;
const calmMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const sharpest = () => Math.min(window.devicePixelRatio, 1.5);

/**
 * Deforms a drop along the line between both drops. Positive strain pulls it out
 * toward the other one, negative strain presses it flat against it.
 */
function setStretch(out: Vector4, drop: Drop, other: Drop, strain: number) {
  lag.set(other.x - drop.x, other.y - drop.y, other.z - drop.z);
  const gap = lag.length();
  lag.multiplyScalar(gap > 0.001 ? 1 / gap : 0);
  if (strain < 0) {
    out.set(lag.x, lag.y, lag.z, strain);
    return;
  }
  lag.multiplyScalar(strain);
  lag.x += drop.vx * 0.06;
  lag.y += drop.vy * 0.06;
  const amount = Math.min(lag.length(), 0.8);
  if (amount > 0.001) lag.normalize();
  out.set(lag.x, lag.y, lag.z, amount);
}

interface Props {
  controller: FusionController;
  body: ManipulationController;
}

/** Draws the surroundings and the single liquid body on one full-screen quad. */
export function LiquidBody({ controller, body }: Props) {
  const size = useThree((s) => s.size);
  const setDpr = useThree((s) => s.setDpr);
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const uniforms = useMemo(createUniforms, []);
  const material = useMemo(
    () => new ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false }),
    [uniforms],
  );
  const ripples = useMemo(() => new Ripples(), []);
  const imported = usePlayerStore((s) => s.imported);
  useEffect(() => void ripples.load(), [ripples, imported]);
  const palettes = useRef<(Vector3[] | undefined)[]>([]);
  const pace = useRef({
    calm: 0,
    ceiling: sharpest(),
    time: 0,
    frames: 0,
    stage: null as Stage | null,
    dpr: { opening: sharpest(), fusing: Math.min(sharpest(), 0.8), formed: sharpest() },
  });

  useEffect(
    () => () => {
      material.dispose();
      uniforms.uNoise.value.dispose();
      uniforms.uOutline.value.dispose();
    },
    [material, uniforms],
  );
  useEffect(() => {
    playlist().forEach(({ cover }, index) => {
      if (palettes.current[index]) return;
      readPalette(cover).then(
        (colours) => {
          palettes.current[index] = colours.map((colour) => new Vector3(...colour));
        },
        // Without the cover's colours the background simply keeps the theme colour.
        (error) => console.warn('Could not read the album cover', error),
      );
    });
  }, [imported]);
  useEffect(() => {
    controller.resize(size.width / size.height);
    body.resize(size.width / size.height);
  }, [controller, body, size]);
  useEffect(() => {
    controller.camera = camera;
    // The camera follows the pointer slightly, which reveals the body's depth.
    const look = (event: PointerEvent) => {
      if (body.active) return;
      controller.lookAt((event.clientX / window.innerWidth) * 2 - 1, 1 - (event.clientY / window.innerHeight) * 2);
    };
    window.addEventListener('pointermove', look);
    return () => window.removeEventListener('pointermove', look);
  }, [camera, controller, body]);

  useFrame(({ gl, scene: root }, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    controller.step(delta);
    body.step(delta);

    // Match the resolution to the device. Each stage keeps its own level, so the
    // brief, expensive burst does not leave the player blurry afterwards.
    const stage = usePlayerStore.getState().stage;
    const p = pace.current;
    if (p.stage !== stage) {
      p.stage = stage;
      p.time = 0;
      p.frames = -3; // ignore the frames around the change
      setDpr(p.dpr[stage]);
    }
    p.frames += 1;
    if (p.frames > 0) p.time += Math.min(rawDelta, 0.2);
    if (p.frames === 10) {
      const average = p.time / 10;
      if (average > 1 / 45 && p.dpr[stage] > MIN_DPR) {
        const factor = Math.max(0.7, Math.min(0.94, Math.sqrt(1 / 55 / average)));
        // Something too slow once is not tried again.
        p.ceiling = Math.min(p.ceiling, p.calm < 0 ? p.dpr[stage] * 0.95 : sharpest());
        p.dpr[stage] = Math.max(MIN_DPR, p.dpr[stage] * factor);
        p.calm = 0;
        setDpr(p.dpr[stage]);
      } else if (stage === 'formed' && average < 1 / 56 && p.dpr.formed < p.ceiling - 0.01) {
        // Recover if it was only busy for a moment, after a long smooth stretch.
        p.calm = Math.max(0, p.calm) + 1;
        if (p.calm > 12) {
          p.dpr.formed = Math.min(p.ceiling, p.dpr.formed * 1.2);
          p.calm = -1;
          setDpr(p.dpr.formed);
        }
      }
      p.time = 0;
      p.frames = -2;
    }

    const { scene, drops, radius } = controller;
    const { shape, agitation } = body;
    const { clear, black } = drops;
    gl.getDrawingBufferSize(uniforms.uRes.value);
    uniforms.uTime.value += delta;
    uniforms.uCamera.value.copy(camera.matrixWorld);
    uniforms.uTan.value = Math.tan((camera.fov * Math.PI) / 360);
    uniforms.uLights.value = root.environment as CubeTexture | null;

    // The cover's colours and the waves arrive with the music and leave on pause.
    const { playing, track } = usePlayerStore.getState();
    const palette = palettes.current[track];
    if (!calmMotion.matches) ripples.step(delta);
    const toward = (now: number, goal: number, rate: number) => now + (goal - now) * (1 - Math.exp(-delta * rate));
    uniforms.uCover.value = toward(uniforms.uCover.value, playing && stage === 'formed' && palette ? 1 : 0, 1.8);
    // One cover's colours melt into the next one's. Unseen, they change at once.
    const melt = uniforms.uCover.value < 0.02 ? 1 : 1 - Math.exp(-delta * 1.6);
    palette?.forEach((colour, i) => uniforms.uPalette.value[i].lerp(colour, melt));
    uniforms.uPulses.value = ripples.pulses;
    uniforms.uPress.value = toward(uniforms.uPress.value, playing ? 1 : 0, 16);
    if (playing && !calmMotion.matches) uniforms.uReel.value -= delta * 1.6;

    const r = radius * scene.radiusScale;
    uniforms.uClear.value.set(clear.x, clear.y, clear.z, r);
    uniforms.uBlack.value.set(black.x, black.y, black.z, r);
    setStretch(uniforms.uStretchClear.value, clear, black, controller.strain);
    setStretch(uniforms.uStretchBlack.value, black, clear, controller.strain);

    // Stirred liquid pulls itself rounder, and its details melt away meanwhile.
    const roundest = Math.min(shape.halfWidth, shape.halfHeight) * 0.96;
    const corner = Math.min(roundest, shape.corner + (roundest - shape.corner) * agitation * 0.7);
    const crisp = 1 - agitation;
    uniforms.uForm.value.set(shape.halfWidth, shape.halfHeight, shape.depth * (1 + 0.5 * agitation), corner);
    uniforms.uSkin.value.set(shape.bulge + 0.2 * agitation + 0.1 * ripples.kick, shape.ipod * crisp, shape.walkman * crisp, shape.phone * crisp);
    uniforms.uPlace.value.set(body.x, body.y, 0);
    uniforms.uLag.value.set(body.lagX, body.lagY);
    uniforms.uWhite.value = usePlayerStore.getState().theme === 'white' ? 1 : 0;
    uniforms.uBlend.value = scene.blend;
    uniforms.uFill.value = scene.fill;
    const slosh = Math.min(1, scene.slosh + 0.75 * agitation);
    uniforms.uSlosh.value = slosh;
    uniforms.uMixed.value = scene.mixed;
    uniforms.uSwirl.value = scene.swirl;
    uniforms.uThemeMix.value = scene.themeMix;
    uniforms.uSplit.value = scene.split;
    uniforms.uFlood.value = scene.flood;
    uniforms.uTear.value = scene.tear;
    uniforms.uTwist.value = scene.twist;
    // The same amount of liquid over a longer distance makes a thinner band.
    const stretched = Math.hypot(black.x - clear.x, black.y - clear.y, black.z - clear.z);
    uniforms.uJet.value = scene.jet / (1 + stretched * 1.3);
    uniforms.uTremble.value = scene.tremble;
    const spread = controller.spread;
    uniforms.uSheetClear.value.set(-scene.drift, scene.clearOuter * spread, scene.clearHole * spread, scene.sheet * spread);
    uniforms.uSheetBlack.value.set(scene.drift, scene.blackOuter * spread, scene.blackHole * spread, scene.sheet * spread);
    uniforms.uDispersion.value = scene.dispersion;

    // A tight box keeps the march short, and skips most of the screen entirely.
    const box = uniforms.uBox.value;
    if (r > 0.002) {
      const margin = r * 1.75 + 0.03;
      box.set(
        Math.max(Math.abs(clear.x), Math.abs(black.x)) + margin,
        Math.max(Math.abs(clear.y), Math.abs(black.y)) + margin,
        Math.max(Math.abs(clear.z), Math.abs(black.z)) + margin,
      );
    } else box.setScalar(0.001);
    if (scene.sheet > 0) {
      const reach = 1.5 * Math.max(scene.clearOuter, scene.blackOuter) * spread + 0.06;
      boxPart.set(reach, scene.drift + 0.2 + 0.14 * reach * reach, reach);
      box.max(boxPart);
    }
    if (scene.fill > 0) {
      const { x, y, z } = uniforms.uForm.value;
      const loose = 0.03 + 0.05 * slosh;
      const keys = 0.05 * shape.walkman;
      box.max(boxPart.set(x + loose + Math.abs(body.lagX), y + loose + Math.abs(body.lagY) + keys, z + loose));
    }
  });

  return (
    <mesh frustumCulled={false} material={material}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}
