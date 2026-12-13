import { useEffect, useRef, type PointerEvent } from 'react';
import { usePlayerStore } from '../../store/playerStore';
import type { DropId, FusionController } from './FusionController';

const DROPS: { id: DropId; label: string }[] = [
  { id: 'clear', label: 'Lead with the clear liquid for the white theme' },
  { id: 'black', label: 'Lead with the black liquid for the black theme' },
];

/** Pointer position from -1 to 1, with y pointing up. */
function toScreen(event: PointerEvent) {
  return {
    x: (event.clientX / window.innerWidth) * 2 - 1,
    y: 1 - (event.clientY / window.innerHeight) * 2,
  };
}

export function FusionHUD({ controller }: { controller: FusionController }) {
  const stage = usePlayerStore((s) => s.stage);
  const prompt = useRef<HTMLParagraphElement>(null);
  const buttons = useRef<Partial<Record<DropId, HTMLButtonElement>>>({});

  // Keep the invisible hit areas on top of the drawn drops without re-rendering.
  useEffect(() => {
    if (stage !== 'opening') return;
    let frame = 0;
    const update = () => {
      const half = window.innerHeight / 2;
      for (const { id } of DROPS) {
        const button = buttons.current[id];
        if (!button) continue;
        const { x, y } = controller.toScreen(id);
        const size = controller.radius * 2 * half;
        button.style.width = button.style.height = `${size}px`;
        button.style.transform = `translate(-50%, -50%) translate(${(x * window.innerWidth) / 2}px, ${-y * half}px)`;
      }
      if (prompt.current) {
        prompt.current.style.opacity = String(Math.max(0, 1 - controller.closeness * 2.2));
      }
      frame = requestAnimationFrame(update);
    };
    update();
    return () => cancelAnimationFrame(frame);
  }, [controller, stage]);

  if (stage === 'fusing') {
    return (
      <button className="text-button" onClick={() => controller.skip()}>
        Skip
      </button>
    );
  }
  if (stage === 'formed') return null;

  return (
    <>
      <p className="prompt" ref={prompt}>
        Bring them close
      </p>
      {DROPS.map(({ id, label }) => (
        <button
          key={id}
          ref={(node) => {
            if (node) buttons.current[id] = node;
          }}
          className="drop"
          data-drop={id}
          aria-label={label}
          onPointerDown={(event) => {
            if (event.button !== 0 || controller.isDragging || !controller.animated) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            const { x, y } = toScreen(event);
            controller.grab(id, x, y);
          }}
          onPointerMove={(event) => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
            const { x, y } = toScreen(event);
            controller.move(x, y);
          }}
          onLostPointerCapture={() => controller.release()}
          onClick={(event) => {
            // detail is 0 for keyboard and assistive technology. A plain tap
            // should not start the fusion unless dragging is unavailable.
            if (event.detail === 0 || !controller.animated) controller.fuse(id);
          }}
        />
      ))}
    </>
  );
}
