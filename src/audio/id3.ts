export interface Tags {
  title: string;
  artist: string;
  cover?: Blob;
}

/** Sizes in ID3 tags keep the top bit of every byte free. */
const syncsafe = (b: Uint8Array, at: number) => (b[at] << 21) | (b[at + 1] << 14) | (b[at + 2] << 7) | b[at + 3];
const plain = (b: Uint8Array, at: number) => ((b[at] << 24) | (b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]) >>> 0;

/** Undoes the zero byte that some taggers put after every 0xFF. */
function unsynced(b: Uint8Array) {
  const out = new Uint8Array(b.length);
  let length = 0;
  for (let i = 0; i < b.length; i++) {
    out[length++] = b[i];
    if (b[i] === 0xff && b[i + 1] === 0) i++;
  }
  return out.subarray(0, length);
}

const ENCODINGS = ['windows-1252', 'utf-16', 'utf-16be', 'utf-8'];

/** The first text of a frame whose first byte names the encoding. */
function text(b: Uint8Array) {
  return new TextDecoder(ENCODINGS[b[0]] ?? 'utf-8').decode(b.subarray(1)).split('\0')[0].trim();
}

function picture(b: Uint8Array<ArrayBuffer>, old: boolean) {
  // Encoding, type of image, kind of picture, description, then the image itself.
  let at = 4;
  let type = '';
  if (!old) {
    const end = b.indexOf(0, 1);
    if (end < 0) return undefined;
    type = new TextDecoder('latin1').decode(b.subarray(1, end));
    at = end + 1;
  }
  at += 1;
  const wide = b[0] === 1 || b[0] === 2;
  while (at < b.length && !(b[at] === 0 && (!wide || b[at + 1] === 0))) at += wide ? 2 : 1;
  at += wide ? 2 : 1;
  return at < b.length ? new Blob([b.slice(at)], { type: type.includes('/') ? type : 'image/jpeg' }) : undefined;
}

/** Title, artist and cover from the ID3v2 tag at the start of most MP3 files. */
export async function readTags(file: Blob): Promise<Tags> {
  const tags: Tags = { title: '', artist: '' };
  const head = new Uint8Array(await file.slice(0, 10).arrayBuffer());
  if (head.length < 10 || String.fromCharCode(head[0], head[1], head[2]) !== 'ID3') return tags;
  const version = head[3];
  const flags = head[5];
  let body = new Uint8Array(await file.slice(10, 10 + syncsafe(head, 6)).arrayBuffer());
  if (flags & 0x80 && version < 4) body = unsynced(body);

  let at = 0;
  if (flags & 0x40 && version > 2) at = version === 4 ? syncsafe(body, 0) : plain(body, 0) + 4;
  const old = version === 2; // three-letter names, shorter headers
  const header = old ? 6 : 10;
  while (at + header < body.length && body[at] !== 0) {
    const id = String.fromCharCode(...body.subarray(at, at + (old ? 3 : 4)));
    const size = old ? (body[at + 3] << 16) | (body[at + 4] << 8) | body[at + 5] : version === 4 ? syncsafe(body, at + 4) : plain(body, at + 4);
    const marks = old ? 0 : body[at + 9];
    let frame = body.slice(at + header, at + header + size);
    at += header + size;
    if (size === 0) continue;
    if (version === 4) {
      if (marks & 0x01) frame = frame.slice(4); // its length, repeated
      if (marks & 0x02) frame = unsynced(frame).slice();
    }
    if (id === 'TIT2' || id === 'TT2') tags.title = text(frame);
    else if (id === 'TPE1' || id === 'TP1') tags.artist = text(frame);
    else if ((id === 'APIC' || id === 'PIC') && !tags.cover) tags.cover = picture(frame, old);
  }
  return tags;
}
