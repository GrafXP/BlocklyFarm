// Programme als Blockly-JSON von Hand bauen: für das Startprogramm, die Tests
// und scripts/balance.js. Erzeugt dasselbe, was Blockly speichern würde.
//
//   program(repeat(3, harvest(), move("right")))

let next = 0;
const id = () => `b${++next}`;

// Hängt Blöcke über `next` aneinander.
function chain(blocks) {
  const list = blocks.flat().filter(Boolean);
  for (let i = list.length - 2; i >= 0; i--) list[i] = { ...list[i], next: { block: list[i + 1] } };
  return list[0];
}

const statements = (blocks) => {
  const first = chain(blocks);
  return first ? { block: first } : undefined;
};
const val = (v) => (typeof v === "object" ? { block: v } : typeof v === "string" ? { shadow: text(v) } : { shadow: num(v) });

export const num = (n) => ({ type: "math_number", id: id(), fields: { NUM: n } });
export const text = (s) => ({ type: "text", id: id(), fields: { TEXT: s } });

export const move = (dir) => ({ type: "farm_move", id: id(), fields: { DIR: dir } });
export const harvest = () => ({ type: "farm_harvest", id: id() });
export const plant = (crop) => ({ type: "farm_plant", id: id(), fields: { CROP: crop } });
export const till = () => ({ type: "farm_till", id: id() });
export const water = () => ({ type: "farm_water", id: id() });
export const say = (v) => ({ type: "farm_say", id: id(), inputs: { TEXT: val(v) } });

export const repeat = (n, ...body) => ({ type: "controls_repeat_ext", id: id(), inputs: { TIMES: val(n), ...(body.length && { DO: statements(body) }) } });
export const forever = (...body) => ({ type: "farm_forever", id: id(), inputs: { ...(body.length && { DO: statements(body) }) } });
export const whileDo = (cond, ...body) => ({ type: "controls_whileUntil", id: id(), fields: { MODE: "WHILE" }, inputs: { BOOL: { block: cond }, ...(body.length && { DO: statements(body) }) } });
export const until = (cond, ...body) => ({ type: "controls_whileUntil", id: id(), fields: { MODE: "UNTIL" }, inputs: { BOOL: { block: cond }, ...(body.length && { DO: statements(body) }) } });

// ifThen(cond, [then…], [else…]?)
export const ifThen = (cond, then, otherwise) => ({
  type: "controls_if",
  id: id(),
  ...(otherwise && { extraState: { hasElse: true } }),
  inputs: { IF0: { block: cond }, ...(then.length && { DO0: statements(then) }), ...(otherwise?.length && { ELSE: statements(otherwise) }) },
});

export const ready = () => ({ type: "farm_can_harvest", id: id() });
export const grows = (crop) => ({ type: "farm_plant_is", id: id(), fields: { CROP: crop } });
export const groundIs = (g) => ({ type: "farm_ground_is", id: id(), fields: { GROUND: g } });
export const dry = () => ({ type: "farm_is_dry", id: id() });
export const col = () => ({ type: "farm_col", id: id() });
export const row = () => ({ type: "farm_row", id: id() });
export const size = () => ({ type: "farm_size", id: id() });
export const stock = (res) => ({ type: "farm_stock", id: id(), fields: { RES: res } });
export const not = (a) => ({ type: "logic_negate", id: id(), inputs: { BOOL: { block: a } } });
export const and = (a, b) => ({ type: "logic_operation", id: id(), fields: { OP: "AND" }, inputs: { A: { block: a }, B: { block: b } } });
export const compare = (a, op, b) => ({ type: "logic_compare", id: id(), fields: { OP: op }, inputs: { A: val(a), B: val(b) } });
export const arith = (a, op, b) => ({ type: "math_arithmetic", id: id(), fields: { OP: op }, inputs: { A: val(a), B: val(b) } });
export const mod = (a, b) => ({ type: "math_modulo", id: id(), inputs: { DIVIDEND: val(a), DIVISOR: val(b) } });

export const setVar = (v, value) => ({ type: "variables_set", id: id(), fields: { VAR: { id: v } }, inputs: { VALUE: val(value) } });
export const changeVar = (v, by) => ({ type: "math_change", id: id(), fields: { VAR: { id: v } }, inputs: { DELTA: val(by) } });
export const getVar = (v) => ({ type: "variables_get", id: id(), fields: { VAR: { id: v } } });

export const define = (name, params, ...body) => ({
  type: "procedures_defnoreturn",
  id: id(),
  x: 400,
  y: 20,
  fields: { NAME: name },
  ...(params.length && { extraState: { params: params.map((p) => ({ name: p, id: p })) } }),
  inputs: { ...(body.length && { STACK: statements(body) }) },
});
export const call = (name, ...args) => ({
  type: "procedures_callnoreturn",
  id: id(),
  extraState: { name, ...(args.length && { params: args.map((_, i) => `p${i}`) }) },
  inputs: Object.fromEntries(args.map((a, i) => [`ARG${i}`, val(a)])),
});

// Ein ganzes Programm: der Startblock mit `body` darunter, und weitere Blöcke
// (eigene Blöcke) daneben.
export function program(body = [], others = [], variables = []) {
  const start = { type: "farm_start", id: id(), x: 24, y: 24, deletable: false };
  const first = chain(body);
  return {
    blocks: { languageVersion: 0, blocks: [first ? { ...start, next: { block: first } } : start, ...others] },
    ...(variables.length && { variables: variables.map((v) => ({ name: v, id: v })) }),
  };
}
