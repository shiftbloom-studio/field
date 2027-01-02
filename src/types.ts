// Shared types for field. Type-only: nothing in here exists at runtime.

/** One service field watches, as configured in the APPS var. */
export interface App {
  /** short slug, used in URLs and the database */
  id: string;
  /** display name */
  name: string;
  /** public URL (the "open" button) */
  url?: string;
  /** one line about what it does */
  blurb?: string;
  /** name of a service binding to the app's Worker (preferred for checks) */
  service?: string;
  /** path to probe, default "/" */
  health?: string;
  /** HTTP statuses that count as healthy, default 200–399 */
  expect?: number[];
  /** admin adapter: drop | convert | grow | roots | rhizome | leaf, or remote for an app that brings its own screen */
  adapter?: string;
  /** name of a D1 binding that is probed alongside the HTTP check */
  db?: string;
  /** "planned" shows a placeholder card without checks */
  status?: string;
  /** source repository URL */
  repo?: string;
  /** text on the placeholder card of a planned service */
  note?: string;
}

export interface Link {
  name: string;
  url: string;
  note?: string;
}

/** Operator details for the imprint and privacy pages (OPERATOR var). */
export interface Operator {
  name: string;
  email: string;
  business?: string;
  street?: string;
  city?: string;
  country?: Localized;
  phone?: string | number;
  vatId?: string;
  authority?: Localized;
}
export type Localized = string | { en?: string; de?: string; [lang: string]: string | undefined };

export interface AlertMail {
  send(message: { from: string | { name: string; email: string }; to: string; subject: string; text: string }): Promise<unknown>;
}

/**
 * Bindings and vars. Everything except DB is optional: a missing binding hides its admin screen.
 * Bindings named in APPS (service, db) are looked up by name, hence the index signature.
 */
import type { PostHogEnv } from "./posthog.ts";

/** POSTHOG_KEY (secret) and POSTHOG_HOST: error tracking and uptime metrics, see src/posthog.ts. */
export interface Env extends PostHogEnv {
  DB: D1Database;
  DROP_DB?: D1Database;
  CONVERT_DB?: D1Database;
  GROW_DB?: D1Database;
  /** grow's ChannelRoom Durable Objects (class lives in the grow Worker), needed to delete a channel. */
  GROW_ROOMS?: DurableObjectNamespace;
  ROOTS_DB?: D1Database;
  RHIZOME_DB?: D1Database;
  LEAF_DB?: D1Database;
  CONVERT_FILES?: R2Bucket;
  LEAF_PASTES?: R2Bucket;
  ROOTS_QUEUE?: Queue<unknown>;
  ALERT_MAIL?: AlertMail;

  APPS?: string | unknown[];
  LINKS?: string | unknown[];
  OPERATOR?: string | Operator | null;
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  ORG_NAME?: string;
  TZ?: string;
  RETENTION_DAYS?: string;
  SOURCE_URL?: string;
  DEV_BYPASS_ACCESS?: string;
  OWNER_EMAILS?: string;
  DEV_AS_MEMBER?: string;
  CF_API_TOKEN?: string;
  CF_ACCOUNT_ID?: string;
  AI_HOURLY_NEURONS?: string | number;
  AI_DAILY_USD?: string | number;
  AI_CREDIT_UNTIL?: string;
  AI_CREDIT_HOURLY_NEURONS?: string | number;
  AI_CREDIT_DAILY_USD?: string | number;
  ACCESS_WATCH_PRODUCTS?: string;
  ALERT_EMAIL_FROM?: string;
  ALERT_EMAIL_TO?: string;
  ALERT_WEBHOOK?: string;
  [binding: string]: unknown;
}

export interface User {
  email: string;
  /** Listed in OWNER_EMAILS. Everyone else who passes Access is a member. */
  owner: boolean;
  /** The Access token of this request, handed on to apps with the remote adapter. Never store or log it. */
  token?: string;
}

// ---------- D1 rows of field's own database ----------

export interface StateRow {
  app: string;
  ok: number;
  since: number;
  last_ts: number;
  status: number | null;
  ms: number | null;
  error: string | null;
  fails: number;
  detail: string | null;
}

export interface CheckRow {
  app: string;
  ts: number;
  ok: number;
  status: number | null;
  ms: number | null;
  error: string | null;
}

export interface IncidentRow {
  id: number;
  app: string;
  started_at: number;
  resolved_at: number | null;
  error: string | null;
}

export interface AuditRow {
  id: number;
  ts: number;
  actor: string;
  app: string;
  action: string;
  target: string | null;
  detail: string | null;
}

/** One probe of one app. */
export interface ProbeResult {
  ok: boolean;
  status: number | null;
  ms: number;
  error: string | null;
  detail: string | null;
}

export interface Bucket {
  from: number;
  up: number | null;
  n: number;
  ms?: number | null;
}

// ---------- admin adapters ----------

/** A row from one of the apps' databases, shown in an admin table. */
export type Row = Record<string, any>;

export interface Tile {
  label: string;
  value: unknown;
  hint?: string;
  /** `time` and `day` take unix seconds: how far away it is, or the day itself. */
  type?: "size" | "time" | "day" | "text";
  warn?: boolean;
}

export interface Column {
  key: string;
  label: string;
  type?: "link" | "tag" | "mono" | "size" | "num" | "time" | "time_ms" | "iso" | "flag" | "status" | "muted";
  render?: (row: Row) => unknown;
  href?: (row: Row) => string | null;
  none?: string;
  text?: string;
}

export interface Action {
  action: string;
  label: string;
  /** Inputs posted along with the action, e.g. a name and an email. */
  inputs?: { name: string; placeholder: string; type?: "text" | "email" | "date" | "file"; value?: string; min?: string; required?: boolean; maxlength?: number }[];
  confirm?: string;
  danger?: boolean;
  /** On a page with a headline, an action of the page is a box of its own. These two stand above its form. */
  title?: string;
  note?: string;
  when?: (row: Row) => unknown;
}

export interface Table {
  title: string;
  note?: string;
  empty?: string;
  key?: (row: Row) => unknown;
  columns: Column[];
  rows: Row[];
  rowActions?: Action[];
  /** Actions for the whole table. Those without inputs stand beside its title, the others under it. */
  actions?: Action[];
  /** How many rows show at first. The others open with a click. */
  first?: number;
}

/** Things that run from one day to another, one row each, on one axis of time. All times are unix seconds, days are in UTC. */
export interface Timeline {
  title: string;
  /** What a row is, as the heading of the names. */
  label: string;
  empty?: string;
  rows: Span[];
  /** The day that nothing here runs past. */
  limit?: number;
  actions?: Action[];
}

export interface Span {
  id: unknown;
  name: string;
  note?: string;
  /** The bar. Without it nothing runs yet. */
  from?: number | null;
  until?: number | null;
  /** The last day it is meant to run, null for none. What the bar leaves open up to then is drawn as a frame. */
  due: number | null;
  /** need: somebody has to do something, off: stopped, but it runs on until its end, past: over. */
  state?: "need" | "off" | "past";
  /** A few words beside the bar. */
  said?: string;
  /** The button in the row. */
  action?: Action;
  /** What opens with a click on the row. */
  more?: { note?: string; actions: Action[]; open?: boolean };
}

export type Filter =
  | { name: string; type: "search"; placeholder?: string }
  | { name: string; type: "select"; options: [string, string][] }
  | { name: string; type: "check"; label: string };

export interface Panel {
  /** What matters most right now. With a headline the app's own screen leads the page, and field's checks stand beside it. */
  headline?: string;
  /** The colours of the page: the meadow of field, or water. */
  tone?: "water";
  timeline?: Timeline;
  filters?: Filter[];
  actions?: Action[];
  tables: Table[];
}

export interface ActionResult {
  target: string;
  message: string;
  /** A file the action made. The page that answers the action saves it. */
  file?: ActionFile;
}

export interface ActionFile {
  name: string;
  type: string;
  base64: string;
}

export type ActionFn = (env: Env, app: App, form: FormData, ctx: ExecutionContext, user: User) => Promise<ActionResult>;

export interface TokenField {
  name: string;
  label: string;
  type: "select" | "text";
  required?: boolean;
  options?: [string, string][];
  placeholder?: string;
  suggest?: string[];
  when?: { field: string; value: string };
}

export interface TokenRow {
  id: string | number;
  label: string;
  prefix: string;
  owner?: string | null;
  created_at: number | null;
  expires_at: number | null;
  last_used_at: number | null;
  revoked_at: number | null;
  /** Replaces the usual second sentence of the revoke confirmation. */
  revokeNote?: string;
}

export interface TokenInput {
  label: string;
  expiresAt: number | null;
  form: FormData;
  user: User;
}

export interface CreatedToken {
  id: string;
  secret: string;
  prefix: string;
  owner?: string;
  usage?: string;
}

export interface TokenProvider {
  binds: string[];
  about: string;
  ownerLabel?: string;
  fields?: (env: Env, app: App, user: User) => Promise<TokenField[]>;
  list: (env: Env, app: App, user: User) => Promise<TokenRow[]>;
  create: (env: Env, t: TokenInput) => Promise<CreatedToken>;
  revoke: (env: Env, id: string, user: User) => Promise<number>;
}

export interface Adapter {
  binds: string[];
  stats: (env: Env, app: App, user: User) => Promise<Tile[]>;
  panel: (env: Env, app: App, params: URLSearchParams, user: User) => Promise<Panel>;
  /** By name, or a function for an app whose actions field does not know. */
  actions: Record<string, ActionFn> | ((name: string) => ActionFn);
  /** Actions only owners (OWNER_EMAILS) may see and run. */
  ownerOnly?: string[];
  tokens?: TokenProvider;
}

/** What the token section of an app page gets. */
export interface TokensView {
  rows: TokenRow[];
  fields: TokenField[];
  about: string;
  ownerLabel?: string;
  hasOwner?: boolean;
  error?: string;
}
