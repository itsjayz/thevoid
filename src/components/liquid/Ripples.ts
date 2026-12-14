import { Vector2 } from 'three';
import { audioEngine } from '../../audio/AudioEngine';
import { readBeats } from '../../audio/beatMap';
import { playlist } from '../../audio/tracks';
import { usePlayerStore } from '../../store/playerStore';

const COUNT = 8;
/** Every beat pushes the surface equally hard. */
const STRENGTH = 0.75;

/**
 * Sends one wave out from behind the player on every beat of the song. The beats
 * are found beforehand, so a wave starts with the beat instead of reacting to it.
 * The shader draws the waves from the fixed list in `pulses`.
 */
export class Ripples {
  /** x: seconds since it started, y: strength. */
  readonly pulses = Array.from({ length: COUNT }, () => new Vector2(99, 0));
  /** 1 on the beat, then falling: the liquid itself is pushed as well. */
  kick = 0;

  /** Beat times of each song, by its index, as they become known. */
  private beats: (number[] | undefined)[] = [];
  private tried = new Set<number>();
  private loading = false;
  private heard = 0;
  private slot = 0;
  private usual = 0;
  private sinceLast = 99;

  /** Finds the beats of every song that still lacks them, the one now playing first. */
  async load() {
    if (this.loading) return; // it picks up new songs by itself
    this.loading = true;
    for (;;) {
      const songs = playlist();
      const index = [usePlayerStore.getState().track, ...songs.keys()].find((i) => !this.tried.has(i));
      if (index === undefined) break;
      this.tried.add(index);
      try {
        this.beats[index] = await readBeats(songs[index].src);
      } catch (error) {
        console.warn('Could not map the beats; following the bass instead', error);
      }
    }
    this.loading = false;
  }

  step(delta: number) {
    for (const pulse of this.pulses) pulse.x += delta;
    this.kick *= Math.exp(-delta * 7);
    this.sinceLast += delta;
    const now = audioEngine.heardTime;
    const before = this.heard;
    this.heard = now;
    if (!audioEngine.audible) return;
    const beats = this.beats[usePlayerStore.getState().track];
    if (beats) this.followBeats(beats, before, now);
    else this.followBass(delta);
  }

  private followBeats(beats: number[], before: number, now: number) {
    // After a jump in the song, carry on from the new place.
    if (now <= before || now - before > 0.3) return;
    let low = 0;
    let high = beats.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (beats[middle] <= before) low = middle + 1;
      else high = middle;
    }
    // Starting it at its true age keeps it on time even when a frame is late.
    if (beats[low] <= now && this.sinceLast > 0.15) this.start(now - beats[low]);
  }

  /** Only used when the song could not be analysed. */
  private followBass(delta: number) {
    const bass = audioEngine.readBass();
    if (bass > 0.12 && bass > this.usual * 1.07 + 0.015 && this.sinceLast > 0.34) this.start(0);
    this.usual += (bass - this.usual) * (1 - Math.exp(-delta * 2.2));
  }

  private start(age: number) {
    this.pulses[this.slot].set(age, STRENGTH);
    this.slot = (this.slot + 1) % COUNT;
    this.sinceLast = 0;
    this.kick = 1;
  }
}
