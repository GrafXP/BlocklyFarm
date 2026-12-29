# Pips Garten

A Blockly programming game for children, in German, made for the iPad. The child programs Pip, a small garden robot with a sprout for an antenna, to harvest, plant, dig and water a field. The harvest buys new blocks and upgrades in the **Werkstatt**, so better programs earn more, which buys more blocks.

Same stack as [BlocklyGame](../BlocklyGame): Vite 8, Blockly 13 (Zelos renderer, its media served from the app), Three.js for the field, plain ES modules, `node --test` and Playwright with an iPad profile.

## Playing on the iPad

The game is one static page. Pick one:

- **From your PC, on the home Wi-Fi:** `npm run ipad`, then open the address it prints under *Network* (`http://192.168.x.y:5173`) in Safari on the iPad. `npm run preview:ipad` does the same with the production build.
- **From a web server:** `npm run build` and copy `dist/` anywhere: it uses relative paths, so a subfolder works (for example next to BlocklyGame). `dist/.htaccess` has the same Apache settings as BlocklyGame's (strict CSP, caching).

Then in Safari: *Share → Add to Home Screen*. It opens full screen with Pip's icon, and Safari doesn't clear a home-screen app's storage after a week without visits.

Progress is saved in the browser (`localStorage`, under `pips-garten:`) every 3 seconds and when the game is left. Nothing in the game deletes it except *Neu anfangen …* on the title page (it asks first). What the browser keeps apart:

- **Each address has its own garden:** a new IP, another port, or `http` instead of `https` starts a fresh one. A fixed address, such as the web server, keeps it.
- **Safari and the home-screen icon have separate gardens** on the iPad. Pick one way to open the game, best the icon.
- **A private tab forgets everything** when it is closed.

With the game open in several tabs, the one that started playing last owns the garden. The older tab stops saving and goes back to the title page, so it can't overwrite newer progress.

## The game

| Upgrade (in buying order) | What it adds |
| --- | --- |
| 🔁 Wiederholen | `wiederhole 3 mal` |
| 🟩 Größeres Feld | 4×4 (later 5×5, 6×6, 8×8) |
| 🌳 Bäume | `pflanze …`, trees give wood |
| 👒 Strohhut | just looks nice |
| ♾️ Für immer | `wiederhole für immer` |
| ⚡ Turbo-Räder | Pip gets faster (three levels) |
| 🐇 Hasen-Tempo | 2× in the speed menu: all of time runs faster, Pip and the plants (later 🐎 4×, 🐆 8×) |
| ❓ Wenn … dann | `wenn`, `ist reif?` |
| 🥕 Karotten | `grabe um`; carrots need soil |
| 🔍 Gute Augen | `hier wächst …?`, `Boden ist …?`, `sonst`, `nicht`, `und`/`oder`, `wiederhole solange/bis` |
| 💧 Gießkanne | `gieße`, `ist trocken?`; wet soil grows twice as fast |
| 🍓 Erdbeeren | grow only on wet soil |
| 📍 Kompass | `Spalte`, `Reihe`, `Feldgröße`, comparisons, arithmetic, remainder, random |
| 🍄 Pilze | grow only next to a tree, so a checkerboard pattern helps |
| 🧠 Gedächtnis | variables, `Vorrat …` |
| 🧩 Eigene Blöcke | procedures (with inputs) |
| 🏆 Großes Erntefest | the final goal, with a celebration |

21 tasks (*Aufgaben*) guide the way, each with a hint (💡 Tipp) and a small reward. Pip moves on a wrap-around field, which makes loops pleasant. Mistakes never punish: harvesting something unripe or planting in the wrong place makes Pip say why in a speech bubble, and nothing is lost. Tapping a field shows what grows there and why it might not be growing. While the Werkstatt is open, the garden pauses.

The economy is tuned with `npm run balance`. It plays the whole tree with the kind of programs a child writes at each stage, at 1× speed. An efficient player reaches the Erntefest after about 2 hours; children who spend time writing and debugging programs take several times longer. The speed menu starts with 0.5× and 1×. 2×, 4× and 8× are upgrades, and each needs the matching wheels (⚡ Turbo-Räder, ⚡ Super-Räder, 🚀 Raketen-Räder). The *Echt* column shows the minutes on the clock for a player who always picks the fastest speed: about 45 to the Erntefest.

## How it works

| Where | What |
| --- | --- |
| `src/game/content.js` | Crops, upgrades, tasks: plain data, all the numbers |
| `src/game/farm.js` | The simulation: field, growth, Pip's actions, purchases, tasks, saves. No DOM |
| `src/game/compiler.js` | Blockly's JSON to a program tree, like BlocklyGame: no generated JavaScript is ever run |
| `src/game/interpreter.js`, `runner.js` | Runs the tree one visible step at a time; loops and ifs cost a short "thinking" step, so an empty `für immer` can't freeze the iPad |
| `src/blockly/` | Block definitions (German), toolbox by upgrades, theme, editor |
| `src/render/` | The Three.js field, Pip and the crops, all built from simple shapes (no asset files) |
| `src/ui/` | Title page, game screen, Werkstatt, tasks, synthesized sounds (WebAudio), confetti |

Add `?dev` to the address for `window.game` (used by the browser tests), e.g. `game.give({ hay: 500 })`.

## Development

| Command | What it does |
| --- | --- |
| `npm install` | Installs the pinned dependencies |
| `npm run dev` / `npm run ipad` | Development server; `ipad` also on the network |
| `npm run build` / `npm run preview` | Production build in `dist/`, and serving it |
| `npm test` | Unit tests in `test/` (simulation, compiler, interpreter, content, toolbox) |
| `npm run e2e` | Browser tests in `e2e/` (Chromium, WebKit, WebKit as an iPad), against a fresh build. Once: `npx playwright install chromium webkit` |
| `npm run balance` | Minutes to each upgrade with typical programs |
| `npm run icons` | Renders `public/icon.svg` to the PNG home-screen icons |

Tested with Node 24.14.1 and the same pinned versions as BlocklyGame: vite 8.3.1, blockly 13.4.0, three 0.186.1, @playwright/test 1.64.1.
