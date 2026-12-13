import { Pause, Play, SkipBack, SkipForward, Volume1, Volume2, VolumeX } from 'lucide-react';
import type { CSSProperties } from 'react';
import { audioEngine } from '../../audio/AudioEngine';
import { useTrack } from '../../audio/tracks';
import { usePlayerStore } from '../../store/playerStore';

function clock(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

const filled = (share: number) => ({ '--filled': `${share * 100}%` }) as CSSProperties;

/**
 * One set of controls for every form. CSS places the pieces: on the card's face,
 * on the iPod's wheel, under the Walkman's keys or down the phone's screen.
 */
export function PlaybackControls() {
  const form = usePlayerStore((s) => s.form);
  const { title, cover } = useTrack();
  return (
    <>
      {/* The Walkman's window belongs to the cassette reels alone. */}
      {form !== 'walkman' && <img key={cover} className="cover" src={cover} alt="Album cover" draggable={false} />}
      <div key={title} className="title">
        <strong>{title}</strong>
        <Artist />
      </div>
      <Progress />
      <Transport />
      {form === 'ipod' ? <VolumeSteps /> : <Volume />}
    </>
  );
}

function Artist() {
  const failed = usePlayerStore((s) => s.failed);
  const { artist } = useTrack();
  return <span role={failed ? 'alert' : undefined}>{failed ? 'This song could not be played' : artist}</span>;
}

function Progress() {
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  return (
    <div className="progress">
      <span>{clock(currentTime)}</span>
      <span>-{clock(duration - currentTime)}</span>
      <input
        type="range"
        aria-label="Position in the song"
        aria-valuetext={`${clock(currentTime)} of ${clock(duration)}`}
        min={0}
        max={duration || 1}
        step={0.1}
        value={currentTime}
        disabled={!duration}
        style={filled(duration ? currentTime / duration : 0)}
        onChange={(event) => audioEngine.seek(event.target.valueAsNumber)}
      />
    </div>
  );
}

function Transport() {
  const playing = usePlayerStore((s) => s.playing);
  return (
    <div className="transport">
      <button className="back" aria-label="Previous song" onClick={() => audioEngine.previous()}>
        <SkipBack aria-hidden="true" fill="currentColor" />
      </button>
      <button className="play" aria-label={playing ? 'Pause' : 'Play'} onClick={() => audioEngine.toggle()}>
        {playing ? <Pause aria-hidden="true" fill="currentColor" /> : <Play aria-hidden="true" fill="currentColor" />}
      </button>
      <button className="ahead" aria-label="Next song" onClick={() => audioEngine.next()}>
        <SkipForward aria-hidden="true" fill="currentColor" />
      </button>
    </div>
  );
}

function Volume() {
  const volume = usePlayerStore((s) => s.volume);
  const muted = usePlayerStore((s) => s.muted);
  const silent = muted || volume === 0;
  return (
    <div className="volume">
      <button aria-label="Mute" aria-pressed={muted} onClick={() => audioEngine.toggleMute()}>
        {silent ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
      </button>
      <input
        type="range"
        aria-label="Volume"
        min={0}
        max={1}
        step={0.01}
        value={muted ? 0 : volume}
        style={filled(muted ? 0 : volume)}
        onChange={(event) => audioEngine.setVolume(event.target.valueAsNumber)}
      />
    </div>
  );
}

/** On the iPod the top and bottom of the wheel change the volume. */
function VolumeSteps() {
  return (
    <div className="volume-steps">
      <button className="louder" aria-label="Volume up" onClick={() => audioEngine.changeVolume(0.1)}>
        <Volume2 aria-hidden="true" />
      </button>
      <button className="quieter" aria-label="Volume down" onClick={() => audioEngine.changeVolume(-0.1)}>
        <Volume1 aria-hidden="true" />
      </button>
    </div>
  );
}
