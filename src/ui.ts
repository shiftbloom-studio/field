import { WATCHERS } from "./watch.ts";
import { EXPIRY_CHOICES, tokenState } from "./tokens.ts";
import { bloom, css, esc } from "./brand.ts";
import { land, soil, type Plot } from "./land.ts";
import { fmtDay, timeline, timelineCss } from "./timeline.ts";
import type { Action, ActionFile, App, AuditRow, Bucket, CheckRow, Column, CreatedToken, Env, Filter, IncidentRow, Link, Panel, Row, StateRow, Table, Tile, TokenField, TokensView, User } from "./types.ts";

type Health = { cls: "idle" | "up" | "down" | "warn"; text: string };

// ---------- formatting ----------
export const fmtSize = (n: unknown): string => {
  if (n == null) return "–";
  const u = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  n = Number(n);
  while ((n as number) >= 1024 && i < u.length - 1) { (n as number) /= 1024; i++; }
  return `${(n as number).toLocaleString("en-GB", { maximumFractionDigits: i ? 1 : 0 })} ${u[i]}`;
};
const fmtNum = (n: unknown): string => (n == null ? "–" : Number(n).toLocaleString("en-GB"));
const cap = (t: unknown): string => String(t).charAt(0).toUpperCase() + String(t).slice(1);
const pct = (r: number | null | undefined): string => (r == null ? "–" : `${(r * 100).toLocaleString("en-GB", { maximumFractionDigits: r >= 0.9995 ? 0 : 2 })} %`);

export function rel(ts: unknown): string {
  if (!ts) return "–";
  const d = Math.round(Date.now() / 1000 - (ts as number));
  const fut = d < 0;
  const a = Math.abs(d);
  let s: string;
  if (a < 45) return fut ? "in a moment" : "just now";
  if (a < 3600) s = `${Math.round(a / 60)} min`;
  else if (a < 86400) s = `${Math.round(a / 3600)} h`;
  else s = `${Math.round(a / 86400)} ${Math.round(a / 86400) === 1 ? "day" : "days"}`;
  return fut ? `in ${s}` : `${s} ago`;
}
const abs = (ts: unknown, tz: string): string => (ts ? new Intl.DateTimeFormat("en-GB", { timeZone: tz, dateStyle: "medium", timeStyle: "short" }).format(new Date((ts as number) * 1000)) : "");
/** Weekday and time within the last days, the full date before that. */
const stamp = (ts: number, tz: string): string =>
  `<time title="${esc(rel(ts))}">${esc(Date.now() / 1000 - ts < 6 * 86400 ? new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(ts * 1000)) : abs(ts, tz))}</time>`;
const timeEl = (ts: unknown, tz: string, none = "–"): string => (ts ? `<time title="${esc(abs(ts, tz))}">${esc(rel(ts))}</time>` : `<span class="muted">${esc(none)}</span>`);
const dur = (s: number): string => (s < 3600 ? `${Math.max(1, Math.round(s / 60))} min` : s < 86400 ? `${(s / 3600).toLocaleString("en-GB", { maximumFractionDigits: 1 })} h` : `${Math.round(s / 86400)} days`);

const tileText = (t: Tile): string => {
  switch (t.value == null ? "" : t.type) {
    case "size": return fmtSize(t.value);
    case "time": return esc(rel(t.value));
    case "day": return esc(fmtDay(t.value as number));
    case "text": return esc(t.value);
    default: return fmtNum(t.value);
  }
};

/** up | warn | down | idle */
export function health(st: StateRow | null | undefined, app: App | null | undefined): Health {
  if (app?.status === "planned") return { cls: "idle", text: "planned" };
  if (!st) return { cls: "idle", text: "not checked yet" };
  if (st.ok) return { cls: "up", text: "up" };
  if (st.fails >= 2) return { cls: "down", text: "down" };
  return { cls: "warn", text: "flaky" };
}

const strip = (buckets: Pick<Bucket, "up" | "from">[], tz: string): string =>
  `<div class="strip" aria-hidden="true">${buckets
    .map((b) => {
      const cls = b.up == null ? "none" : b.up >= 0.999 ? "" : b.up >= 0.5 ? "mid" : "bad";
      const title = b.up == null ? "no data" : `${pct(b.up)} · ${abs(b.from, tz)}`;
      return `<i class="${cls}" title="${esc(title)}"></i>`;
    })
    .join("")}</div>`;

// ---------- layout ----------
/** `head` stands in the dark band at the top, `picture` fills its whole width below that. */
export function layout(env: Env, { title, user, active = "", head = "", picture = "", body, extraCss = "", tone, lang = "en" }: { title: string; user?: User | null; active?: string; head?: string; picture?: string; body: string; extraCss?: string; tone?: Panel["tone"]; lang?: string }): string {
  const source = env.SOURCE_URL || "https://github.com/shiftbloom-studio/field";
  const org = env.ORG_NAME || "shiftbloom studio";
  const here = (name: string) => (active === name ? ` class="on" aria-current="page"` : "");
  return `<!doctype html><html lang="${lang === "de" ? "de" : "en"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · field</title><meta name="robots" content="noindex"><meta name="theme-color" content="${tone === "water" ? "#0C2230" : "#15281C"}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/assets/fonts.css">
<style>${css}${extraCss}</style></head><body${tone === "water" ? ` class="water"` : ""}><div class="sky"><div class="wrap">
<header class="top"><a class="brand" href="/" aria-label="field, shiftbloom studio">${bloom({ size: 32 })}<span class="word">field</span><span class="by">shiftbloom studio</span></a>
<nav aria-label="field"><a href="/"${here("home")}>Overview</a><a href="/audit"${here("audit")}>Audit log</a>${user ? `<span class="who">${esc(user.email)}</span>` : ""}</nav></header>
${head}</div>${picture}</div>
<main class="wrap">${body}</main>
<footer class="foot"><div class="wrap"><span>field, the intranet of ${esc(org)}</span><span class="legal"><a href="/privacy">Privacy</a><a href="/datenschutz">Datenschutz</a><a href="/imprint">Imprint</a><a href="/impressum">Impressum</a><a href="${esc(source)}">Source</a><span>MIT</span></span></div></footer>
<script>document.addEventListener("submit",e=>{const m=e.target.dataset&&e.target.dataset.confirm;if(m&&!confirm(m))e.preventDefault()})</script></body></html>`;
}

const flash = (params: URLSearchParams): string => {
  const ok = params.get("ok"), err = params.get("err");
  if (ok) return `<div class="flash ok"><span class="seed up"></span>${esc(ok)}</div>`;
  if (err) return `<div class="flash err"><span class="seed down"></span>${esc(err)}</div>`;
  return "";
};

/** Saves the file an action made, then takes the action's URL out of the address bar so a reload doesn't run it again. */
const fileReady = (app: App, f: ActionFile): string =>
  `<div class="flash ok"><span class="seed up"></span><span>Your file: <a id="file" download="${esc(f.name)}" href="data:${esc(f.type)};base64,${esc(f.base64)}">${esc(f.name)}</a></span></div>
<script>document.getElementById('file').click();history.replaceState(null,'','/apps/${esc(app.id)}')</script>`;

// ---------- overview ----------
const homeCss = `
.land{display:block;width:100%;max-width:1920px;height:auto;margin:0 auto}
.land a,.land a:hover{text-decoration:none}.land a:is(:hover,:focus-visible) .nm{stroke:none;text-decoration:underline;text-decoration-thickness:2px}
.land .nm{font-family:var(--display);font-weight:600;letter-spacing:-.015em}.land .ln{font:500 17px var(--sans)}
.land a:focus-visible{outline:none}.land a:focus-visible g polygon{stroke:#fff;stroke-width:28}
@media(max-width:1080px){.land .ln{font-size:20px}}
.services th:first-child{width:34%}.services .svc{display:grid;grid-template-columns:30px minmax(0,1fr);gap:0 14px;align-items:center}
.services .svc i.plot{width:30px;height:38px;border-radius:3px;transform:skewY(-6deg)}.services .svc small{display:block;font-size:14px;font-weight:450;color:var(--ink60)}
.services .svc a{text-decoration:none}.services .svc a:hover{text-decoration:underline}.services .bad,.services .svc .bad{color:var(--red);font-weight:600;overflow-wrap:anywhere}.services .shaky{color:#7A5200;font-weight:600}
.services .num{white-space:nowrap}.services .tiles2{display:flex;flex-wrap:wrap;gap:2px 20px}.services .tiles2 b{font-weight:600;font-variant-numeric:tabular-nums}
.services .acts{display:flex;align-items:center;justify-content:flex-end;gap:16px;white-space:nowrap}.services .brief{display:none}
.two{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);gap:48px clamp(32px,5vw,72px);margin-top:56px}
section>header{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:6px 24px;margin-bottom:18px}
.inc{list-style:none;margin:0;padding:0}.inc li{display:grid;grid-template-columns:150px minmax(0,1fr) auto;gap:4px 20px;padding:14px 0;border-top:1px solid var(--line)}.inc li:first-child{border-top:1.5px solid currentColor}
.inc b{font-weight:600;overflow-wrap:anywhere}.inc .len{font-weight:600;font-variant-numeric:tabular-nums}.inc .now b,.inc .now .len{color:var(--red)}.inc .why{grid-column:2;color:var(--ink60);font-size:15px;overflow-wrap:anywhere}
.links{display:grid;gap:10px}.links a{display:flex;align-items:baseline;justify-content:space-between;gap:16px;padding:16px 20px;background:var(--meadow);border-radius:4px;font-weight:600;text-decoration:none}
.links a:hover{background:#BDD391}.links small{font-size:14px;font-weight:450;color:#35492F}
@media(max-width:1080px){.two{grid-template-columns:minmax(0,1fr)}.services table{min-width:860px}}
@media(max-width:720px){.land{display:none}.services table{min-width:0}.services :is(th,td):is(:nth-child(2),:nth-child(3),:nth-child(4)){display:none}.services .acts{flex-direction:column-reverse;align-items:flex-end;gap:12px;font-size:15px}.services th:first-child{width:auto}
.services .brief{display:block;margin-top:8px;font-size:14px;font-weight:450}.services .strip{height:14px;margin-bottom:4px;gap:1px}.services .brief .tiles2{margin-top:2px;gap:0 14px}.services td{vertical-align:top}.services tbody th{padding-right:14px}
.inc li{grid-template-columns:minmax(0,1fr) auto}.inc .at{grid-column:1/-1;grid-row:2}.inc .why{grid-column:1/-1}}
`;

function headline(list: App[], states: Record<string, StateRow>): [string, string] {
  const live = list.filter((a) => a.status !== "planned");
  const down = live.filter((a) => health(states[a.id], a).cls === "down");
  const warn = live.filter((a) => health(states[a.id], a).cls === "warn");
  const unchecked = live.filter((a) => !states[a.id]);
  if (!live.length) return ["Nothing here yet", "Add your services to APPS and they show up here."];
  if (unchecked.length === live.length) return ["Almost there", "The first check runs on the next cron tick. Or start it yourself right here."];
  if (down.length) {
    const rest = live.length - down.length;
    return [`${esc(down.map((a) => a.name).join(", "))} ${down.length === 1 ? "is" : "are"} down`, `${down.length === 1 ? `For ${dur(Date.now() / 1000 - states[down[0].id].since)} now. ` : ""}${rest} of ${live.length} services are running normally.`];
  }
  if (warn.length) return [`${esc(warn[0].name)} is wobbling`, "One check failed. If the next one fails too, it becomes an incident."];
  return ["All good", `${live.length} services, all reachable. Checked every five minutes.`];
}

const SLOTS = 48;

export function overviewPage(
  env: Env,
  { user, list, states, up24, strips, stats, incidents, open, links, params, tz, tokenApps = new Set() }: {
    user: User; list: App[]; states: Record<string, StateRow>; up24: Record<string, number | null>; strips: Record<string, Bucket[]>;
    stats: Record<string, Tile[]>; incidents: IncidentRow[]; open: number; links: Link[]; params: URLSearchParams; tz: string; tokenApps?: Set<string>;
  },
): string {
  const [h1, sub] = headline(list, states);
  const last = Math.max(0, ...Object.values(states).map((s) => s.last_ts || 0));
  const empty = Array.from({ length: SLOTS }, () => ({ up: null }) as Bucket);

  const plots = list.map((a): Plot => {
    const st = states[a.id], h = health(st, a);
    const state = a.status === "planned" ? "planned" : h.cls;
    const lines = {
      planned: ["Coming soon"],
      idle: ["Not checked yet"],
      up: [pct(up24[a.id]), st?.ms != null ? `${st.ms} ms` : ""],
      warn: ["One check failed", st?.error || ""],
      down: [st ? `Down for ${dur(Date.now() / 1000 - st.since)}` : "Down", st?.error || ""],
    }[state].filter(Boolean);
    return { id: a.id, name: a.name, href: `/apps/${a.id}`, state, lines, furrows: (strips[a.id] || empty).map((b) => b.up) };
  });

  const rank = { down: 0, warn: 1, up: 2, idle: 2, planned: 3 };
  const rows = list
    .map((a, i) => ({ a, i, p: plots[i] }))
    .sort((x, y) => rank[x.p.state] - rank[y.p.state] || x.i - y.i)
    .map(({ a, i, p }) => {
      const svc = (more: string) => `<th scope="row"><div class="svc"><i class="plot" style="background:${soil(i, p.state)[0]}"></i><div><a href="/apps/${esc(a.id)}">${esc(a.name)}</a>${a.blurb ? `<small>${esc(a.blurb)}</small>` : ""}${more}</div></div></th>`;
      if (p.state === "planned")
        return `<tr>${svc(`<small>${esc(a.note || "Shows up here with health checks once it's live.")}</small><div class="brief muted">Coming soon</div>`)}<td></td><td class="num muted">Coming soon</td><td></td><td><div class="acts"><a class="btn sm ghost" href="/apps/${esc(a.id)}">Details</a></div></td></tr>`;
      const st = states[a.id];
      const answer = { up: st?.ms != null ? `${st.ms} ms` : "Up", down: `<span class="bad">Down</span>`, warn: `<span class="shaky">One check failed</span>`, idle: `<span class="muted">Not checked yet</span>` }[p.state];
      const tiles = (stats[a.id] || []).slice(0, 2);
      const numbers = tiles.length ? `<div class="tiles2">${tiles.map((t) => `<span>${esc(cap(t.label))} <b>${tileText(t)}</b></span>`).join("")}</div>` : "";
      return `<tr>${svc(`${st && !st.ok && st.error ? `<small class="bad">${esc(st.error)}</small>` : ""}<div class="brief">${strip(strips[a.id] || empty, tz)}${pct(up24[a.id])}, ${answer}${numbers}</div>`)}
<td class="num">${pct(up24[a.id])}</td><td class="num">${answer}</td>
<td>${numbers}</td>
<td><div class="acts">${tokenApps.has(a.id) ? `<a href="/apps/${esc(a.id)}#tokens">API tokens</a>` : ""}${a.url ? `<a href="${esc(a.url)}" target="_blank" rel="noopener" title="${esc(a.url.replace(/^https:\/\//, "").replace(/\/$/, ""))}">Open</a>` : ""}<a class="btn sm ghost" href="/apps/${esc(a.id)}">${a.adapter ? "Manage" : "Details"}</a></div></td></tr>`;
    })
    .join("");

  const inc = incidents.length
    ? `<ul class="inc">${incidents
        .map((x) => {
          const a = list.find((l) => l.id === x.app);
          const watcher = !a && WATCHERS[x.app];
          const name = watcher ? `<b>${esc(watcher)}</b>` : `<b><a href="/apps/${esc(x.app)}">${esc(a?.name || x.app)}</a></b>`;
          const len = (x.resolved_at ?? Date.now() / 1000) - x.started_at;
          return `<li${x.resolved_at ? "" : ` class="now"`}>${name}<span class="at">${x.resolved_at ? "" : watcher ? "Since " : "Down since "}${stamp(x.started_at, tz)}</span><span class="len">${len ? dur(len) : ""}</span>${x.error ? `<span class="why">${esc(x.error)}</span>` : ""}</li>`;
        })
        .join("")}</ul>`
    : `<p class="muted">No incidents in the last seven days.</p>`;

  const head = `${flash(params)}
<div class="head"><div><h1>${h1}</h1><p>${sub}${last ? ` Last check ${esc(rel(last))}.` : ""}</p></div>
<form method="post" action="/check"><button class="btn">Check all now</button></form></div>`;
  const body = `<section class="services"><header><h2>All services</h2></header>${list.length ? `<div class="tablewrap"><table><thead><tr><th scope="col">Service</th><th scope="col" class="num">24 hours</th><th scope="col" class="num">Answer</th><th scope="col">Numbers</th><th scope="col"><span aria-hidden="true"></span></th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="muted">No services yet.</p>`}</section>
<div class="two"><section><header><h2>Incidents, last 7 days</h2>${open ? `<span class="label">${open} open</span>` : ""}</header>${inc}</section>
${links.length ? `<section><header><h2>Shortcuts</h2></header><div class="links">${links
    .map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.name)}<small>${esc(l.note || new URL(l.url).host)}</small></a>`)
    .join("")}</div></section>` : ""}</div>`;
  return layout(env, { title: "overview", user, active: "home", head, picture: land(plots), body, extraCss: homeCss });
}

// ---------- app detail ----------
const appCss = `
section{margin-top:48px}section>header{display:flex;justify-content:space-between;align-items:baseline;gap:10px 24px;margin-bottom:16px;flex-wrap:wrap}
.strip.big{height:48px}
.axis{display:flex;justify-content:space-between;margin-top:6px}
.filters{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.filters form{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.filters label{display:flex;gap:8px;align-items:center;font-size:14px;font-weight:500}
section>header .filters{gap:12px 28px}section>header .filters label{flex-wrap:wrap}
td.act:has(input:not([type=hidden])){white-space:normal;& form{display:inline-flex;gap:6px;margin:3px 0}}
input[type=file]{padding:6px 10px 4px;font-size:14px}input[type=file]::file-selector-button{font:600 14px/1 var(--sans);color:inherit;background:none;border:0;border-right:1px solid var(--edge);padding:6px 12px 6px 4px;margin-right:12px;cursor:pointer}
.errbox{font:13px/1.5 var(--mono);color:#7A0A26;background:#FFD9E0;border-radius:6px;padding:12px 16px;margin-top:14px;white-space:pre-wrap;word-break:break-word}
details.rest summary{display:inline-block;padding:12px 0;font-size:15px;font-weight:600;cursor:pointer}details.rest:not([open]) span+span,details.rest[open] span:first-child{display:none}.list:has(details.rest:not([open])) tbody.rest{display:none}
.list .under{margin-top:18px}label.named{display:grid;grid-template-columns:minmax(0,1fr);gap:7px;min-width:0;font-size:14px;font-weight:500}label.named input{width:100%}
pre.detail{font:13px/1.5 var(--mono);background:#15281C;color:#EEF5E2;border-radius:6px;padding:14px 16px;overflow:auto;margin:14px 0 0}
`;

function cell(col: Column, row: Row, tz: string): string {
  const v = col.render ? col.render(row) : row[col.key];
  switch (col.type) {
    case "link": {
      const href = col.href!(row);
      return href ? `<a class="mono" href="${esc(href)}" target="_blank" rel="noopener">${esc(v)}</a>` : `<span class="mono">${esc(v)}</span>`;
    }
    case "tag": return v ? `<span class="tag">${esc(v)}</span>` : "";
    case "mono": return v == null || v === "" ? `<span class="muted">${esc(col.none || "")}</span>` : `<span class="mono">${esc(v)}</span>`;
    case "size": return fmtSize(v);
    case "num": return fmtNum(v);
    case "time": return timeEl(v, tz, col.none);
    case "time_ms": return timeEl(v ? Math.floor((v as number) / 1000) : null, tz, col.none);
    case "iso": return timeEl(v ? Math.floor(Date.parse(v as string) / 1000) : null, tz, col.none);
    case "flag": return v ? `<span class="tag">${esc(col.text)}</span>` : "";
    case "status": {
      const s = String(v || "");
      const bad = /fail|error|revoked/i.test(s), busy = /syncing|running|uploading|queued|processing|converting|pending|expired/i.test(s);
      return `<span class="status"><span class="seed ${bad ? "down" : busy ? "warn" : "up"}"></span>${esc(cap(s))}</span>`;
    }
    case "muted": return v ? `<span class="muted clip mono" title="${esc(v)}" style="font-size:12px">${esc(v)}</span>` : "";
    default: return v == null || v === "" ? `<span class="muted">${esc(col.none || "")}</span>` : `<span class="clip" title="${esc(v)}">${esc(v)}</span>`;
  }
}

type Input = NonNullable<Action["inputs"]>[number];
const inputTag = (i: Input, name: string): string =>
  `<input type="${esc(i.type || "text")}" name="${esc(i.name)}"${name}${i.value ? ` value="${esc(i.value)}"` : ""}${i.min ? ` min="${esc(i.min)}"` : ""}${i.required ? " required" : ""}${i.maxlength ? ` maxlength="${esc(i.maxlength)}"` : ""}>`;
/** A date or file input shows no placeholder, so its text stands before it. In a table the button next to it says enough. */
const actionInput = (i: Input, inTable: boolean): string => {
  const input = inputTag(i, ` placeholder="${esc(i.placeholder)}" aria-label="${esc(i.placeholder)}"`);
  return !inTable && (i.type === "date" || i.type === "file") ? `<label>${esc(i.placeholder)}${input}</label>` : input;
};
/** With its name above it, where there is room for that. */
const namedInput = (i: Input): string => `<label class="named">${esc(cap(i.placeholder))}${inputTag(i, "")}</label>`;
const actionForm = (appId: string, a: Action, id: unknown, cls = "", input = (i: Input) => actionInput(i, id !== "*")): string =>
  `<form method="post" action="/apps/${esc(appId)}/actions/${esc(a.action)}"${a.inputs?.some((i) => i.type === "file") ? ` enctype="multipart/form-data"` : ""}${a.confirm ? ` data-confirm="${esc(a.confirm)}"` : ""}><input type="hidden" name="id" value="${esc(id)}">${(a.inputs || []).map(input).join("")}<button class="btn sm ${a.danger ? "danger" : "ghost"} ${cls}">${esc(cap(a.label))}</button></form>`;

function renderTable(app: App, t: Table, tz: string, lead = false): string {
  const key = t.key || ((r: Row) => r.id);
  const acts = t.rowActions || [];
  const num = (c: Column) => (["num", "size"].includes(c.type!) ? "num" : "");
  const head = t.columns.map((c) => `<th class="${num(c)}">${esc(c.label)}</th>`).join("") + (acts.length ? "<th></th>" : "");
  const row = (r: Row) =>
    `<tr>${t.columns.map((c) => `<td class="${num(c)}"${lead && c.label ? ` data-label="${esc(cap(c.label))}"` : ""}>${cell(c, r, tz)}</td>`).join("")}${
      acts.length ? `<td class="act">${acts.filter((a) => !a.when || a.when(r)).map((a) => actionForm(app.id, a, key(r))).join(" ")}</td>` : ""
    }</tr>`;
  const first = t.first ?? Infinity, rest = t.rows.slice(first);
  const rows = t.rows.length
    ? t.rows.slice(0, first).map(row).join("") + (rest.length ? `</tbody><tbody class="rest">${rest.map(row).join("")}` : "")
    : `<tr><td colspan="${t.columns.length + (acts.length ? 1 : 0)}" class="muted" style="padding:22px 0">${esc(t.empty || "Nothing here.")}</td></tr>`;
  const [beside, under] = [(t.actions || []).filter((a) => !a.inputs?.length), (t.actions || []).filter((a) => a.inputs?.length)];
  const note = t.note ? `<span class="muted" style="font-size:14px;max-width:60ch">${esc(t.note)}</span>` : lead ? "" : `<span class="label">${t.rows.length} rows</span>`;
  const title = lead ? `<div><h2>${esc(cap(t.title))}</h2>${note}</div>` : `<h3>${esc(cap(t.title))}</h3>${note}`;
  return `<section class="list"><header>${title}${beside.map((a) => actionForm(app.id, a, "*")).join("")}</header><div class="tablewrap"><table${lead && t.columns.length > 3 ? ` class="stack"` : ""}><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>${
    rest.length ? `<details class="rest"><summary><span>Show ${rest.length} more</span><span>Show fewer</span></summary></details>` : ""
  }${under.map((a) => `<div class="under">${actionForm(app.id, a, "*", "", namedInput)}</div>`).join("")}</section>`;
}

function renderFilters(filters: Filter[] | undefined, params: URLSearchParams): string {
  if (!filters?.length) return "";
  const f = filters
    .map((x) => {
      const v = params.get(x.name) || "";
      if (x.type === "search") return `<input type="search" name="${esc(x.name)}" value="${esc(v)}" placeholder="${esc(x.placeholder || "search")}" style="min-width:240px">`;
      if (x.type === "select") return `<select name="${esc(x.name)}">${x.options.map(([val, label]) => `<option value="${esc(val)}"${val === v ? " selected" : ""}>${esc(label)}</option>`).join("")}</select>`;
      if (x.type === "check") return `<label><input type="checkbox" name="${esc(x.name)}" value="1"${v === "1" ? " checked" : ""}> ${esc(cap(x.label))}</label>`;
      return "";
    })
    .join("");
  return `<form class="filters" method="get">${f}<button class="btn sm ghost">Filter</button></form>`;
}

export function appPage(
  env: Env,
  { user, app, state, up, strip7d, checks, incidents, tiles, panel, panelError, tokens, params, file, tz }: {
    user: User; app: App; state: StateRow | null; up: Record<"d1" | "d7" | "d30", Record<string, number | null>>; strip7d: Bucket[];
    checks: CheckRow[]; incidents: IncidentRow[]; tiles: Tile[] | null; panel: Panel | null; panelError: string | null;
    tokens: TokensView | null | undefined; params: URLSearchParams; file?: ActionFile; tz: string;
  },
): string {
  const h = health(state, app);
  const detail = state?.detail ? (() => { try { return JSON.stringify(JSON.parse(state.detail!), null, 2); } catch { return state.detail; } })() : "";
  if (panel?.headline) return leadPage(env, { user, app, state, h, detail, up, strip7d, checks, incidents, tiles, panel, tokens, params, file, tz });
  const head = `${file ? fileReady(app, file) : flash(params)}
<div class="head"><div><span class="label"><a href="/">Overview</a> / ${esc(app.id)}</span><h1>${esc(app.name)}</h1>${app.blurb ? `<p>${esc(app.blurb)}</p>` : ""}</div>
<div class="acts"><span class="status"><span class="seed ${h.cls}"></span>${cap(h.text)}${state?.since ? ` for ${esc(dur(Date.now() / 1000 - state.since))}` : ""}</span>
${app.status !== "planned" ? `<form method="post" action="/apps/${esc(app.id)}/check"><button class="btn sm ghost">Check now</button></form>` : ""}
${app.url ? `<a class="btn sm" href="${esc(app.url)}" target="_blank" rel="noopener">Open</a>` : ""}</div></div>`;
  const body = `${app.status === "planned" ? `<div class="panel"><p style="margin:0">${esc(app.note || "This service is still being planned. Once it runs, give it a URL or a service binding in APPS and field starts checking it.")}</p></div>` : `
<div class="tiles">
<div class="tile"><span class="label">24 h</span><b>${pct(up.d1[app.id])}</b></div>
<div class="tile"><span class="label">7 days</span><b>${pct(up.d7[app.id])}</b></div>
<div class="tile"><span class="label">30 days</span><b>${pct(up.d30[app.id])}</b></div>
<div class="tile"><span class="label">response time</span><b>${state?.ms != null ? `${state.ms} ms` : "–"}</b><small>${[state?.status ? `HTTP ${state.status}` : "", app.service ? "service binding" : "", app.db ? "D1" : ""].filter(Boolean).join(", ")}</small></div>
</div>
<section><header><h3>Availability</h3><span class="label">7 days, 2 hours per bar</span></header>${strip(strip7d, tz).replace('class="strip"', 'class="strip big"')}<div class="axis"><span class="label">7 days ago</span><span class="label">now</span></div>
${state && !state.ok && state.error ? `<div class="errbox">${esc(state.error)}</div>` : ""}${detail ? `<pre class="detail">${esc(detail)}</pre>` : ""}</section>`}

${tiles?.length ? `<section><header><h2>Numbers</h2></header><div class="tiles">${tiles
    .map((t) => `<div class="tile${t.warn ? " warn" : ""}"><span class="label">${esc(t.label)}</span><b>${tileText(t)}</b>${t.hint ? `<small>${esc(t.hint)}</small>` : ""}</div>`)
    .join("")}</div></section>` : ""}

${panelError ? `<section><div class="errbox">Could not load the admin view: ${esc(panelError)}</div></section>` : ""}
${tokens ? renderTokens(app, tokens, tz) : ""}
${panel ? `<section><header><h2>Manage</h2><div class="filters">${(panel.actions || []).map((a) => actionForm(app.id, a, "*")).join("")}</div></header>${renderFilters(panel.filters, params)}</section>${panel.tables.map((t) => renderTable(app, t, tz)).join("")}` : ""}

${app.status !== "planned" ? `<section><header><h3>Recent checks</h3><span class="label">last ${checks.length}</span></header><div class="tablewrap"><table><thead><tr><th>time</th><th>result</th><th class="num">HTTP</th><th class="num">answer</th><th>error</th></tr></thead><tbody>${
    checks.length
      ? checks.map((c) => `<tr><td>${timeEl(c.ts, tz)}</td><td><span class="status"><span class="seed ${c.ok ? "up" : "down"}"></span>${c.ok ? "OK" : "Failed"}</span></td><td class="num">${c.status ?? "–"}</td><td class="num">${c.ms != null ? `${c.ms} ms` : "–"}</td><td><span class="muted mono clip" style="font-size:12px" title="${esc(c.error || "")}">${esc(c.error || "")}</span></td></tr>`).join("")
      : `<tr><td colspan="5" class="muted" style="padding:22px 0">No checks yet.</td></tr>`
  }</tbody></table></div></section>
<section><header><h3>Incidents</h3></header>${
    incidents.length
      ? `<div class="tablewrap"><table><thead><tr><th>started</th><th>duration</th><th>error</th></tr></thead><tbody>${incidents
          .map((x) => `<tr><td>${timeEl(x.started_at, tz)}</td><td>${x.resolved_at ? dur(x.resolved_at - x.started_at) : `<span class="tag">ongoing</span>`}</td><td class="mono muted" style="font-size:12px">${esc(x.error || "")}</td></tr>`)
          .join("")}</tbody></table></div>`
      : `<p class="muted">No incidents on record.</p>`
  }</section>` : ""}`;
  return layout(env, { title: app.name, user, head, body, extraCss: appCss + (tokens ? tokenCss : "") });
}

// ---------- a page that the app's own screen leads ----------
const leadCss = `
.water{--ground:#D6E4EB;--ink:#0C2230;--ink60:#3D5263;--line:rgba(12,34,48,.17);--edge:rgba(12,34,48,.45);--meadow:#C0D4DE;--sheet:#F7FAFB;--focus:#0C2230;--run:#1E7F9F}
.water .sky{background:#0C2230;color:#E9F0F4;color-scheme:dark;--ground:#0C2230;--ink:#E9F0F4;--ink60:#9DB4C2;--line:#20394A;--edge:#56758A;--meadow:#143144;--sheet:#10293A;--focus:#EDB03A;--run:#4E93AF}
.sky{--need:#EDB03A}:root{--run:#3E8452}.sky{--run:#6E9C5F;--sheet:#1D3526;--meadow:#20392A;color-scheme:dark}
.water ::selection{background:#9CC3D3;color:#0C2230}.water .strip i{background:var(--run)}.water .strip i.none{background:var(--line)}.water .strip i.mid{background:#D99A1C}.water .strip i.bad{background:var(--bloom)}.water .seed.up{background:var(--run)}
.sky .wrap{padding-bottom:30px}.top{border-bottom:1px solid var(--line)}
.lead{display:flex;flex-wrap:wrap;align-items:end;justify-content:space-between;gap:22px 48px;padding-block:24px 34px}
.lead h1{margin-top:8px;font-size:clamp(32px,3.2vw,44px);line-height:1.08;overflow-wrap:anywhere}
.facts{display:flex;flex-wrap:wrap;gap:16px 0;margin:0}.facts div{padding-inline:26px;border-left:1px solid var(--line)}.facts div:first-child{padding-left:0;border:0}.facts div:last-child{padding-right:0}
.facts dt{font-size:14px;color:var(--ink60)}.facts dt::first-letter{text-transform:uppercase}.facts dd{margin:3px 0 0;font-size:18px;font-weight:600;font-variant-numeric:tabular-nums}.facts small{display:block;font-size:14px;font-weight:450;color:var(--ink60)}.facts .warn dd{color:var(--need)}
.btn.need{border-color:var(--need);background:var(--need);color:#241700}.btn.need.soft{background:none;color:var(--need)}.btn.low{min-height:40px;padding:0;border:0;border-radius:0;color:var(--red);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:5px}.btn.low:hover{background:none;color:var(--red);text-decoration-thickness:2px}
.sky form,.list .under form,.box form{display:flex;flex-wrap:wrap;align-items:end;gap:12px}.list .under label{flex:1 1 260px}
.cols{display:grid;grid-template-columns:minmax(0,1.9fr) minmax(0,1fr);gap:56px clamp(32px,4.5vw,64px);align-items:start;padding-top:44px}.cols>div{display:grid;gap:56px;min-width:0}.cols section{margin:0}.cols h2{font-size:22px}
.list .tag::first-letter{text-transform:uppercase}.list>header{align-items:start}.list>header div{display:grid;gap:8px}
.box{padding:20px 22px 22px;border-radius:6px;background:var(--meadow)}.box p{margin:8px 0 14px;font-size:15px;line-height:1.45;color:var(--ink60)}.box label{width:100%}
.service p{margin:8px 0 0;font-size:15px;color:var(--ink60)}.service .strip{margin-top:16px}.service dl{display:grid;grid-template-columns:1fr auto;gap:7px 16px;margin:16px 0;font-size:15px}.service dt{color:var(--ink60)}.service dd{margin:0;font-weight:600;text-align:right;font-variant-numeric:tabular-nums}
.service details{border-top:1px solid var(--line)}.service summary{padding:11px 0;font-size:15px;font-weight:500;cursor:pointer}.service details ul{list-style:none;margin:0 0 14px;padding:0}.service li{display:grid;grid-template-columns:1fr auto;gap:2px 14px;padding:7px 0;font-size:14px}.service li span+span{color:var(--ink60);font-variant-numeric:tabular-nums}.service li small{grid-column:1/-1;font-size:14px;color:var(--red);overflow-wrap:anywhere}
.service pre.detail{margin:0 0 14px;background:var(--meadow);color:var(--ink);white-space:pre-wrap;overflow-wrap:anywhere}.service .acts{display:flex;flex-wrap:wrap;gap:10px;padding-top:16px;border-top:1px solid var(--line)}
@media(max-width:1080px){.cols{grid-template-columns:minmax(0,1fr)}}
@media(max-width:860px){.lead{padding-bottom:24px}.facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));width:100%;gap:16px 20px}.facts div{padding:0;border:0}
.list td .clip{max-width:none;white-space:normal;overflow-wrap:anywhere}.list td:last-child{text-align:right}.list :is(th,td){padding-right:14px}.list .tag{white-space:normal}
.stack thead{display:none}.stack tr{display:flex;flex-wrap:wrap;gap:4px 18px;padding:13px 0;border-bottom:1px solid var(--line)}.stack tbody:first-of-type tr:first-child{border-top:1.5px solid currentColor}.stack td{padding:0;border:0;font-size:15px;text-align:left!important}.stack td::before{content:attr(data-label) " ";color:var(--ink60)}.stack td:first-child{flex:1 0 100%;font-weight:600}.stack td:first-child::before{content:none}.stack td:empty{display:none}.stack td.act{flex:1 0 100%;padding-top:6px}}
`;

function leadPage(
  env: Env,
  { user, app, state, h, detail, up, strip7d, checks, incidents, tiles, panel, tokens, params, file, tz }: {
    user: User; app: App; state: StateRow | null; h: Health; detail: string | null; up: Record<"d1" | "d7" | "d30", Record<string, number | null>>; strip7d: Bucket[];
    checks: CheckRow[]; incidents: IncidentRow[]; tiles: Tile[] | null; panel: Panel; tokens: TokensView | null | undefined; params: URLSearchParams; file?: ActionFile; tz: string;
  },
): string {
  const form = (a: Action, id: unknown, cls = "") => actionForm(app.id, a, id, cls, namedInput);
  const since = state?.since ? ` for ${esc(dur(Date.now() / 1000 - state.since))}` : "";
  const head = `${file ? fileReady(app, file) : flash(params)}${state && !state.ok ? `<div class="flash err"><span class="seed ${h.cls}"></span>${esc(cap(h.text))}${since}${state.error ? `: ${esc(state.error)}` : ""}</div>` : ""}
<div class="lead"><div><span class="label"><a href="/">Overview</a> / ${esc(cap(app.name))}</span><h1>${esc(panel.headline)}</h1></div>
${tiles?.length ? `<dl class="facts">${tiles.map((t) => `<div${t.warn ? ` class="warn"` : ""}><dt>${esc(t.label)}</dt><dd>${tileText(t)}${t.hint ? `<small>${esc(t.hint)}</small>` : ""}</dd></div>`).join("")}</dl>` : ""}</div>
${panel.timeline ? timeline(panel.timeline, form) : ""}`;
  const shut = (title: string, body: string) => `<details><summary>${title}</summary>${body}</details>`;
  const service = app.status === "planned" ? "" : `<section class="service"><h2>Service ${esc(h.text)}${since}</h2>${app.blurb ? `<p>${esc(app.blurb)}</p>` : ""}
${strip(strip7d, tz)}<div class="axis"><span class="label">7 days ago</span><span class="label">now</span></div>
<dl><dt>Last 24 hours</dt><dd>${pct(up.d1[app.id])}</dd><dt>7 days</dt><dd>${pct(up.d7[app.id])}</dd><dt>30 days</dt><dd>${pct(up.d30[app.id])}</dd><dt>Last answer${state?.status ? `, HTTP ${state.status}` : ""}</dt><dd>${state?.ms != null ? `${state.ms} ms` : "–"}</dd></dl>
${shut("Recent checks", checks.length ? `<ul>${checks.map((c) => `<li><span class="status"><span class="seed ${c.ok ? "up" : "down"}"></span>${c.ok ? "OK" : "Failed"}${c.status ? `, HTTP ${c.status}` : ""}</span><span>${c.ms != null ? `${c.ms} ms, ` : ""}${timeEl(c.ts, tz)}</span>${c.error ? `<small>${esc(c.error)}</small>` : ""}</li>`).join("")}</ul>` : `<p>No checks yet.</p>`)}
${shut("Incidents", incidents.length ? `<ul>${incidents.map((x) => `<li><span>${timeEl(x.started_at, tz)}</span><span>${x.resolved_at ? dur(x.resolved_at - x.started_at) : "ongoing"}</span>${x.error ? `<small>${esc(x.error)}</small>` : ""}</li>`).join("")}</ul>` : `<p>No incidents on record.</p>`)}
${detail ? shut("Last answer in full", `<pre class="detail">${esc(detail)}</pre>`) : ""}
<div class="acts"><form method="post" action="/apps/${esc(app.id)}/check"><button class="btn sm ghost">Check now</button></form>${app.url ? `<a class="btn sm ghost" href="${esc(app.url)}" target="_blank" rel="noopener">Open</a>` : ""}</div></section>`;
  const body = `<div class="cols"><div>${renderFilters(panel.filters, params)}${panel.tables.map((t) => renderTable(app, t, tz, true)).join("")}${tokens ? renderTokens(app, tokens, tz) : ""}</div>
<div>${(panel.actions || []).map((a) => `<section class="box"><h2>${esc(a.title || cap(a.label))}</h2>${a.note ? `<p>${esc(a.note)}</p>` : ""}${form(a, "*")}</section>`).join("")}${service}</div></div>`;
  return layout(env, { title: app.name, user, head, body, tone: panel.tone, extraCss: appCss + leadCss + (panel.timeline ? timelineCss : "") + (tokens ? tokenCss : "") });
}

// ---------- API tokens ----------
const tokenCss = `
.tokform{display:flex;gap:14px;flex-wrap:wrap;align-items:flex-end}
.tokform label{display:flex;flex-direction:column;gap:6px;font-size:14px;font-weight:500}
.tokform input[name=label]{min-width:240px}
.tokform .date{display:none}.tokform:has(select[name=expires] option[value=date]:checked) .date{display:flex}
.secret{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.secret code{font:500 15px/1.4 var(--mono);background:var(--sheet);border:1.5px solid var(--ink);border-radius:6px;padding:12px 14px;word-break:break-all;user-select:all;flex:1;min-width:min(260px,100%)}
`;

function renderTokens(app: App, t: TokensView, tz: string): string {
  if (t.error) return `<section id="tokens"><header><h2>API tokens</h2></header><div class="errbox">Could not load the tokens: ${esc(t.error)}</div></section>`;
  const fieldHtml = (f: TokenField): string => {
    const cls = f.when ? ` class="when-${esc(f.when.field)}-${esc(f.when.value)}"` : "";
    if (f.type === "select") return `<label${cls}>${esc(cap(f.label))}<select name="${esc(f.name)}"${f.required ? " required" : ""}>${f.options!.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join("")}</select></label>`;
    if (f.type === "text") {
      const list = f.suggest?.length ? `<datalist id="dl-${esc(f.name)}">${f.suggest.map((v) => `<option value="${esc(v)}">`).join("")}</datalist>` : "";
      return `<label${cls}>${esc(cap(f.label))}<input name="${esc(f.name)}" maxlength="48" autocomplete="off" placeholder="${esc(f.placeholder || "")}"${list ? ` list="dl-${esc(f.name)}"` : ""}>${list}</label>`;
    }
    return "";
  };
  const extra = (t.fields || []).map(fieldHtml).join("");
  // Fields that only matter for one choice of another field ("new agent…") appear when it's picked.
  const whenCss = [...new Set((t.fields || []).filter((f) => f.when).map((f) => `${f.when!.field}|${f.when!.value}`))]
    .map((k) => { const [fl, v] = k.split("|"); return `.tokform .when-${fl}-${v}{display:none}.tokform:has(select[name=${fl}] option[value=${v}]:checked) .when-${fl}-${v}{display:flex}`; })
    .join("");
  const tomorrow = new Date(Date.now() + 86400e3).toISOString().slice(0, 10);
  const form = `${whenCss ? `<style>${whenCss}</style>` : ""}<form class="tokform" method="post" action="/apps/${esc(app.id)}/tokens">
${extra}<label>Label<input name="label" required maxlength="80" placeholder="e.g. laptop, ShareX at home, CI" autocomplete="off"></label>
<label>Expires<select name="expires">${EXPIRY_CHOICES.map(([v, l]) => `<option value="${v}"${v === "90" ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
<label class="date">Expiry date<input type="date" name="expires_date" min="${tomorrow}"></label>
<button class="btn sm">Create token</button></form>`;
  const rows = t.rows.length
    ? t.rows.map((r) => {
        const st = tokenState(r);
        return `<tr><td>${esc(r.label) || '<span class="muted">no label</span>'}</td><td class="mono">${esc(r.prefix)}…</td>${t.hasOwner ? `<td>${esc(r.owner || "")}</td>` : ""}<td>${timeEl(r.created_at, tz)}</td><td>${timeEl(r.expires_at, tz, "never")}</td><td>${timeEl(r.last_used_at, tz, "never")}</td>
<td><span class="status"><span class="seed ${st === "active" ? "up" : st === "expired" ? "warn" : "down"}"></span>${cap(st)}</span></td>
<td class="act">${st === "revoked" ? "" : `<form method="post" action="/apps/${esc(app.id)}/tokens/revoke" data-confirm="${esc(`Revoke “${r.label || r.prefix}”? ${r.revokeNote || "Anything using it stops working right away."}`)}"><input type="hidden" name="id" value="${esc(r.id)}"><button class="btn sm danger">Revoke</button></form>`}</td></tr>`;
      }).join("")
    : `<tr><td colspan="${t.hasOwner ? 8 : 7}" class="muted" style="padding:22px 0">No tokens yet.</td></tr>`;
  return `<section id="tokens"><header><h2>API tokens</h2><span class="muted" style="font-size:14px;max-width:60ch">${esc(t.about || "")}</span></header>
<div class="panel">${form}<p class="muted" style="font-size:14px;margin:14px 0 0">The token is shown once, right after you create it. field keeps only a hash.</p></div>
<div class="tablewrap" style="margin-top:16px"><table><thead><tr><th>label</th><th>token</th>${t.hasOwner ? `<th>${esc(t.ownerLabel || "owner")}</th>` : ""}<th>created</th><th>expires</th><th>last used</th><th>state</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
}

/** Shown once, straight in the POST response, never via a redirect or a URL. */
export function tokenCreatedPage(
  env: Env,
  { user, app, label, created, expiresAt, tz }: { user: User; app: App; label: string; created: CreatedToken; expiresAt: number | null; tz: string },
): string {
  const head = `<div class="head"><div><span class="label"><a href="/">Overview</a> / <a href="/apps/${esc(app.id)}">${esc(app.id)}</a> / new token</span>
<h1>Copy it now</h1><p>This is the only time field shows the token “${esc(label)}”${created.owner ? ` for ${esc(created.owner)}` : ""}. It ${expiresAt ? `expires ${esc(abs(expiresAt, tz))}` : "doesn't expire"}.</p></div></div>`;
  const body = `<div class="panel"><div class="secret"><code id="tok">${esc(created.secret)}</code><button class="btn" type="button" id="copy">Copy</button></div>
${created.usage ? `<p class="muted" style="font-size:14px;margin:8px 0 0">${esc(created.usage)}</p>` : ""}</div>
<p style="margin-top:24px"><a class="btn ghost sm" href="/apps/${esc(app.id)}">Done, back to ${esc(app.name)}</a></p>
<script>document.getElementById('copy').onclick=async e=>{try{await navigator.clipboard.writeText(document.getElementById('tok').textContent);e.target.textContent='Copied'}catch(x){getSelection().selectAllChildren(document.getElementById('tok'))}};history.replaceState(null,'','/apps/${esc(app.id)}')</script>`;
  return layout(env, { title: "new token", user, head, body, extraCss: appCss + tokenCss });
}

// ---------- audit ----------
export function auditPage(env: Env, { user, rows, list, tz }: { user: User; rows: AuditRow[]; list: App[]; tz: string }): string {
  const head = `<div class="head"><div><h1>Who changed what</h1><p>Every admin action ends up here, with the person and the time. Entries are kept for a year.</p></div></div>`;
  const body = `<div class="tablewrap"><table><thead><tr><th>time</th><th>person</th><th>service</th><th>action</th><th>target</th><th>result</th></tr></thead><tbody>${
    rows.length
      ? rows.map((r) => `<tr><td>${timeEl(r.ts, tz)}</td><td class="mono">${esc(r.actor)}</td><td><a href="/apps/${esc(r.app)}">${esc(list.find((a) => a.id === r.app)?.name || r.app)}</a></td><td><span class="tag">${esc(r.action)}</span></td><td class="mono">${esc(r.target || "")}</td><td class="muted">${esc(r.detail || "")}</td></tr>`).join("")
      : `<tr><td colspan="6" class="muted" style="padding:22px 0">Nothing has been changed yet.</td></tr>`
  }</tbody></table></div>`;
  return layout(env, { title: "audit log", user, active: "audit", head, body });
}

export function errorPage(env: Env, status: number, message: string): string {
  return layout(env, { title: String(status), head: `<div class="head"><div><span class="label">${status}</span><h1>${esc(message)}</h1></div></div>`, body: `<p style="margin-top:40px"><a href="/">Back to the overview</a></p>` });
}
