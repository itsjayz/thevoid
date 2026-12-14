import react from '@vitejs/plugin-react';
import { readdirSync } from 'node:fs';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // Which songs are present, so that the player lists only those it can play.
  define: { __AUDIO_FILES__: JSON.stringify(readdirSync('public/audio')) },
});
