import { create } from 'zustand';
import type { Track } from '../audio/tracks';

export type Theme = 'black' | 'white';
export type Form = 'card' | 'ipod' | 'walkman' | 'phone';
export type Stage = 'opening' | 'fusing' | 'formed';

export interface Playback {
  /** Index in playlist(). */
  track: number;
  playing: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  /** The audio file could not be loaded or played. */
  failed: boolean;
  /** Songs from this device. They last until the page is closed. */
  imported: Track[];
}

interface PlayerState extends Playback {
  stage: Stage;
  /** Set by the drop the user leads with. Null until a choice is made. */
  theme: Theme | null;
  form: Form;
  /** Whether the player has left its first place, size or form. */
  moved: boolean;
  setStage: (stage: Stage) => void;
  setForm: (form: Form) => void;
  setMoved: (moved: boolean) => void;
  setPlayback: (playback: Partial<Playback>) => void;
  beginFusion: (theme: Theme) => void;
  reset: () => void;
}

export const usePlayerStore = create<PlayerState>((set) => ({
  stage: 'opening',
  theme: null,
  form: 'card',
  moved: false,
  track: 0,
  playing: false,
  currentTime: 0,
  duration: 0,
  volume: 0.8,
  muted: false,
  failed: false,
  imported: [],
  setStage: (stage) => set({ stage }),
  setForm: (form) => set({ form }),
  setMoved: (moved) => set({ moved }),
  setPlayback: (playback) => set(playback),
  beginFusion: (theme) => set({ stage: 'fusing', theme }),
  reset: () => set({ stage: 'opening', theme: null, form: 'card', moved: false }),
}));
