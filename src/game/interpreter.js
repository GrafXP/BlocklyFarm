// Führt einen Programmbaum (compiler.js) Schritt für Schritt aus. Ein Generator:
// jeder `yield` ist ein Schritt, den Pip sichtbar macht und der Zeit kostet:
//
//   { id, kind: "move" | "harvest" | "plant" | "till" | "water" | "say", arg }
//   { id, kind: "think" }   ein Block wie „wiederhole“ oder „wenn“ wird bedacht
//
// Weil auch Schleifen und „wenn“ einen kurzen Denk-Schritt kosten, friert eine
// leere „für immer“-Schleife nie das Spiel ein. Was Pip fühlt, fragt der
// Interpreter die Welt (`world.sense(kind, arg)`), genau dann, wenn der Block an
// der Reihe ist.

export class RunError extends Error {}

// So tief dürfen eigene Blöcke ineinander stecken (ein Block, der sich selbst benutzt …).
export const MAX_DEPTH = 50;
// Mehr Runden zählt „wiederhole“ nicht.
export const MAX_TIMES = 100000;

export function* execute(program, world) {
  const globals = new Map();
  const frames = [];

  const lookup = (v) => {
    const frame = frames.at(-1);
    if (frame?.has(v)) return frame.get(v);
    return globals.has(v) ? globals.get(v) : 0;
  };
  const assign = (v, value) => {
    const frame = frames.at(-1);
    if (frame?.has(v)) frame.set(v, value);
    else globals.set(v, value);
  };

  function* block(list) {
    for (const s of list) yield* statement(s);
  }

  function* statement(s) {
    const think = { id: s.id, kind: "think" };
    switch (s.t) {
      case "act":
        yield { id: s.id, kind: s.kind, arg: s.arg };
        return;
      case "say":
        yield { id: s.id, kind: "say", arg: words(evaluate(s.value)) };
        return;
      case "repeat": {
        yield think;
        const n = Math.max(0, Math.min(MAX_TIMES, Math.floor(number(evaluate(s.times)))));
        for (let i = 0; i < n; i++) {
          if (i > 0) yield think;
          yield* block(s.body);
        }
        return;
      }
      case "forever":
        for (;;) {
          yield think;
          yield* block(s.body);
        }
      case "while":
        for (;;) {
          yield think;
          const c = truthy(evaluate(s.cond));
          if (s.until ? c : !c) return;
          yield* block(s.body);
        }
      case "if":
        yield think;
        for (const branch of s.branches) {
          if (truthy(evaluate(branch.cond))) {
            yield* block(branch.body);
            return;
          }
        }
        if (s.otherwise) yield* block(s.otherwise);
        return;
      case "set":
        yield think;
        assign(s.v, evaluate(s.value));
        return;
      case "change":
        yield think;
        assign(s.v, number(lookup(s.v)) + number(evaluate(s.by)));
        return;
      case "call": {
        yield think;
        const proc = program.procs[s.name];
        if (!proc) throw new RunError(`Den Block „${s.name}“ gibt es nicht mehr.`);
        if (frames.length >= MAX_DEPTH) throw new RunError("Zu viele eigene Blöcke ineinander!");
        const args = s.args.map(evaluate);
        frames.push(new Map(proc.params.map((p, i) => [p, args[i] ?? 0])));
        try {
          yield* block(proc.body);
        } finally {
          frames.pop();
        }
        return;
      }
    }
  }

  function evaluate(e) {
    switch (e.t) {
      case "num":
      case "text":
      case "bool":
        return e.v;
      case "var":
        return lookup(e.v);
      case "sense":
        return world.sense(e.kind, e.arg);
      case "arith": {
        const a = number(evaluate(e.a));
        const b = number(evaluate(e.b));
        switch (e.op) {
          case "ADD":
            return a + b;
          case "MINUS":
            return a - b;
          case "MULTIPLY":
            return a * b;
          case "DIVIDE":
            if (b === 0) throw new RunError("Durch 0 teilen geht nicht!");
            return a / b;
          case "POWER":
            return a ** b;
          default:
            return 0;
        }
      }
      case "mod": {
        const a = number(evaluate(e.a));
        const b = number(evaluate(e.b));
        if (b === 0) throw new RunError("Durch 0 teilen geht nicht!");
        return ((a % b) + b) % b;
      }
      case "random": {
        let a = Math.ceil(number(evaluate(e.a)));
        let b = Math.floor(number(evaluate(e.b)));
        if (a > b) [a, b] = [b, a];
        return a + Math.floor((world.random?.() ?? Math.random()) * (b - a + 1));
      }
      case "compare": {
        const a = evaluate(e.a);
        const b = evaluate(e.b);
        const both = typeof a === "number" || typeof b === "number";
        const x = both ? number(a) : a;
        const y = both ? number(b) : b;
        switch (e.op) {
          case "EQ":
            return x === y;
          case "NEQ":
            return x !== y;
          case "LT":
            return x < y;
          case "LTE":
            return x <= y;
          case "GT":
            return x > y;
          case "GTE":
            return x >= y;
          default:
            return false;
        }
      }
      case "and":
        return truthy(evaluate(e.a)) && truthy(evaluate(e.b));
      case "or":
        return truthy(evaluate(e.a)) || truthy(evaluate(e.b));
      case "not":
        return !truthy(evaluate(e.a));
      default:
        return 0;
    }
  }

  yield* block(program.main);
}

export function number(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (typeof v === "boolean") return v ? 1 : 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

const truthy = (v) => (typeof v === "string" ? v !== "" : Boolean(v));

// Was Pip sagt: Zahlen ohne lange Nachkommastellen, wahr und falsch auf Deutsch.
export function words(v) {
  if (typeof v === "boolean") return v ? "wahr" : "falsch";
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100).replace(".", ",");
  return String(v);
}
