// Wie lange dauert das Spiel? Spielt die Werkstatt der Reihe nach durch, mit
// Programmen, wie sie ein Kind auf der jeweiligen Stufe schreiben könnte, und
// sagt, nach wie vielen Minuten Spielzeit (Tempo 1×) jede Erfindung gekauft ist.
// „Echt“ sind die Minuten auf der Uhr, wenn das Kind immer das schnellste Tempo
// einstellt, das es schon gekauft hat.
//
//   npm run balance
//
// Vor „Für immer“ drückt das Kind nach jedem Durchlauf neu auf Los (mit ein
// paar Sekunden Pause dazwischen). Danach läuft das Programm, und alle paar
// Sekunden schaut das Kind in die Werkstatt.

import { compile } from "../src/game/compiler.js";
import { Farm, newState } from "../src/game/farm.js";
import { Runner } from "../src/game/runner.js";
import { UNLOCKS, amountText } from "../src/game/content.js";
import * as B from "../src/game/build.js";

const PAUSE = 5; // Sekunden zwischen zwei Durchläufen, solange das Kind selbst drückt
const LOOK = 10; // alle so viele Sekunden schaut das Kind in die Werkstatt
const DT = 1 / 20;

let seed = 3;
const rng = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

// Welche Pflanzen in welche Reihe kommen, je nachdem, was das Kind schon hat.
function rows(farm) {
  if (farm.has("mushrooms")) return ["grass", "tree", "mushroom", "tree", "carrot", "strawberry", "grass", "carrot"];
  if (farm.has("strawberries")) return ["grass", "tree", "carrot", "strawberry", "grass"];
  if (farm.has("carrots")) return ["grass", "tree", "carrot", "grass"];
  if (farm.has("trees")) return ["grass", "tree"];
  return ["grass"];
}

// Was Pip auf einem Feld einer Reihe tut.
function tile(farm, crop) {
  const ifs = farm.has("ifs");
  const eyes = farm.has("sensors");
  const harvest = ifs ? [B.ifThen(B.ready(), [B.harvest()])] : [B.harvest()];
  switch (crop) {
    case "grass":
      // Auf Erde sprießt kein Gras von selbst; dort muss Pip es pflanzen.
      return eyes ? [...harvest, B.ifThen(B.grows("nothing"), [B.plant("grass")])] : harvest;
    case "tree":
    case "mushroom":
      return [...harvest, eyes ? B.ifThen(B.grows("nothing"), [B.plant(crop)]) : B.plant(crop)];
    case "carrot":
    case "strawberry": {
      const list = [...harvest];
      list.push(eyes ? B.ifThen(B.groundIs("grass"), [B.till()]) : B.till());
      if (crop === "strawberry") list.push(B.ifThen(B.dry(), [B.water()]));
      list.push(eyes ? B.ifThen(B.grows("nothing"), [B.plant(crop)]) : B.plant(crop));
      return list;
    }
  }
}

// Eine Runde über das ganze Feld, Reihe für Reihe.
function program(farm) {
  const n = farm.size;
  const pattern = rows(farm);
  const sweep = [];
  for (let y = 0; y < n; y++) {
    const crop = pattern[y % pattern.length];
    sweep.push(farm.has("repeat") ? B.repeat(n, ...tile(farm, crop), B.move("right")) : [...Array(n)].flatMap(() => [...tile(farm, crop), B.move("right")]));
    sweep.push(B.move("up"));
  }
  return compile(B.program(farm.has("forever") ? [B.forever(...sweep)] : sweep));
}

const farm = new Farm(newState(rng), rng);
const runner = new Runner(farm);
let t = 0;
let real = 0;
let pause = 0;
let look = 0;
let last = 0;
const rows_ = [];
const order = UNLOCKS.map((u) => u.id);

while (order.length && t < 4 * 3600) {
  if (!runner.running) {
    if (pause > 0) pause -= DT;
    else {
      runner.start(program(farm));
      pause = PAUSE;
    }
  }
  runner.update(DT);
  t += DT;
  real += DT / farm.maxTempo();
  look += DT;
  if (look >= LOOK || !runner.running) {
    look = 0;
    while (order.length && farm.buy(order[0])) {
      const id = order.shift();
      const u = UNLOCKS.find((x) => x.id === id);
      rows_.push({ id, minute: (t / 60).toFixed(1), real: (real / 60).toFixed(1), step: ((t - last) / 60).toFixed(1), cost: amountText(u.cost) });
      last = t;
      // Ein neues Programm mit dem, was es jetzt gibt.
      if (runner.running) runner.start(program(farm));
    }
  }
}

console.log("Erfindung        Minute   +Min   Echt   Kosten");
for (const r of rows_) console.log(`${r.id.padEnd(16)} ${r.minute.padStart(6)} ${r.step.padStart(6)} ${r.real.padStart(6)}   ${r.cost}`);
if (order.length) console.log(`\nNicht geschafft in 4 Stunden: ${order.join(", ")}`);
console.log("\nVorrat am Ende:", farm.resources);
