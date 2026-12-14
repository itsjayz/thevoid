# Liquid Frequency

An experimental music player with a body of thick, transparent 3D liquid.

Drag the clear drop and the black drop together. They burst, merge and fill a glass
card. Resize it and it becomes an iPod, a Walkman, then a phone. While music plays, the
background takes on the album cover's colours and waves spread from behind the player
on the beat. Lead with the black drop for a black theme, or the clear one for white.

## Run it

```bash
pnpm install
pnpm dev
```

`pnpm typecheck` checks the types and `pnpm build` makes a production build.

## Music

*On & On* is included. The other three songs are not: a free track by Kevin MacLeod
plays in each one's place. To hear your own, put these files in `public/audio/` and
restart, or list your own songs in `src/audio/tracks.ts`:

| Song | Your file | Plays without it |
| --- | --- | --- |
| 2 | `did-i-tell-u-that-i-miss-u.mp3` | One Sly Move |
| 3 | `i-wanna-be-yours-instrumental.mp3` | Groove Grove |
| 4 | `beautiful-now.mp3` | Nonstop |

The round button beside the bottom bar plays songs straight from your device, with the title, artist and
cover stored in the file. Nothing is uploaded, and they are gone after a reload.

### Credits

Song: Cartoon, Jéja - On & On (feat. Daniel Levi) [NCS Release]  
Music provided by NoCopyrightSounds  
Free Download/Stream: https://ncs.io/onandon

"One Sly Move", "Groove Grove" and "Nonstop" Kevin MacLeod (incompetech.com)  
Licensed under Creative Commons: By Attribution 4.0 License  
http://creativecommons.org/licenses/by/4.0/

## Controls

| Input | Action |
| --- | --- |
| Drag | Move the player |
| Pinch, scroll or pull the corner | Resize it and change its form |
| `1` to `4` | Card, iPod, Walkman, phone |
| `+` `−` | Resize |
| `Space` | Play or pause |
| `←` `→` | Back or forward 5 seconds |
| `↑` `↓` | Volume |
| `P` `N` | Previous or next song |
| `R` | Reset position and size |
| `I` or the round button by the bottom bar | Play songs from your device |

## Built with

React, TypeScript, Vite, Three.js with React Three Fiber, GLSL, GSAP, React Spring,
Zustand and the Web Audio API.
