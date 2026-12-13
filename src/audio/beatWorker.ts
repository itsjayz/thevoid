import { findBeats } from './beatMap';

// Finding beats takes a moment of hard work. Here it cannot hold up the animation.
self.onmessage = (event: MessageEvent<Float32Array>) => self.postMessage(findBeats(event.data));
