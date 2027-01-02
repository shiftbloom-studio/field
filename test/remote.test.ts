// An app that brings its own admin screen (adapter "remote"): field draws what the app answers, hands on the person's
// Access token, and saves a file that an action answers with.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { boot } from "./fixture.ts";

const b64u = (d) => Buffer.from(d).toString("base64url");
const access = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
async function token(email) {
  const claims = { iss: "https://team.example.com", aud: ["field"], exp: Math.floor(Date.now() / 1000) + 600, email };
  const signed = `${b64u(JSON.stringify({ alg: "RS256", kid: "one" }))}.${b64u(JSON.stringify(claims))}`;
  return `${signed}.${b64u(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", access.privateKey, new TextEncoder().encode(signed)))}`;
}
const [OWNER, MEMBER] = [await token("owner@example.org"), await token("member@example.org")];
const FILE = Uint8Array.from({ length: 70_000 }, (_, i) => i * 7);

/** The app: it lets only the owner in, and keeps what it was sent. */
const sent = [];
async function shop(req) {
  const path = new URL(req.url).pathname;
  if (req.headers.get("cf-access-jwt-assertion") !== OWNER) return Response.json({ error: "Only the <owner> may open the shop." }, { status: 403 });
  if (path === "/stats") return Response.json([{ label: "open orders", value: 3 }]);
  if (path === "/panel")
    return Response.json({
      actions: [
        { action: "import", label: "import", inputs: [{ name: "list", placeholder: "price list", type: "file", required: true }] },
        { action: "export", label: "export", inputs: [{ name: "x", placeholder: "x", type: '"><script>1', maxlength: '"><script>2' }] },
      ],
      tables: [{
        title: "Orders",
        columns: [{ key: "who", label: "who" }, { key: "state", label: "state", type: "status" }],
        rows: [{ id: 1, who: "Ada <b>L</b>", state: "active", actions: ["move", "cancel"] }, { id: 2, who: "Ben", state: "revoked", actions: ["move"] }],
        rowActions: [
          { action: "move", label: "move", inputs: [{ name: "day", placeholder: "day", type: "date", value: "2030-01-31", min: "2030-01-01" }] },
          { action: "cancel", label: "cancel", confirm: "Cancel it?", danger: true },
        ],
      }],
    });
  const form = await req.formData();
  sent.push([path, form]);
  if (path === "/actions/export") return new Response(FILE, { headers: { "content-type": "application/zip", "content-disposition": 'attachment; filename="orders of ada@example.org.zip"' } });
  if (path === "/actions/cancel") return Response.json({ error: "It is on its way already." }, { status: 409 });
  return Response.json({ target: "order 1", message: "Done & dusted." });
}

/** An app whose own screen leads the page, with rentals on an axis of time. */
const DAY = 86400, now = Math.floor(Date.now() / 1000);
const yard = async (req) => {
  if (new URL(req.url).pathname === "/stats") return Response.json([{ label: "season ends", value: Date.UTC(2099, 1, 1) / 1000, type: "day" }, { label: "open", value: "<i>daily", type: "text" }]);
  return Response.json({
    headline: "One boat is <late>",
    tone: "water",
    timeline: {
      title: "Rentals", label: "Boat", limit: Date.UTC(2099, 1, 1) / 1000,
      rows: [
        { id: 7, name: "Heron <b>", note: "blue", from: now - 3 * DAY, until: now + 2 * DAY, due: now + 9 * DAY, state: "need", said: "Paid too short", action: { action: "extend", label: "extend" }, more: { note: "Call first.", actions: [{ action: "end", label: "end", confirm: "End it?", danger: true }] } },
        { id: 8, name: "Ibis", from: now - DAY, until: Date.UTC(2099, 1, 1) / 1000, due: null },
      ],
      actions: [{ action: "rent", label: "rent", inputs: [{ name: "boat", placeholder: "boat", required: true }] }],
    },
    actions: [{ action: "find", label: "find it", title: "Find a boat", note: "By its number.", inputs: [{ name: "n", placeholder: "number" }] }],
    tables: [{ title: "Log", columns: [{ key: "what", label: "what" }], rows: ["a", "b", "c"].map((what) => ({ what })), first: 2, actions: [{ action: "clear", label: "clear" }] }],
  });
};

let mf, env;
before(async () => {
  const jwk = { ...(await crypto.subtle.exportKey("jwk", access.publicKey)), kid: "one" };
  ({ mf, env } = await boot({
    bindings: {
      APPS: [{ id: "shop", name: "shop", service: "SHOP", adapter: "remote" }, { id: "gone", name: "gone", service: "GONE", adapter: "remote" }, { id: "yard", name: "yard", service: "YARD", adapter: "remote" }],
      DEV_BYPASS_ACCESS: "", ACCESS_TEAM_DOMAIN: "team.example.com", ACCESS_AUD: "field",
    },
    serviceBindings: { SHOP: shop, YARD: yard },
    outboundService: async () => Response.json({ keys: [jwk] }),
  }));
});
after(() => mf?.dispose());

const get = (path, jwt = OWNER) => mf.dispatchFetch(`http://localhost${path}`, { headers: { cookie: `CF_Authorization=${jwt}` } });
async function press(action, fields, jwt = OWNER) {
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.set(name, value);
  const form = new Response(body);
  const headers = { cookie: `CF_Authorization=${jwt}`, origin: "http://localhost", "content-type": form.headers.get("content-type") };
  return mf.dispatchFetch(`http://localhost/apps/shop/actions/${action}`, { method: "POST", redirect: "manual", headers, body: await form.arrayBuffer() });
}
const said = (r, key) => new URL(r.headers.get("location")).searchParams.get(key);
const audit = async () => (await env.DB.prepare("SELECT actor, action, target, detail FROM audit ORDER BY id DESC LIMIT 1").first());

test("the screen is what the app answers, and a row shows only the actions it offers", async () => {
  const page = await (await get("/apps/shop")).text();
  assert.match(page, /open orders<\/span><b>3</);
  assert.match(page, /Ada &lt;b&gt;L/);
  assert.match(page, /enctype="multipart\/form-data"[^>]*><input type="hidden" name="id" value="\*"><label>price list<input type="file" name="list"/);
  assert.equal(page.match(/<input type="date" name="day"[^>]* value="2030-01-31" min="2030-01-01">/g).length, 2);
  assert.equal(page.match(/actions\/cancel"/g).length, 1);
  assert.doesNotMatch(page, /<script[^>]*>[12]/, "nothing an app answers becomes markup");
});

test("an action gets the form, its message goes to the page and the audit log, and so does an error", async () => {
  const r = await press("import", { id: "*", list: new File([FILE], "prices.bin") });
  assert.equal(said(r, "ok"), "Done & dusted.");
  assert.deepEqual(await audit(), { actor: "owner@example.org", action: "import", target: "order 1", detail: "Done & dusted." });
  const [path, form] = sent.at(-1);
  assert.equal(path, "/actions/import");
  assert.deepEqual(new Uint8Array(await form.get("list").arrayBuffer()), FILE);

  assert.equal(said(await press("cancel", { id: "1" }), "err"), "It is on its way already.");
  assert.deepEqual(await audit(), { actor: "owner@example.org", action: "cancel", target: "1", detail: "error: It is on its way already." });
});

test("a file that an action answers with is saved by the page, and its name stays out of the audit log", async () => {
  const r = await press("export", { id: "*" });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("cache-control"), "no-store");
  const page = await r.text();
  const [, name, data] = page.match(/<a id="file" download="([^"]+)" href="data:application\/zip;base64,([^"]+)">/);
  assert.equal(name, "orders of ada@example.org.zip");
  assert.deepEqual(new Uint8Array(Buffer.from(data, "base64")), FILE);
  assert.match(page, /Orders/, "the screen is there too");
  assert.deepEqual(await audit(), { actor: "owner@example.org", action: "export", target: "*", detail: "sent a file" });
});

test("the privacy pages say that the sign-in is passed on", async () => {
  assert.match(await (await get("/privacy")).text(), /passes your sign-in on to services/);
  assert.match(await (await get("/datenschutz")).text(), /gibt field deine Anmeldung weiter/);
});

test("the app decides who gets in, and without its binding there is no screen", async () => {
  const page = await (await get("/apps/shop", MEMBER)).text();
  assert.match(page, /Could not load the admin view: Only the &lt;owner&gt; may open the shop\./);
  assert.doesNotMatch(page, /<form[^>]*\/actions\//);
  const before = sent.length;
  assert.match(said(await press("import", { id: "*" }, MEMBER), "err"), /^Only the <owner>/);
  assert.equal(sent.length, before);
  assert.equal((await get("/", MEMBER)).status, 200);
  assert.doesNotMatch(await (await get("/apps/gone")).text(), /Could not load|<h2>Manage/);
});

test("an app with a headline leads its page, and the checks of field stay on it", async () => {
  const page = await (await get("/apps/yard")).text();
  assert.match(page, /<body class="water">/);
  assert.match(page, /<h1>One boat is &lt;late&gt;<\/h1>/);
  assert.match(page, /season ends<\/dt><dd>1 Feb 2099</);
  assert.match(page, /&lt;i&gt;daily/);
  assert.match(page, /<li class="lane need">.*Heron &lt;b&gt;.*Paid too short/s);
  assert.match(page, /actions\/extend"><input type="hidden" name="id" value="7"><button class="btn sm ghost need">Extend/);
  assert.match(page, /actions\/end" data-confirm="End it\?"><input type="hidden" name="id" value="7">/);
  assert.match(page, /No last day/);
  assert.match(page, /actions\/rent"><input type="hidden" name="id" value="\*"><label class="named">Boat<input type="text" name="boat" required>/);
  assert.match(page, /<section class="box"><h2>Find a boat<\/h2><p>By its number\.<\/p>/);
  assert.match(page, /<h2>Log<\/h2>.*actions\/clear".*<tbody class="rest"><tr><td class="" data-label="What">.*Show 1 more/s);
  for (const own of ["Recent checks", "Incidents", "30 days", "Check now"]) assert.ok(page.includes(own), own);
  assert.doesNotMatch(await (await get("/apps/shop")).text(), /class="water"|class="lead"/, "an app without one keeps the usual page");
});
