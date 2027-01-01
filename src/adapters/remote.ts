// An app that brings its own admin screen. It says over its service binding what to show and does the work itself, field only
// draws it: GET /stats, GET /panel, POST /actions/<name>, see the README. The app gets the person's Access token with every
// request and decides what that person may see and do.
import type { ActionResult, Adapter, App, Env, Panel, Tile, User } from "../types.ts";

async function ask(env: Env, app: App, user: User, path: string, form?: FormData): Promise<Response> {
  const res = await (env[app.service!] as Fetcher).fetch(`https://${app.id}.invalid${path}`, {
    method: form ? "POST" : "GET",
    headers: { "cf-access-jwt-assertion": user.token || "" },
    body: form,
    // An action may take its time: giving up on it would report a change that did happen as an error.
    signal: form ? undefined : AbortSignal.timeout(10_000),
  });
  if (res.ok) return res;
  const said = await res.json<{ error?: string }>().catch(() => null);
  throw new Error(said?.error || `${app.name} answered with HTTP ${res.status}`);
}

export default {
  // Bound to whatever the app's entry in APPS names as its service, see adapterFor.
  binds: [],

  async stats(env, app, user) {
    return (await ask(env, app, user, "/stats")).json<Tile[]>();
  },

  async panel(env, app, _params, user) {
    const panel = await (await ask(env, app, user, "/panel")).json<Panel>();
    // A condition cannot travel as JSON, so each row lists the actions it offers.
    for (const t of panel.tables) for (const a of t.rowActions || []) a.when = (row) => !row.actions || row.actions.includes(a.action);
    return panel;
  },

  actions: (name) => async (env, app, form, _ctx, user) => {
    const res = await ask(env, app, user, `/actions/${name}`, form);
    const file = /^attachment; filename="([^"]+)"$/.exec(res.headers.get("content-disposition") || "")?.[1];
    if (!file) return res.json<ActionResult>();
    const type = res.headers.get("content-type") || "application/octet-stream";
    return { target: String(form.get("id") || ""), message: "sent a file", file: { name: file, type, base64: (await res.bytes()).toBase64() } };
  },
} satisfies Adapter as Adapter;
