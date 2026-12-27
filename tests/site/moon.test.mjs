import test from "node:test";
import assert from "node:assert/strict";
import { moonAt, moonWords, litShape } from "../../site/js/moon.js";

const at = (iso) => moonAt(Date.parse(iso));

test("known full moons are full", () => {
  for (const t of ["2026-12-24T01:28:00Z", "2027-01-22T12:17:00Z"]) {
    assert.ok(at(t).lit > 0.995, t);
    assert.equal(moonWords(at(t)), "full");
  }
});

test("after a full moon the lit part shrinks, and is on the left", () => {
  const now = at("2026-12-27T14:00:00Z");
  assert.equal(now.growing, false);
  assert.match(moonWords(now), /^\d\d% lit, shrinking$/);
  assert.match(litShape(now.angle), /^M0 -40A40 40 0 0 0 /);
});

test("a growing crescent is a thin shape on the right", () => {
  assert.equal(litShape(45), "M0 -40A40 40 0 0 1 0 40A28.28 40 0 0 0 0 -40Z");
  assert.equal(litShape(135), "M0 -40A40 40 0 0 1 0 40A28.28 40 0 0 1 0 -40Z");
  assert.equal(litShape(405), litShape(45));
});
