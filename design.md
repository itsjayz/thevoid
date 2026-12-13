# Design Specification — Liquid Frequency

## Product principles
1. **Material is interaction:** the liquid is the selector and transformation medium.
2. **One consistent audio state:** changing form or theme does not reset the track.
3. **The music colours the world:** the background takes its colours from the album cover, and the liquid player refracts it.
4. **Playful manipulation, clear controls:** exploration must not compromise playback usability.
5. **Progressive complexity:** the initial fusion is cinematic; the playback interface is practical.

## Main states

### A. Fusion / landing
- Neutral blue-grey, out-of-focus background
- Clear drop above, black drop below
- Layout follows frame 1 of the sketch `WhatsApp Image 2026-12-14 at 12.19.36 AM.jpeg` (rotate it upright): both drops on the vertical centre line, clear near the top, black near the bottom, equal size
- Prompt “Bring them close” centred in the empty space between them; it fades out as the drops approach
- The drops meet near the middle of the screen, one above the other, then collide and fuse (frame 2)
- Pointer/touch drag handles on both blobs
- Selected blob leads; counterpart is attracted
- Crossing the collision threshold triggers the fusion; releasing earlier lets both drops drift back
- Keyboard and button alternative: “Lead with black” / “Lead with clear”
- Skip and replay controls

### B. Fusion result
- The fused liquid always forms the card first
- Theme is determined by the liquid the user dragged:
  - Black drop dragged → black theme, black background
  - Clear drop dragged → white theme, white background
- Provide transition into player view without a hard scene cut

### C. Playback
- Background: soft, flowing colour field made from the album cover
- Liquid player above it, refracting the background
- Sharp album cover shown on the player
- Subtle waves spreading from behind the player, driven by the audio
- On pause, waves settle and the background returns to the theme colour
- Track title, artist, play/pause, previous/next, seek/progress, volume
- Form selector: Card / iPod-inspired / Walkman-inspired / Phone
- Theme selector or replay fusion to change material theme

### D. Manipulation
- Drag body to reposition
- Pinch, or drag a resize handle, to change size and form together
- Form buttons jump straight to a form
- Keyboard shortcuts for each form
- Clear reset-position and reset-scale actions

## Forms
These are design-inspired forms, not exact replicas. From smallest to largest:
1. **Card:** wide rounded rectangle, as in `download (1).jpg`. The default.
2. **iPod-inspired:** compact rounded body, circular wheel-inspired control arrangement
3. **Walkman-inspired:** cassette body, cassette window, tactile buttons
4. **Phone:** tall transparent slab, minimal controls

All forms share audio state and core accessibility behavior.

### Resizing changes the form
- Each form covers a range of sizes. Within its range, the player simply grows or shrinks.
- Near the edge of a range, the liquid starts to stretch toward the next form, so the change is visible before it happens.
- On release, it settles into the nearest form. A small dead zone prevents flickering between two forms.
- Controls fade out while the body is changing and return once it settles. Playback is never interrupted.

## Interaction rules
- Pointer drag should begin only from a defined manipulation region, not from playback buttons.
- Use pointer capture during drag where appropriate.
- Touch gestures: one-finger drag to move; two-finger pinch to resize and change form. Do not hijack browser scrolling outside the canvas.
- Buttons should have hover, focus, pressed, disabled states.
- Keyboard focus must be visible.
- Do not require color alone to distinguish black/clear theme.
- Keep track title and artist readable against the cover colours; use a subtle adaptive scrim only if needed.

## Suggested keyboard map
- Space: play/pause when focus is not in an editable control
- Left / Right: seek backward / forward by a small interval
- Up / Down: volume up / down
- N / P: next / previous song
- 1: Card
- 2: iPod-inspired form
- 3: Walkman-inspired form
- 4: Phone
- + / -: grow / shrink
- R: reset player position and return to the card
- Escape: exit manipulation/fusion mode where applicable

Display shortcuts in a small help popover; avoid hidden keyboard-only functionality.

## Responsive behavior
- Desktop: central hero object with compact supporting controls
- Tablet: scale player and keep controls reachable
- Mobile: support touch gestures, ensure playback controls do not overlap the form selector
- Respect safe-area insets where applicable

## Accessibility
- Semantic buttons and labels
- Keyboard support for all actions
- Reduced motion option
- Contrast checks for track metadata and control icons
- Provide non-3D fallback controls if WebGL is unavailable
