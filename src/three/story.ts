// One mutable store drives everything: scroll writes it, the WebGL stage and the copy read it.
export const BEATS = ["hero", "reveal", "face", "arm", "apart", "task", "teach", "control", "film", "end"] as const;
export type Beat = (typeof BEATS)[number];

export type Shot = {
  az: number; el: number; dist: number;      // camera orbit around target (degrees, metres)
  drift: number;                             // extra azimuth across the dwell of a beat
  x: number; y: number; z: number;           // target
  ox: number; oy: number;                    // where the target sits in frame, -0.5..0.5
  fov: number;
  light: number;                             // 0 = eyes only, 1 = full studio
  env: number;                               // softbox rotation, degrees
  explode: number; word: number; table: number; eyes: number; // eyes: 0 = Mechron mark, 1 = two eyes
  pd: number; px: number; py: number;        // portrait: distance multiplier and frame offset
};
const base: Shot = { az: 0, el: 4, dist: 2, drift: 0, x: 0, y: 0.35, z: 0, ox: 0, oy: 0, fov: 26, light: 1, env: 0, explode: 0, word: 0, table: 0, eyes: 1, pd: 1.25, px: 0, py: 0.14 };

export const SHOTS: Record<Beat, Shot> = {
  hero:    { ...base, az: 24, el: 1, dist: 1.34, y: 0.44, ox: 0.2, light: 0, env: -40, pd: 1.5, py: 0.15 },
  reveal:  { ...base, az: -14, drift: 32, el: 3, dist: 3.0, y: 0.27, ox: 0.08, oy: 0.02, word: 1, env: 20, pd: 1.2, py: 0.12 },
  face:    { ...base, az: -34, drift: 14, el: 5, dist: 0.98, y: 0.515, z: 0.04, ox: -0.19, light: 1, env: 70, pd: 1.75, py: 0.15 },
  arm:     { ...base, az: -30, drift: 22, el: 3, dist: 1.08, x: -0.27, y: 0.2, z: 0.2, ox: 0.17, light: 1, env: 120, pd: 1.6, py: 0.14 },
  apart:   { ...base, az: 14, drift: -20, el: 6, dist: 2.2, x: -0.5, y: 0.31, ox: 0.04, oy: 0.14, env: 150, explode: 1, pd: 2.5, py: 0.16 },
  task:    { ...base, az: -42, drift: 20, el: 13, dist: 2.1, x: -0.14, y: 0.2, z: 0.16, ox: 0.19, env: 200, table: 1, pd: 1.55, py: 0.15 },
  teach:   { ...base, az: 34, drift: -16, el: 8, dist: 2.3, x: -0.08, y: 0.27, z: 0.1, ox: -0.21, env: 240, table: 1, pd: 1.75, py: 0.27, px: 0.04 },
  control: { ...base, az: -40, drift: 12, el: 4, dist: 2.1, x: -0.1, y: 0.28, ox: -0.22, light: 0.16, env: 300, pd: 1.75, py: 0.29 },
  film:    { ...base, az: 0, el: 4, dist: 1.8, y: 0.42, light: 0, env: 330 },
  end:     { ...base, az: 0, drift: 0, el: 2, dist: 1.3, y: 0.45, oy: 0.08, light: 0, env: 330, eyes: 0, pd: 1.3, py: 0.08 },
};

export const story = {
  beat: 0,                                   // continuous beat index
  local: new Array(BEATS.length).fill(0) as number[], // progress inside each beat, 0..1
  pointer: { x: 0, y: 0 },
  gaze: null as { x: number; y: number } | null, // field being typed in: the eyes follow it
  highlight: -1,                             // joint hovered in the control plane
  intro: 0,                                  // 0 = match cut on the mark, 1 = released
  ready: false,
  word: 0,                                   // wall lettering, damped by the camera
  calm: false,                               // prefers-reduced-motion
};

const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function readScroll(sections: HTMLElement[]) {
  const vh = window.innerHeight, y = window.scrollY;
  let beat = 0;
  sections.forEach((el, i) => {
    const top = el.offsetTop, hold = Math.max(0, el.offsetHeight - vh);
    story.local[i] = hold ? clamp01((y - top) / hold) : clamp01((y - top + vh) / (2 * vh));
    const enter = clamp01((y - (top - vh)) / vh); // previous sticky end -> this sticky start
    if (i > 0 && enter > 0) beat = i - 1 + smooth(enter);
  });
  story.beat = beat;
}

export function shotAt(t: number, out: Shot, portrait: boolean) {
  const i = Math.min(BEATS.length - 1, Math.floor(t)), j = Math.min(BEATS.length - 1, i + 1), f = t - i;
  const a = SHOTS[BEATS[i]], b = SHOTS[BEATS[j]];
  for (const k in out) {
    const key = k as keyof Shot;
    out[key] = a[key] + (b[key] - a[key]) * f;
  }
  const da = story.calm ? 0 : a.drift * (story.local[i] - 0.5), db = story.calm ? 0 : b.drift * (story.local[j] - 0.5);
  out.az += da + (db - da) * f;
  if (portrait) { out.dist *= out.pd; out.ox = out.px; out.oy = out.py; }
  return out;
}
export const emptyShot = (): Shot => ({ ...base });
