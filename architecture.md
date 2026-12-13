# Architecture — Liquid Frequency

## Overview
Client-only prototype. No backend is required for the first milestone.

```text
React App
├── Fusion Experience
│   ├── Liquid Canvas (R3F, shared with the player)
│   │   ├── Liquid Body (black drop + clear drop)
│   │   ├── Interaction / Drag Controller
│   │   └── Fusion Shader + GSAP Timeline
│   └── Fusion HUD (prompt, reset, theme status)
└── Player Experience
    ├── Liquid Canvas (same canvas, never remounted)
    │   ├── Background (theme colour / cover colour field)
    │   ├── Wave Surface (behind the player)
    │   ├── Liquid Body (current form)
    │   └── Manipulation Controller
    ├── Glass DOM Controls
    │   └── @samasante/liquid-glass (verify package API)
    ├── Track Metadata / Form Selector
    └── Audio Engine
        ├── HTMLAudioElement
        ├── Web Audio AnalyserNode
        └── Media Session integration
```

## Modules

### UI
React components own layout, accessible controls, form selector, and mode transitions.

### 3D layer
React Three Fiber and Three.js own:
- The liquid body, background and wave surface
- Camera, lights, environment
- Shader materials
- High-frequency pointer-driven deformation

### Shader layer
GLSL ShaderMaterial owns optical effects:
- Fresnel/rim response
- Refraction/distortion
- Subtle dispersion
- Procedural surface movement
- Fusion appearance

Start with stable, understandable shaders. Build up effects in stages; do not begin with a highly complex fluid simulation.

### One liquid body
The drops, the fused mass and all four player forms are one continuous body, described by signed distance functions (SDFs) and drawn by a raymarching shader. Separate meshes cannot merge and morph this freely.
- **Fusion:** a smooth union joins the two drops; a pigment value blends black into clear.
- **Formation:** the liquid is limited to the target form's volume while its surface level rises and sloshes, so it appears to fill an invisible mould.
- **Forms:** each form is a set of SDF parameters (size, corner radius, depth, wheel, window). Morphing interpolates between two sets.
- **Chromatic aberration:** sample the background three times, with a slightly different refraction index for red, green and blue, scaled by thickness and curvature.

Prove this approach in Milestone 1, including its frame rate on a phone, before building on it.

### Background and waves
- The cover is reduced to a small blurred texture plus a few dominant colours, computed locally in a canvas. The shader turns it into the flowing colour field and adjusts it for the theme.
- Waves are calculated in the background shader using distance from the player's outline. A fixed-size list of recent pulses (start time and strength) is passed as uniforms. Every beat adds one pulse of fixed strength, timed against what the listener hears (`currentTime` minus output latency).

### Animation orchestration
GSAP owns scene-level timelines: approach, collision, fusion, shape resolution, reveal. React Spring owns movement that follows the user (dragged drops, camera following the pointer). R3F frame loop owns continuous subtle movement and audio response. Avoid competing animation systems writing the same properties.

### Audio
An AudioEngine module wraps an HTMLAudioElement and optionally connects it to an AudioContext/AnalyserNode. Zustand stores UI-visible state; engine internals and element refs remain outside the store.

### State
Zustand stores:
- mode: `fusion | player`
- theme: `black | white`
- form: `card | ipod | walkman | phone`
- track metadata
- playing, currentTime, duration, volume
- settled player position and size (live gesture values stay in refs)

Do not store frame-by-frame shader values in Zustand. Use refs/uniforms for high-frequency values.

## Suggested directory layout
```text
src/
  app/
    App.tsx
  components/
    liquid/
      LiquidCanvas.tsx
      LiquidBody.tsx
      LiquidBackground.tsx
      forms.ts
    fusion/
      FusionController.ts
      FusionHUD.tsx
    player/
      PlayerView.tsx
      FormSelector.tsx
      ManipulationController.ts
    glass/
      GlassControls.tsx
    audio/
      PlaybackControls.tsx
      TrackInfo.tsx
      AudioVisualizer.tsx
  audio/
    AudioEngine.ts
    mediaSession.ts
    coverPalette.ts
  shaders/
    liquid.vert
    liquid.frag
    background.frag
  store/
    playerStore.ts
  hooks/
    useAudio.ts
    useGesture.ts
  styles/
    tokens.css
```

## Data flow
- User drag in fusion scene → FusionController determines lead liquid → animation timeline → theme set → mode transitions to player.
- Form selector or resize gesture → form state → LiquidBody interpolates between form parameters.
- Audio element events → AudioEngine → Zustand updates playback state.
- AnalyserNode data → shader uniforms/visualizer refs, not React render state.
- Song file → beatMap (beat times) → wave pulses → background shader. Live bass peaks are only the fallback.
- Manipulation gesture → local refs → body transform and form blend → settled values in Zustand on release.
- Cover image → coverPalette → background shader; the liquid body refracts the result.

## Refraction implementation note
The DOM glass package may not refract a WebGL canvas or arbitrary cross-layer content in every setup. Verify its capabilities early. If cross-context refracting is unsupported, implement refraction in the Three.js shader by sampling the cover colour field behind the liquid body. Keep the DOM controls separate and accessible.

## Performance
- Limit device pixel ratio (e.g. cap around 1.5–2 on desktop, lower on mobile).
- Avoid allocating vectors/materials inside `useFrame`.
- Dispose of textures/geometries when replaced.
- Use compressed/sized artwork textures.
- Prefer lightweight procedural deformation to full fluid simulation.
- Raymarching cost grows with pixels: limit step count, skip pixels outside the body's bounds, and lower render resolution when frames run slow.
- Detect WebGL context loss and provide fallback UI.
