import { Glass } from '@samasante/liquid-glass';
import { CircleHelp, RotateCcw } from 'lucide-react';
import { useEffect } from 'react';
import { audioEngine } from '../../audio/AudioEngine';
import { TRACKS, useTrack } from '../../audio/tracks';
import { usePlayerStore } from '../../store/playerStore';
import type { FusionController } from '../fusion/FusionController';
import { FORMS, FORM_LABELS } from '../liquid/forms';
import { Face } from './Face';
import { Grips, SIZE_STEP } from './Grips';
import { ImportButton } from './ImportButton';
import type { ManipulationController } from './ManipulationController';
import { PlaybackControls } from './PlaybackControls';

interface Props {
  fusion: FusionController;
  body: ManipulationController;
  webgl: boolean;
}

const SHORTCUTS = [
  ['Space', 'Play or pause'],
  ['N P', 'Next or previous song'],
  ['← →', 'Back or forward 5 seconds'],
  ['↑ ↓', 'Volume'],
  ['1 2 3 4', 'Card, iPod, Walkman, Phone'],
  ['+ −', 'Grow or shrink'],
  ['R', 'Back to the card, centred'],
  ['I', 'Import songs from this device'],
];

/** Everything around the finished player: moving, resizing and choosing a form. */
export function PlayerView({ fusion, body, webgl }: Props) {
  const form = usePlayerStore((s) => s.form);
  const moved = usePlayerStore((s) => s.moved);
  const playing = usePlayerStore((s) => s.playing);
  const { cover } = useTrack();

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      const on = event.target instanceof HTMLElement ? event.target : null;
      // A focused slider keeps its arrow keys, and a focused button its space bar.
      const arrows: Record<string, () => void> = {
        ArrowLeft: () => audioEngine.skip(-5),
        ArrowRight: () => audioEngine.skip(5),
        ArrowUp: () => audioEngine.changeVolume(0.05),
        ArrowDown: () => audioEngine.changeVolume(-0.05),
      };
      if (arrows[event.key] && !on?.matches('input')) {
        event.preventDefault();
        arrows[event.key]();
        return;
      }
      if (event.key === ' ') {
        if (on?.matches('button')) return;
        event.preventDefault();
        if (!event.repeat) audioEngine.toggle();
        return;
      }
      const index = ['1', '2', '3', '4'].indexOf(event.key);
      if (index >= 0) body.goTo(index);
      else if (event.key === '+' || event.key === '=') body.grow(SIZE_STEP);
      else if (event.key === '-' || event.key === '_') body.grow(-SIZE_STEP);
      else if (event.key.toLowerCase() === 'r') body.reset();
      else if (event.key.toLowerCase() === 'n') audioEngine.next();
      else if (event.key.toLowerCase() === 'p') audioEngine.previous();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [body]);

  return (
    <>
      {webgl ? (
        <>
          <Grips fusion={fusion} body={body} />
          <Face fusion={fusion} body={body} />
        </>
      ) : (
        <>
          <img className="fallback-backdrop" data-playing={playing} src={cover} alt="" />
          <div className="fallback-card face" data-form={form}>
            <PlaybackControls />
          </div>
        </>
      )}

      <div className="dock">
        <div role="group" aria-label="Player form">
          <Glass className="dock-glass">
            <div className="dock-row">
              {FORMS.map((id, index) => (
                <button key={id} aria-pressed={form === id} aria-keyshortcuts={String(index + 1)} onClick={() => body.goTo(index)}>
                  {FORM_LABELS[id]}
                </button>
              ))}
            </div>
          </Glass>
        </div>
        <ImportButton />
      </div>

      <div className="corner">
        {moved && (
          <button aria-keyshortcuts="r" onClick={() => body.reset()}>
            <RotateCcw size={16} aria-hidden="true" />
            Reset
          </button>
        )}
        <button
          onClick={() => {
            audioEngine.pause();
            body.reset(true);
            fusion.replay();
          }}
        >
          Replay
        </button>
        <button popoverTarget="shortcuts" aria-label="How to move and resize the player">
          <CircleHelp size={18} aria-hidden="true" />
        </button>
      </div>

      <div id="shortcuts" className="shortcuts" popover="auto">
        <p>Drag the player to move it. Pinch, scroll or pull its corner to resize it. It changes form as it grows.</p>
        <dl>
          {SHORTCUTS.map(([keys, action]) => (
            <div key={keys}>
              <dt>{keys}</dt>
              <dd>{action}</dd>
            </div>
          ))}
        </dl>
        <p className="credits">
          {TRACKS.flatMap(({ credit }) => credit ?? []).map((credit) => (
            <span key={credit}>{credit}</span>
          ))}
        </p>
      </div>
    </>
  );
}
