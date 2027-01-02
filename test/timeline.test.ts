// The axis of time: what a bar looks like depends on today, on the last day and on the day that nothing runs past.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fmtDay, timeline } from "../src/timeline.ts";

const DAY = 86400, NOW = Date.UTC(2030, 0, 2, 12) / 1000, LIMIT = Date.UTC(2031, 1, 1) / 1000;
const draw = (rows, limit = LIMIT) => timeline({ title: "Rentals", label: "Boat", rows: rows.map((r, id) => ({ id, name: "boat", due: null, ...r })), limit }, () => "", NOW);
/** Left edge and right edge of a part of the bar, in percent of the axis. */
const part = (html, cls) => {
  const [, left, width] = html.match(new RegExp(`<i class="${cls}" style="left:([\\d.]+)%;width:([\\d.]+)%"`)) || [];
  return left === undefined ? null : [Number(left), Number(left) + Number(width)];
};
const today = (html) => Number(html.match(/<i class="now" style="left:([\d.]+)%"/)[1]);

test("what is missing up to the last day is drawn as a frame right behind the bar", () => {
  const html = draw([{ from: NOW - 5 * DAY, until: NOW + 20 * DAY, due: NOW + 60 * DAY, state: "need" }]);
  const [run, gap] = [part(html, "run cut"), part(html, "gap")];
  assert.ok(run[0] < today(html) && today(html) < run[1]);
  assert.ok(Math.abs(run[1] - gap[0]) < 0.02 && gap[1] > gap[0] + 10);
});

test("a row without a bar that needs one is all frame, from today on", () => {
  const html = draw([{ due: NOW + 30 * DAY, state: "need" }]);
  assert.equal(part(html, "run"), null);
  assert.equal(part(html, "gap")[0], today(html));
});

test("a bar without an end goes to the last day of all, broken once", () => {
  const html = draw([{ from: NOW, until: LIMIT }]);
  assert.equal(part(html, "run")[1], 96);
  assert.match(html, /class="break"/);
  assert.match(html, />Feb 2031</);
  assert.doesNotMatch(draw([{ from: NOW, until: NOW + 30 * DAY, due: NOW + 30 * DAY }]), /class="break"/);
});

test("nothing leaves the axis, however old, long or empty the list is", () => {
  const html = draw([{ from: NOW - 900 * DAY, until: NOW - 800 * DAY, due: NOW - 800 * DAY, state: "past" }, { from: NOW, until: NOW + 2000 * DAY, due: NOW + 2000 * DAY }], undefined);
  for (const [, left] of html.matchAll(/left:([-\d.]+)%/g)) assert.ok(Number(left) >= 0 && Number(left) <= 100, left);
  assert.ok(html.match(/<span[^>]*>[A-Z][a-z]{2}<\/span>/g).length <= 8);
  assert.match(draw([]), /Nothing here\./);
});

test("a day has its year where it is another one", () => {
  assert.equal(fmtDay(Date.UTC(2030, 4, 30, 23, 59, 59) / 1000, NOW), "30 May");
  assert.equal(fmtDay(Date.UTC(2031, 1, 1) / 1000, NOW), "1 Feb 2031");
});
