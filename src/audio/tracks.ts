import { usePlayerStore } from '../store/playerStore';

export interface Track {
  title: string;
  artist: string;
  src: string;
  cover: string;
  /** Attribution that the song's licence asks for. */
  credit?: string;
}

/** A song of the playlist, with free music to play where its file is not there. */
type Slot = Track & { standIn?: Track };

/** File names in public/audio, filled in by vite.config.ts. */
declare const __AUDIO_FILES__: string[];

/** Kevin MacLeod's music: free to use with this credit. */
const macleod = (title: string, file: string, cover: string): Track => ({
  title,
  artist: 'Kevin MacLeod',
  src: `/audio/${file}.mp3`,
  cover: `/covers/${cover}.jpg`,
  credit: `"${title}" Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0, creativecommons.org/licenses/by/4.0`,
});

/** The songs, in playing order. Files live in public/. */
const SONGS: Slot[] = [
  {
    title: 'On & On',
    artist: 'Cartoon, Jéja ft. Daniel Levi',
    src: '/audio/on-and-on.mp3',
    cover: '/covers/on-and-on.jpg',
    credit: 'Song: Cartoon, Jéja - On & On (feat. Daniel Levi) [NCS Release]. Music provided by NoCopyrightSounds. Free Download/Stream: ncs.io/onandon',
  },
  {
    title: 'did i tell u that i miss u',
    artist: 'adore',
    src: '/audio/did-i-tell-u-that-i-miss-u.mp3',
    cover: '/covers/did-i-tell-u-that-i-miss-u.jpg',
    standIn: macleod('One Sly Move', 'one-sly-move', 'did-i-tell-u-that-i-miss-u'),
  },
  {
    title: 'I Wanna Be Yours',
    artist: 'Arctic Monkeys',
    src: '/audio/i-wanna-be-yours-instrumental.mp3',
    cover: '/covers/arctic-monkeys-am.jpg',
    standIn: macleod('Groove Grove', 'groove-grove', 'arctic-monkeys-am'),
  },
  {
    title: 'Beautiful Now',
    artist: 'Zedd ft. Jon Bellion',
    src: '/audio/beautiful-now.mp3',
    cover: '/covers/beautiful-now.jpg',
    standIn: macleod('Nonstop', 'nonstop', 'beautiful-now'),
  },
];

/** The built-in songs: your own where their files are present, the stand-ins everywhere else. */
export const TRACKS: Track[] = SONGS.map((song) =>
  __AUDIO_FILES__.includes(song.src.replace('/audio/', '')) ? song : (song.standIn ?? song),
);

/** Every song there is now: the built-in ones, then those imported from the device. */
export const playlist = () => [...TRACKS, ...usePlayerStore.getState().imported];

export const useTrack = () => usePlayerStore((s) => TRACKS[s.track] ?? s.imported[s.track - TRACKS.length]);
