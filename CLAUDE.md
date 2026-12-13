# CLAUDE.md — Liquid Frequency

## Project
Build **Liquid Frequency**, an experimental, premium, interactive music player. Its signature experience is a user-driven fusion of two liquid drops—black and transparent—that collide, merge, and form a music player with a body of thick transparent liquid. Because it is liquid, the player can change shape: stretching it turns it from one kind of player into another. During playback, the background takes on the album cover's colours and subtle waves spread from behind the player.

This is not generic glassmorphism. It must look like a real 3D object filmed with a camera, never like flat motion graphics. Prioritize physicality, optical depth, restrained cinematic motion, and usability.

## Read first
Before implementation, read:
- `artdirection.md`
- `design.md`
- `architecture.md`
- `implementation.md`

Treat these documents as the product source of truth. If an implementation detail is missing, choose the simplest maintainable option and document the decision. Do not silently expand scope.

## Stack
- React + TypeScript + Vite
- Three.js via `@react-three/fiber`
- `@react-three/drei` for helpers
- GLSL ShaderMaterial for custom liquid effects
- GSAP for orchestrated cinematic sequences
- React Spring (`@react-spring/three`) for spring-like liquid movement
- Media Session API for browser media controls
- Pointer Events API for dragging and touch gestures
- Zustand for shared UI/player state
- Web Audio API + HTMLAudioElement for playback and analysis
- `@samasante/liquid-glass` for DOM-based glass controls/refraction where suitable
- Lucide React for icons

Use compatible stable versions. Confirm the installed package API from its documentation/types before coding; do not invent props or imports.

## Core experience
1. Initial scene: a clear drop above and a black drop below, on a neutral blue-grey background.
2. User drags either blob toward the other. The selected blob leads; the other is attracted toward it.
3. They collide and fuse in a cinematic, fluid sequence inspired by the broad visual idea of two energies combining. Do not reproduce copyrighted footage or exact character effects.
4. The dragged drop sets the theme: black drop gives a black background, clear drop gives a white background.
5. The fused liquid fills an invisible mould and becomes the first form, a wide glass card.
6. Enlarging the player with fingers changes its form: card, iPod-inspired, Walkman-inspired, phone. Buttons and keyboard shortcuts do the same.
7. On playback, the background becomes a soft colour field made from the album cover, visibly refracted by the liquid body.
8. While music plays, subtle audio-driven waves spread from behind the player.

## UX requirements
- Functional play/pause, progress/seek, volume, track title/artist, album artwork.
- Form controls are discoverable and keyboard-accessible.
- Gesture interactions must not block normal controls.
- Provide visible affordances for drag, resize, and shape switching.
- Support keyboard interaction and reduced-motion preference.
- Responsive desktop-first prototype, with touch support.
- No autoplay with sound. Start audio only after user action.
- Include graceful fallback if WebGL or refraction effect is unavailable.

## Engineering rules
- Keep React UI, audio engine, 3D scene, shader code, and state management separated.
- Avoid giant components. Build focused components and hooks.
- Do not use placeholder interactions that appear functional but are not.
- Avoid unnecessary dependencies and backend services for the first prototype.
- Use local demo audio and artwork with appropriate licensing or user-provided assets.
- Optimize shader complexity and avoid excessive render-loop allocations.
- Keep state updates out of per-frame render paths where possible; use refs for high-frequency animation.
- Do not hardcode secret keys. No streaming-platform integration in the initial build.
- Add comments for non-obvious shader math and interaction logic.

## Build workflow
1. Inspect repository and package versions.
2. Create a working minimal app and verify it runs.
3. Implement scene and interaction in milestones from `implementation.md`.
4. Test each milestone before continuing.
5. Run typecheck/build and resolve errors.
6. Report implemented features, limitations, and commands to run.

## Commands
```bash
pnpm install
pnpm dev
pnpm typecheck
pnpm build
```
If scripts are absent, add appropriate scripts to `package.json`.

## Acceptance criteria
- The two liquids can be dragged and fuse with a clear, intentional animation.
- Dragging the black drop leads to a black background; dragging the clear drop leads to a white one.
- The fusion always resolves into the card form.
- Resizing the player morphs it through all four forms, and buttons and keys reach the same forms.
- Music playback controls operate on an actual local audio file.
- During playback the background takes its colours from the current cover, and the liquid visibly refracts it, or a documented fallback is used.
- Chromatic aberration is visible at the liquid's edges while text stays sharp.
- Waves spread from behind the player in response to the real audio and settle on pause.
- Body can be repositioned and resized by pointer/touch.
- UI remains usable at common desktop and mobile viewport sizes.
- No console errors during normal usage.
