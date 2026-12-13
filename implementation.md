# Implementation Plan — Liquid Frequency

Build incrementally. Each milestone must run before starting the next.

## Milestone 0 — Project foundation
- Initialize React, TypeScript, Vite.
- Install stack from `CLAUDE.md`.
- Add scripts for dev, typecheck, build.
- Create base layout, typography, tokens, responsive canvas container.
- Verify app runs and production build succeeds.

**Done when:** clean build and responsive shell.

## Milestone 1 — One liquid body, four forms
- Build the single SDF liquid body described in `architecture.md`.
- Add parameters for Card, iPod, Walkman and Phone, with smooth morphing between them.
- Add camera, key/rim lighting, environment reflections.
- Implement form selector buttons and keys 1/2/3/4.
- Keep forms stylized; do not model intricate physical hardware.
- Measure frame rate on desktop and on a phone.

**Done when:** the same body morphs between all four forms at a usable frame rate.

## Milestone 2 — Liquid materials
- Create the thick-liquid material: Fresnel rim, smooth highlights, refraction of the background.
- Add chromatic aberration at the rim and dense areas, keeping the centre clean.
- Add black and white themes, each with its own background.
- Ensure the silhouette stays visible on black, white and colourful backgrounds.

**Done when:** both material themes are visually distinct and legible.

## Milestone 3 — Fusion interaction
- Display the clear drop above and the black drop below on the neutral opening background.
- Support pointer/touch drag on either blob.
- On lead blob drag, attract the other blob.
- Build the eight fusion stages from `artdirection.md`, ending in the card form.
- Form the player by filling an invisible mould with liquid.
- Map black drop to black theme and background; clear drop to white theme and background.
- Add skip, replay, and the keyboard/button alternative to dragging.

**Done when:** both drag directions work and yield correct theme.

## Milestone 4 — Playback engine
- Use local demo track(s) via HTMLAudioElement.
- Implement play/pause, seek, progress, volume, track metadata.
- Add Web Audio analyser with bass-peak detection, ready for the waves.
- Add Media Session metadata/actions where supported.
- No autoplay with sound.

**Done when:** controls manipulate real audio and UI reflects actual playback.

## Milestone 5 — Cover colours, waves and glass controls
- Turn the album cover into the flowing background colour field, adjusted for each theme.
- Show the sharp cover on the player.
- Add subtle waves spreading from behind the player, driven by the analyser.
- Ease back to the theme colour and a still surface on pause.
- Integrate `@samasante/liquid-glass` for the controls after verifying its docs/API.
- Verify whether it can refract the WebGL background in the actual layered setup. If not, use the liquid shader for refraction and document it.
- Keep controls accessible in DOM.

**Done when:** the background matches the cover, bends through the liquid, and waves follow the real audio.

## Milestone 6 — Physical manipulation
- Drag to reposition player body.
- Pinch or resize handle to change size, morphing between forms as described in `design.md`.
- Settle into the nearest form on release, without flickering between two forms.
- Add grow/shrink keys.
- Keep playback buttons excluded from drag capture.
- Add reset pose.

**Done when:** enlarging the player by touch or mouse changes its form predictably, without interrupting playback.

### Decisions made while building
- One `size` value drives everything: pinch, corner handle, scroll, buttons and keys. Forms sit at 0, 1, 2 and 3; the proportions are in `src/components/liquid/forms.ts`.
- Playback controls are plain HTML placed on the liquid with the 3D camera's own matrix, so text stays sharp and accessible.
- The liquid shader refracts the background. `@samasante/liquid-glass` is used for the form selector only; it bends the live page in Chrome and Edge and falls back to frosted glass elsewhere.
- Songs are listed in `src/audio/tracks.ts`. To add one, put its audio and cover in `public/` and add an entry. Colours and beats are worked out from the files.

## Milestone 7 — Polish and QA
- Add hover/press feedback and reduced-motion behavior.
- Test desktop, tablet, mobile dimensions.
- Test keyboard navigation, visible focus, contrast.
- Test no-WebGL fallback.
- Fix console errors and memory leaks.
- Run typecheck/build.

**Done when:** all acceptance criteria in `CLAUDE.md` pass.

## Scope boundaries for initial release
Do not implement:
- Spotify/Apple Music integrations
- Accounts, backend, cloud playlists
- Full physically accurate fluid simulation
- Exact replicas of branded device hardware
- Elaborate audio-reactive particle systems
- Multiple simultaneous music sources

## Developer commands
```bash
pnpm dev
pnpm typecheck
pnpm build
```
