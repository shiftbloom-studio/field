// grow: hosted OBS to-do overlays. Timestamps in grow's D1 are unix milliseconds.

import type { Adapter, Env } from "../types.ts";

type Counts = Record<string, number | null>;

const db = (env: Env) => env.GROW_DB!;

export default {
  binds: ["GROW_DB"],

  async stats(env) {
    const now = Date.now();
    const s = (await db(env).prepare(
      `SELECT COUNT(*) AS n, SUM(last_seen_at >= ?1 - 86400000) AS active,
              SUM(twitch_user_id IS NOT NULL) AS twitch, SUM(created_at >= ?1 - 7 * 86400000) AS week
         FROM channels`,
    ).bind(now).first<Counts>())!;
    const ses = (await db(env).prepare("SELECT COUNT(*) AS n FROM sessions WHERE expires_at > ?").bind(now).first<Counts>())!;
    return [
      { label: "channels", value: s.n || 0, hint: `${s.week || 0} new this week` },
      { label: "active in 24 h", value: s.active || 0 },
      { label: "linked to twitch", value: s.twitch || 0 },
      { label: "open sessions", value: ses.n || 0 },
    ];
  },

  async panel(env, app, params) {
    const q = (params.get("q") || "").trim();
    const { results } = await db(env).prepare(
      `SELECT c.id, c.name, c.twitch_login, c.created_at, c.last_seen_at,
              (SELECT COUNT(*) FROM sessions s WHERE s.channel_id = c.id AND s.expires_at > ?1) AS sessions
         FROM channels c ${q ? "WHERE c.name LIKE ?2 OR c.twitch_login LIKE ?2 OR c.id = ?3" : ""}
         ORDER BY COALESCE(c.last_seen_at, c.created_at) DESC LIMIT 60`,
    ).bind(...(q ? [Date.now(), `%${q}%`, q] : [Date.now()])).all();
    return {
      filters: [{ name: "q", type: "search", placeholder: "channel or twitch login" }],
      tables: [{
        title: "channels",
        empty: "No channels yet.",
        columns: [
          { key: "name", label: "channel" },
          { key: "twitch_login", label: "twitch", type: "mono", none: "–" },
          { key: "sessions", label: "sessions", type: "num" },
          { key: "created_at", label: "created", type: "time_ms" },
          { key: "last_seen_at", label: "last active", type: "time_ms", none: "never" },
        ],
        rows: results,
        rowActions: [
          { action: "logout", label: "sign out", confirm: "End all sessions of this channel?" },
          { action: "delete-channel", label: "delete", confirm: "Delete this channel for good? This removes its tasks with the chat names on them, its settings, its sign-ins and its Twitch link, and disconnects open dashboards and overlays.", danger: true },
        ],
      }],
    };
  },

  actions: {
    async logout(env, app, form) {
      const id = String(form.get("id") || "");
      const r = await db(env).prepare("DELETE FROM sessions WHERE channel_id = ?").bind(id).run();
      return { target: id, message: `ended ${r.meta?.changes ?? 0} sessions` };
    },
    async "delete-channel"(env, app, form) {
      const id = String(form.get("id") || "");
      const ch = await db(env).prepare("SELECT id, name FROM channels WHERE id = ?").bind(id).first<{ id: string; name: string }>();
      if (!ch) throw new Error("channel no longer exists");
      if (!env.GROW_ROOMS) throw new Error("Nothing was deleted: field needs the GROW_ROOMS binding to clear the channel's room, see the README.");
      // The room first, as grow does it: if this fails, the channel is still listed and can be deleted again.
      const room = await env.GROW_ROOMS.get(env.GROW_ROOMS.idFromName(id)).fetch("https://do/wipe", { method: "POST" });
      await room.body?.cancel();
      if (!room.ok) throw new Error(`Nothing was deleted: the channel's room answered HTTP ${room.status}.`);
      await db(env).batch([
        db(env).prepare("DELETE FROM sessions WHERE channel_id = ?").bind(id),
        db(env).prepare("DELETE FROM channels WHERE id = ?").bind(id),
      ]);
      return { target: id, message: `deleted channel "${ch.name}"` };
    },
  },
} satisfies Adapter;
