// Der Werkzeugkasten: nur die Blöcke, die Pip schon kann (farm.blocks(), aus
// den gekauften Erfindungen). Jede Kategorie erscheint erst, wenn etwas darin ist.
// Reine Daten, damit node sie prüfen kann (test/toolbox.test.js).

const block = (type, extra = {}) => ({ kind: "block", type, ...extra });
const number = (n) => ({ shadow: { type: "math_number", fields: { NUM: n } } });

export const CATEGORIES = [
  { id: "pip", name: "🤖 Pip", style: "pip_category" },
  { id: "sense", name: "👀 Fühlen", style: "sense_category" },
  { id: "loops", name: "🔁 Schleifen", style: "loop_category" },
  { id: "logic", name: "❓ Wenn", style: "logic_category" },
  { id: "math", name: "🔢 Rechnen", style: "math_category" },
  { id: "memory", name: "🧠 Gedächtnis", style: "variable_category", custom: "VARIABLE" },
  { id: "mine", name: "🧩 Meine Blöcke", style: "procedure_category", custom: "MY_BLOCKS" },
];

// Welche Kategorie einen Block (aus content.js, UNLOCKS[].blocks) anbietet.
export const CATEGORY_OF = {
  farm_move: "pip",
  farm_harvest: "pip",
  farm_plant: "pip",
  farm_till: "pip",
  farm_water: "pip",
  farm_say: "pip",
  farm_can_harvest: "sense",
  farm_plant_is: "sense",
  farm_ground_is: "sense",
  farm_is_dry: "sense",
  farm_col: "sense",
  farm_row: "sense",
  farm_size: "sense",
  farm_stock: "sense",
  controls_repeat_ext: "loops",
  farm_forever: "loops",
  controls_whileUntil: "loops",
  controls_if: "logic",
  controls_if_else: "logic",
  logic_negate: "logic",
  logic_operation: "logic",
  logic_compare: "logic",
  math_arithmetic: "math",
  math_modulo: "math",
  math_random_int: "math",
  variables: "memory",
  procedures: "mine",
};

// Was eine Kategorie für den Block `name` anbietet.
function entries(name, crops) {
  switch (name) {
    case "farm_move":
      return ["up", "right", "down", "left"].map((d) => block("farm_move", { fields: { DIR: d } }));
    case "farm_plant":
      return crops.map((c) => block("farm_plant", { fields: { CROP: c } }));
    case "farm_say":
      return [block("farm_say", { inputs: { TEXT: { shadow: { type: "text", fields: { TEXT: "Hallo!" } } } } })];
    case "farm_plant_is":
      return [block("farm_plant_is", { fields: { CROP: "nothing" } })];
    case "controls_repeat_ext":
      return [block("controls_repeat_ext", { inputs: { TIMES: number(3) } })];
    case "controls_whileUntil":
      return [block("controls_whileUntil", { fields: { MODE: "WHILE" } }), block("controls_whileUntil", { fields: { MODE: "UNTIL" } })];
    case "controls_if":
      return [block("controls_if")];
    case "controls_if_else":
      return [block("controls_if", { extraState: { hasElse: true } })];
    case "logic_operation":
      return [block("logic_operation", { fields: { OP: "AND" } }), block("logic_operation", { fields: { OP: "OR" } })];
    case "logic_compare":
      return [block("logic_compare", { fields: { OP: "EQ" }, inputs: { A: number(1), B: number(1) } }), block("logic_compare", { fields: { OP: "LT" }, inputs: { A: number(1), B: number(5) } })];
    case "math_arithmetic":
      return [block("math_number", { fields: { NUM: 0 } }), block("math_arithmetic", { fields: { OP: "ADD" }, inputs: { A: number(1), B: number(1) } })];
    case "math_modulo":
      return [block("math_modulo", { inputs: { DIVIDEND: number(7), DIVISOR: number(2) } })];
    case "math_random_int":
      return [block("math_random_int", { inputs: { FROM: number(1), TO: number(6) } })];
    default:
      return [block(name)];
  }
}

// Die Reihenfolge innerhalb der Kategorien.
const ORDER = Object.keys(CATEGORY_OF);

// Der Werkzeugkasten für die Blöcke `blocks` (Set) und Pflanzen `crops`.
export function makeToolbox(blocks, crops) {
  const have = ORDER.filter((b) => blocks.has(b));
  const contents = [];
  for (const cat of CATEGORIES) {
    const mine = have.filter((b) => CATEGORY_OF[b] === cat.id);
    if (!mine.length) continue;
    const item = { kind: "category", toolboxitemid: cat.id, name: cat.name, categorystyle: cat.style };
    if (cat.custom) item.custom = cat.custom;
    else item.contents = mine.flatMap((b) => entries(b, crops));
    contents.push(item);
  }
  return { kind: "categoryToolbox", contents };
}

// Die Kategorien, in denen die Blöcke `added` (neu gekauft) landen.
export const categoriesOf = (added) => [...new Set(added.map((b) => CATEGORY_OF[b]).filter(Boolean))];
