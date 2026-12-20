import { compile } from "../src/game/compiler.js";
import { Farm, newState } from "../src/game/farm.js";
import { Runner } from "../src/game/runner.js";

// Eine Zufallsfolge, die immer gleich ist.
export function seeded(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

// Eine Farm mit festem Zufall, auf Wunsch mit Freischaltungen und Vorräten.
export function makeFarm({ unlocked = [], resources = {}, size = null, ripe = true } = {}) {
  const rng = seeded(7);
  const state = newState(rng);
  const farm = new Farm(state, rng);
  for (const id of unlocked) {
    farm.s.unlocked.push(id);
    farm.unlockedSet.add(id);
  }
  if (size) farm.grow(size);
  if (ripe) for (const t of farm.s.tiles) if (t.crop) t.crop.growth = 1;
  Object.assign(farm.s.resources, resources);
  return farm;
}

// Lässt ein Programm laufen, bis es fertig ist oder `seconds` Spielzeit um sind.
export function run(farm, json, seconds = 60, dt = 1 / 30) {
  const runner = new Runner(farm);
  runner.start(compile(json));
  for (let t = 0; t < seconds && runner.running; t += dt) runner.update(dt);
  return runner;
}

// Die Schritte eines Programms, ohne Zeit, bis `limit`.
export function steps(json, world, limit = 200) {
  return import("../src/game/interpreter.js").then(({ execute }) => {
    const out = [];
    const gen = execute(compile(json), world);
    for (let i = 0; i < limit; i++) {
      const n = gen.next();
      if (n.done) break;
      out.push(n.value);
    }
    return out;
  });
}
