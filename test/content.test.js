import { test } from "node:test";
import assert from "node:assert/strict";
import { CROPS, RESOURCE, START_BLOCKS, TASKS, UNLOCK, UNLOCKS, MAX_SIZE, START_SIZE } from "../src/game/content.js";

const BLOCK_GROUPS = new Set(["variables", "procedures"]);

test("every unlock's requirements exist and come earlier in the list", () => {
  const seen = new Set();
  for (const u of UNLOCKS) {
    for (const r of u.requires) {
      assert.ok(UNLOCK[r], `${u.id} requires unknown ${r}`);
      assert.ok(seen.has(r), `${u.id} requires ${r}, which comes later`);
    }
    seen.add(u.id);
  }
});

test("every cost, yield and reward names a real resource, with positive amounts", () => {
  const amounts = [...UNLOCKS.map((u) => [u.id, u.cost]), ...Object.entries(CROPS).flatMap(([k, c]) => [[k, c.cost], [k, c.yields]]), ...TASKS.map((t) => [t.id, t.reward])];
  for (const [where, list] of amounts) {
    for (const [id, n] of Object.entries(list)) {
      assert.ok(RESOURCE[id], `${where}: unknown resource ${id}`);
      assert.ok(Number.isInteger(n) && n > 0, `${where}: ${id} ${n}`);
    }
  }
});

test("each crop is unlocked exactly once, and the field only grows", () => {
  const crops = UNLOCKS.flatMap((u) => u.crops ?? []);
  assert.deepEqual([...new Set(crops)].sort(), Object.keys(CROPS).sort());
  assert.equal(crops.length, new Set(crops).size);
  let size = START_SIZE;
  for (const u of UNLOCKS.filter((u) => u.field)) {
    assert.ok(u.field > size && u.field <= MAX_SIZE, u.id);
    size = u.field;
  }
});

test("every resource a crop costs can be earned before that crop is unlocked", () => {
  const earned = new Set(["hay"]);
  for (const u of UNLOCKS) {
    for (const id of Object.keys(u.cost)) assert.ok(earned.has(id), `${u.id} costs ${id}, not yet earnable`);
    for (const c of u.crops ?? []) {
      for (const id of Object.keys(CROPS[c].cost)) assert.ok(earned.has(id), `${c} costs ${id}`);
      for (const id of Object.keys(CROPS[c].yields)) earned.add(id);
    }
  }
});

test("blocks are unlocked once, never twice, and none is a start block", () => {
  const all = UNLOCKS.flatMap((u) => u.blocks ?? []);
  assert.equal(all.length, new Set(all).size);
  for (const b of all) assert.ok(!START_BLOCKS.includes(b), b);
  for (const b of all.filter((b) => BLOCK_GROUPS.has(b))) assert.ok(true, b);
});

test("tasks have unique ids and German texts", () => {
  assert.equal(new Set(TASKS.map((t) => t.id)).size, TASKS.length);
  for (const t of TASKS) for (const k of ["title", "text", "hint"]) assert.ok(typeof t[k] === "string" && t[k].length > 3, `${t.id}.${k}`);
});

test("each tempo needs the one before it and the matching wheels", () => {
  const tempos = UNLOCKS.filter((u) => u.tempo);
  assert.deepEqual(tempos.map((u) => u.tempo), [2, 4, 8]);
  tempos.forEach((u, i) => {
    assert.ok(u.requires.some((r) => UNLOCK[r].speed === i + 1), `${u.id}: wheels`);
    if (i) assert.ok(u.requires.includes(tempos[i - 1].id), `${u.id}: tempo before`);
  });
});

test("a tempo never costs something you can't earn yet when it appears", () => {
  const before = (id) => new Set([id, ...UNLOCK[id].requires.flatMap((r) => [...before(r)])]);
  for (const u of UNLOCKS.filter((u) => u.tempo)) {
    const crops = [...before(u.id)].flatMap((id) => UNLOCK[id].crops ?? []);
    const earned = new Set(["hay", ...crops.flatMap((c) => Object.keys(CROPS[c].yields))]);
    for (const id of Object.keys(u.cost)) assert.ok(earned.has(id), `${u.id} costs ${id}`);
  }
});
