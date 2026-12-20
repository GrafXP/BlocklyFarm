// Macht aus public/icon.svg die PNG-Bilder, die ein iPad für den Home-Bildschirm
// braucht (apple-touch-icon.png, 180 × 180) und icon-512.png fürs Manifest.
// iOS füllt Durchsichtiges schwarz, darum mit Himmel dahinter.
//
//   npm run icons

import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const svg = readFileSync(fileURLToPath(new URL("../public/icon.svg", import.meta.url)), "utf8");
const browser = await chromium.launch();
for (const [name, size] of [["apple-touch-icon.png", 180], ["icon-512.png", 512]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>html,body{margin:0}body{width:${size}px;height:${size}px;display:grid;place-items:center;background:linear-gradient(#8fd3ff,#e6f6ff 70%,#a5df80 70%)}svg{width:${size * 0.82}px;height:${size * 0.82}px}</style>${svg}`);
  await page.screenshot({ path: fileURLToPath(new URL(`../public/${name}`, import.meta.url)) });
  await page.close();
}
await browser.close();
console.log("public/apple-touch-icon.png und public/icon-512.png geschrieben");
