import { Environment, Lightformer } from '@react-three/drei';

/**
 * Photo-studio lights around the liquid. They are rendered once into a cube map
 * that the liquid shader reflects and refracts; nothing here is seen directly.
 */
export function StudioLights() {
  return (
    <Environment frames={1} resolution={256}>
      {/* Window: four tall panes, upper left */}
      {[-1.8, -0.6, 0.6, 1.8].map((x) => (
        <Lightformer key={x} form="rect" intensity={22} color="#f4f7ff" position={[-3.2 + x, 4.2, 3.6]} scale={[0.85, 3.2, 1]} target={[0, 0, 0]} />
      ))}
      {/* Overhead softbox */}
      <Lightformer form="rect" intensity={5} color="#e6ecff" position={[1, 6, -1]} scale={[7, 3, 1]} target={[0, 0, 0]} />
      {/* Long rim strips */}
      <Lightformer form="rect" intensity={16} color="#ffffff" position={[6, 0.8, -0.6]} scale={[0.5, 6, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={10} color="#dbe4ff" position={[-6, -0.5, -1.4]} scale={[0.35, 5, 1]} target={[0, 0, 0]} />
      {/* Bounce from below */}
      <Lightformer form="rect" intensity={3} color="#cfd8f5" position={[0.6, -5, -1.5]} scale={[6, 1.4, 1]} target={[0, 0, 0]} />
    </Environment>
  );
}
