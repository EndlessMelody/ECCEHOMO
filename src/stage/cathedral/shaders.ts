// GLSL for the cathedral (P-005). Every custom fragment ends with three's tone mapping and colour
// space chunks, so it matches standard materials both on screen (Low) and through the composer.

const finish = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`

export const noise = /* glsl */ `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
             mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return s;
}
`

/**
 * The rose window's tracery, drawn in polar space: a quatrefoil medallion, sixteen petals split by a
 * saddle bar, a ring of roundels with trefoils. Returns the pane colour in rgb and lead coverage in a.
 * uGlass: 0 rose, 1 lavender, 2 gold, 3 ivory, 4 pale violet, 5 mauve.
 */
export const rose = /* glsl */ `
uniform vec3 uGlass[6];
vec4 roseWindow(vec2 p, float aa, out float cell) {
  const float N = 16.0;
  const float TAU = 6.2831853;
  float r = length(p);
  float a = atan(p.y, p.x);
  float sector = a / (TAU / N);
  float si = floor(sector);
  float sf = fract(sector) - 0.5;
  float arc = TAU * r / N;
  float lead = 1e3;
  vec3 col;
  lead = min(lead, abs(r - 0.17));
  lead = min(lead, abs(r - 0.21));
  lead = min(lead, abs(r - 0.63));
  lead = min(lead, abs(r - 0.68));
  lead = min(lead, abs(r - 0.965));
  if (r < 0.17) {
    float q = 0.125 * (0.78 + 0.22 * cos(4.0 * a));
    lead = min(lead, abs(r - q));
    lead = min(lead, abs(r - 0.045));
    if (r < 0.045) { cell = 1.0; col = uGlass[3] * 1.2; }
    else if (r < q) { cell = 2.0 + floor(mod(a / TAU * 4.0 + 4.5, 4.0)); col = uGlass[2]; }
    else { cell = 7.0 + floor(mod(a / TAU * 4.0 + 4.0, 4.0)); col = uGlass[1]; }
  } else if (r < 0.21) {
    cell = 10.0 + si;
    col = uGlass[4] * 0.85;
  } else if (r < 0.63) {
    float u = (r - 0.21) / 0.42;
    float w = 0.44 * pow(sin(3.14159 * clamp(u * 0.94 + 0.03, 0.0, 1.0)), 0.8);
    lead = min(lead, abs(abs(sf) - w) * arc);
    lead = min(lead, (0.5 - abs(sf)) * arc);
    if (abs(sf) < w) {
      lead = min(lead, abs(u - 0.55) * 0.42);
      cell = 30.0 + si * 2.0 + step(0.55, u);
      col = mod(si, 2.0) < 0.5 ? uGlass[0] : uGlass[5];
      col = mix(col, uGlass[3], smoothstep(0.6, 0.0, u) * 0.4);
    } else {
      cell = 70.0 + si * 2.0 + step(0.0, sf);
      col = uGlass[4] * 0.6;
    }
  } else if (r < 0.68) {
    cell = 110.0 + si;
    col = uGlass[2] * 0.9;
  } else if (r < 0.965) {
    float ac = (si + 0.5) * TAU / N;
    vec2 c = vec2(cos(ac), sin(ac)) * 0.822;
    vec2 dp = p - c;
    float d = length(dp);
    float tre = 0.052 * (0.78 + 0.22 * cos(3.0 * (atan(dp.y, dp.x) - ac)));
    lead = min(lead, abs(d - 0.118));
    lead = min(lead, abs(d - tre));
    lead = min(lead, (0.5 - abs(sf)) * arc);
    if (d < tre) { cell = 130.0 + si; col = uGlass[3]; }
    else if (d < 0.118) { cell = 150.0 + si; col = mod(si, 2.0) < 0.5 ? uGlass[2] : uGlass[0]; }
    else { cell = 170.0 + si * 2.0 + step(0.0, sf); col = uGlass[1] * 0.75; }
  } else {
    cell = 200.0;
    col = uGlass[4] * 0.4;
  }
  float leadMask = 1.0 - smoothstep(0.0095, 0.0095 + aa, lead);
  // Pastel palette deepened into stained-glass jewel tones; hue stays on palette.
  col = pow(col, vec3(1.7));
  col *= 0.72 + 0.5 * hash12(vec2(cell, 7.13));
  return vec4(col, leadMask);
}
`

export const glassVertex = /* glsl */ `
varying vec2 vUv;
varying vec3 vView;
varying vec3 vNorm;
varying vec3 vPos;
void main() {
  vUv = uv;
  vPos = position;
  vec4 local = vec4(position, 1.0);
  #ifdef USE_INSTANCING
    local = instanceMatrix * local;
  #endif
  vec4 mv = modelViewMatrix * local;
  vView = -mv.xyz;
  vNorm = normalMatrix * normal;
  gl_Position = projectionMatrix * mv;
}
`

export const roseFragment = /* glsl */ `
uniform float uTime;
uniform float uEmission;
uniform float uDamage;
uniform float uFlare;
varying vec2 vUv;
varying vec3 vView;
varying vec3 vNorm;
${noise}
${rose}
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  float aa = fwidth(r) * 1.2;
  float cell;
  vec4 rw = roseWindow(p, aa, cell);
  float mottle = fbm(p * 7.0 + cell * 0.37);
  float streak = fbm(vec2(p.x * 2.0, p.y * 30.0) + cell);
  float seeds = smoothstep(0.93, 1.0, vnoise(p * 140.0)) * 0.25;
  vec3 glass = rw.rgb * (0.62 + 0.55 * mottle + 0.16 * streak) + seeds * rw.rgb;
  float back = mix(1.3, 0.8, smoothstep(0.0, 1.0, r));
  back *= 0.93 + 0.07 * sin(uTime * 0.31 + r * 3.0);
  float missing = step(1.0 - uDamage * 0.22, hash12(vec2(cell, 3.7)));
  float crack = 1.0 - smoothstep(0.0, 0.012 + aa, abs(fbm(p * 3.2 + 9.0) - 0.5));
  crack *= smoothstep(0.15, 0.6, uDamage);
  vec3 emit = glass * back * uEmission * (1.0 + uFlare);
  emit *= 1.0 - missing * 0.88;
  emit = mix(emit, vec3(0.015, 0.012, 0.02), crack);
  vec3 leadCol = vec3(0.03, 0.026, 0.04) + glass * 0.05 * uEmission;
  vec3 col = mix(emit, leadCol, rw.a);
  float fres = pow(1.0 - abs(dot(normalize(vNorm), normalize(vView))), 4.0);
  col += fres * vec3(0.10, 0.08, 0.14);
  gl_FragColor = vec4(col, 1.0);
  ${finish}
}
`

/** Lancets: stacked medallions in a lead grid, sized in metres through uSize. */
export const lancetFragment = /* glsl */ `
uniform float uTime;
uniform float uEmission;
uniform float uDamage;
uniform vec2 uSize;
uniform float uSeed;
varying vec3 vPos;
${noise}
uniform vec3 uGlass[6];
void main() {
  float w = uSize.x;
  float cellH = w * 1.15;
  float row = floor(vPos.y / cellH);
  vec2 c = vec2(0.0, (row + 0.5) * cellH);
  float d = length(vPos.xy - c);
  float rad = w * 0.36;
  float aa = fwidth(vPos.y) * 1.5;
  float fr = fract(vPos.y / cellH);
  float lead = abs(d - rad);
  lead = min(lead, min(fr, 1.0 - fr) * cellH);
  lead = min(lead, abs(abs(vPos.x) - w * 0.5));
  lead = min(lead, d < rad ? abs(vPos.x) : 1e3);
  float inside = step(d, rad);
  float cell = row * 4.0 + inside * 2.0 + step(0.0, vPos.x) + uSeed * 31.0;
  bool even = mod(row + uSeed, 2.0) < 0.5;
  vec3 col = inside > 0.5 ? (even ? uGlass[0] : uGlass[2]) : (even ? uGlass[1] : uGlass[4]);
  col = pow(col, vec3(1.7));
  col *= 0.7 + 0.5 * hash12(vec2(cell, 1.7));
  col *= 0.7 + 0.5 * fbm(vPos.xy * 6.0 + cell);
  float fade = mix(0.75, 1.15, smoothstep(0.0, uSize.y, vPos.y));
  float missing = step(1.0 - uDamage * 0.2, hash12(vec2(cell, 9.1)));
  vec3 emit = col * uEmission * fade * (1.0 - missing * 0.85);
  float leadMask = 1.0 - smoothstep(0.018, 0.018 + aa, lead);
  gl_FragColor = vec4(mix(emit, vec3(0.03, 0.026, 0.04), leadMask), 1.0);
  ${finish}
}
`

/** The window's pattern thrown onto the floor: additive, stretched by the plane's scale. */
export const decalVertex = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`
export const decalFragment = /* glsl */ `
uniform float uIntensity;
uniform float uTime;
varying vec2 vUv;
${noise}
${rose}
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  float aa = fwidth(r) * 2.0;
  float cell;
  vec4 rw = roseWindow(p * 1.04, aa, cell);
  float fall = smoothstep(1.0, 0.45, r);
  float n = 0.7 + 0.6 * fbm(p * 3.0 + uTime * 0.02);
  vec3 col = rw.rgb * (1.0 - rw.a * 0.85) * fall * n * uIntensity;
  gl_FragColor = vec4(col, 1.0);
  ${finish}
}
`

export const shaftVertex = /* glsl */ `
uniform float uLen;
uniform float uWTop;
uniform float uWBottom;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 p = position;
  p.x *= mix(uWBottom, uWTop, uv.y);
  p.y *= uLen;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`
export const shaftFragment = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform float uSeed;
uniform vec3 uColA;
uniform vec3 uColB;
varying vec2 vUv;
${noise}
void main() {
  float edge = pow(sin(3.14159 * vUv.x), 2.5);
  float along = smoothstep(0.0, 0.3, vUv.y) * pow(vUv.y, 0.7);
  float n = fbm(vec2(vUv.x * 4.0 + uSeed, vUv.y * 3.0 - uTime * 0.025));
  float streaks = 0.55 + 0.45 * sin(vUv.x * 38.0 + uSeed * 10.0 + n * 6.0);
  float a = edge * along * (0.3 + 0.8 * n) * streaks * uIntensity;
  vec3 col = mix(uColA, uColB, clamp(vUv.x + (n - 0.5) * 0.6, 0.0, 1.0));
  gl_FragColor = vec4(col * a, 1.0);
  ${finish}
}
`

export const dustVertex = /* glsl */ `
attribute float aSeed;
uniform float uTime;
uniform float uSize;
uniform float uScale;
uniform float uAmount;
uniform float uHeight;
uniform vec3 uShaftA;
uniform vec3 uShaftB;
varying float vBright;
varying float vAlpha;
void main() {
  vec3 p = position;
  float t = uTime;
  p.y = mod(p.y + t * (0.035 + 0.05 * aSeed), uHeight);
  p.x += sin(t * 0.13 + aSeed * 31.0 + p.y * 0.4) * 0.6 + sin(t * 0.31 + p.z) * 0.15;
  p.z += cos(t * 0.11 + aSeed * 17.0 + p.y * 0.3) * 0.6;
  vec3 ab = uShaftB - uShaftA;
  float h = clamp(dot(p - uShaftA, ab) / dot(ab, ab), 0.0, 1.0);
  float d = length(p - (uShaftA + ab * h));
  float radius = mix(3.0, 1.8, h);
  vBright = 0.16 + 1.7 * smoothstep(radius, radius * 0.25, d);
  vAlpha = step(aSeed, uAmount) * smoothstep(0.0, 0.8, p.y) * smoothstep(uHeight, uHeight - 2.0, p.y);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uSize * (0.45 + aSeed) * uScale / -mv.z;
  gl_Position = projectionMatrix * mv;
}
`
export const dustFragment = /* glsl */ `
uniform vec3 uColor;
varying float vBright;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(uColor * vBright * a * vAlpha * 0.7, 1.0);
  ${finish}
}
`

export const flameVertex = /* glsl */ `
attribute float aSeed;
uniform float uTime;
uniform float uScale;
uniform float uSize;
varying float vFlick;
varying float vSeed;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vFlick = 0.82 + 0.1 * sin(uTime * 11.0 + aSeed * 40.0) + 0.08 * sin(uTime * 23.0 + aSeed * 13.0);
  vSeed = aSeed;
  gl_PointSize = uSize * uScale / -mv.z;
  gl_Position = projectionMatrix * mv;
}
`
export const flameFragment = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform vec3 uCore;
uniform vec3 uMid;
uniform vec3 uEdge;
varying float vFlick;
varying float vSeed;
void main() {
  vec2 q = gl_PointCoord;
  float y = 1.0 - q.y;
  float x = q.x - 0.5;
  x += sin(y * 6.0 + uTime * 7.0 + vSeed * 9.0) * 0.025 * y;
  float ry = y < 0.3 ? 0.13 : 0.42 * vFlick;
  float d = length(vec2(x / 0.1, (y - 0.3) / ry));
  float body = smoothstep(1.0, 0.2, d);
  float core = smoothstep(0.55, 0.0, d);
  float halo = exp(-length(vec2(x, y - 0.32)) * 7.0) * 0.3;
  vec3 col = mix(uEdge, uMid, body);
  col = mix(col, uCore, core);
  gl_FragColor = vec4(col * (body * 2.8 + halo) * vFlick * uIntensity, 1.0);
  ${finish}
}
`

/** Incense: soft billboards that rise and thin out. */
export const mistFragment = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
uniform float uSeed;
uniform vec3 uColor;
varying vec2 vUv;
${noise}
void main() {
  vec2 p = vUv - 0.5;
  float fall = smoothstep(0.5, 0.05, length(p * vec2(1.6, 1.0)));
  float n = fbm(vec2(vUv.x * 2.5 + uSeed, vUv.y * 2.0 - uTime * 0.06));
  float wisps = smoothstep(0.35, 0.8, n);
  gl_FragColor = vec4(uColor, fall * wisps * uOpacity);
  ${finish}
}
`
export const planeVertex = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`

/** A gradient sky used only to bake the environment map that brass and the floor reflect. */
export const envVertex = /* glsl */ `
varying vec3 vDir;
void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`
export const envFragment = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uBottom;
uniform vec3 uWarm;
varying vec3 vDir;
void main() {
  vec3 dir = normalize(vDir);
  vec3 c = mix(uBottom, uTop, dir.y * 0.5 + 0.5);
  c += uWarm * pow(max(dot(dir, normalize(vec3(0.0, 0.35, -1.0))), 0.0), 18.0) * 5.0;
  gl_FragColor = vec4(c, 1.0);
}
`
