import { readTags } from './id3';
import type { Track } from './tracks';

/** Songs already imported, so that picking a file twice does not list it twice. */
const known = new Map<string, Track>();

/** Asks the browser itself whether it can play the file. */
function playable(src: string) {
  return new Promise<boolean>((resolve) => {
    const probe = new Audio();
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => resolve(true);
    probe.onerror = () => resolve(false);
    // Some phones wait for a tap before they read a file. Let those try to play it.
    setTimeout(() => resolve(true), 4000);
    probe.src = src;
  });
}

/** "Artist - Title.mp3" is how most music files are named. */
function readName(name: string) {
  const bare = name.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim();
  const [artist, ...title] = bare.split(/\s+[-–—]\s+/);
  return title.length ? { artist, title: title.join(' - ') } : { artist: '', title: bare };
}

/** A cover for songs that bring none: soft colours and rings, always the same for one title. */
async function drawCover(title: string) {
  const SIZE = 600;
  let seed = 7;
  for (const letter of title) seed = (seed * 31 + letter.charCodeAt(0)) % 9973;
  const hue = seed % 360;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('No 2D canvas');
  c.fillStyle = `hsl(${hue} 60% 22%)`;
  c.fillRect(0, 0, SIZE, SIZE);
  const spots = [[0.15, 0.2, 40, 60], [0.9, 0.35, 190, 52], [0.45, 1, 320, 58]];
  for (const [x, y, turn, light] of spots) {
    const glow = c.createRadialGradient(x * SIZE, y * SIZE, 0, x * SIZE, y * SIZE, SIZE * 0.75);
    glow.addColorStop(0, `hsl(${hue + turn} 85% ${light}%)`);
    glow.addColorStop(1, `hsl(${hue + turn} 85% ${light}% / 0)`);
    c.fillStyle = glow;
    c.fillRect(0, 0, SIZE, SIZE);
  }
  c.strokeStyle = 'rgb(255 255 255 / 0.55)';
  for (let ring = 1; ring <= 4; ring++) {
    c.lineWidth = 10 - ring * 2;
    c.beginPath();
    c.arc(SIZE / 2, SIZE / 2, ring * 52, 0, Math.PI * 2);
    c.stroke();
  }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
  if (!blob) throw new Error('Could not draw a cover');
  return blob;
}

/** Whether the browser can show this picture; some files carry broken covers. */
async function showable(src: string) {
  const image = new Image();
  image.src = src;
  return image.decode().then(() => true, () => false);
}

async function importSong(file: File): Promise<Track | null> {
  const key = `${file.name} ${file.size} ${file.lastModified}`;
  const before = known.get(key);
  if (before) return before;

  const src = URL.createObjectURL(file);
  if (!(await playable(src))) {
    URL.revokeObjectURL(src);
    return null;
  }
  const name = readName(file.name);
  const tags = await readTags(file).catch(() => ({ title: '', artist: '', cover: undefined }));
  const title = tags.title || name.title;
  let cover = tags.cover && URL.createObjectURL(tags.cover);
  if (cover && !(await showable(cover))) {
    URL.revokeObjectURL(cover);
    cover = undefined;
  }
  const track: Track = {
    title,
    artist: tags.artist || (tags.title ? '' : name.artist),
    src,
    cover: cover ?? URL.createObjectURL(await drawCover(title)),
  };
  known.set(key, track);
  return track;
}

/** Turns picked files into songs. Nothing is uploaded: the files stay on the device. */
export async function importSongs(files: File[]) {
  const songs = await Promise.all(files.map(importSong));
  const tracks = songs.filter((song) => song !== null);
  return { tracks, refused: songs.length - tracks.length };
}
