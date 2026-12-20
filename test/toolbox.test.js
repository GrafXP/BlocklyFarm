import { test } from "node:test";
import assert from "node:assert/strict";
import { CROP_ORDER, START_BLOCKS, UNLOCKS } from "../src/game/content.js";
import { compile } from "../src/game/compiler.js";
import { BLOCKS } from "../src/blockly/blocks.js";
import { CATEGORY_OF, makeToolbox } from "../src/blockly/toolbox.js";

const offered = [...START_BLOCKS, ...UNLOCKS.flatMap((u) => u.blocks ?? [])];
const own = new Set(BLOCKS.map((b) => b.type));

test("every block the game offers has a toolbox category", () => {
  for (const b of offered) assert.ok(CATEGORY_OF[b], b);
});

test("every farm_ block offered is defined", () => {
  for (const b of offered.filter((b) => b.startsWith("farm_"))) assert.ok(own.has(b), b);
});

test("the full toolbox only holds blocks the compiler understands", () => {
  const box = makeToolbox(new Set(offered), CROP_ORDER);
  const blocks = box.contents.flatMap((c) => c.contents ?? []);
  assert.ok(blocks.length > 20);
  for (const item of blocks) {
    // Each block, as a statement under the start block or as a value in „sage“.
    const block = { id: "x", ...item, kind: undefined };
    const asStatement = compile({ blocks: { blocks: [{ type: "farm_start", id: "s", next: { block } }] } });
    const asValue = compile({ blocks: { blocks: [{ type: "farm_start", id: "s", next: { block: { type: "farm_say", id: "say", inputs: { TEXT: { block } } } } }] } });
    const understood = asStatement.main.length === 1 || (asValue.main[0].value.t !== "num" || item.type === "math_number");
    assert.ok(understood, item.type);
  }
});

test("a new game offers just Pip's first blocks; categories appear as things are bought", () => {
  const start = makeToolbox(new Set(START_BLOCKS), []);
  assert.deepEqual(start.contents.map((c) => c.toolboxitemid), ["pip"]);
  const later = makeToolbox(new Set([...START_BLOCKS, "controls_repeat_ext", "farm_plant"]), ["grass", "tree"]);
  assert.deepEqual(later.contents.map((c) => c.toolboxitemid), ["pip", "loops"]);
  const plants = later.contents[0].contents.filter((b) => b.type === "farm_plant").map((b) => b.fields.CROP);
  assert.deepEqual(plants, ["grass", "tree"]);
});
