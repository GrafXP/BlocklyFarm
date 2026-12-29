import { test, expect } from "@playwright/test";

// Spielt die ersten Minuten so, wie ein Kind sie spielt: Titelbild, ▶ Los!,
// Ernte, erste Aufgabe, Werkstatt, neuer Block im Werkzeugkasten, und dass alles
// nach dem Neuladen noch da ist. Dazu: keine Fehler in der Konsole.

let problems;
test.beforeEach(async ({ page }) => {
  problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(m.text());
  });
});
test.afterEach(() => expect(problems).toEqual([]));

// Tippen auf dem iPad, Klicken am Rechner.
async function press(page, locator) {
  if (test.info().project.name === "ipad") await locator.tap();
  else await locator.click();
}

async function play(page, path = "/?dev") {
  await page.goto(path);
  await press(page, page.getByRole("button", { name: /Spielen|Weiterspielen/ }));
  await expect(page.locator(".blocklyToolbox")).toBeVisible();
  await expect(page.locator(".field-canvas")).toBeVisible();
}

const hay = (page) => page.evaluate(() => window.game.farm.resources.hay);

test("the title page shows Pip and a big play button", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Pips Garten" })).toBeVisible();
  await expect(page.getByRole("button", { name: "▶ Spielen" })).toBeVisible();
  await expect(page.getByText("Neu anfangen")).toHaveCount(0);
});

test("▶ Los! runs the starter program: Pip harvests and the first task is done", async ({ page }) => {
  await play(page);
  await expect(page.locator(".task-card")).toContainText("Drücke ▶ Los!");
  await press(page, page.locator(".run-button"));
  await expect.poll(() => hay(page)).toBeGreaterThan(0);
  await expect(page.locator(".toast")).toContainText("Aufgabe geschafft!");
  await expect(page.locator(".task-card")).toContainText("Ernte 3 Gras");
  await expect(page.locator(".run-button")).toHaveText("▶ Los!");
});

test("a block dragged from the toolbox joins the program and runs", async ({ page, browserName }) => {
  test.skip(test.info().project.name === "ipad", "Blockly-Ziehen mit Touch kann Playwright nicht nachstellen; die Maus prüft dasselbe.");
  await play(page);
  await page.locator(".blocklyToolboxCategory", { hasText: "Pip" }).click();
  const block = page.locator(".blocklyFlyout .blocklyDraggable", { hasText: "rechts" }).first();
  await expect(block).toBeVisible();
  const from = await block.boundingBox();
  // Der „ernte“-Block des Programms (die Klappe hat auch einen).
  const under = await page.evaluate(() => {
    const b = window.game.editor.workspace.getBlocksByType("farm_harvest", false)[0];
    const r = b.getSvgRoot().getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: b.height * window.game.editor.workspace.scale };
  });
  await page.mouse.move(from.x + 15, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 60, from.y + 40, { steps: 5 });
  await page.mouse.move(under.x + 15, under.y + under.height + from.height / 2 + 2, { steps: 12 });
  await page.mouse.up();
  const types = await page.evaluate(() => {
    const json = window.game.editor.save();
    const chain = [];
    for (let b = json.blocks.blocks.find((x) => x.type === "farm_start"); b; b = b.next?.block) chain.push(b.type);
    return chain;
  });
  expect(types).toEqual(["farm_start", "farm_harvest", "farm_move"]);
  await page.locator(".run-button").click();
  await expect.poll(() => page.evaluate(() => window.game.farm.robot.x)).toBe(1);
});

test("the Werkstatt sells Wiederholen, and the loop appears in the toolbox", async ({ page }) => {
  await play(page);
  await page.evaluate(() => window.game.give({ hay: 10 }));
  await expect(page.locator(".badge")).toHaveText("1");
  await press(page, page.locator(".shop-button"));
  const offer = page.locator(".offer", { hasText: "Wiederholen" });
  await expect(offer).toBeVisible();
  await press(page, offer.getByRole("button", { name: "Kaufen" }));
  await expect(page.locator(".bought")).toContainText("Wiederholen");
  await press(page, page.getByRole("button", { name: "Schließen" }));
  const loops = page.locator(".blocklyToolboxCategory", { hasText: "Schleifen" });
  await expect(loops).toBeVisible();
  await expect(page.locator(".is-new", { hasText: "Schleifen" })).toHaveCount(1); // ✨ kommt per CSS
  await press(page, loops);
  await expect(page.locator(".blocklyFlyout").getByText("wiederhole", { exact: false }).first()).toBeVisible();
  await expect(page.locator(".is-new", { hasText: "Schleifen" })).toHaveCount(0);
  expect(await hay(page)).toBe(5);
});

test("while the Werkstatt is open the garden waits, then it goes on", async ({ page }) => {
  await play(page);
  await page.evaluate(() =>
    window.game.load({
      blocks: {
        languageVersion: 0,
        blocks: [{ type: "farm_start", id: "s", x: 20, y: 20, next: { block: { type: "farm_forever", id: "f", inputs: { DO: { block: { type: "farm_move", id: "m", fields: { DIR: "right" } } } } } } }],
      },
    }),
  );
  await press(page, page.locator(".run-button"));
  await expect.poll(() => page.evaluate(() => window.game.farm.robot.x)).toBeGreaterThan(0);
  const garden = () => page.evaluate(() => JSON.stringify([window.game.farm.toJSON(), window.game.farm.action]));
  await press(page, page.locator(".shop-button"));
  await expect(page.locator(".modal-shop")).toBeVisible();
  const before = await garden();
  await page.waitForTimeout(1500);
  expect(await garden()).toBe(before);
  await press(page, page.getByRole("button", { name: "Schließen" }));
  await expect(page.locator(".run-button")).toHaveText("⏹ Stopp"); // das Programm läuft noch
  await expect.poll(garden).not.toBe(before);
});

test("faster speeds come from the Werkstatt, and the choice stays", async ({ page }) => {
  await page.addInitScript(() => localStorage.getItem("pips-garten:speed") ?? localStorage.setItem("pips-garten:speed", "8")); // vom vorigen Garten
  await play(page);
  const menu = page.getByRole("combobox", { name: "Tempo" });
  const options = menu.locator("option");
  await expect(menu).toHaveValue("1");
  await expect(options).toHaveText(["🐢 0,5×", "🚶 1×", "🔒 2×", "🔒 4×", "🔒 8×"]);
  expect(await options.evaluateAll((list) => list.map((o) => o.disabled))).toEqual([false, false, true, true, true]);

  await page.evaluate(() => {
    window.game.give({ hay: 9000, wood: 9000, carrot: 9000, strawberry: 9000, mushroom: 9000 });
    for (const id of ["repeat", "trees", "forever", "speed1"]) window.game.buy(id);
  });
  await press(page, page.locator(".offer", { hasText: "Hasen-Tempo" }).getByRole("button", { name: "Kaufen" }));
  await expect(page.locator(".bought")).toContainText("Hasen-Tempo");
  await press(page, page.getByRole("button", { name: "Schließen" }));
  await expect(menu).toHaveValue("2");
  await expect(options).toHaveText(["🐢 0,5×", "🚶 1×", "🐇 2×", "🔒 4×", "🔒 8×"]);

  await page.evaluate(() => {
    for (const id of ["ifs", "carrots", "speed2", "tempo4", "sensors", "water", "strawberries", "coords", "mushrooms", "speed3", "tempo8"]) window.game.buy(id);
  });
  await press(page, page.getByRole("button", { name: "Schließen" }));
  await expect(options).toHaveText(["🐢 0,5×", "🚶 1×", "🐇 2×", "🐎 4×", "🐆 8×"]);
  await menu.selectOption("4");
  await menu.selectOption("8");
  // Spielzeit pro echter Sekunde. Nicht genau 8: ein langsames Bild zählt höchstens 0,1 s.
  const pace = await page.evaluate(async () => {
    const real = performance.now();
    const game = window.game.farm.s.time;
    await new Promise((done) => setTimeout(done, 1500));
    return ((window.game.farm.s.time - game) * 1000) / (performance.now() - real);
  });
  expect(pace).toBeGreaterThan(2.2);
  expect(pace).toBeLessThan(9);
  await page.reload();
  await play(page);
  await expect(menu).toHaveValue("8");
});

test("the garden and the program are still there after reloading", async ({ page }) => {
  await play(page);
  await page.evaluate(() => {
    window.game.give({ hay: 30 });
    window.game.buy("repeat");
    window.game.load({
      blocks: {
        languageVersion: 0,
        blocks: [{ type: "farm_start", id: "s", x: 20, y: 20, next: { block: { type: "farm_move", id: "m", fields: { DIR: "up" } } } }],
      },
    });
  });
  await page.waitForTimeout(900); // das Programm wird kurz nach einer Änderung gespeichert
  await page.reload();
  await expect(page.getByText(/⭐ \d+ von \d+ Aufgaben geschafft/)).toBeVisible();
  await play(page);
  const state = await page.evaluate(() => ({ hay: window.game.farm.resources.hay, repeat: window.game.farm.has("repeat"), blocks: window.game.editor.workspace.getAllBlocks(false).map((b) => b.type).sort() }));
  expect(state).toEqual({ hay: 25, repeat: true, blocks: ["farm_move", "farm_start"] });
});

test("an old tab never overwrites the newer garden, and goes back to the title page", async ({ page, context }) => {
  await play(page);
  await page.evaluate(() => window.game.give({ hay: 5 }));
  const newer = await context.newPage();
  await play(newer);
  await newer.evaluate(() => window.game.give({ hay: 900 }));
  await press(newer, newer.getByRole("button", { name: "Zum Titelbild" })); // speichert
  await expect(page.getByRole("button", { name: "▶ Weiterspielen" })).toBeVisible();
  await newer.close();
  await play(page);
  expect(await hay(page)).toBeGreaterThanOrEqual(900);
});

test("after a visit to the title page, a tap counts once", async ({ page }) => {
  await play(page);
  await press(page, page.getByRole("button", { name: "Zum Titelbild" }));
  await press(page, page.getByRole("button", { name: "▶ Weiterspielen" }));
  const sound = page.getByRole("button", { name: "Ton an oder aus" });
  await expect(sound).toHaveText("🔊");
  await press(page, sound);
  await expect(sound).toHaveText("🔇");
});

test("without storage the title page says so, and the game still runs", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("denied", "SecurityError");
      },
    }),
  );
  await page.goto("/");
  await expect(page.getByText("Dieser Browser speichert nichts")).toBeVisible();
  await play(page);
  await page.waitForTimeout(3500); // länger als der Speichertakt: das Spiel bleibt offen
  await expect(page.locator(".blocklyToolbox")).toBeVisible();
});

test("Neu anfangen asks first, then starts a fresh garden", async ({ page }) => {
  await play(page);
  await page.evaluate(() => window.game.give({ hay: 50 }));
  await press(page, page.getByRole("button", { name: "Zum Titelbild" }));
  await press(page, page.getByText("Neu anfangen …"));
  await expect(page.getByText("Wirklich neu anfangen?")).toBeVisible();
  await press(page, page.getByRole("button", { name: "Nein, behalten" }));
  await press(page, page.getByText("Neu anfangen …"));
  await press(page, page.getByRole("button", { name: "Ja, neu anfangen" }));
  await expect(page.locator(".blocklyToolbox")).toBeVisible();
  expect(await hay(page)).toBe(0);
});

test("the page fills the screen without scrolling, in both orientations", async ({ page }) => {
  for (const size of [{ width: 1180, height: 820 }, { width: 820, height: 1180 }]) {
    await page.setViewportSize(size);
    await play(page);
    const fits = await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth);
    expect(fits).toBe(true);
    const run = await page.locator(".run-button").boundingBox();
    expect(run.y + run.height).toBeLessThanOrEqual(size.height);
    expect(run.height).toBeGreaterThanOrEqual(44);
  }
});
