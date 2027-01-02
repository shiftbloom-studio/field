// Rows that run from one day to another, drawn on one axis of time: what runs, what ends soon and what is missing can be
// seen without reading a date. A row opens with a click, without a script.
import { esc } from "./brand.ts";
import type { Action, Span, Timeline } from "./types.ts";

const DAY = 86400;
/** The axis ends here in percent of its width. Behind it is room for the last day of all, which may be far away. */
const LINEAR = 88, LIMIT = 96;

const utc = (t: number, options: Intl.DateTimeFormatOptions): string => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options }).format(new Date(t * 1000));
/** 30 May, with the year where it is another one. */
export const fmtDay = (t: number, now = Date.now() / 1000): string =>
  utc(t, { day: "numeric", month: "short", ...(utc(t, { year: "numeric" }) === utc(now, { year: "numeric" }) ? {} : { year: "numeric" }) });

/** The first of each month between two times. */
function months(from: number, to: number): number[] {
  const list: number[] = [], d = new Date(from * 1000);
  for (let m = d.getUTCMonth() + 1; ; m++) {
    const first = Date.UTC(d.getUTCFullYear(), m) / 1000;
    if (first >= to) return list;
    list.push(first);
  }
}

interface Axis {
  x: (t: number) => number;
  ticks: number[];
  limit: boolean;
}

/** From the earliest bar to a month after the last end, at least a week back and three months ahead. */
function axis({ rows, limit = Infinity }: Timeline, now: number): Axis {
  const ends = rows.flatMap((r) => [r.until, r.due]).filter((t): t is number => t != null && t < limit);
  const from = Math.max(now - 30 * DAY, Math.min(now - 7 * DAY, ...rows.flatMap((r) => r.from ?? [])));
  const to = Math.min(limit, Math.max(now + 90 * DAY, ...ends.map((t) => t + 30 * DAY)));
  const x = (t: number) => Math.round((t >= limit ? LIMIT : (Math.max(0, t - from) / (to - from)) * LINEAR) * 100) / 100;
  const all = months(from, to), step = Math.ceil(all.length / 7);
  return { x, ticks: all.filter((_, i) => i % step === 0), limit: limit < Infinity };
}

function bar(r: Span, { x, limit }: Axis, now: number): string {
  const last = r.due ?? (limit ? Infinity : null), box = (cls: string, a: number, b: number) => `<i class="${cls}" style="left:${a}%;width:${Math.round(Math.max(0.4, b - a) * 100) / 100}%"></i>`;
  const from = r.from == null || r.until == null ? null : x(r.from), until = from === null ? x(now) : x(r.until!);
  const end = last === null ? until : Math.max(until, x(last));
  const open = r.state === "need" && end > until;
  // The words stand behind the bar where there is room for them, otherwise below it. The axis is 265px wide at least, and 590px on a wide screen.
  const words = (r.said?.length ?? 0) * 7 + 12, at = Math.max(end, x(now)), fits = (axis: number) => (at / 100) * axis + words <= axis;
  // Behind the axis the scale is another one, so a bar that gets there is broken once.
  return `${from === null ? "" : box(`run${open ? " cut" : ""}`, from, until)}${open ? box("gap", until, end) : ""}${end > LINEAR ? `<i class="break" style="left:${LINEAR + 3}%"></i>` : ""}${
    r.said ? `<span class="said${fits(265) ? "" : fits(590) ? " tight" : " under"}" style="--at:${at}%;--words:${words}px">${esc(r.said)}</span>` : ""
  }`;
}

/** `form` draws the form of an action for a row, or for the whole list with "*". */
export function timeline(t: Timeline, form: (a: Action, id: unknown, cls?: string) => string, now = Math.floor(Date.now() / 1000)): string {
  const a = axis(t, now), today = a.x(now), at = (x: number, cls = "") => `<i${cls && ` class="${cls}"`} style="left:${x}%"></i>`;
  const grid = `${a.ticks.map((m) => at(a.x(m))).join("")}${at(today, "now")}${a.limit ? at(LIMIT, "limit") : ""}`;
  const names = a.ticks.map((m) => {
    const x = a.x(m), room = x - today;
    return x > LIMIT - 15 || (room < 14 && room > -6) ? "" : `<span${(room > 0 && room < 24) || x > LIMIT - 27 ? ` class="tight"` : ""} style="left:${x}%">${utc(m, { month: "short" })}</span>`;
  });
  // One button stands out. Where several rows wait, none of them does.
  const alone = t.rows.filter((r) => r.state === "need").length === 1;
  const row = (r: Span) => {
    const cells = `<span class="who" title="${esc(r.name)}">${esc(r.name)}</span><span class="what" title="${esc(r.note)}">${esc(r.note)}</span><span class="last">${r.due === null ? "No last day" : `<span>until </span>${esc(fmtDay(r.due, now))}`}</span><span class="track${r.said ? "" : " bare"}">${grid}${bar(r, a, now)}</span><span></span>`;
    return `<li class="lane ${esc(r.state || "")}">${
      r.more
        ? `<details${r.more.open ? " open" : ""}><summary class="line">${cells}</summary><div class="tools">${r.more.note ? `<p>${esc(r.more.note)}</p>` : ""}${r.more.actions.map((x) => form(x, r.id, x.danger ? "low" : "")).join("")}</div></details>`
        : `<div class="line">${cells}</div>`
    }${r.action ? `<div class="side">${form(r.action, r.id, r.state !== "need" ? "" : alone ? "need" : "need soft")}</div>` : ""}</li>`;
  };
  return `<section class="plan" aria-label="${esc(t.title)}">
<div class="hd" aria-hidden="true"><span>${esc(t.label)}</span><span>Note</span><span>Last day</span><div class="ax"><span class="now" style="left:${today}%">Today, ${fmtDay(now, now)}</span>${names.join("")}${a.limit ? `<span class="limit" style="right:${100 - LIMIT}%">${utc(t.limit!, { month: "short", year: "numeric" })}</span>` : ""}</div><span></span></div>
${t.rows.length ? `<ul>${t.rows.map(row).join("\n")}</ul>` : `<p class="none">${esc(t.empty || "Nothing here.")}</p>`}
${(t.actions || []).map((x) => `<div class="add">${form(x, "*")}</div>`).join("")}</section>`;
}

export const timelineCss = `
.plan{margin:0;--cols:minmax(170px,222px) 124px 108px minmax(0,1fr) 148px;font-size:15px}
.plan ul{list-style:none;margin:0;padding:0}.plan .none{margin:0;padding:22px 0;border-bottom:1px solid var(--line);color:var(--ink60)}
.plan .hd,.plan .line{display:grid;grid-template-columns:var(--cols);align-items:center}
.plan .hd{height:34px;font-size:14px;color:var(--ink60);border-bottom:1px solid var(--edge)}
.plan .ax{position:relative;height:100%}.plan .ax span{position:absolute;top:6px;padding-left:7px;white-space:nowrap}.plan .ax .now{color:var(--ink);font-weight:600}.plan .ax .limit{padding:0 7px 0 0}
.plan .lane{position:relative;border-bottom:1px solid var(--line)}
.plan summary{list-style:none;cursor:pointer}.plan summary::-webkit-details-marker{display:none}.plan summary:hover .who{text-decoration:underline;text-underline-offset:4px}
.plan .line{min-height:54px}
.plan .who{min-width:0;padding-right:14px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.plan :is(.what,.last){min-width:0;padding-right:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--ink60);font-variant-numeric:tabular-nums}.plan .last span{display:none}
.plan .track{position:relative;align-self:stretch}.plan .track i{position:absolute;top:0;bottom:0;width:1px;background:var(--line)}
.plan .track .now{width:1.5px;background:var(--ink);opacity:.85;z-index:2}.plan .track .limit{width:1.5px;background:var(--edge)}
.plan .track :is(.run,.gap){top:50%;bottom:auto;height:12px;margin-top:-6px;border-radius:2px;background:var(--run)}
.plan .track .gap{background:none;border:1.5px solid var(--need);border-left:0;border-radius:0 2px 2px 0}.plan .need .run{background:var(--need)}.plan .track .cut{border-radius:2px 0 0 2px}
.plan .off .run{background:none;border:1.5px solid var(--run)}.plan .past .run{background:var(--edge)}
.plan .track .break{top:50%;bottom:auto;width:5px;height:16px;margin-top:-8px;background:var(--ground);transform:skewX(-18deg)}
.plan .said{position:absolute;left:var(--at);top:50%;z-index:1;margin-top:-11px;padding:0 6px 0 12px;font-size:14px;line-height:22px;white-space:nowrap;background:var(--ground);color:var(--ink60)}.plan .need .said{color:var(--need);font-weight:600}
.plan .said.under{left:auto;right:min(100% - var(--at),100% - var(--words));margin-top:6px;padding:0;line-height:18px;background:none}.plan .track:has(.under) :is(.run,.gap,.break){translate:0 -7px}
.plan .need :is(.what,.last){color:var(--ink)}.plan :is(.off,.past) .who{font-weight:500;color:var(--ink60)}
.plan .side{position:absolute;top:7px;right:0}
.plan .tools{display:flex;flex-wrap:wrap;align-items:end;gap:14px 20px;margin-bottom:16px;padding:16px 18px;border-radius:6px;background:var(--meadow)}
.plan .tools form{flex:none;flex-wrap:nowrap}.plan .tools p{flex:1 1 300px;order:1;align-self:center;margin:0;max-width:64ch;font-size:14px;line-height:1.45;color:var(--ink60)}.plan .tools form:has(.low){order:2;margin-left:auto}
.plan .add{padding-top:22px}.plan .add label{flex:1 1 180px}.plan label:has([type=date]){flex:0 1 168px}
@media(min-width:861px) and (max-width:1280px){.plan .said.tight{left:auto;right:min(100% - var(--at),100% - var(--words));margin-top:6px;padding:0;line-height:18px;background:none}.plan .track:has(.tight) :is(.run,.gap,.break){translate:0 -7px}}
@media(max-width:1200px){.plan .ax .tight{display:none}}
@media(max-width:1080px){.plan{--cols:minmax(150px,190px) 88px 100px minmax(0,1fr) 138px}}
@media(max-width:1020px){.plan .ax :not(.now,.limit){display:none}}
@media(max-width:860px){
.plan{border-top:1px solid var(--edge)}.plan .hd{display:none}.plan .lane{padding-block:12px 14px}
.plan :is(.who,.what,.last){white-space:normal;overflow-wrap:anywhere}.plan .line{--side:148px;display:flex;flex-wrap:wrap;gap:2px 10px;min-height:0;padding-right:var(--side)}.plan .who{flex:0 0 100%;padding:0}.plan :is(.what,.last){font-size:14px;padding-right:0}.plan .last{flex:none}.plan .last span{display:inline}.plan .what:empty{display:none}
.plan .line>:last-child:not(.track){display:none}.plan .track{flex:0 0 calc(100% + var(--side));height:44px;margin:6px calc(-1*var(--side)) 0 0;background:linear-gradient(var(--line),var(--line)) 0 7px/100% 1px no-repeat}.plan .track.bare{height:18px}
.plan .track i:not([class]),.plan .track .limit{display:none}.plan .track .now{top:0;bottom:auto;height:15px}
.plan .track :is(.run,.gap,.break),.plan .track:has(.under) :is(.run,.gap,.break){top:8px;translate:none}.plan .track .said{top:20px;left:0;right:auto;margin:0;padding:0;line-height:22px;background:none}
.plan .side{top:12px}.plan .tools{margin:12px 0 2px;padding:14px}.plan .tools p{flex-basis:100%;order:3}.plan .tools form{flex:1 1 100%}.plan .tools form:has(.low){flex:none;margin-left:0}.plan label:has([type=date]){flex:1 1 170px}.plan .tools label{flex-basis:140px!important}
}`;
