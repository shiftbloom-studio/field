// The picture on the overview has to hold for any number of services and any name.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fields, land, rows } from "../src/land.ts";

const plot = (i, more = {}) => ({ id: `a${i}`, name: `service ${i}`, href: `/apps/a${i}`, state: "up", lines: ["100 %", "40 ms"], furrows: Array(48).fill(1), ...more });

test("rows hold at most five fields and never lose one", () => {
  assert.deepEqual(rows(9), [4, 5]);
  for (let n = 1; n <= 32; n++) {
    assert.equal(rows(n).reduce((a, b) => a + b, 0), n);
    assert.ok(Math.max(...rows(n)) <= 5, `${n}`);
  }
});

test("the fields cover the whole picture without gaps or overlaps", () => {
  const area = (p) => Math.abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0)) / 2;
  for (let n = 1; n <= 32; n++) {
    const all = fields(rows(n).map((k) => Array(k).fill(1)), n);
    const sum = all.reduce((s, f) => s + area(f.shape), 0);
    assert.ok(Math.abs(sum - 1480 * (rows(n).length * 240 + 40)) < n * 20, `${n}: ${sum}`);
    for (const f of all) assert.ok(f.to - f.from > 150, `${n}: room for text`);
  }
});

test("every service is a link, a failed check is a white furrow, names are escaped", () => {
  assert.equal(land([]), "");
  const svg = land([plot(0), plot(1, { name: "<b>x</b>", furrows: [1, 0, null] }), plot(2, { state: "planned", furrows: [null] })]);
  assert.equal(svg.match(/<a href="\/apps\/a\d"/g).length, 3);
  assert.equal(svg.match(/stroke="#fff"/g).length, 1);
  assert.ok(!svg.includes("<b>") && !svg.includes("NaN"));
  assert.equal(svg, land([plot(0), plot(1, { name: "<b>x</b>", furrows: [1, 0, null] }), plot(2, { state: "planned", furrows: [null] })]), "the same after a reload");
});
