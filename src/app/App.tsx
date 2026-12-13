import { useCallback, useEffect, useMemo, useState } from 'react';
import { FusionController } from '../components/fusion/FusionController';
import { FusionHUD } from '../components/fusion/FusionHUD';
import { LiquidCanvas } from '../components/liquid/LiquidCanvas';
import { ManipulationController } from '../components/player/ManipulationController';
import { PlayerView } from '../components/player/PlayerView';
import { usePlayerStore } from '../store/playerStore';

function hasWebGL() {
  const gl = document.createElement('canvas').getContext('webgl2');
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return gl !== null;
}

export function App() {
  const controller = useMemo(() => new FusionController(), []);
  const body = useMemo(() => new ManipulationController(), []);
  const [webgl, setWebgl] = useState(hasWebGL);
  const theme = usePlayerStore((s) => s.theme);
  const stage = usePlayerStore((s) => s.stage);

  const loseWebgl = useCallback(() => setWebgl(false), []);
  useEffect(() => {
    controller.animated = webgl;
  }, [controller, webgl]);
  useEffect(() => () => controller.dispose(), [controller]);

  return (
    <main className="app" data-theme={theme ?? 'neutral'} data-stage={stage} data-webgl={webgl}>
      {webgl && <LiquidCanvas controller={controller} body={body} onUnavailable={loseWebgl} />}
      <FusionHUD controller={controller} />
      {stage === 'formed' && <PlayerView fusion={controller} body={body} webgl={webgl} />}
    </main>
  );
}
