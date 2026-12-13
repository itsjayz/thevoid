# Art Direction — Liquid Frequency

## Concept
**Choose your liquid. Shape your sound.**

The brief asks for a liquid music player. Liquid has no fixed shape, so this player can take any shape. Two separate drops, one black and one clear, are pulled together by the user, collide, fuse, and become a music player with a body made of thick, transparent liquid.

## Mood
- Cinematic, tactile, calm, premium
- Macro water photography: shallow focus, soft backgrounds, sharp liquid edges
- Real 3D, not 2D animation: solid volumes, perspective, camera movement, reflections and depth. No drawn-on rings, lines or flat shapes
- No sci-fi ornament, no generic frosted-glass cards

## References
All files are in the project root. They guide mood, material and motion. Do not ship them in the app or copy their footage, characters or branding.

| File | Use it for |
|---|---|
| `WhatsApp Image 2026-12-14 at 12.19.36 AM.jpeg` | Own sketch: opening screen layout, then collide and fuse |
| `vidssave.com Gojo - … 720P.mp4` (about 0:15–0:26) | Staging of the fusion: two orbs, contact, rings, flare |
| `Screen Recording 2026-12-13 232011.mp4` | Look of the drops, opening background, mood of the fusion |
| `08f29f73-bcf3-4686-b794-5fa839526e90.mp4` | How the player forms: water filling an invisible mould |
| `From Klickpin.com- … .mp4` | Impact: crown splash, then rings expanding outward |
| `download (1).jpg` | First player form, control layout, background matching the cover |
| `Screen Recording 2026-12-13 232312.mp4` | Waves spreading from a player resting on liquid |
| `Screen Recording 2026-12-13 232530.mp4` | Thick liquid body: bubbles, dense rim, slow surface movement |
| `download (3).jpg`, `download (12).jpg` | Chromatic aberration at the edges |
| `YooniquePrints - Etsy.jpg` | Dark and clear liquid sharing one body |

## Material
The body is a high-viscosity liquid, closer to clear syrup or gel than to water or hard glass. It moves slowly, overshoots slightly, and settles.

### Black liquid
- Obsidian: dark core, glossy highlights, thinner and slightly translucent at the edges
- Never flat black plastic

### Clear liquid
- Transparent centre, with the background visibly bent through it
- Dark and bright edge lines define the silhouette, as in the droplet reference
- A few small suspended bubbles are welcome
- Blur alone is not a liquid cue

### Chromatic aberration
Rainbow colour comes from light bending through dense liquid. It is not a decorative gradient.
- Strongest at the rim and wherever the liquid is thick or sharply curved
- Almost absent in the flat centre, so text and cover stay clean
- Made by refracting red, green and blue by slightly different amounts
- Clearly visible at a glance, in both themes
- Increases briefly during the fusion and while the body is being stretched

## Backgrounds
| Moment | Background |
|---|---|
| Opening, before a choice | Soft, out-of-focus slate blue-grey, so both drops are readable |
| After dragging the black drop | Black |
| After dragging the clear drop | White |
| While music plays | Colours of the album cover |

While playing, the background is a large, soft, slowly flowing field made from the cover itself. The theme still shows: the black theme uses deeper versions of the colours, the white theme lighter ones. The sharp cover appears on the player, as in `download (1).jpg`. On pause, the background eases back to the theme colour.

## Fusion
Inspired by the staging of two energies combining. Our version uses black and clear liquid, with no characters and no copied frames.

1. **Pull:** two opposing forces. The drops circle each other, smaller and faster.
2. **Resist:** up close they press flat, shake and push each other apart. They never melt into a peanut shape.
3. **Slam:** they are forced together with a hard jolt. No flash of light.
4. **Burst:** they do not merge. Each drop bursts open into a torn, uneven sheet of water, one inside the other, with droplets thrown ahead. The camera looks down into the rings.
5. **Through:** the two cores shoot through each other and come out on opposite sides, joined by a band of liquid that stretches like a rubber band, slowing as it tightens. The camera drops level. The scene divides into black above and white below.
6. **Return:** the band lets go once and snaps back, faster and faster. Everything twists and is drawn into a single point. It never swings out a second time.
7. **Birth:** the cores drink the splash back in and become one new body, with black and clear swirling inside. Behind it the chosen colour floods over the other half like a liquid surface. No flash of light.
8. **Formation:** the liquid is thrown into an invisible mould, with uneven peaks climbing its walls, then settles.

Splashes follow `08f29f73-….mp4`: irregular edges, folds, holes and thick rims. Avoid regular waves, even rings and repeated spikes.

Target length is about 7 seconds and it can be skipped. No flashes: every change of light comes from the liquid itself.

## Forms
All forms are the same liquid changing shape, never separate objects swapped in.
- **Card:** wide rounded rectangle. Always the first form after the fusion.
- **iPod-inspired:** compact upright body with a control wheel
- **Walkman-inspired:** wider body with a cassette window, turning reels and tactile keys; the play key stays down while music plays
- **Phone:** tall transparent slab

## Waves while playing
- The player rests on a liquid surface. Music makes it vibrate and sends waves out **from behind it**.
- Waves follow the outline of the current form and fade with distance.
- Every beat starts one wave, exactly on the beat and always equally strong. Beats are mapped from the song beforehand (`src/audio/beatMap.ts`).
- Keep it subtle: noticed after a moment, never competing with the controls.
- Waves calm down to a still surface on pause.

## Lighting
- Large soft key light, with narrow rim lights to define edges
- Soft environment reflections
- The player casts a soft reflection onto the surface behind it

## Other motion
- Idle: slow float and slight surface movement
- Hover: small swell and highlight. Press: a dent that springs back
- Resizing: the liquid stretches, bulges and settles
- With `prefers-reduced-motion`: fade between stages, with no flare, split, camera movement or waves

## Typography
- Monospaced type (JetBrains Mono) for all interface text. Title first, artist second
- Text and icons stay sharp and undistorted on top of the liquid
- Light text on the black theme, dark text on the white theme, checked against the cover colours

## Quality bar
It should read as a real body of liquid at a glance. If an effect does not help the material, the music or the interaction, remove it.
