import { usePlayerStore } from '../store/playerStore';

export interface Track {
  title: string;
  artist: string;
  src: string;
  cover: string;
}

/** File names in public/audio, filled in by vite.config.ts. */
declare const __AUDIO_FILES__: string[];

/** The songs, in playing order. Files live in public/. */
const SONGS: Track[] = [
  // NoCopyrightSounds release: https://ncs.io/onandon
  {
    title: 'On & On',
    artist: 'Cartoon, Jéja ft. Daniel Levi',
    src: '/audio/on-and-on.mp3',
    cover: '/covers/on-and-on.jpg',
  },
  {
    title: 'did i tell u that i miss u',
    artist: 'adore',
    src: '/audio/did-i-tell-u-that-i-miss-u.mp3',
    cover: '/covers/did-i-tell-u-that-i-miss-u.jpg',
  },
  {
    title: 'I Wanna Be Yours',
    artist: 'Arctic Monkeys',
    src: '/audio/i-wanna-be-yours-instrumental.mp3',
    cover: '/covers/arctic-monkeys-am.jpg',
  },
  {
    title: 'Beautiful Now',
    artist: 'Zedd ft. Jon Bellion',
    src: '/audio/beautiful-now.mp3',
    cover: '/covers/beautiful-now.jpg',
  },
];

const present = SONGS.filter(({ src }) => __AUDIO_FILES__.includes(src.replace('/audio/', '')));

/** Only the songs whose files are there. The shared site does not have them all. */
export const TRACKS = present.length ? present : SONGS;

export const useTrack = () => TRACKS[usePlayerStore((s) => s.track)];
