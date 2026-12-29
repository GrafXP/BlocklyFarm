import { compile } from "../game/compiler.js";
import { RESOURCES, RESOURCE, TASKS, UNLOCK, UNLOCKS, amountText } from "../game/content.js";
import { Farm } from "../game/farm.js";
import { Runner } from "../game/runner.js";
import { setCropSource } from "../blockly/blocks.js";
import { categoriesOf, makeToolbox } from "../blockly/toolbox.js";
import { Blockly, createEditor } from "../blockly/workspace.js";
import { FarmView } from "../render/view.js";
import { claimSave, keepForever, loadLocal, saveLocal } from "../storage.js";
import { confetti } from "./confetti.js";
import { esc, isDev } from "./dom.js";
import { isMuted, setMuted, sfx, unlock as unlockAudio } from "./sound.js";

// Der Spielbildschirm: links das Programm (Blockly), rechts das Feld (Three.js)
// mit der Aufgabe darüber und Los/Stopp darunter; oben die Vorräte und die
// Werkstatt. Auf einem iPad im Hochformat steht das Feld oben.

// Das Tempo. Alles über 1× muss man erst in der Werkstatt kaufen (`tempo`).
const SPEEDS = [
  { value: 0.5, label: "🐢 0,5×" },
  { value: 1, label: "🚶 1×" },
  { value: 2, label: "🐇 2×" },
  { value: 4, label: "🐎 4×" },
  { value: 8, label: "🐆 8×" },
];
// So viel Spielzeit (Sekunden) rechnet die Farm höchstens auf einmal. Bei 8×
// steckt in einem Bild mehr; dann in Scheiben, damit Pflanzen und Pip im Takt bleiben.
const MAX_SLICE = 0.1;

export function game(root, { onHome }) {
  const isMine = claimSave();
  keepForever();
  const farm = Farm.load(loadLocal("farm"));
  setCropSource(() => farm.crops());
  const runner = new Runner(farm);
  let speed = loadLocal("speed", 1);
  if (!SPEEDS.some((s) => s.value === speed)) speed = 1;
  speed = Math.min(speed, farm.maxTempo()); // in einem neuen Garten ist es noch nicht gekauft

  root.innerHTML = `
    <div class="game">
      <header class="topbar">
        <button class="icon-button" data-act="home" aria-label="Zum Titelbild">🏠</button>
        <div class="title-small">Pips Garten</div>
        <div class="resources" aria-label="Vorrat"></div>
        <div class="spacer"></div>
        <button class="shop-button" data-act="shop">🔨 Werkstatt <span class="badge" hidden></span></button>
        <button class="icon-button" data-act="sound" aria-label="Ton an oder aus"></button>
      </header>
      <div class="main">
        <section class="code-pane">
          <div class="code-tools">
            <span class="pane-title">🧩 Dein Programm</span>
            <span class="changed-note" hidden>✏️ Geändert! Neu starten mit ⏹ und ▶</span>
            <div class="spacer"></div>
            <button class="tool-button" data-act="undo" aria-label="Rückgängig">↶</button>
            <button class="tool-button" data-act="redo" aria-label="Wiederherstellen">↷</button>
            <button class="tool-button" data-act="tidy" aria-label="Aufräumen">🧹</button>
          </div>
          <div class="blockly-host"></div>
        </section>
        <section class="field-pane">
          <div class="task-card"></div>
          <div class="field-host"></div>
          <div class="run-bar">
            <button class="run-button" data-act="run"></button>
            <select class="speed-select" aria-label="Tempo"></select>
          </div>
        </section>
      </div>
      <div class="modal-layer" hidden></div>
      <div class="toasts"></div>
    </div>`;

  const $ = (sel) => root.querySelector(sel);
  const els = {
    resources: $(".resources"),
    badge: $(".badge"),
    sound: $('[data-act="sound"]'),
    run: $(".run-button"),
    speed: $(".speed-select"),
    task: $(".task-card"),
    modal: $(".modal-layer"),
    toasts: $(".toasts"),
    changed: $(".changed-note"),
  };

  // --- Programm --------------------------------------------------------------

  let saveTimer = 0;
  const editor = createEditor($(".blockly-host"), {
    toolbox: makeToolbox(farm.blocks(), farm.crops()),
    state: loadLocal("program"),
    onChange() {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(saveProgram, 600);
      if (runner.running) els.changed.hidden = false;
    },
  });
  const saveProgram = () => isMine() && saveLocal("program", editor.save());

  // --- Feld ------------------------------------------------------------------

  const view = new FarmView($(".field-host"), farm);
  view.renderer.domElement.addEventListener("pointerup", (e) => {
    const hit = view.pick(e.clientX, e.clientY);
    if (hit) view.showInfo(hit.x, hit.y);
  });

  // --- Oben: Vorräte und Werkstatt -------------------------------------------

  let shown = "";
  function drawResources() {
    const list = RESOURCES.filter((r) => farm.resources[r.id] > 0 || farm.s.stats.harvested[r.id] > 0 || r.id === "hay");
    const key = list.map((r) => `${r.id}:${farm.resources[r.id]}`).join(",");
    if (key === shown) return;
    shown = key;
    els.resources.innerHTML = list
      .map((r) => `<span class="chip" title="${r.name}"><span class="chip-emoji">${r.emoji}</span><b>${farm.resources[r.id].toLocaleString("de-DE")}</b></span>`)
      .join("");
    const affordable = farm.offers().filter((u) => farm.canAfford(u.cost)).length;
    els.badge.hidden = affordable === 0;
    els.badge.textContent = affordable;
    if (els.modal.dataset.open === "shop") drawShop();
  }

  function drawSound() {
    els.sound.textContent = isMuted() ? "🔇" : "🔊";
  }

  // --- Unten: Los / Stopp und Tempo ------------------------------------------

  function drawRun() {
    els.run.textContent = runner.running ? "⏹ Stopp" : "▶ Los!";
    els.run.classList.toggle("is-running", runner.running);
  }

  // Was noch nicht gekauft ist, steht mit 🔒 da: So sieht man, dass es das gibt.
  function drawSpeed() {
    const max = farm.maxTempo();
    els.speed.innerHTML = SPEEDS.map((s) => (s.value <= max ? `<option value="${s.value}">${s.label}</option>` : `<option value="${s.value}" disabled>🔒 ${s.value}×</option>`)).join("");
    els.speed.value = speed;
  }

  function setSpeed(value) {
    speed = value;
    saveLocal("speed", speed);
    drawSpeed();
  }

  els.speed.addEventListener("change", () => setSpeed(Number(els.speed.value)));

  function start() {
    unlockAudio();
    const program = compile(editor.save());
    runner.start(program);
    els.changed.hidden = true;
    sfx.start();
    drawRun();
  }

  function stop() {
    runner.stop();
    els.changed.hidden = true;
    editor.highlight(null);
    sfx.stop();
    drawRun();
  }

  // --- Aufgabe ---------------------------------------------------------------

  let hintOpen = false;
  function drawTask() {
    const task = farm.currentTask();
    const n = farm.s.tasksDone.length;
    if (!task) {
      els.task.innerHTML = `<div class="task-head"><span class="task-star">⭐ ${n}/${TASKS.length}</span><b>Alle Aufgaben geschafft!</b></div><p>Du bist ein echter Programmier-Gärtner. Spiel weiter, so lange du willst!</p>`;
      return;
    }
    const reward = amountText(task.reward);
    els.task.innerHTML = `
      <div class="task-head"><span class="task-star">⭐ ${n}/${TASKS.length}</span><b>${esc(task.title)}</b></div>
      <p>${esc(task.text)}</p>
      <div class="task-foot">
        <button class="hint-button" data-act="hint">💡 Tipp</button>
        ${reward ? `<span class="task-reward">Belohnung: ${reward}</span>` : ""}
      </div>
      <p class="hint" ${hintOpen ? "" : "hidden"}>${esc(task.hint)}</p>`;
  }

  // --- Werkstatt -------------------------------------------------------------

  function openModal(kind, html) {
    els.modal.hidden = false;
    els.modal.dataset.open = kind;
    els.modal.innerHTML = `<div class="modal-backdrop" data-act="close"></div><div class="modal modal-${kind}" role="dialog">${html}</div>`;
  }

  function closeModal() {
    els.modal.hidden = true;
    els.modal.dataset.open = "";
    els.modal.innerHTML = "";
  }

  function costHtml(cost) {
    return Object.entries(cost)
      .map(([id, n]) => `<span class="cost ${farm.resources[id] >= n ? "ok" : "missing"}">${n.toLocaleString("de-DE")} ${RESOURCE[id].emoji}</span>`)
      .join("");
  }

  function drawShop() {
    const offers = farm.offers();
    const bought = UNLOCKS.filter((u) => farm.has(u.id));
    const later = UNLOCKS.length - offers.length - bought.length;
    const cards = offers
      .map((u) => {
        const can = farm.canAfford(u.cost);
        return `<div class="offer ${can ? "can" : ""} ${u.final ? "final" : ""}">
          <div class="offer-emoji">${u.emoji}</div>
          <div class="offer-body">
            <h3>${esc(u.name)}</h3>
            <p>${esc(u.text)}</p>
            <div class="costs">${costHtml(u.cost)}</div>
          </div>
          <button class="buy-button" data-act="buy" data-id="${u.id}" ${can ? "" : "disabled"}>${can ? "Kaufen" : "Zu wenig"}</button>
        </div>`;
      })
      .join("");
    const html = `
      <div class="modal-head"><h2>🔨 Werkstatt</h2><button class="icon-button" data-act="close" aria-label="Schließen">✕</button></div>
      <p class="modal-intro">Hier baut Pip neue Sachen. Bezahle mit deiner Ernte!</p>
      <div class="offers">${cards || `<p class="empty">Gerade gibt es nichts Neues.</p>`}</div>
      ${later > 0 ? `<p class="later">🔒 ${later} weitere Erfindungen kommen später …</p>` : ""}
      ${bought.length ? `<h4>Schon gebaut</h4><div class="bought">${bought.map((u) => `<span class="pill" title="${esc(u.name)}">${u.emoji} ${esc(u.name)}</span>`).join("")}</div>` : ""}`;
    const scroll = els.modal.querySelector(".modal")?.scrollTop ?? 0;
    openModal("shop", html);
    els.modal.querySelector(".modal").scrollTop = scroll;
  }

  function buy(id) {
    unlockAudio();
    const before = farm.blocks();
    if (!farm.buy(id)) return;
    sfx.buy();
    const u = UNLOCK[id];
    const added = [...farm.blocks()].filter((b) => !before.has(b));
    editor.setToolbox(makeToolbox(farm.blocks(), farm.crops()));
    const cats = categoriesOf([...added, ...(u.crops ? ["farm_plant"] : [])]);
    editor.markNew(cats);
    if (u.tempo) setSpeed(u.tempo); // gleich ausprobieren
    saveFarm();
    shown = "";
    drawResources();
    if (u.final) {
      closeModal();
      festival();
      return;
    }
    drawShop();
    const where = u.tempo ? ` Das Tempo steht jetzt auf ${u.tempo}×.` : cats.length ? " Schau im Werkzeugkasten nach ✨" : "";
    toast(`${u.emoji} <b>${esc(u.name)}</b> ist fertig!${where}`);
  }

  function festival() {
    sfx.fanfare();
    confetti(root, 220);
    openModal(
      "festival",
      `<div class="festival">
        <div class="festival-emoji">🏆</div>
        <h2>Das große Erntefest!</h2>
        <p>Das ganze Dorf feiert mit Pip: Heu für die Pferde, Holz für das Feuer, Karotten, Erdbeeren und Pilze für ein riesiges Festessen.</p>
        <p><b>Du hast Pip alles beigebracht. Du bist ein echter Programmier-Gärtner!</b></p>
        <button class="big-button" data-act="close">Weiterspielen</button>
      </div>`,
    );
  }

  // --- Meldungen -------------------------------------------------------------

  function toast(html, kind = "") {
    const el = document.createElement("div");
    el.className = `toast ${kind}`;
    el.innerHTML = html;
    els.toasts.appendChild(el);
    while (els.toasts.children.length > 3) els.toasts.firstElementChild.remove();
    setTimeout(() => el.classList.add("out"), 3600);
    setTimeout(() => el.remove(), 4200);
  }

  // --- Ereignisse der Farm -----------------------------------------------------

  function handle(e) {
    view.effect(e);
    switch (e.type) {
      case "harvest":
        sfx.harvest();
        break;
      case "plant":
        sfx.plant();
        break;
      case "till":
        sfx.till();
        break;
      case "water":
        sfx.water();
        break;
      case "say":
        sfx.say();
        break;
      case "fail":
        sfx.fail();
        break;
      case "run":
        if (e.state !== "start") {
          // Das nächste ▶ nimmt sowieso das neue Programm.
          els.changed.hidden = true;
          editor.highlight(null);
          drawRun();
        }
        break;
      case "task": {
        const task = TASKS.find((t) => t.id === e.id);
        const reward = amountText(task.reward);
        sfx.task();
        confetti(root, 70);
        toast(`⭐ <b>Aufgabe geschafft!</b> ${esc(task.title)}${reward ? ` <span class="toast-reward">+ ${reward}</span>` : ""}`, "good");
        hintOpen = false;
        drawTask();
        saveFarm();
        break;
      }
    }
  }

  // --- Knöpfe ----------------------------------------------------------------

  const onClick = (e) => {
    const button = e.target.closest("[data-act]");
    if (!button) return;
    unlockAudio();
    switch (button.dataset.act) {
      case "run":
        runner.running ? stop() : start();
        break;
      case "shop":
        drawShop();
        break;
      case "buy":
        buy(button.dataset.id);
        break;
      case "close":
        closeModal();
        break;
      case "hint":
        hintOpen = !hintOpen;
        drawTask();
        break;
      case "undo":
        editor.undo(false);
        break;
      case "redo":
        editor.undo(true);
        break;
      case "tidy":
        editor.tidy();
        break;
      case "sound":
        setMuted(!isMuted());
        drawSound();
        break;
      case "home":
        onHome();
        break;
    }
  };
  root.addEventListener("click", onClick);

  // --- Speichern ---------------------------------------------------------------

  const saveFarm = () => isMine() && saveLocal("farm", farm.toJSON());
  const saveAll = () => {
    saveFarm();
    saveProgram();
  };
  // Wird inzwischen in einem anderen Tab gespielt, ist der Garten hier veraltet:
  // zurück zum Titelbild. „Weiterspielen“ holt von dort den neuen Stand.
  const saveOrLeave = () => (isMine() ? saveFarm() : onHome());
  const saveInterval = setInterval(saveOrLeave, 3000);
  const onHide = () => (document.visibilityState === "hidden" ? saveAll() : saveOrLeave());
  document.addEventListener("visibilitychange", onHide);
  window.addEventListener("pagehide", saveAll);

  // --- Die Schleife ------------------------------------------------------------

  let last = performance.now();
  let frame = 0;
  function tick(now) {
    frame = requestAnimationFrame(tick);
    // Solange die Werkstatt (oder das Erntefest) offen ist, steht die Zeit still:
    // Pip und die Pflanzen warten. Gekauft und gezeichnet wird trotzdem.
    const dt = els.modal.hidden ? Math.min(0.1, Math.max(0, (now - last) / 1000)) : 0;
    last = now;
    for (let left = dt * speed; left > 0; left -= MAX_SLICE) runner.update(Math.min(left, MAX_SLICE));
    for (const e of farm.takeEvents()) handle(e);
    farm.checkTasks();
    for (const e of farm.takeEvents()) handle(e);
    editor.highlight(runner.running ? farm.block : null);
    drawResources();
    view.render(dt);
  }

  drawSound();
  drawRun();
  drawSpeed();
  drawTask();
  drawResources();
  frame = requestAnimationFrame(tick);

  if (isDev()) {
    window.game = {
      farm,
      runner,
      editor,
      view,
      start,
      stop,
      buy,
      give(amounts) {
        for (const [id, n] of Object.entries(amounts)) farm.resources[id] = (farm.resources[id] ?? 0) + n;
      },
      load(json) {
        Blockly.serialization.workspaces.load(json, editor.workspace);
      },
    };
  }

  return () => {
    cancelAnimationFrame(frame);
    clearInterval(saveInterval);
    clearTimeout(saveTimer);
    saveAll();
    root.removeEventListener("click", onClick);
    document.removeEventListener("visibilitychange", onHide);
    window.removeEventListener("pagehide", saveAll);
    editor.dispose();
    view.dispose();
  };
}
