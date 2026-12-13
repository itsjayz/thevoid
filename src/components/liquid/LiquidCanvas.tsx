import { Canvas } from '@react-three/fiber';
import { memo } from 'react';
import { CAMERA_DISTANCE, CAMERA_FOV, type FusionController } from '../fusion/FusionController';
import type { ManipulationController } from '../player/ManipulationController';
import { LiquidBody } from './LiquidBody';
import { StudioLights } from './StudioLights';

interface Props {
  controller: FusionController;
  body: ManipulationController;
  onUnavailable: () => void;
}

/** Memoised: a re-render would reset the resolution LiquidBody has settled on. */
export const LiquidCanvas = memo(function LiquidCanvas({ controller, body, onUnavailable }: Props) {
  return (
    <Canvas
      className="liquid-canvas"
      aria-hidden="true"
      flat
      camera={{ fov: CAMERA_FOV, position: [0, 0, CAMERA_DISTANCE] }}
      gl={{ antialias: false, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        // Ignore the loss React Three Fiber triggers itself while unmounting.
        gl.domElement.addEventListener('webglcontextlost', () => {
          if (gl.domElement.isConnected) onUnavailable();
        });
      }}
    >
      <StudioLights />
      <LiquidBody controller={controller} body={body} />
    </Canvas>
  );
});
