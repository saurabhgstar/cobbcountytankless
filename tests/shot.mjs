import { chromium } from "playwright-core";
const [,, path = "/", w = "1440", mode = "full", out = "/tmp/s.jpg"] = process.argv;
const b = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage({ viewport: { width: +w, height: +w < 600 ? 844 : 900 }, deviceScaleFactor: 1 });
p.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(m.type(), m.text().slice(0, 300))); p.on("pageerror", (e) => console.log("PAGEERROR", e.message));
const r = await p.goto("http://localhost:3000" + path, { waitUntil: "networkidle" }); console.log(r.status(), await p.title());
await p.waitForTimeout(1600);
if (mode === "full") { const h = await p.evaluate(() => document.body.scrollHeight); for (let y = 0; y < h; y += 500) { await p.mouse.wheel(0, 500); await p.waitForTimeout(140); } await p.waitForTimeout(900); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(700); }
console.log("overflow", await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
await p.screenshot({ path: out, fullPage: mode === "full", type: "jpeg", quality: 70 }); await b.close();
