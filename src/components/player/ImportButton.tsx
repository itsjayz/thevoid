import { Glass } from '@samasante/liquid-glass';
import { Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { audioEngine } from '../../audio/AudioEngine';
import { importSongs } from '../../audio/importSongs';

// Phones often leave a file's type empty, so the usual endings are listed as well.
const ACCEPT = 'audio/*,.mp3,.m4a,.aac,.wav,.flac,.ogg,.opus';

/** Adds songs from this device to the playlist and plays the first of them. */
export function ImportButton() {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const pick = () => {
    // Unlocks sound during the tap; choosing the file afterwards no longer counts as one.
    audioEngine.prepare();
    input.current?.click();
  };

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'i' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      pick();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(''), 5000);
    return () => clearTimeout(timer);
  }, [note]);

  const load = async (files: File[]) => {
    if (!files.length) return;
    setBusy(true);
    setNote('');
    try {
      const { tracks, refused } = await importSongs(files);
      if (tracks.length) audioEngine.add(tracks);
      if (refused) setNote(refused === 1 ? 'One file is not a song this browser can play' : `${refused} files are not songs this browser can play`);
    } catch (error) {
      console.warn('Could not import', error);
      setNote('Could not open that file');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="import">
      <Glass className="dock-glass">
        <button
          aria-label="Import songs from this device"
          title="Import songs"
          aria-keyshortcuts="i"
          aria-busy={busy}
          disabled={busy}
          onClick={pick}
        >
          <Upload size={18} aria-hidden="true" />
        </button>
      </Glass>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        multiple
        hidden
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = ''; // so the same file can be picked again
          void load(files);
        }}
      />
      <p role="status">{note}</p>
    </div>
  );
}
