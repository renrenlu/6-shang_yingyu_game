import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders the Word Planet game home", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);
  const html = await response.text();
  assert.match(html, /<title>单词星球｜沪教牛津六上英语闯关游戏<\/title>/);
  assert.match(html, /把 93 个单词装进脑袋/);
  assert.match(html, /选择今天的闯关任务/);
  assert.match(html, /开始 10 题闯关/);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape|Codex is working/i);
});

test("ships the complete vocabulary and removes starter UI", async () => {
  const [details, data, page, packageJson] = await Promise.all([
    readFile(new URL("../app/vocab-details.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/data.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
  ]);
  assert.equal((details.match(/^  \"/gm) ?? []).length, 93);
  assert.match(data, /export const unitMeta/);
  assert.match(page, /type Mode = "mixed" \| "catch" \| "meaning" \| "listen" \| "spell"/);
  assert.match(page, /星星捕手/);
  assert.match(page, /word-planet-progress/);
  assert.doesNotMatch(packageJson, /react-loading-skeleton/);
  await assert.rejects(access(new URL("../app/_sites-preview/SkeletonPreview.tsx", import.meta.url)));
});
