// Vom Blockly-Programm zum Programmbaum, den der Interpreter ausführt
// (interpreter.js). Gelesen wird Blocklys JSON (Blockly.serialization.workspaces
// .save), nie lebende Blockly-Objekte – so läuft das auch in node und in den Tests.
// Wie bei BlocklyGame wird nie erzeugtes JavaScript ausgeführt.
//
// Ergebnis: { main: [Anweisung], procs: { name: { params: [varId], body } },
//             used: Set(Blocktypen), count }
//
// Anweisungen: { t, id, … }
//   act     { kind: move|harvest|plant|till|water, arg }
//   say     { value: Ausdruck }
//   repeat  { times: Ausdruck, body }
//   forever { body }
//   while   { until: bool, cond, body }
//   if      { branches: [{ cond, body }], otherwise: body | null }
//   set     { v: varId, value }
//   change  { v: varId, by }
//   call    { name, args: [Ausdruck] }
//
// Ausdrücke: { t, … }
//   num, text, bool, var, arith { op, a, b }, mod, random, compare { op, a, b },
//   and, or, not, sense { kind, arg }

// Mehr Blöcke darf ein Programm nicht haben (schützt vor eingefügtem Unsinn).
export const MAX_BLOCKS = 1000;

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isDisabled = (b) => (Array.isArray(b.disabledReasons) && b.disabledReasons.length > 0) || b.enabled === false;

export function compile(json) {
  const used = new Set();
  const procs = {};
  let main = null;
  let count = 0;

  const top = isObject(json) && isObject(json.blocks) && Array.isArray(json.blocks.blocks) ? json.blocks.blocks : [];

  function note(b) {
    if (++count > MAX_BLOCKS) throw new Error("Das Programm ist zu groß.");
    used.add(b.type);
  }

  // Die Blöcke ab `first` nach unten, über `next`.
  function chain(first) {
    const list = [];
    for (let b = first; isObject(b); b = b.next?.block) {
      if (isDisabled(b)) continue;
      const s = statement(b);
      if (s) list.push(s);
    }
    return list;
  }

  const input = (b, name) => {
    const i = b.inputs?.[name];
    if (!isObject(i)) return null;
    return isObject(i.block) ? i.block : isObject(i.shadow) ? i.shadow : null;
  };
  const body = (b, name) => {
    const first = input(b, name);
    return first ? chain(first) : [];
  };
  const value = (b, name, fallback) => {
    const v = input(b, name);
    return v && !isDisabled(v) ? expression(v) : fallback;
  };
  const field = (b, name) => b.fields?.[name];
  const varId = (b) => {
    const f = field(b, "VAR");
    return isObject(f) ? String(f.id) : String(f ?? "");
  };

  const ZERO = { t: "num", v: 0 };
  const FALSE = { t: "bool", v: false };

  function statement(b) {
    note(b);
    const id = b.id;
    switch (b.type) {
      case "farm_move":
        return { t: "act", id, kind: "move", arg: field(b, "DIR") ?? "right" };
      case "farm_harvest":
        return { t: "act", id, kind: "harvest" };
      case "farm_plant":
        return { t: "act", id, kind: "plant", arg: field(b, "CROP") ?? "grass" };
      case "farm_till":
        return { t: "act", id, kind: "till" };
      case "farm_water":
        return { t: "act", id, kind: "water" };
      case "farm_say":
        return { t: "say", id, value: value(b, "TEXT", { t: "text", v: "" }) };
      case "controls_repeat_ext":
        return { t: "repeat", id, times: value(b, "TIMES", ZERO), body: body(b, "DO") };
      case "controls_repeat":
        return { t: "repeat", id, times: { t: "num", v: Number(field(b, "TIMES")) || 0 }, body: body(b, "DO") };
      case "farm_forever":
        return { t: "forever", id, body: body(b, "DO") };
      case "controls_whileUntil":
        return { t: "while", id, until: field(b, "MODE") === "UNTIL", cond: value(b, "BOOL", FALSE), body: body(b, "DO") };
      case "controls_if": {
        const elseIfs = Number.isInteger(b.extraState?.elseIfCount) ? b.extraState.elseIfCount : 0;
        const branches = [];
        for (let i = 0; i <= elseIfs; i++) branches.push({ cond: value(b, `IF${i}`, FALSE), body: body(b, `DO${i}`) });
        return { t: "if", id, branches, otherwise: b.extraState?.hasElse ? body(b, "ELSE") : null };
      }
      case "variables_set":
        return { t: "set", id, v: varId(b), value: value(b, "VALUE", ZERO) };
      case "math_change":
        return { t: "change", id, v: varId(b), by: value(b, "DELTA", ZERO) };
      case "procedures_callnoreturn": {
        const name = String(b.extraState?.name ?? "");
        const n = Array.isArray(b.extraState?.params) ? b.extraState.params.length : 0;
        const args = [];
        for (let i = 0; i < n; i++) args.push(value(b, `ARG${i}`, ZERO));
        return { t: "call", id, name, args };
      }
      default:
        // Ein Block, den das Spiel nicht kennt, tut nichts.
        return null;
    }
  }

  function expression(b) {
    note(b);
    switch (b.type) {
      case "math_number":
        return { t: "num", v: Number(field(b, "NUM")) || 0 };
      case "text":
        return { t: "text", v: String(field(b, "TEXT") ?? "") };
      case "logic_boolean":
        return { t: "bool", v: field(b, "BOOL") === "TRUE" };
      case "variables_get":
        return { t: "var", v: varId(b) };
      case "math_arithmetic":
        return { t: "arith", op: field(b, "OP") ?? "ADD", a: value(b, "A", ZERO), b: value(b, "B", ZERO) };
      case "math_modulo":
        return { t: "mod", a: value(b, "DIVIDEND", ZERO), b: value(b, "DIVISOR", ZERO) };
      case "math_random_int":
        return { t: "random", a: value(b, "FROM", ZERO), b: value(b, "TO", ZERO) };
      case "logic_compare":
        return { t: "compare", op: field(b, "OP") ?? "EQ", a: value(b, "A", ZERO), b: value(b, "B", ZERO) };
      case "logic_operation":
        return { t: field(b, "OP") === "OR" ? "or" : "and", a: value(b, "A", FALSE), b: value(b, "B", FALSE) };
      case "logic_negate":
        return { t: "not", a: value(b, "BOOL", FALSE) };
      case "farm_can_harvest":
        return { t: "sense", kind: "ready" };
      case "farm_plant_is":
        return { t: "sense", kind: "grows", arg: field(b, "CROP") ?? "nothing" };
      case "farm_ground_is":
        return { t: "sense", kind: "ground", arg: field(b, "GROUND") ?? "grass" };
      case "farm_is_dry":
        return { t: "sense", kind: "dry" };
      case "farm_col":
        return { t: "sense", kind: "col" };
      case "farm_row":
        return { t: "sense", kind: "row" };
      case "farm_size":
        return { t: "sense", kind: "size" };
      case "farm_stock":
        return { t: "sense", kind: "stock", arg: field(b, "RES") ?? "hay" };
      default:
        return ZERO;
    }
  }

  for (const b of top) {
    if (!isObject(b) || isDisabled(b)) continue;
    if (b.type === "farm_start") {
      if (main) continue; // es gibt nur einen Start
      note(b);
      main = chain(b.next?.block);
    } else if (b.type === "procedures_defnoreturn") {
      note(b);
      const name = String(field(b, "NAME") ?? "");
      const params = Array.isArray(b.extraState?.params) ? b.extraState.params.map((p) => String(p.id ?? p.name)) : [];
      procs[name] = { params, body: body(b, "STACK") };
    }
  }

  return { main: main ?? [], procs, used, count };
}
