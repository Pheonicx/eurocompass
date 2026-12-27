// Fails when the README or the wiki no longer matches the code.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { BANKS, BANK_PAGES } from "../../site/js/config.js";

const root = new URL("../../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const exists = (path) => existsSync(new URL(path, root));
const pages = readdirSync(new URL("wiki/", root));
const docs = { "README.md": read("README.md"), ...Object.fromEntries(pages.map((p) => [`wiki/${p}`, read(`wiki/${p}`)])) };

test("every bank is described", () => {
  for (const name of Object.values(BANKS))
    for (const page of ["README.md", "wiki/Where-the-rates-come-from.md", "wiki/Student-file-charges.md"])
      assert.ok(docs[page].includes(`| ${name} |`), `${page} has no row for ${name}`);
  for (const url of Object.values(BANK_PAGES)) assert.ok(docs["wiki/Where-the-rates-come-from.md"].includes(`(${url})`), url);
});

test("the bot's menu is listed as it is", () => {
  const menu = read("worker/telegram-worker/src/bot.js").match(/const COMMANDS = \[([\s\S]*?)\n\];/)[1];
  const commands = [...menu.matchAll(/\["(\w+)", "([^"]+)"\]/g)];
  assert.ok(commands.length);
  for (const [, command, text] of commands) assert.ok(docs["wiki/Using-the-Telegram-bot.md"].includes(`| \`/${command}\` | ${text} |`), `/${command}`);
});

test("every workflow is listed", () => {
  for (const file of readdirSync(new URL(".github/workflows/", root))) {
    const name = file.startsWith("test_v2_") ? "test_v2_*.yml" : file;
    assert.ok(docs["wiki/How-it-is-built.md"].includes(`\`${name}\``), file);
  }
});

test("links and file names lead somewhere", () => {
  for (const [page, text] of Object.entries(docs)) {
    for (const [, link] of text.matchAll(/\]\(([^)#]+)[^)]*\)/g)) {
      const ours = link.match(/^https:\/\/(?:raw\.githubusercontent\.com\/Pheonicx\/eurocompass\/main|github\.com\/Pheonicx\/eurocompass\/(?:blob|tree)\/main)\/(.+)$/);
      const onWiki = link.match(/^https:\/\/github\.com\/Pheonicx\/eurocompass\/wiki\/(.+)$/);
      if (onWiki) assert.ok(exists(`wiki/${onWiki[1]}.md`), `${page}: ${link}`);
      else if (ours) assert.ok(exists(ours[1]), `${page}: ${link}`);
      else if (!/^https?:/.test(link)) assert.ok(exists(page === "README.md" ? link : `wiki/${link}.md`), `${page}: ${link}`);
    }
    for (const [, path] of text.matchAll(/`((?:site|collectors|utils|exports|history|scripts|telegram_bot|worker|tests|core|config|redirect|wiki)\/[\w./-]*)`/g))
      assert.ok(exists(path), `${page}: ${path}`);
  }
});
