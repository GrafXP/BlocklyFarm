import { CROPS, MAX_SIZE, RESOURCE, RESOURCES, START_BLOCKS, START_SIZE, TASKS, UNLOCK, amountText } from "./content.js";

// Die Welt des Spiels: das Feld, Pip, die Vorräte und was schon gekauft ist.
// Reine Daten in `state`, damit sie gespeichert werden kann (toJSON/load) und
// node sie ohne Browser testen kann. Die Zeit ist Spielzeit in Sekunden: das
// Tempo (1×, 2×, 4×) lässt sie schneller laufen.
//
// Was passiert, landet in `events` (Ernte, Pflanzen, Fehler …): Bild, Ton und
// Aufgaben holen sie dort ab (src/ui/game.js).

export const SAVE_VERSION = 1;

// Wie lange Pip für etwas braucht, in Sekunden bei Rad-Stufe 0.
export const DURATION = { move: 0.45, harvest: 0.35, plant: 0.35, till: 0.45, water: 0.35, say: 1.2, think: 0.1 };
// Wie viel schneller jede Rad-Stufe ist.
export const SPEED = [1, 1.4, 1.9, 2.6];
// So lange bleibt gegossener Boden nass.
export const WET_TIME = 15;
// So lange bleibt Wiesenboden nach der Ernte leer, bevor wieder Gras sprießt.
export const REGROW_TIME = 2;

export const DIRS = {
  up: [0, 1],
  down: [0, -1],
  right: [1, 0],
  left: [-1, 0],
};

const grassTile = (growth = 0) => ({ ground: "grass", wet: 0, crop: { kind: "grass", growth } });

function emptyCounts() {
  return Object.fromEntries(RESOURCES.map((r) => [r.id, 0]));
}

export function newState(rng = Math.random) {
  const size = START_SIZE;
  return {
    version: SAVE_VERSION,
    size,
    // Zu Beginn ist das meiste Gras schon reif, damit das erste ▶ Los! gleich etwas bringt.
    tiles: Array.from({ length: size * size }, () => grassTile(rng() < 0.85 ? 1 : rng())),
    robot: { x: 0, y: 0, facing: "down" },
    resources: emptyCounts(),
    unlocked: [],
    stats: { harvested: {}, planted: {}, runs: 0 },
    run: null,
    tasksDone: [],
    time: 0,
  };
}

export class Farm {
  constructor(state = newState(), rng = Math.random) {
    this.s = state;
    this.rng = rng;
    this.events = [];
    this.unlockedSet = new Set(state.unlocked);
    // Was Pip gerade tut: { kind, t, dur, from, to, wrap, dir, arg }; null, wenn nichts.
    this.action = null;
    // Der Block, an dem das Programm gerade ist (zum Hervorheben).
    this.block = null;
  }

  static load(json, rng = Math.random) {
    const state = sanitize(json, rng);
    return new Farm(state, rng);
  }

  toJSON() {
    return this.s;
  }

  get size() {
    return this.s.size;
  }
  get robot() {
    return this.s.robot;
  }
  get resources() {
    return this.s.resources;
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data });
  }

  takeEvents() {
    const list = this.events;
    this.events = [];
    return list;
  }

  tile(x, y) {
    return this.s.tiles[y * this.s.size + x];
  }

  has(id) {
    return this.unlockedSet.has(id);
  }

  // Für den Block „Zufallszahl“.
  random() {
    return this.rng();
  }

  // Die Blöcke, die Pip schon kennt (src/blockly/toolbox.js).
  blocks() {
    const list = new Set(START_BLOCKS);
    for (const id of this.s.unlocked) for (const b of UNLOCK[id]?.blocks ?? []) list.add(b);
    return list;
  }

  // Die Pflanzen, die man schon pflanzen kann.
  crops() {
    const list = [];
    for (const id of this.s.unlocked) for (const c of UNLOCK[id]?.crops ?? []) if (!list.includes(c)) list.push(c);
    return list;
  }

  speedLevel() {
    let level = 0;
    for (const id of this.s.unlocked) level = Math.max(level, UNLOCK[id]?.speed ?? 0);
    return level;
  }

  // Das schnellste Tempo, das man einstellen darf. Langsamer geht immer.
  maxTempo() {
    return Math.max(1, ...this.s.unlocked.map((id) => UNLOCK[id]?.tempo ?? 1));
  }

  duration(kind) {
    return DURATION[kind] / SPEED[this.speedLevel()];
  }

  // --- Wachsen ------------------------------------------------------------

  update(dt) {
    this.s.time += dt;
    const n = this.s.size;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const tile = this.tile(x, y);
        const wasWet = tile.wet > 0;
        if (tile.wet > 0) tile.wet = Math.max(0, tile.wet - dt / WET_TIME);
        // Auf Wiesenboden sprießt nach kurzer Zeit wieder Gras – nicht sofort,
        // damit „wenn hier wächst nichts? dann pflanze …“ gleich nach der Ernte klappt.
        if (!tile.crop && tile.ground === "grass") {
          tile.bare = (tile.bare ?? 0) + dt;
          if (tile.bare >= REGROW_TIME) {
            tile.crop = { kind: "grass", growth: 0 };
            tile.bare = 0;
          }
        }
        const crop = tile.crop;
        if (!crop || crop.growth >= 1) continue;
        const rate = this.growthRate(x, y, wasWet);
        if (rate <= 0) continue;
        crop.growth = Math.min(1, crop.growth + dt * rate);
        if (crop.growth >= 1) this.emit("ripe", { x, y, kind: crop.kind });
      }
    }
  }

  // Wie schnell die Pflanze auf (x, y) wächst: Anteil pro Sekunde, 0 wenn gar nicht.
  growthRate(x, y, wet = this.tile(x, y).wet > 0) {
    const crop = this.tile(x, y).crop;
    if (!crop) return 0;
    const def = CROPS[crop.kind];
    if (def.needsWater && !wet) return 0;
    if (def.needsTree && !this.treeNextTo(x, y)) return 0;
    return (1 / def.grow) * (wet && !def.needsWater ? 2 : 1);
  }

  treeNextTo(x, y) {
    const n = this.s.size;
    for (const [dx, dy] of Object.values(DIRS)) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
      if (this.tile(nx, ny).crop?.kind === "tree") return true;
    }
    return false;
  }

  // --- Was Pip tut -----------------------------------------------------------

  // Beginnt einen Schritt des Programms ({ id, kind, arg }, src/game/interpreter.js).
  begin(step) {
    const r = this.s.robot;
    this.block = step.id ?? null;
    const action = { kind: step.kind, arg: step.arg, t: 0, dur: this.duration(step.kind), from: { x: r.x, y: r.y }, to: { x: r.x, y: r.y }, wrap: false };
    if (step.kind === "move") {
      const [dx, dy] = DIRS[step.arg] ?? [0, 0];
      const n = this.s.size;
      const tx = r.x + dx;
      const ty = r.y + dy;
      action.to = { x: (tx + n) % n, y: (ty + n) % n };
      action.wrap = tx < 0 || ty < 0 || tx >= n || ty >= n;
      action.dir = step.arg;
      r.facing = step.arg;
    }
    if (step.kind === "say") this.emit("say", { text: step.arg });
    this.action = action;
    return action;
  }

  // Beendet den laufenden Schritt: jetzt passiert, was er tut.
  complete() {
    const a = this.action;
    this.action = null;
    if (!a) return;
    const r = this.s.robot;
    const tile = this.tile(r.x, r.y);
    switch (a.kind) {
      case "move":
        r.x = a.to.x;
        r.y = a.to.y;
        break;
      case "harvest":
        this.harvest(tile, r.x, r.y);
        break;
      case "plant":
        this.plant(tile, r.x, r.y, a.arg);
        break;
      case "till":
        this.till(tile, r.x, r.y);
        break;
      case "water":
        tile.wet = 1;
        this.emit("water", { x: r.x, y: r.y });
        break;
    }
  }

  // Bricht den laufenden Schritt ab, ohne dass er etwas tut.
  cancel() {
    this.action = null;
    this.block = null;
  }

  fail(text) {
    this.emit("fail", { text, x: this.s.robot.x, y: this.s.robot.y });
  }

  harvest(tile, x, y) {
    const crop = tile.crop;
    if (!crop) return this.fail("Hier wächst nichts.");
    if (crop.growth < 1) return this.fail("Noch nicht reif!");
    const yields = { ...CROPS[crop.kind].yields };
    tile.crop = null;
    for (const [id, n] of Object.entries(yields)) {
      this.s.resources[id] = (this.s.resources[id] ?? 0) + n;
      bump(this.s.stats.harvested, id, n);
      if (this.s.run) {
        bump(this.s.run.harvested, id, n);
        this.s.run.total += n;
      }
    }
    this.emit("harvest", { x, y, kind: crop.kind, yields });
  }

  plant(tile, x, y, kind) {
    const def = CROPS[kind];
    if (!def || !this.crops().includes(kind)) return this.fail("Das kann ich noch nicht pflanzen.");
    if (tile.crop && tile.crop.kind !== "grass") return this.fail("Hier wächst schon etwas!");
    if (tile.crop && kind === "grass") return this.fail("Hier wächst schon Gras!");
    if (def.soil && tile.ground !== "soil") return this.fail(`${def.emoji} ${def.plural ?? def.name} brauchen Erde. Grabe zuerst um!`);
    if (!this.canAfford(def.cost)) return this.fail(`Dafür brauche ich ${amountText(def.cost)}.`);
    this.pay(def.cost);
    tile.crop = { kind, growth: 0 };
    bump(this.s.stats.planted, kind, 1);
    if (this.s.run) {
      bump(this.s.run.planted, kind, 1);
      this.s.run.plantedTotal += 1;
    }
    this.emit("plant", { x, y, kind });
  }

  till(tile, x, y) {
    if (tile.ground === "soil") return this.fail("Hier ist schon Erde.");
    if (tile.crop && tile.crop.kind !== "grass") return this.fail("Hier wächst etwas. Ernte es zuerst!");
    tile.ground = "soil";
    tile.crop = null;
    this.emit("till", { x, y });
  }

  // --- Was Pip fühlt ---------------------------------------------------------

  sense(kind, arg) {
    const r = this.s.robot;
    const tile = this.tile(r.x, r.y);
    switch (kind) {
      case "ready":
        return !!tile.crop && tile.crop.growth >= 1;
      case "grows":
        return arg === "nothing" ? !tile.crop : tile.crop?.kind === arg;
      case "ground":
        return tile.ground === arg;
      case "dry":
        return tile.wet <= 0;
      case "col":
        return r.x + 1;
      case "row":
        return r.y + 1;
      case "size":
        return this.s.size;
      case "stock":
        return this.s.resources[arg] ?? 0;
      default:
        return 0;
    }
  }

  // --- Durchläufe ---------------------------------------------------------------

  startRun(used = new Set()) {
    this.s.stats.runs += 1;
    this.s.run = { harvested: {}, planted: {}, total: 0, plantedTotal: 0, used: [...used] };
  }

  // --- Werkstatt ----------------------------------------------------------------

  canAfford(cost) {
    return Object.entries(cost).every(([id, n]) => (this.s.resources[id] ?? 0) >= n);
  }

  pay(cost) {
    for (const [id, n] of Object.entries(cost)) this.s.resources[id] -= n;
  }

  // Was in der Werkstatt zu sehen ist: noch nicht gekauft, alles Nötige schon da.
  offers() {
    return Object.values(UNLOCK).filter((u) => !this.has(u.id) && u.requires.every((r) => this.has(r)));
  }

  buy(id) {
    const u = UNLOCK[id];
    if (!u || this.has(id) || !u.requires.every((r) => this.has(r)) || !this.canAfford(u.cost)) return false;
    this.pay(u.cost);
    this.s.unlocked.push(id);
    this.unlockedSet.add(id);
    if (u.field && u.field > this.s.size) this.grow(u.field);
    this.emit("unlock", { id });
    return true;
  }

  // Macht das Feld größer. Was schon wächst, bleibt, wo es ist.
  grow(size) {
    size = Math.min(MAX_SIZE, size);
    const old = this.s.size;
    const tiles = [];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) tiles.push(x < old && y < old ? this.tile(x, y) : grassTile(this.rng()));
    }
    this.s.tiles = tiles;
    this.s.size = size;
  }

  // --- Aufgaben -------------------------------------------------------------

  taskIndex() {
    return TASKS.findIndex((t) => !this.s.tasksDone.includes(t.id));
  }

  currentTask() {
    const i = this.taskIndex();
    return i < 0 ? null : TASKS[i];
  }

  // Schließt die aktuelle Aufgabe ab, wenn sie geschafft ist, und dann die
  // nächste, solange es weitergeht. Gibt die geschafften zurück.
  checkTasks() {
    const done = [];
    for (let task = this.currentTask(); task; task = this.currentTask()) {
      if (!task.check(this.view())) break;
      this.s.tasksDone.push(task.id);
      for (const [id, n] of Object.entries(task.reward)) this.s.resources[id] = (this.s.resources[id] ?? 0) + n;
      this.emit("task", { id: task.id });
      done.push(task);
    }
    return done;
  }

  view() {
    const run = this.s.run ?? { harvested: {}, planted: {}, total: 0, plantedTotal: 0, used: [] };
    return {
      stats: this.s.stats,
      run: { ...run, used: new Set(run.used) },
      unlocked: this.unlockedSet,
      resources: this.s.resources,
      size: this.s.size,
    };
  }
}

function bump(counts, id, n) {
  counts[id] = (counts[id] ?? 0) + n;
}

// Ein gespeicherter Stand, so weit lesbar; nur was fehlt oder kaputt ist, kommt
// vom neuen Spiel. Ein kaputtes Feld kostet also nie die Vorräte, Erfindungen
// oder Aufgaben. Auch ein Stand mit anderer Version wird gelesen, nie verworfen:
// Ändert sich das Format, muss er hier umgewandelt werden.
export function sanitize(json, rng = Math.random) {
  const fresh = newState(rng);
  if (!json || typeof json !== "object") return fresh;
  const unlocked = Array.isArray(json.unlocked) ? json.unlocked.filter((id) => UNLOCK[id]) : [];
  const bought = Math.max(START_SIZE, ...unlocked.map((id) => UNLOCK[id].field ?? 0));
  const size = Number.isInteger(json.size) && json.size >= START_SIZE && json.size <= MAX_SIZE ? json.size : bought;
  const tiles =
    Array.isArray(json.tiles) && json.tiles.length === size * size
      ? json.tiles.map((t) => ({
          ground: t?.ground === "soil" ? "soil" : "grass",
          wet: Math.max(0, Math.min(1, Number(t?.wet) || 0)),
          crop: t?.crop && CROPS[t.crop.kind] ? { kind: t.crop.kind, growth: Math.max(0, Math.min(1, Number(t.crop.growth) || 0)) } : null,
        }))
      : Array.from({ length: size * size }, () => grassTile(rng()));
  const resources = emptyCounts();
  for (const id of Object.keys(resources)) resources[id] = Math.max(0, Math.floor(Number(json.resources?.[id]) || 0));
  const rx = Number(json.robot?.x);
  const ry = Number(json.robot?.y);
  return {
    version: SAVE_VERSION,
    size,
    tiles,
    robot: {
      x: Number.isInteger(rx) && rx >= 0 && rx < size ? rx : 0,
      y: Number.isInteger(ry) && ry >= 0 && ry < size ? ry : 0,
      facing: DIRS[json.robot?.facing] ? json.robot.facing : "down",
    },
    resources,
    unlocked: [...new Set(unlocked)],
    stats: {
      harvested: { ...(json.stats?.harvested ?? {}) },
      planted: { ...(json.stats?.planted ?? {}) },
      runs: Number(json.stats?.runs) || 0,
    },
    run: json.run && typeof json.run === "object" ? { harvested: {}, planted: {}, total: 0, plantedTotal: 0, used: [], ...json.run } : null,
    tasksDone: Array.isArray(json.tasksDone) ? json.tasksDone.filter((id) => TASKS.some((t) => t.id === id)) : [],
    time: Number(json.time) || 0,
  };
}

export { RESOURCE };
