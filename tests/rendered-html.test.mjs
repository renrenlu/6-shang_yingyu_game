import assert from "node:assert/strict";
import { access, readFile, readdir, stat } from "node:fs/promises";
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
  assert.match(page, /unit-content-panel/);
  assert.match(page, /本单元词汇/);
  assert.match(page, /开始本单元闯关/);
  assert.match(page, /播放 \$\{word\.en\} 的发音/);
  assert.match(page, /begin\(false, id\)/);
  assert.match(page, /点击卡片立即开始/);
  assert.match(page, /word-planet-progress/);
  const rowsSource = data.slice(data.indexOf("const rows:"), data.indexOf("export const words:"));
  const vocabularyWords = [...rowsSource.matchAll(/\["([^"]+)",\s*"[^"]+"\]/g)].map((match) => match[1]);
  const detailKeys = new Set([...details.matchAll(/^\s*"([^"]+)": d\(/gm)].map((match) => match[1]));
  assert.equal(vocabularyWords.length, 93);
  assert.deepEqual(vocabularyWords.filter((word) => !detailKeys.has(word)), []);
  assert.doesNotMatch(packageJson, /react-loading-skeleton/);
  await assert.rejects(access(new URL("../app/_sites-preview/SkeletonPreview.tsx", import.meta.url)));
});

test("ships a complete Xiaoxiao edge-tts audio pack", async () => {
  const audioRoot = new URL("../public/audio/xiaoxiao/", import.meta.url);
  const [files, manifestText, data] = await Promise.all([
    readdir(audioRoot),
    readFile(new URL("manifest.json", audioRoot), "utf8"),
    readFile(new URL("../app/data.ts", import.meta.url), "utf8"),
  ]);
  const mp3Files = files.filter((file) => /^w\d{3}\.mp3$/.test(file));
  const manifest = JSON.parse(manifestText);
  assert.equal(mp3Files.length, 93);
  assert.equal(manifest.voice, "zh-CN-XiaoxiaoNeural");
  assert.equal(manifest.rate, "-12%");
  assert.equal(Object.keys(manifest.audio).length, 93);
  const rowsSource = data.slice(data.indexOf("const rows:"), data.indexOf("export const words:"));
  const vocabularyWords = [...rowsSource.matchAll(/\["([^"]+)",\s*"[^"]+"\]/g)].map((match) => match[1]);
  assert.deepEqual(Object.keys(manifest.audio), vocabularyWords);
  const firstAudio = await stat(new URL("w001.mp3", audioRoot));
  assert.ok(firstAudio.size > 500);
});
