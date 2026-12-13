import { useEffect, useRef } from 'react';
import { usePlayerStore } from '../../store/playerStore';
import type { FusionController } from '../fusion/FusionController';
import { PlaybackControls } from './PlaybackControls';
import type { ManipulationController } from './ManipulationController';

interface Props {
  fusion: FusionController;
  body: ManipulationController;
}

/**
 * The controls, laid on the front of the liquid. They stay real, sharp HTML, but
 * are placed with the 3D camera, so they turn and move as part of the object.
 */
export function Face({ fusion, body }: Props) {
  const form = usePlayerStore((s) => s.form);
  const face = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    let width = 0;
    let height = 0;
    let opacity = -1;
    const update = () => {
      frame = requestAnimationFrame(update);
      const { camera } = fusion;
      if (!face.current || !camera) return;
      const { style } = face.current;

      // Gone while the body is changing, back once it has nearly settled.
      const shown = Math.round(Math.min(1, Math.max(0, 1.25 - body.agitation * 5)) * 50) / 50;
      if (shown !== opacity) {
        opacity = shown;
        style.opacity = String(shown);
        style.visibility = shown ? 'visible' : 'hidden';
      }
      if (!shown) return;

      const { shape } = body;
      const unit = window.innerHeight / 2; // pixels per world unit
      const w = Math.round(shape.halfWidth * 2 * unit);
      const h = Math.round(shape.halfHeight * 2 * unit);
      if (w !== width || h !== height) {
        width = w;
        height = h;
        style.width = `${w}px`;
        style.height = `${h}px`;
      }

      // Things level with the middle of the body, such as the Walkman's keys, look
      // shifted against its front. This is how far, in pixels on the front.
      const reach = (shape.depth * unit) / (camera.position.z - shape.depth);
      style.setProperty('--behind-x', `${((camera.position.x - body.x) * reach).toFixed(1)}px`);
      style.setProperty('--behind-y', `${((body.y + shape.halfHeight - camera.position.y) * reach).toFixed(1)}px`);

      // The camera's view matrix, rewritten for CSS, where y points down.
      const m = camera.matrixWorldInverse.elements;
      const focal = camera.projectionMatrix.elements[5] * unit;
      const { x, y } = body;
      const z = shape.depth + 0.004;
      const tx = (m[0] * x + m[4] * y + m[8] * z + m[12]) * unit;
      const ty = -(m[1] * x + m[5] * y + m[9] * z + m[13]) * unit;
      const tz = (m[2] * x + m[6] * y + m[10] * z + m[14]) * unit + focal;
      const matrix = [m[0], -m[1], m[2], 0, -m[4], m[5], -m[6], 0, m[8], -m[9], m[10], 0, tx, ty, tz, 1];
      style.transform = `perspective(${focal}px) matrix3d(${matrix.map((v) => v.toFixed(5)).join()}) translate(-50%, -50%)`;
    };
    update();
    return () => cancelAnimationFrame(frame);
  }, [body, fusion]);

  return (
    <div ref={face} className="face" data-form={form} style={{ visibility: 'hidden' }}>
      <PlaybackControls />
    </div>
  );
}
