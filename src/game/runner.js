import { execute, RunError } from "./interpreter.js";

// Verbindet das laufende Programm mit der Farm: holt den nächsten Schritt, wenn
// Pip mit dem letzten fertig ist, und lässt die Spielzeit für beide gleich
// laufen. Was in einem Bild an Zeit übrig bleibt, geht in den nächsten Schritt
// über, damit das Ergebnis nicht von der Bildrate abhängt.

// Mehr Schritte in einem Bild sind nie nötig; das schützt vor einem Hänger.
const MAX_STEPS_PER_UPDATE = 5000;

export class Runner {
  constructor(farm) {
    this.farm = farm;
    this.gen = null;
  }

  get running() {
    return this.gen !== null;
  }

  start(program) {
    this.stop();
    this.farm.startRun(program.used);
    this.gen = execute(program, this.farm);
    this.farm.emit("run", { state: "start" });
  }

  stop(reason = "stop") {
    if (!this.gen) return;
    this.gen = null;
    this.farm.cancel();
    this.farm.emit("run", { state: reason });
  }

  // `dt`: Spielzeit in Sekunden. Lässt erst die Pflanzen wachsen, dann Pip arbeiten.
  update(dt) {
    const farm = this.farm;
    farm.update(dt);
    if (!this.gen) return;
    let budget = dt;
    for (let steps = 0; budget > 0 && this.gen && steps < MAX_STEPS_PER_UPDATE; steps++) {
      if (!farm.action) {
        let next;
        try {
          next = this.gen.next();
        } catch (e) {
          if (!(e instanceof RunError)) console.error(e);
          farm.emit("fail", { text: e instanceof RunError ? e.message : "Hoppla, da ging etwas schief.", x: farm.robot.x, y: farm.robot.y });
          this.stop("error");
          return;
        }
        if (next.done) {
          this.gen = null;
          farm.cancel();
          farm.emit("run", { state: "done" });
          return;
        }
        farm.begin(next.value);
      }
      const a = farm.action;
      const left = a.dur - a.t;
      if (budget >= left) {
        budget -= left;
        a.t = a.dur;
        farm.complete();
      } else {
        a.t += budget;
        budget = 0;
      }
    }
  }
}
