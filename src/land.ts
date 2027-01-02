// The overview's picture: every service is a field seen from above, its furrows are the last 24 hours.
// Pure: the same services always give the same fields, whatever their number.
import { esc } from "./brand.ts";

export interface Plot {
  id: string;
  name: string;
  href: string;
  state: "up" | "warn" | "down" | "idle" | "planned";
  /** What stands under the name, at most two lines. */
  lines: string[];
  /** One furrow per slot, oldest first: share of passed checks, null without a check. */
  furrows: (number | null)[];
}

type Point = [number, number];

/** Soil and the ink on it, in the order of APPS. Red is not in here: it belongs to the field that is down. */
const SOIL: [string, string][] = [
  ["#A897CC", "#21143B"], ["#2C7562", "#F0FBF6"], ["#E0BF5C", "#33260A"], ["#9DC066", "#16250A"], ["#82ACBF", "#0B2332"],
  ["#DE9EAE", "#3B0E1C"], ["#529A65", "#06210E"], ["#C69845", "#2E1E02"], ["#D9C9A3", "#2F2610"], ["#4F6A9E", "#FFFFFF"],
];
const DOWN: [string, string] = ["#FF2E52", "#2A0009"];
const FALLOW: [string, string] = ["#22382A", "#C4D4C0"];
const HEDGE = "#15281C";
const WIDTH = 1440, ROW = 240, OVER = 20;

export const soil = (i: number, state: Plot["state"]): [string, string] => (state === "down" ? DOWN : state === "planned" ? FALLOW : SOIL[i % SOIL.length]);

/** Small seeded random numbers, so a reload never redraws the hedges. */
const dice = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const r1 = (v: number) => Math.round(v * 10) / 10;

/** At most five fields a row, the longer rows at the bottom. */
export function rows(n: number): number[] {
  const count = Math.max(1, Math.ceil(n / 5));
  const short = Math.floor(n / count);
  return Array.from({ length: count }, (_, i) => short + (i >= count - (n % count) ? 1 : 0));
}

/** The corners of every field, and between which two upright lines it is free for text. Neighbours share their hedge. */
export function fields(widths: number[][], seed: number): { shape: Point[]; from: number; to: number }[] {
  const roll = dice(seed);
  const swing = (by: number) => (roll() * 2 - 1) * by;
  // Where the hedges between the fields of a row start at the top and end at the bottom.
  const cuts: Point[][] = [];
  for (const row of widths) {
    const sum = row.reduce((a, b) => a + b, 0), above = (cuts.at(-1) || []).map((c) => c[1]);
    let x = 0;
    cuts.push(row.slice(0, -1).map((w): Point => {
      x += (w / sum) * WIDTH;
      const top = x + swing(24);
      // Two corners close to each other would put a kink into the hedge, so they become one.
      return [above.find((a) => Math.abs(a - top) < 48) ?? top, x + swing(24)];
    }));
  }
  // The hedges between two rows pass through every corner on them.
  const edges = Array.from({ length: widths.length + 1 }, (_, h): Point[] => {
    const outer = h === 0 || h === widths.length;
    const y = h === 0 ? -OVER : h * ROW + (outer ? OVER : 0);
    const xs = [...new Set([...(cuts[h - 1] || []).map((c) => c[1]), ...(cuts[h] || []).map((c) => c[0])])].sort((a, b) => a - b);
    return [-OVER, ...xs, WIDTH + OVER].map((x): Point => [r1(x), r1(outer ? y : y + swing(20))]);
  });
  const between = (edge: Point[], from: number, to: number) => edge.filter(([x]) => x >= r1(from) && x <= r1(to));
  return widths.flatMap((row, r) =>
    row.map((_, i) => {
      const left = cuts[r][i - 1] || [-OVER, -OVER], right = cuts[r][i] || [WIDTH + OVER, WIDTH + OVER];
      return { shape: [...between(edges[r], left[0], right[0]), ...between(edges[r + 1], left[1], right[1]).reverse()], from: Math.max(...left), to: Math.min(...right) };
    }),
  );
}

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, Math.max(1, n - 1)).trimEnd()}…` : s);

function draw(p: Plot, i: number, { shape, from, to }: ReturnType<typeof fields>[number], row: number, turn: number): string {
  const [fill, ink] = soil(i, p.state);
  const xs = shape.map((c) => c[0]);
  const cx = xs.reduce((a, b) => a + b, 0) / shape.length, cy = shape.reduce((a, c) => a + c[1], 0) / shape.length;
  const t = (turn * Math.PI) / 180, dx = Math.cos(t), dy = Math.sin(t);
  const reach = shape.map(([x, y]) => (y - cy) * dx - (x - cx) * dy);
  const lo = Math.min(...reach), step = (Math.max(...reach) - lo) / p.furrows.length;
  const path = { good: "", bad: "" };
  p.furrows.forEach((up, f) => {
    if (up == null) return;
    const d = lo + step * (f + 0.5), mx = cx - dy * d, my = cy + dx * d;
    path[up >= 0.999 ? "good" : "bad"] += `M${r1(mx - dx * WIDTH)} ${r1(my - dy * WIDTH)}L${r1(mx + dx * WIDTH)} ${r1(my + dy * WIDTH)}`;
  });
  const top = row * ROW, x = Math.max(56, r1(from + 30)), room = Math.min(to, WIDTH - 8) - x - 16;
  const size = r1(Math.max(17, Math.min(30, room / (p.name.length * 0.58))));
  const points = shape.map((c) => c.join(",")).join(" ");
  // The text has a rim in the colour of its field, so no furrow runs through a letter.
  return `<a href="${esc(p.href)}" aria-label="${esc([p.name, ...p.lines].join(", "))}"><clipPath id="land${i}"><polygon points="${points}"/></clipPath>
<g clip-path="url(#land${i})"><polygon points="${points}" fill="${fill}"/>${path.good ? `<path d="${path.good}" stroke="${ink}" stroke-opacity=".12" stroke-width="${r1(step * 0.42)}"/>` : ""}${path.bad ? `<path d="${path.bad}" stroke="#fff" stroke-opacity=".9" stroke-width="${r1(step * 0.9)}"/>` : ""}</g>
<polygon class="edge" points="${points}" fill="none" stroke="${HEDGE}" stroke-width="12" stroke-linejoin="round"/>
<text fill="${ink}" aria-hidden="true" stroke="${fill}" stroke-width="7" stroke-linejoin="round" paint-order="stroke"><tspan class="nm" x="${x}" y="${top + 68}" font-size="${size}">${esc(p.name)}</tspan>${p.lines.slice(0, 2).map((l, k) => `<tspan class="ln" x="${x}" y="${top + 98 + k * 25}">${esc(cut(l, Math.floor(room / 10.5)))}</tspan>`).join("")}</text></a>`;
}

/** All fields as one picture of links. */
export function land(plots: Plot[]): string {
  if (!plots.length) return "";
  const count = rows(plots.length);
  const roll = dice(plots.length);
  let at = 0;
  // A long name gets a wider field.
  const widths = count.map((n) => plots.slice(at, (at += n)).map((p) => 1 + Math.max(0, p.name.length - 7) * 0.045));
  const shapes = fields(widths, plots.length + 2);
  const where = count.flatMap((n, r) => Array<number>(n).fill(r));
  const drawn = plots.map((p, i) => draw(p, i, shapes[i], where[i], (i % 2 ? -1 : 1) * (12 + roll() * 66)));
  return `<svg class="land" viewBox="0 0 ${WIDTH} ${count.length * ROW}" role="group" aria-label="All services as fields, the furrows are the last 24 hours">${drawn.join("\n")}</svg>`;
}
