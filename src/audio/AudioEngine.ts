import { usePlayerStore } from '../store/playerStore';
import { playlist, type Track } from './tracks';

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * Owns the audio element and its analyser. The interface reads playback state
 * from the store; the liquid reads `heardTime` directly, every frame.
 */
class AudioEngine {
  private audio = new Audio();
  private context: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private bins = new Uint8Array(0);

  constructor() {
    const { audio } = this;
    const { setPlayback } = usePlayerStore.getState();
    audio.preload = 'metadata';
    audio.src = playlist()[usePlayerStore.getState().track].src;
    audio.volume = usePlayerStore.getState().volume;
    audio.addEventListener('play', () => setPlayback({ playing: true, failed: false }));
    audio.addEventListener('pause', () => setPlayback({ playing: false }));
    audio.addEventListener('ended', () => this.change(1, true));
    audio.addEventListener('durationchange', () => setPlayback({ duration: audio.duration || 0 }));
    audio.addEventListener('timeupdate', () => setPlayback({ currentTime: audio.currentTime }));
    audio.addEventListener('volumechange', () => setPlayback({ volume: audio.volume, muted: audio.muted }));
    audio.addEventListener('error', () => setPlayback({ playing: false, failed: true }));
    this.connectMediaKeys();
  }

  /** Unlocks sound. Must run during a click or key press. */
  prepare() {
    this.connectAnalyser();
    this.context?.resume().catch(() => {});
  }

  /** Must follow a click or key press: browsers block sound until then. */
  async play() {
    this.connectAnalyser();
    try {
      await this.context?.resume();
      await this.audio.play();
    } catch (error) {
      // A pause that interrupts the start of playback is not a failure.
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        usePlayerStore.getState().setPlayback({ playing: false, failed: true });
      }
    }
  }

  pause() {
    this.audio.pause();
  }

  toggle() {
    if (this.audio.paused) void this.play();
    else this.pause();
  }

  next() {
    this.change(1);
  }

  /** Back to the start of the song, or to the one before if it has only just begun. */
  previous() {
    if (this.audio.currentTime > 3) this.seek(0);
    else this.change(-1);
  }

  /** Moves along the playlist, around the end if needed, and keeps playing. */
  private change(by: number, play = !this.audio.paused) {
    const { length } = playlist();
    this.open((usePlayerStore.getState().track + by + length) % length, play);
  }

  /** Puts songs at the end of the playlist and plays the first of them. */
  add(songs: Track[]) {
    const { imported, setPlayback } = usePlayerStore.getState();
    setPlayback({ imported: [...imported, ...songs.filter((song) => !imported.includes(song))] });
    this.open(playlist().indexOf(songs[0]), true);
  }

  private open(index: number, play: boolean) {
    this.audio.src = playlist()[index].src;
    usePlayerStore.getState().setPlayback({ track: index, currentTime: 0, duration: 0, failed: false });
    this.describe();
    if (play) void this.play();
  }

  seek(time: number) {
    if (!this.audio.duration) return;
    this.audio.currentTime = clamp(time, 0, this.audio.duration);
    usePlayerStore.getState().setPlayback({ currentTime: this.audio.currentTime });
  }

  skip(seconds: number) {
    this.seek(this.audio.currentTime + seconds);
  }

  setVolume(volume: number) {
    this.audio.volume = clamp(volume, 0, 1);
    this.audio.muted = false;
  }

  changeVolume(amount: number) {
    this.setVolume((this.audio.muted ? 0 : this.audio.volume) + amount);
  }

  toggleMute() {
    this.audio.muted = !this.audio.muted;
  }

  /** Remembers position and volume. Call the result to put them back. */
  remember() {
    const { currentTime, volume, muted } = this.audio;
    return () => {
      if (Math.abs(this.audio.currentTime - currentTime) > 1) this.seek(currentTime);
      this.audio.volume = volume;
      this.audio.muted = muted;
    };
  }

  /** The moment of the song that is reaching the listener's ears right now. */
  get heardTime() {
    // Sound leaves the speakers a little after the browser hands it over. Wireless
    // headphones can add a quarter of a second.
    const delay = this.context ? this.context.outputLatency || this.context.baseLatency || 0 : 0;
    return this.audio.currentTime - delay;
  }

  get audible() {
    return !this.audio.paused && !this.audio.muted && this.audio.volume > 0;
  }

  /** Low-end energy of the sound playing right now, 0 to 1. */
  readBass() {
    if (!this.analyser || this.audio.paused) return 0;
    this.analyser.getByteFrequencyData(this.bins);
    let low = 0;
    for (let i = 1; i <= 6; i++) low += this.bins[i]; // up to about 260 Hz
    return low / 6 / 255;
  }

  private connectAnalyser() {
    if (this.context || !('AudioContext' in window)) return;
    this.context = new AudioContext();
    this.analyser = this.context.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.55;
    this.bins = new Uint8Array(this.analyser.frequencyBinCount);
    this.context.createMediaElementSource(this.audio).connect(this.analyser).connect(this.context.destination);
  }

  /** Tells the system which song this is. */
  private describe() {
    if (!('mediaSession' in navigator)) return;
    const { title, artist, cover } = playlist()[usePlayerStore.getState().track];
    navigator.mediaSession.metadata = new MediaMetadata({ title, artist, artwork: [{ src: cover }] });
  }

  /** Lets keyboard media keys, headsets and lock screens control playback. */
  private connectMediaKeys() {
    if (!('mediaSession' in navigator)) return;
    const session = navigator.mediaSession;
    this.describe();
    const on = (action: MediaSessionAction, handler: MediaSessionActionHandler) => {
      try {
        session.setActionHandler(action, handler);
      } catch {
        // This browser does not know the action.
      }
    };
    on('play', () => void this.play());
    on('pause', () => this.pause());
    on('previoustrack', () => this.previous());
    on('nexttrack', () => this.next());
    on('seekbackward', (details) => this.skip(-(details.seekOffset ?? 10)));
    on('seekforward', (details) => this.skip(details.seekOffset ?? 10));
    on('seekto', (details) => this.seek(details.seekTime ?? 0));
  }
}

export const audioEngine = new AudioEngine();
