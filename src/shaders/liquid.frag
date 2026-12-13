// One 3D liquid body, described by a distance function and raymarched from a real
// perspective camera. All lighting is computed in linear colour.
uniform vec2 uRes;
uniform float uTime;
// Always 0. Starting loops from it stops compilers from unrolling them, which
// would take many seconds on Windows.
uniform int uZero;
uniform mat4 uCamera; // camera matrixWorld
uniform float uTan; // tan(fov / 2)
uniform samplerCube uLights; // studio lights, rendered once by drei's Environment

uniform vec4 uClear; // centre, radius
uniform vec4 uBlack;
uniform vec4 uStretchClear; // axis, amount (negative: squashed)
uniform vec4 uStretchBlack;
uniform vec4 uSheetClear; // height, outer radius, hole radius, thickness
uniform vec4 uSheetBlack;
uniform float uTear;
uniform float uTwist;
uniform float uJet;
uniform float uTremble;
uniform sampler3D uNoise; // smooth, tiling
uniform sampler2D uOutline; // torn edge around a sheet: outer, hole, rim weight
uniform vec4 uForm; // half width, half height, half depth, corner radius
uniform vec4 uSkin; // bulge, then moulded details: iPod, Walkman, phone
uniform vec3 uPlace; // where the user has put the player
uniform vec2 uLag; // how far its edges trail while it is moved
uniform vec3 uPalette[5]; // the album cover's colours, dark to light
uniform float uCover; // 0: theme background, 1: cover colours
uniform vec2 uPulses[8]; // one wave per beat: age in seconds, strength
uniform float uReel; // angle of the cassette reels
uniform float uPress; // 1: the play key is held down
uniform float uBlend;
uniform float uFill;
uniform float uSlosh;
uniform float uMixed;
uniform float uSwirl;
uniform float uWhite;
uniform float uThemeMix;
uniform float uSplit;
uniform float uFlood; // how far the winning colour covers the other half
uniform float uDispersion;
uniform vec3 uBox; // half size of a box that contains the body

const float IOR = 1.36;
const float BACKDROP = 1.6; // distance behind the centre, along the view

float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
// Explicit mip levels matter: plain texture() needs neighbouring pixels, which
// makes the GPU run the liquid's shading even where there is only background.
float noise(vec3 p) { return textureLod(uNoise, p / 8.0, 0.0).r; }

// ---------------------------------------------------------------- liquid body

float dropSDF(vec3 p, vec4 c, vec4 stretch, float phase) {
  if (c.w < 0.002) return 1e3;
  p -= c.xyz;
  if (abs(stretch.w) > 0.001) {
    // Longer along the axis means thinner around it, and the other way round.
    vec3 along = stretch.xyz * dot(p, stretch.xyz);
    p = along / (1.0 + stretch.w) + (p - along) * (1.0 + 0.4 * stretch.w);
  }
  // Slow surface movement, scaled to the drop.
  vec3 q = p / c.w;
  float wobble = sin(q.x * 2.1 + uTime * 0.9 + phase) * sin(q.y * 2.4 - uTime * 0.7 + phase)
    + 0.6 * sin(q.z * 2.3 + uTime * 0.6 + phase) * sin(q.x * 1.7 - uTime * 0.5);
  float d = length(p) - c.w * (1.0 + 0.03 * wobble);
  if (uTremble > 0.001 && d < 0.1) d += uTremble * c.w * 0.22 * (noise(q * 1.8 + vec3(phase, uTime * 5.0, 0.0)) - 0.5);
  return d;
}

float roundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
// 1 inside an outline, 0 outside, with a soft step between.
float inside(float d, float soft) { return 1.0 - smoothstep(-soft, soft, d); }

// Height of the details moulded into the front face.
float relief(vec2 p) {
  float h = 0.0;
  if (uSkin.y > 0.01) {
    // A screen above a dished wheel with a domed button in its middle.
    float r = length(p + vec2(0.0, uForm.y * 0.42));
    float hub = uForm.x * 0.24;
    float button = inside(r - hub, 0.012);
    float wheel = inside(r - uForm.x * 0.68, 0.012) * (1.0 - button);
    float screen = inside(roundBox(p - vec2(0.0, uForm.y * 0.46), vec2(uForm.x * 0.8, uForm.y * 0.38), 0.035), 0.01);
    h += uSkin.y * (0.006 * button * (1.0 - r * r / (hub * hub)) - 0.016 * wheel - 0.014 * screen);
  }
  if (uSkin.z > 0.01) {
    // A cassette window with two toothed reels.
    vec2 w = p - vec2(0.0, uForm.y * 0.16);
    float window = inside(roundBox(w, vec2(uForm.x * 0.72, uForm.y * 0.5), 0.06), 0.02);
    vec2 reel = vec2(abs(w.x) - uForm.x * 0.34, w.y);
    float r = length(reel);
    float teeth = uForm.x * (0.09 + 0.02 * cos(6.0 * (atan(reel.y, w.x < 0.0 ? -reel.x : reel.x) + uReel)));
    float ring = inside(r - uForm.x * 0.2, 0.016) * (1.0 - inside(r - teeth, 0.018));
    h += uSkin.z * (0.026 * ring - 0.034 * window);
  }
  if (uSkin.w > 0.01) {
    // One pane of glass set into a slim frame, with a speaker slot.
    float pane = inside(roundBox(p, uForm.xy - 0.03, max(uForm.w - 0.03, 0.01)), 0.006);
    float slot = inside(roundBox(p - vec2(0.0, uForm.y - 0.075), vec2(uForm.x * 0.16, 0.009), 0.009), 0.006);
    h -= uSkin.w * (0.006 * pane + 0.01 * slot);
  }
  return h;
}

float formSDF(vec3 p) {
  // While it is moved, the rim trails behind the middle.
  vec2 far = clamp(p.xy / uForm.xy, -1.2, 1.2);
  p.xy += uLag * dot(far, far) * 0.5;
  vec2 q = abs(p.xy) - uForm.xy + uForm.w;
  float outline = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uForm.w;
  // Surface tension: the body is fullest in the middle.
  vec2 s = clamp(p.xy / uForm.xy, -1.0, 1.0);
  float depth = uForm.z * (1.0 - uSkin.x + uSkin.x * (1.0 - s.x * s.x) * (1.0 - s.y * s.y));
  // Details are only worth working out close to the front face.
  bool front = uSkin.y + uSkin.z + uSkin.w > 0.01 && outline < 0.0 && abs(p.z - depth) < 0.06;
  if (front) depth += relief(p.xy);
  float edge = uForm.z * 0.7;
  vec2 w = vec2(outline, abs(p.z) - depth) + edge;
  float d = length(max(w, 0.0)) + min(max(w.x, w.y), 0.0) - edge;
  if (front) d *= 0.7; // the steps make the height field steep
  if (uSkin.z > 0.01) {
    // Four keys along the top. They sink into the body as the form melts.
    float pitch = uForm.x * 0.3;
    float key = clamp(floor(p.x / pitch), -2.0, 1.0);
    float down = key == -1.0 ? 0.02 * uPress : 0.0;
    vec3 k = vec3(p.x - pitch * (key + 0.5), p.y - uForm.y - 0.095 * uSkin.z + 0.09 + down, p.z);
    vec3 b = abs(k) - vec3(pitch * 0.4, 0.03, uForm.z * 0.5) + 0.014;
    d = smin(d, length(max(b, 0.0)) + min(max(b.x, max(b.y, b.z)), 0.0) - 0.014, 0.012);
  }
  return d;
}

// A drop burst open: a thin, uneven sheet of liquid with a heavier rim, torn
// edges, and droplets thrown ahead of it.
float sheetSDF(vec3 p, vec4 sheet, float seed, float lean) {
  if (sheet.w < 0.0005) return 1e3;
  float rho = length(p.xz) + 1e-4;
  float bow = lean * rho * rho;
  // Far from the sheet a rough distance is enough and much cheaper.
  float rough = max(abs(p.y - sheet.x - bow) - 0.16, rho - sheet.y * 1.5);
  if (rough > 0.04) return rough * 0.85;
  float twist = uTwist * exp(-rho * 1.5);
  float c = cos(twist), s = sin(twist);
  p.xz = mat2(c, -s, s, c) * p.xz;

  float folds = (noise(vec3(p.xz * 2.4, seed + uTime * 0.35)) - 0.5) * 0.24 * smoothstep(0.08, 0.5, rho);
  float y = p.y - sheet.x - bow - folds;
  // Above or below the sheet, its outline does not matter yet.
  if (abs(y) > 0.12) return (abs(y) - 0.07) * 0.75;

  // Two outlines slide past each other, so the edge keeps flowing.
  float turn = atan(p.z, p.x) / 6.28319;
  float row = seed < 3.0 ? 0.25 : 0.75;
  vec3 edge = 0.5 * (textureLod(uOutline, vec2(turn + uTime * 0.012, row), 0.0).rgb + textureLod(uOutline, vec2(turn * -1.0 + uTime * 0.016, row), 0.0).rgb);
  float outer = sheet.y * edge.r;
  float inner = min(sheet.z * edge.g, outer);


  float past = abs(rho - 0.5 * (outer + inner)) - 0.5 * (outer - inner);
  float spine = length(vec2(max(past, 0.0), y));
  if (spine > sheet.w * 2.0 + 0.05 && rho < sheet.y * 0.8) return (spine - sheet.w * 2.0) * 0.6;
  float rim = exp(-past * past / 0.0016);
  float web = noise(p * vec3(4.6, 3.0, 4.6) + seed * 2.0);
  float thickness = sheet.w * (0.3 + 0.8 * web + 0.9 * rim * edge.b) - sheet.w * uTear * 2.2 * smoothstep(0.5, 0.72, web);
  float d = spine - thickness;
  if (rho < sheet.y * 0.8) return d * 0.6;

  // One droplet per angular sector, each with its own size, height and reach.
  const float SECTORS = 23.0;
  float sector = floor(turn * SECTORS);
  vec3 h = fract(sin((sector + seed * 17.0) * vec3(12.99, 78.23, 37.72)) * 4375.85);
  float at = (sector + 0.5 + (h.x - 0.5) * 0.5) / SECTORS * 6.28319;
  float reach = sheet.y * (0.95 + 0.5 * h.y);
  vec3 bead = vec3(cos(at) * reach, sheet.x + lean * reach * reach * 0.7 + (h.z - 0.5) * 0.16, sin(at) * reach);
  d = smin(d, length(p - bead) - sheet.w * (0.25 + 1.1 * h.x * h.x), 0.02);
  return d * 0.6;
}

// The elastic band of liquid between the two cores. It swells where it meets them
// and thins in the middle as it is stretched, but holds until they are pulled back.
float jetSDF(vec3 p) {
  float low = min(uClear.y, uBlack.y);
  float high = max(uClear.y, uBlack.y);
  float y = clamp(p.y, low, high);
  float core = uClear.w;
  float ends = exp(-min(y - low, high - y) / (core * 1.1));
  float radius = uJet * (0.65 + 0.7 * noise(vec3(y * 5.0, uTime * 0.6, 2.5))) + core * 0.6 * ends;
  float slack = smoothstep(0.0, 0.25, high - y) * smoothstep(0.0, 0.25, y - low);
  vec2 sway = 0.02 * slack * vec2(sin(y * 6.0 + uTime * 2.0), cos(y * 5.0 - uTime * 1.6));
  return (length(p - vec3(sway.x, y, sway.y)) - radius) * 0.75;
}

// Distance to the clear liquid (x) and to the black liquid (y).
vec2 liquids(vec3 p) {
  vec2 d = vec2(dropSDF(p, uClear, uStretchClear, 0.0), dropSDF(p, uBlack, uStretchBlack, 2.4));
  if (uSheetClear.w > 0.0005) {
    d.x = smin(d.x, sheetSDF(p, uSheetClear, 1.3, -0.2), 0.03);
    d.y = smin(d.y, sheetSDF(p, uSheetBlack, 5.1, 0.22), 0.03);
  }
  if (uJet > 0.0005) {
    float jet = jetSDF(p);
    float nearBlack = clamp((p.y - uClear.y) / (uBlack.y - uClear.y + 1e-4), 0.0, 1.0);
    d.x = smin(d.x, jet + 0.03 * nearBlack, 0.03);
    d.y = smin(d.y, jet + 0.03 * (1.0 - nearBlack), 0.03);
  }
  return d;
}

float map(vec3 p) {
  vec2 both = liquids(p);
  float d = smin(both.x, both.y, uBlend);

  if (uFill > 0.001) {
    float form = formSDF(p);
    if (uFill < 0.999) {
      // Only the part of the mould below the liquid's surface is filled.
      float level = mix(-uForm.y - 0.06, uForm.y + 0.14, uFill);
      // It surges up the sides in uneven peaks, like water thrown into a box.
      float crest = noise(vec3(p.x * 3.2 - uTime * 0.9, uTime * 0.8, p.z * 4.0)) - 0.45;
      float spikes = noise(vec3(p.x * 8.5 + uTime * 0.6, uTime * 1.1, p.z * 5.0 + 3.0));
      float wall = pow(abs(p.x) / uForm.x, 3.0);
      float wave = (0.5 * crest + 0.26 * spikes * spikes + 0.14 * wall) * smoothstep(0.0, 0.4, uFill);
      form = smax(form, (p.y - level - wave * uSlosh) * 0.55, 0.035);
    }
    // Folds running through the body while it settles, and a slow swell after.
    if (uSlosh > 0.001) form += uSlosh * 0.07 * (noise(p * vec3(4.0, 4.0, 5.0) + vec3(uTime * 0.8, -uTime * 1.3, 0.0)) - 0.5);
    form += 0.0022 * sin(p.x * 7.0 + uTime * 0.7) * sin(p.y * 8.0 - uTime * 0.8);
    d = smin(d, form, 0.09);
  }
  return d;
}

vec3 normalAt(vec3 p) {
  // Sheets are shaped by a noise texture; a wider step hides its texels.
  // The moulded details have tight edges that would sparkle.
  float width = uSheetClear.w > 0.0005 ? 0.007 : 0.0015 + 0.0035 * max(uSkin.y, uSkin.z);
  // Four samples in a loop, so the compiler keeps a single copy of map().
  vec3 n = vec3(0.0);
  for (int i = uZero; i < 4; i++) {
    vec3 e = 2.0 * vec3(float(((i + 3) >> 1) & 1), float((i >> 1) & 1), float(i & 1)) - 1.0;
    n += e * map(p + e * width);
  }
  return normalize(n);
}

// -------------------------------------------------------------- surroundings

// Slow folds of the album cover's colours.
vec3 coverField(vec2 uv) {
  float t = uTime * 0.07;
  vec2 q = uv * 0.85;
  q += 0.5 * sin(q.yx * vec2(1.5, 1.9) + vec2(t * 1.3, 1.7 - t));
  q += 0.28 * sin(q.yx * vec2(2.6, 2.1) + vec2(3.1 - t * 1.6, t * 1.1));
  float sweep = 0.5 + 0.5 * sin(q.x * 1.5 - q.y * 2.1 + t * 2.0);
  float cross = 0.5 + 0.5 * sin(q.x * 1.9 + q.y * 1.3 - t * 1.4 + 2.2);
  vec3 col = mix(uPalette[1], uPalette[3], smoothstep(0.1, 0.85, sweep));
  col = mix(col, uPalette[2], smoothstep(0.45, 0.95, cross));
  col = mix(col, uPalette[4], smoothstep(0.72, 1.0, sweep) * smoothstep(0.2, 0.8, cross));
  col = mix(col, uPalette[0], 0.8 * smoothstep(0.3, 0.0, sweep) * smoothstep(0.7, 0.1, cross));
  // Keep the theme: deep and rich on black, airy on white.
  vec3 deep = col * col * 0.3 + col * 0.045;
  // Dark covers are lifted further, so dark text stays readable on them.
  float dark = 1.0 - smoothstep(0.0, 0.4, dot(col, vec3(0.3, 0.59, 0.11)));
  vec3 airy = mix(col, vec3(0.95), 0.22 + 0.2 * dark);
  return mix(deep, airy, uWhite);
}

// Waves running outward from the player's outline: direction and slope.
vec3 waves(vec2 uv, vec2 pan) {
  vec2 p = uv - pan - (uPlace * mat3(uCamera)).xy;
  vec2 b = max(uForm.xy - uForm.w, 0.01);
  vec2 away = p - clamp(p, -b, b);
  float d = length(away);
  vec2 n = away / max(d, 0.02);
  d -= uForm.w;
  // One ring for each beat, and nothing between, so the rhythm stays readable.
  float slope = 0.0;
  for (int i = uZero; i < 8; i++) {
    float age = uPulses[i].x;
    if (age > 3.5) continue;
    float x = d - age * 0.52;
    float width = 0.07 + age * 0.03;
    slope += uPulses[i].y * exp(-x * x / (width * width)) * sin(x * 30.0) * exp(-age * 0.95) * min(age * 25.0, 1.0);
  }
  return vec3(n, slope * uCover);
}

vec3 backdrop(vec2 uv, vec2 pan) {
  // Out-of-focus blue-grey water for the opening.
  float g = smoothstep(-1.2, 1.2, uv.y + 0.25 * sin(uv.x * 1.3 + 0.6 + uTime * 0.05));
  vec3 neutral = mix(vec3(0.085, 0.105, 0.2), vec3(0.47, 0.54, 0.71), g);
  neutral *= 1.0 + 0.35 * exp(-pow((uv.y + 0.16 - uv.x * 0.22) / 0.2, 2.0));
  neutral *= 1.0 - 0.25 * exp(-pow((uv.y - 0.36 + uv.x * 0.3) / 0.22, 2.0));
  neutral *= 1.0 - 0.3 * smoothstep(0.7, 2.2, length(uv));

  float r = length(uv);
  vec3 dark = vec3(0.0012, 0.0013, 0.0018) + vec3(0.0055, 0.006, 0.0085) * exp(-r * r * 1.3);
  vec3 light = mix(vec3(0.93, 0.935, 0.95), vec3(0.66, 0.68, 0.72), smoothstep(0.2, 2.0, r));
  vec3 col = mix(neutral, mix(dark, light, uWhite), uThemeMix);
  if (uCover > 0.003) {
    // The surface tilts with each wave, which bends the colours and catches light.
    vec3 wave = waves(uv, pan);
    vec3 cover = coverField(uv + wave.xy * wave.z * 0.16);
    float lit = wave.z * dot(wave.xy, normalize(vec2(-0.5, 0.85)));
    cover *= 1.0 + 0.5 * lit;
    cover += max(lit, 0.0) * max(lit, 0.0) * mix(0.16, 0.25, uWhite);
    col = mix(col, cover, uCover);
  }

  // The cores have swapped sides, and each half takes the colour of the one it
  // received: black above, white below.
  // The line between them is a liquid surface: it heaves while one side floods.
  float level = mix(-1.9, 1.9, uWhite) * uFlood;
  float heave = sin(3.14159 * uFlood);
  level += heave * (0.11 * sin(uv.x * 2.3 + uTime * 2.6) + 0.06 * sin(uv.x * 4.9 - uTime * 3.4) + 0.16 * exp(-uv.x * uv.x * 3.0) * (uWhite * 2.0 - 1.0));
  vec3 halves = mix(vec3(0.85, 0.87, 0.92), vec3(0.003, 0.003, 0.005), smoothstep(-0.07, 0.07, uv.y - level));
  return mix(col, halves, uSplit);
}

// The studio lights without hard edges, for light that passes through the liquid.
vec3 softLights(vec3 rd) {
  float top = exp(-9.0 * (1.0 - dot(rd, normalize(vec3(-0.45, 0.7, 0.5)))));
  float right = exp(-60.0 * pow(rd.x - 0.93, 2.0)) * exp(-3.0 * rd.y * rd.y);
  float left = exp(-70.0 * pow(rd.x + 0.95, 2.0)) * exp(-3.0 * rd.y * rd.y);
  float low = exp(-14.0 * (1.0 - dot(rd, normalize(vec3(0.15, -0.95, -0.25)))));
  return vec3(0.96, 0.98, 1.0) * (2.2 * top + 1.6 * right + 0.9 * left + 0.8 * low);
}

// Everything around the body: studio lights plus the room's ambient colour.
vec3 room(vec3 rd, bool mirrored) {
  vec3 neutral = mix(vec3(0.02, 0.026, 0.055), vec3(0.5, 0.56, 0.72), smoothstep(-0.5, 0.9, rd.y));
  neutral *= 1.0 - 0.75 * smoothstep(0.5, 0.95, abs(rd.x));
  // Dark cards at the sides draw the edges of clear liquid on a white set.
  float card = smoothstep(0.35, 0.8, max(abs(rd.x), abs(rd.y) * 0.95));
  vec3 ambient = mix(neutral, mix(vec3(0.004, 0.005, 0.008), mix(vec3(0.85), vec3(0.05, 0.055, 0.07), card), uWhite), uThemeMix);
  // The coloured surroundings light the liquid from all sides.
  if (uCover > 0.003) ambient = mix(ambient, mix(uPalette[2], uPalette[3], 0.5 + 0.5 * rd.y) * mix(0.16, 0.8, uWhite), 0.75 * uCover);
  // Broad, edgeless light in front: a soft sheen that slides across the player's
  // face as the camera moves.
  bool crisp = mirrored && uSheetClear.w < 0.0005;
  float sheen = !crisp ? 0.0 : pow(max(dot(rd, normalize(vec3(0.72, 0.12, 0.68))), 0.0), 9.0);
  vec3 lights = (crisp ? textureLod(uLights, rd, 0.0).rgb : softLights(rd) * (mirrored ? 4.0 : 1.0)) + vec3(1.7, 1.9, 2.4) * sheen;
  return ambient + lights * mix(1.0, 0.7, uWhite * uThemeMix);
}

vec3 world(vec3 ro, vec3 rd) {
  // Work relative to the camera, so there is always scenery behind the body.
  vec3 local = rd * mat3(uCamera);
  float straight = smoothstep(0.35, 0.75, -local.z);
  vec3 col = vec3(0.0);
  if (straight < 1.0) col += room(rd, false) * (1.0 - straight);
  if (straight > 0.0) {
    vec3 eye = (ro + uPlace - uCamera[3].xyz) * mat3(uCamera);
    float t = (-length(uCamera[3].xyz) - BACKDROP - eye.z) / min(local.z, -0.2);
    vec2 pan = vec2(uCamera[2].x, uCamera[2].y) * 0.7;
    pan *= 1.0 - uSplit;
    col += backdrop((eye + local * t).xy * 0.7 + pan, pan) * straight;
  }
  return col;
}

// Reflection averaged over a pixel-sized cone, so light edges stay smooth.
vec3 reflection(vec3 rd, vec3 n) {
  const float s = 0.011;
  vec3 sum;
  if (uSheetClear.w > 0.0005) sum = 4.0 * room(reflect(rd, n), true);
  else sum = (room(reflect(rd, normalize(n + vec3(s, s * 0.4, 0.0))), true) + room(reflect(rd, normalize(n + vec3(-s * 0.4, s, 0.0))), true)
    + room(reflect(rd, normalize(n - vec3(s, s * 0.4, 0.0))), true) + room(reflect(rd, normalize(n - vec3(-s * 0.4, s, 0.0))), true));
  return 0.25 * sum;
}

// Like refract(), but light past the critical angle skims the surface instead of
// vanishing. This keeps the three colours continuous across that edge.
vec3 bend(vec3 i, vec3 n, float eta) {
  float c = dot(n, i);
  float k = 1.0 - eta * eta * (1.0 - c * c);
  return normalize(eta * i - (eta * c + sqrt(max(k, 0.0))) * n);
}

// -------------------------------------------------------------------- shading

float curl(vec3 p) {
  float v = 0.0;
  for (int i = 0; i < 3; i++) {
    p += 0.55 * sin(p.yzx * 1.7 + vec3(0.5, -0.4, 0.3) * uTime + float(i) * 1.9);
    v += sin(p.x + p.y * 0.7 + p.z * 0.6);
  }
  return v / 3.0;
}

// 0: clear liquid, 1: black liquid.
float pigmentAt(vec3 p) {
  float final = mix(0.94, 0.0, uWhite);
  // Twist the boundary between both liquids more and more around the centre.
  float angle = uSwirl * 5.0 * exp(-length(p) * 3.2);
  float c = cos(angle), s = sin(angle);
  vec3 q = vec3(c * p.x + s * p.y, c * p.y - s * p.x, p.z);
  vec2 both = liquids(p);
  float apart = clamp(both.x - both.y, -1.0, 1.0) * 4.0;
  float side = mix(apart, q.y, smoothstep(0.0, 0.05, uSwirl));
  float local = smoothstep(-0.05, 0.05, side + uSwirl * 0.12 * curl(q * 8.0));
  return mix(local, final, uMixed);
}

// Small air bubbles suspended in the liquid. They sit at real depths, so they
// shift against the surface as the camera moves.
vec4 bubbles(vec3 ro, vec3 rd, float maxT) {
  vec4 result = vec4(0.0);
  for (int i = uZero; i < 9; i++) {
    float fi = float(i);
    vec3 h = fract(sin(vec3(fi * 12.99 + 1.3, fi * 78.23 + 4.1, fi * 37.72 + 2.7)) * 43758.5) * 2.0 - 1.0;
    vec4 host = i < 5 ? uClear : uBlack;
    vec3 inDrop = host.xyz + h * host.w * 0.5;
    vec3 inForm = vec3(h.xy * uForm.xy * 0.85, h.z * uForm.z * 0.4);
    vec3 c = mix(inDrop, inForm, smoothstep(0.6, 1.0, uFill));
    c.y += 0.008 * sin(uTime * 0.5 + fi * 2.0);
    float size = (0.0045 + 0.006 * fract(fi * 0.618)) * (i < 5 ? 1.0 : 1.0 - uFill) * max(min(host.w / 0.16, 1.0), uFill);
    if (size < 0.001) continue;
    vec3 oc = c - ro;
    float t = dot(oc, rd);
    if (t < 0.0 || t > maxT) continue;
    vec3 off = ro + rd * t - c;
    float d = length(off) / size;
    if (d > 1.0) continue;
    vec3 n = normalize(off / size - rd * sqrt(1.0 - d * d));
    vec3 tint = room(reflect(rd, n), false) * (0.25 + 0.75 * d * d);
    result = vec4(tint, (1.0 - smoothstep(0.65, 1.0, d)) * (0.25 + 0.7 * d * d));
  }
  return result;
}

vec3 shade(vec3 p, vec3 rd) {
  vec3 n = normalAt(p);
  float facing = clamp(-dot(n, rd), 0.0, 1.0);

  // Travel through the liquid to find where the light leaves it.
  vec3 inside = refract(rd, n, 1.0 / IOR);
  vec3 q = p - n * 0.006;
  float thickness = 0.0;
  for (int i = uZero; i < (uSheetClear.w > 0.0005 ? 9 : 28); i++) {
    float d = -map(q + inside * thickness);
    if (d < 0.0008) break;
    thickness += max(d * 0.9, 0.002);
  }
  vec3 exitPoint = q + inside * thickness;
  vec3 back = -normalAt(exitPoint);

  // Each colour bends by a different amount. That difference is the rainbow edge.
  vec3 through;
  for (int i = uZero; i < 3; i++) {
    float ior = IOR + (float(i) - 1.0) * 0.05 * uDispersion;
    vec3 ray = bend(refract(rd, n, 1.0 / ior), back, ior);
    through[i] = world(exitPoint, ray)[i];
  }
  if (uSheetClear.w < 0.0005) {
    vec4 air = bubbles(q, inside, thickness);
    through = mix(through, air.rgb, air.a);
  }

  float pigment = pigmentAt(mix(p, exitPoint, 0.25));
  vec3 density = mix(vec3(0.35, 0.18, 0.12), vec3(13.0, 12.6, 11.8) * mix(1.0, 0.62, uMixed), pigment);
  // Stretched into thin sheets, the black liquid still has to read as black.
  if (uSheetClear.w > 0.0005) density *= mix(1.0, 7.0, pigment * min(uSheetClear.w / 0.02, 1.0));
  // The phone is the clearest form: smoked glass even in the black theme.
  density *= 1.0 - 0.8 * uSkin.w;
  through *= exp(-thickness * density);
  // A little light scatters back out of the dark liquid.
  through += pigment * vec3(0.0008, 0.0009, 0.0016);

  float fresnel = 0.028 + 0.972 * pow(1.0 - facing, 5.0);
  vec3 col = mix(through, reflection(rd, n), fresnel);

  // Soft silhouette in place of multisampling.
  return mix(world(p, rd), col, smoothstep(0.0, 0.14, facing));
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
  // Everything is traced relative to the player, wherever it has been put.
  vec3 ro = uCamera[3].xyz - uPlace;
  vec3 rd = normalize(mat3(uCamera) * vec3(uv * uTan, -1.0));

  // Only march through the box that contains the body.
  float middle = -dot(ro, rd);
  vec3 nearSide = (-sign(rd) * uBox - ro) / rd;
  vec3 farSide = (sign(rd) * uBox - ro) / rd;
  float t = max(max(nearSide.x, nearSide.y), nearSide.z);
  float end = min(min(farSide.x, farSide.y), farSide.z);
  bool hit = false;
  for (int i = uZero; i < (uSheetClear.w > 0.0005 ? 52 : 72); i++) {
    if (t >= end) break;
    float d = map(ro + rd * t);
    if (d < 0.0004 * t) { hit = true; break; }
    t += d * 0.9;
  }

  vec3 col;
  if (hit) {
    col = shade(ro + rd * t, rd);
  } else {
    col = world(ro, rd);
    // Soft shadow on the backdrop, below and behind the body.
    vec3 beside = ro + rd * middle + uCamera[1].xyz * 0.17;
    float gap = uSheetClear.w > 0.0005 ? 1.0 : map(beside);
    col *= 1.0 - 0.3 * (1.0 - smoothstep(-0.2, 0.3, gap));
  }

  // Roll highlights off gently, then convert to display colour.
  col = mix(col, 0.8 + 0.2 * (1.0 - exp(-(col - 0.8) / 0.2)), step(0.8, col));
  col = pow(max(col, 0.0), vec3(1.0 / 2.2));
  // A trace of noise hides banding in the soft gradients.
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0;
  gl_FragColor = vec4(col, 1.0);
}
