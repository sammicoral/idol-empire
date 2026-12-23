// Local, isolated Playwright benchmark. No game saves or production pages are opened.
import { build } from "vite";
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
import os from "node:os";
const market = process.argv.includes("--market");
const entry = "virtual:capacity";
const output = await build({
  configFile: false,
  logLevel: "error",
  plugins: [
    {
      name: "benchmark",
      resolveId(id) {
        if (id === entry) return process.cwd() + "/capacity.js";
      },
      load(id) {
        if (id === process.cwd() + "/capacity.js")
          return `
import {generate} from './src/engine/world'
import {rules} from './src/data/balance'
import {project} from './src/platform/view'
import {Directory,directoryRows} from './src/platform/Directory'
import {Detail} from './src/platform/Detail'
import {catalogueFor} from './src/platform/Releases'
import {createElement as h} from 'react'
import {createRoot} from 'react-dom/client'
import {flushSync} from 'react-dom'
import './src/style.css'
import './src/platform/platform.css'
window.api={generate,rules,project,Directory,directoryRows,Detail,catalogueFor,h,root:createRoot(document.querySelector('#root')),flushSync}
`;
      },
    },
  ],
  define: { "process.env.NODE_ENV": '"production"' },
  esbuild: { jsx: "automatic" },
  build: { write: false, rollupOptions: { input: entry } },
});
const assets = (output[0] ?? output).output;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  console.log(
    "### 曲庫容量測試\n\n" +
      os.cpus()[0].model +
      "，Linux " +
      os.arch() +
      "，Node " +
      process.version +
      "，Chromium " +
      browser.version() +
      "。雲端 CPU 配額 " +
      readFileSync("/sys/fs/cgroup/cpu.max", "utf8").trim() +
      "。獨立瀏覽器來源，production 元件，單頁循序執行。",
  );
  console.log(
    "固定種子 12、中型公司，每格暖機一次、量測 10 次。毫秒數為平均／中位／P95（最近秩，10 次時即最大值，尾端僅供參考）。大小為 UTF-8 JSON MB。" +
      (market
        ? "固定 3,000 首。"
        : "2,000–3,000 使用同版生成器不同開發預算。5,000 與 10,000 從 3,000 起逐張複製發行結構，配新 ID、標題與 2020 年後日期，僅測資料量，並非時間推進結果。"),
  );
  console.log(
    "頁面可用從已有投影開始掛載至雙動畫幀，含首批 24 筆。首批與詳情為同步 React 掛載含排版，搜尋、分類排序、藝人目錄及專輯查詢為資料操作。長任務為單次流程內最長觀測值，含生成、JSON 與儲存，0 表示未收到事件。無可靠實機記憶體數據。",
  );
  for (const [width, rate] of market
    ? [
        [390, 1],
        [390, 4],
      ]
    : [
        [390, 1],
        [768, 1],
        [1440, 1],
        [390, 4],
      ]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    await page.route("http://localhost/**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: '<div id="root" class="page content"></div>',
      }),
    );
    await page.goto("http://localhost/");
    for (const a of assets)
      if (a.type === "chunk") await page.addScriptTag({ content: a.code });
      else if (a.fileName.endsWith(".css"))
        await page.addStyleTag({ content: a.source });
    if (rate > 1)
      await (
        await page.context().newCDPSession(page)
      ).send("Emulation.setCPUThrottlingRate", { rate });
    console.log(
      "\n### " +
        width +
        "px，CPU 節流倍率 " +
        rate +
        "\n\n曲量|MB|生成含合成|序列化|解析|寫入|讀取|投影索引|頁面可用|首批|搜尋|分類排序|藝人|專輯|歌曲詳情|藝人搜尋|團體搜尋|藝人詳情|最長任務\n" +
        Array(19).fill("---").join("|"),
    );
    for (const capacity of market ? [3000] : [2000, 2500, 3000, 5000, 10000]) {
      const results = await page.evaluate(async (capacity) => {
        const {
          generate,
          rules,
          project,
          Directory,
          directoryRows,
          Detail,
          catalogueFor,
          h,
          root,
          flushSync,
        } = window.api;
        const now = () => performance.now(),
          frames = () =>
            new Promise((ok) =>
              requestAnimationFrame(() => requestAnimationFrame(ok)),
            );
        const db = await new Promise((ok, no) => {
          const r = indexedDB.open("bench", 1);
          r.onupgradeneeded = () => r.result.createObjectStore("world");
          r.onsuccess = () => ok(r.result);
          r.onerror = no;
        });
        const io = (w) =>
          new Promise((ok, no) => {
            const tx = db.transaction("world", w ? "readwrite" : "readonly"),
              s = tx.objectStore("world"),
              r = w ? s.put(w, 0) : s.get(0);
            tx.oncomplete = () => ok(r.result);
            tx.onabort = no;
          });
        const times = [],
          observer = new PerformanceObserver((list) =>
            list.getEntries().forEach((e) => times.push(e.duration)),
          );
        observer.observe({ type: "longtask" });
        const rows = [];
        for (let round = -1; round < 10; round++) {
          flushSync(() => root.render(null));
          await frames();
          times.length = 0;
          let t = now();
          const elapsed = () => {
            const n = now(),
              d = n - t;
            t = n;
            return d;
          };
          rules.songs = Math.min(capacity, 3000);
          const w = generate(
            {
              mode: 3,
              name: "星空",
              ceo: "林青",
              difficulty: "normal",
              color: "#C15C8C",
            },
            12,
          );
          const albums = Object.values(w.albums).filter(
            (a) => !w.groups[a.performerId]?.brand.disbandedOn,
          );
          let count = rules.songs;
          for (let i = 0; count < capacity; i++) {
            const a = albums[i % albums.length],
              id = "album-" + (5000 + i),
              date = new Date(Date.UTC(2020, 0, 1 + i * 10))
                .toISOString()
                .slice(0, 10);
            const tracks = a.tracks.slice(0, capacity - count).map((t) => {
              const s = w.songs[t],
                tid = "song-" + count++;
              w.songs[tid] = {
                ...s,
                id: tid,
                title: s.title + " " + tid,
                releasedOn: date,
                music: { ...s.music, albumId: id },
              };
              return tid;
            });
            w.albums[id] = {
              ...a,
              id,
              tracks,
              lead: tracks[0],
              releasedOn: date,
              title: a.title + " " + id,
            };
          }
          const generation = elapsed(),
            json = JSON.stringify(w),
            str = elapsed(),
            copy = JSON.parse(json),
            parse = elapsed();
          await io(copy);
          const write = elapsed(),
            saved = await io(),
            read = elapsed(),
            v = project(saved),
            index = elapsed();
          const render = (node) => {
            flushSync(() => root.render(node));
            return document.body.offsetHeight;
          };
          t = now();
          render(
            h(Directory, { v, page: "音樂作品", prefs: {}, change: () => {} }),
          );
          const first = elapsed();
          await frames();
          const ready = first + elapsed();
          if (document.querySelectorAll(".line:not(.headings)").length !== 24)
            throw Error("batch");
          const list = v.lists.音樂作品,
            song = list.at(-1);
          if (list.length !== capacity) throw Error("size");
          t = now();
          if (!directoryRows(list, song.name, "", "名稱").includes(song))
            throw Error("search");
          const search = elapsed();
          directoryRows(list, "", song.tag, "日期由新到舊");
          const filter = elapsed();
          function batch(fn) {
            const start = now();
            for (let i = 0; i < 200; i++) fn(i);
            return (now() - start) / 200;
          }
          const artist = batch((i) => catalogueFor(v, v.lists.藝人資料庫[i]));
          const album = batch((i) =>
            v.lists.專輯與單曲[i].tracks.map((id) => v.byId.get(id)),
          );
          t = now();
          render(h(Detail, { v, item: song }));
          const detail = elapsed();
          directoryRows(v.lists.藝人資料庫, "a", "", "名稱");
          const peopleTime = elapsed();
          directoryRows(v.lists.團體資料庫, "a", "", "名稱");
          const groupsTime = elapsed();
          render(h(Detail, { v, item: v.lists.藝人資料庫[0] }));
          const personTime = elapsed();
          await frames();
          if (round >= 0)
            rows.push([
              new TextEncoder().encode(json).length / 1e6,
              generation,
              str,
              parse,
              write,
              read,
              index,
              ready,
              first,
              search,
              filter,
              artist,
              album,
              detail,
              peopleTime,
              groupsTime,
              personTime,
              Math.max(0, ...times),
            ]);
        }
        observer.disconnect();
        db.close();
        return rows;
      }, capacity);
      console.log(
        [
          capacity,
          ...results[0].map((_, i) => {
            let a = results.map((r) => r[i]).sort((a, b) => a - b);
            return i === 0
              ? a[0].toFixed(3)
              : [a.reduce((x, y) => x + y) / a.length, (a[4] + a[5]) / 2, a[9]]
                  .map((n) => n.toFixed(i === 11 || i === 12 ? 4 : 2))
                  .join("/");
          }),
        ].join(" | "),
      );
    }
    await page.close();
  }
} finally {
  await browser.close();
}
