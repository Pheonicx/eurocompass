// The owner's page is only a frame: it must not load code from elsewhere, nor read what's inside.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (f) => readFileSync(new URL(`../../site/khata/${f}`, import.meta.url), "utf8");

test("the page only runs its own code and only frames the one server", () => {
  const html = read("index.html"), rule = html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
  assert.match(rule, /default-src 'none'; script-src 'self';/); assert.match(rule, /frame-src https:\/\/khata\.eurocompass\.workers\.dev;/);
  assert.ok(!/<script>|unsafe-inline/.test(html));
});
test("messages count only when they come from the frame's own server", () => {
  assert.match(read("khata.js"), /e\.origin !== HOME \|\| e\.source !== frame\.contentWindow\) return;/);
});
test("the buttons on the main page are hidden to begin with", () => {
  assert.equal(readFileSync(new URL("../../site/index.html", import.meta.url), "utf8").match(/<a class="mine" href="khata\/" hidden>/g).length, 2);
});
