import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { audioEngine } from '../../audio/AudioEngine';
import { usePlayerStore } from '../../store/playerStore';
import type { FusionController } from '../fusion/FusionController';
import { FORMS, FORM_LABELS } from '../liquid/forms';
import type { ManipulationController, Point } from './ManipulationController';

/** How much one key press or scroll step changes the size. */
export const SIZE_STEP = 0.3;

interface Props {
  fusion: FusionController;
  body: ManipulationController;
}

/** Invisible touch surface over the canvas, plus the visible corner handle. */
export function Grips({ fusion, body }: Props) {
  const form = usePlayerStore((s) => s.form);
  const surface = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLDivElement>(null);
  const fingers = useRef(new Map<number, Point>());

  const toWorld = (event: { clientX: number; clientY: number }) =>
    fusion.toPlane((event.clientX / window.innerWidth) * 2 - 1, 1 - (event.clientY / window.innerHeight) * 2);

  const undoTouch = useRef<(() => void) | null>(null);

  const held = () => [...fingers.current.values()];
  /** With two fingers down, the surface takes over both. */
  const pinch = () => {
    if (fingers.current.size < 2) return;
    for (const id of fingers.current.keys()) surface.current?.setPointerCapture(id);
    // The first finger may have nudged a slider before the second arrived.
    undoTouch.current?.();
    undoTouch.current = null;
    body.hold(held());
  };

  useEffect(() => {
    // Keep the handle on the liquid's corner without re-rendering.
    let frame = 0;
    const update = () => {
      if (handle.current) {
        const { halfWidth, halfHeight, depth, corner } = body.shape;
        // Where the rounded corner's outline crosses its diagonal, plus a gap.
        const inset = corner * 0.29 - 0.045;
        const { x, y } = fusion.project(body.x + halfWidth - inset, body.y - halfHeight + inset, depth * 0.5);
        const left = Math.min(window.innerWidth - 22, ((x + 1) / 2) * window.innerWidth);
        const top = Math.min(window.innerHeight - 22, ((1 - y) / 2) * window.innerHeight);
        handle.current.style.transform = `translate(-50%, -50%) translate(${left}px, ${top}px)`;
      }
      frame = requestAnimationFrame(update);
    };
    update();

    const node = surface.current!;
    const scroll = (event: WheelEvent) => {
      event.preventDefault();
      const pixels = event.deltaMode === 1 ? event.deltaY * 30 : event.deltaY;
      // A trackpad pinch arrives as a scroll with ctrlKey and small numbers.
      const amount = -pixels * (event.ctrlKey ? 0.012 : 0.003);
      body.scroll(Math.max(-SIZE_STEP, Math.min(SIZE_STEP, amount)));
    };
    // Not passive, so the pinch does not zoom the page as well.
    node.addEventListener('wheel', scroll, { passive: false });

    // The controls cover most of the player, so a pinch often starts on them. One
    // finger there belongs to the control; a second one turns both into a pinch.
    const pressControl = (event: globalThis.PointerEvent) => {
      const onControl = event.target instanceof Element && event.target.closest('.face');
      if (event.pointerType !== 'touch' || !onControl || fingers.current.size >= 2) return;
      if (!fingers.current.size) undoTouch.current = audioEngine.remember();
      fingers.current.set(event.pointerId, toWorld(event));
      pinch();
    };
    const liftControl = (event: globalThis.PointerEvent) => {
      // Fingers held by the surface are let go in `lift`.
      if (node.hasPointerCapture(event.pointerId)) return;
      fingers.current.delete(event.pointerId);
      undoTouch.current = null;
    };
    const keepSlidersStill = (event: TouchEvent) => {
      if (fingers.current.size < 2) return;
      event.preventDefault();
      event.stopPropagation();
    };
    const capture = { capture: true, passive: false };
    window.addEventListener('pointerdown', pressControl, capture);
    window.addEventListener('pointerup', liftControl, capture);
    window.addEventListener('pointercancel', liftControl, capture);
    window.addEventListener('touchmove', keepSlidersStill, capture);
    return () => {
      cancelAnimationFrame(frame);
      node.removeEventListener('wheel', scroll);
      window.removeEventListener('pointerdown', pressControl, capture);
      window.removeEventListener('pointerup', liftControl, capture);
      window.removeEventListener('pointercancel', liftControl, capture);
      window.removeEventListener('touchmove', keepSlidersStill, capture);
    };
  }, [body, fusion]);

  const press = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || fingers.current.size >= 2) return;
    const point = toWorld(event);
    const onBody = body.contains(point);
    if (event.pointerType === 'mouse' && !onBody) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    fingers.current.set(event.pointerId, point);
    // One finger has to land on the player. Two may land anywhere, because there
    // is rarely room for both on it.
    if (fingers.current.size > 1) pinch();
    else if (onBody) body.hold(held());
  };

  const move = (event: PointerEvent<HTMLDivElement>) => {
    const point = toWorld(event);
    if (!fingers.current.has(event.pointerId)) {
      event.currentTarget.style.cursor = body.contains(point) ? 'grab' : '';
      return;
    }
    fingers.current.set(event.pointerId, point);
    if (body.active) body.drag(held());
  };

  const lift = (event: PointerEvent<HTMLDivElement>) => {
    if (fingers.current.delete(event.pointerId) && body.active) body.hold(held());
  };

  const resizeByKey = (event: KeyboardEvent) => {
    const direction = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (!direction) return;
    event.preventDefault();
    body.grow(direction * SIZE_STEP);
  };

  return (
    <>
      <div ref={surface} className="surface" onPointerDown={press} onPointerMove={move} onLostPointerCapture={lift} />
      <div
        ref={handle}
        className="handle"
        role="slider"
        tabIndex={0}
        aria-label="Player size"
        aria-valuemin={1}
        aria-valuemax={FORMS.length}
        aria-valuenow={FORMS.indexOf(form) + 1}
        aria-valuetext={FORM_LABELS[form]}
        onKeyDown={resizeByKey}
        onPointerDown={(event) => {
          if (event.button !== 0 || body.active) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          body.stretchFrom(toWorld(event));
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) body.stretchTo(toWorld(event));
        }}
        onLostPointerCapture={() => body.hold([])}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M20 5 A15 15 0 0 1 5 20" />
        </svg>
      </div>
    </>
  );
}
