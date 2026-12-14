import { usePlayerStore } from '../store/playerStore';

export interface Track {
  title: string;
  artist: string;
  src: string;
  cover: string;
}

/** The songs, in playing order. Files live in public/. */
export const TRACKS: Track[] = [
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

export const useTrack = () => TRACKS[usePlayerStore((s) => s.track)];
