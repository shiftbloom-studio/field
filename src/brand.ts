// field's look: the land from above. Dark hedges, pale meadow, one colour per service.
// Bloom Red marks what is down, failed or destructive, gradients only inside the mark.

import { bloomSvg, faviconSvg } from "./bloom.ts";

export const esc = (s: unknown): string =>
  String(s ?? "").replace(/[&<>"']/g, (c) => (({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }) as Record<string, string>)[c]);

// The bloom is the exact mark from shiftbloom.studio, see ./bloom.js.
/** Gradient bloom as in the shiftbloom.studio header; `solid` for favicons and sizes below 32px. */
export function bloom({ size = 30, solid = false, id = "sb-bloom-ring", anim = false, cls = "" }: { size?: number; solid?: boolean; id?: string; anim?: boolean; cls?: string } = {}): string {
  return bloomSvg({ size, variant: solid ? "solid" : "gradient", id, anim, cls: `bloom ${cls}`.trim() });
}

export { faviconSvg };

export const css = `
:root{--bloom:#FF2E52;--red:#B00D35;--ink:#15281C;--ink60:#46594A;--line:rgba(21,40,28,.2);--edge:rgba(21,40,28,.5);--ground:#E2EBCB;--meadow:#CFDFAD;--sheet:#F3F7E8;--focus:#15281C;
--display:"Clash Display",ui-sans-serif,system-ui,sans-serif;--sans:"General Sans",ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;--mono:"JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,monospace;
--settle:cubic-bezier(.4,0,.2,1)}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--ground);color:var(--ink);font:450 16px/1.5 var(--sans);-webkit-font-smoothing:antialiased;min-height:100vh;display:flex;flex-direction:column}
main{flex:1}
/* The dark band at the top of every page: the same words in light ink. */
.sky{background:#15281C;color:#EEF5E2;--ink:#EEF5E2;--ink60:#AFC3AE;--line:rgba(238,245,226,.22);--edge:#6C856F;--ground:#15281C;--red:#FF8FA3;--focus:#F0CC5E}
.wrap{width:100%;max-width:1440px;margin:0 auto;padding-inline:clamp(18px,4vw,56px)}
::selection{background:#BDD391;color:#15281C}
a{color:inherit;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px}a:hover{text-decoration-thickness:2px}
:focus-visible{outline:3px solid var(--focus);outline-offset:3px}
.label{display:inline-block;font:500 14px/1.4 var(--sans);color:var(--ink60)}.label::first-letter{text-transform:uppercase}
.mono{font-family:var(--mono);font-size:13px}
.muted{color:var(--ink60)}
.top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 28px;min-height:76px}
.brand{display:flex;align-items:center;gap:12px;text-decoration:none}
.brand .word{font:600 23px/1 var(--display);letter-spacing:-.02em}.brand .by{font-size:14px;font-weight:500;color:var(--ink60)}
nav{display:flex;flex-wrap:wrap;align-items:center;gap:4px 24px;font-size:15px}
nav a{display:inline-flex;align-items:center;min-height:44px;text-decoration:none}nav a:hover{text-decoration:underline}
nav a.on{text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:7px}
nav .who{color:var(--ink60)}
@media(max-width:720px){.brand .by,nav .who{display:none}}
h1,h2,h3{font-family:var(--display);font-weight:600;letter-spacing:-.018em;word-spacing:.07em;line-height:1.12;margin:0;text-wrap:balance}
h1{font-size:clamp(36px,5vw,68px);line-height:1.02}h2{font-size:28px}h3{font-size:22px}
.head{display:flex;flex-wrap:wrap;align-items:end;justify-content:space-between;gap:20px 48px;padding-block:30px 40px}
.head p{margin:16px 0 0;font-size:18px;color:var(--ink60);max-width:64ch}.head h1{overflow-wrap:anywhere}.head .label+h1{margin-top:8px}
.head .acts{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
main>section,main>.panel,main>.tablewrap,main>.tiles{margin-top:48px}
.btn{appearance:none;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 20px;border:1.5px solid var(--ink);border-radius:999px;background:var(--ink);color:var(--ground);font:600 15px/1.1 var(--sans);white-space:nowrap;text-decoration:none;cursor:pointer;transition:border-color .2s var(--settle),background .2s var(--settle)}
.btn:hover{text-decoration:none;opacity:.9}
.btn.ghost{background:none;border-color:var(--edge);color:inherit}.btn.ghost:hover{border-color:currentColor;opacity:1}
.btn.sm{min-height:40px;padding:0 17px;font-size:14.5px}
.btn.danger{background:none;border-color:color-mix(in srgb,var(--red) 55%,transparent);color:var(--red)}.btn.danger:hover{border-color:var(--red);background:var(--red);color:#fff;opacity:1}
input,select{min-height:40px;max-width:100%;padding:0 14px;border:1px solid var(--edge);border-radius:6px;background:var(--sheet);color:var(--ink);font:450 15px/1.2 var(--sans)}
input[type=checkbox]{min-height:0;width:18px;height:18px;accent-color:var(--ink)}
input::placeholder{color:var(--ink60);opacity:1}
.panel{background:var(--meadow);border-radius:6px;padding:clamp(18px,2.4vw,28px)}
.status{display:inline-flex;align-items:center;gap:9px;font-weight:500;white-space:nowrap}
.seed{display:inline-block;width:10px;height:10px;border-radius:50%;background:#3E8452;flex:none}.sky .seed.up{background:#9DC066}
.seed.down{background:var(--bloom)}.seed.warn{background:#D99A1C}.seed.idle{background:none;box-shadow:inset 0 0 0 1.5px var(--edge)}
.strip{display:flex;gap:2px;height:26px}
.strip i{flex:1;border-radius:2px;background:#3E8452}.strip i.none{background:var(--line)}.strip i.bad{background:var(--bloom)}.strip i.mid{background:#D99A1C}
.tag{display:inline-block;font-size:13.5px;font-weight:500;line-height:1.3;background:var(--meadow);border-radius:4px;padding:3px 8px;white-space:nowrap}
table{width:100%;border-collapse:separate;border-spacing:0;text-align:left;font-size:15px}
th,td{padding:11px 20px 11px 0;border-bottom:1px solid var(--line);vertical-align:middle;font-weight:450}
thead th{padding-block:0 9px;border-bottom:1.5px solid currentColor;font-size:14px;font-weight:500;white-space:nowrap}th::first-letter{text-transform:uppercase}
tbody th{font-weight:600}
th:last-child,td:last-child{padding-right:0}
th.num,td.num{text-align:right;font-variant-numeric:tabular-nums}
td.act{text-align:right;white-space:nowrap}td.act form{display:inline}
td .clip{display:inline-block;max-width:34ch;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:bottom}
.tablewrap{overflow-x:auto}
.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:22px 32px}
.tile{border-top:1.5px solid var(--ink);padding-top:10px}
.tile b{display:block;font:600 28px/1.15 var(--display);letter-spacing:-.01em;margin-top:4px;font-variant-numeric:tabular-nums}
.tile.warn{border-color:var(--red)}.tile.warn b{color:var(--red)}
.tile small{display:block;color:var(--ink60);font-size:14px;margin-top:2px}
.flash{display:flex;align-items:center;gap:12px;border-radius:6px;padding:14px 18px;margin-top:8px;background:#EEF5E2;color:#15281C;font-weight:500}
.flash.err{background:#FFD9E0;color:#7A0A26}
.foot{margin-top:72px;border-top:1px solid var(--line);font-size:14px;color:var(--ink60)}
.foot>div{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px 32px;padding-block:24px 32px}.foot .legal{display:flex;flex-wrap:wrap;gap:4px 18px}
@media(max-width:720px){.tiles{grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:20px}.btn.sm,input,select{min-height:44px}input,select{font-size:16px}}
@media (prefers-reduced-motion:reduce){*,*:before,*:after{animation:none!important;transition:none!important}}
`;
