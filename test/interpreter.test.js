import { test } from "node:test";
import assert from "node:assert/strict";
import { compile } from "../src/game/compiler.js";
import { execute, RunError, words } from "../src/game/interpreter.js";
import * as B from "../src/game/build.js";
import { steps } from "./helpers.js";

const world = (senses = {}) => ({ sense: (kind, arg) => (typeof senses[kind] === "function" ? senses[kind](arg) : senses[kind] ?? 0), random: () => 0.5 });
const actions = (list) => list.filter((s) => s.kind !== "think").map((s) => (s.arg === undefined ? s.kind : `${s.kind}:${s.arg}`));

test("a sequence runs its actions in order", async () => {
  const out = await steps(B.program([B.harvest(), B.move("right"), B.plant("tree")]), world());
  assert.deepEqual(actions(out), ["harvest", "move:right", "plant:tree"]);
});

test("blocks not under the start block don't run", () => {
  const json = B.program([B.harvest()]);
  json.blocks.blocks.push({ ...B.move("left"), x: 300, y: 300 });
  const p = compile(json);
  assert.equal(p.main.length, 1);
});

test("disabled blocks are skipped, the next one still runs", async () => {
  const json = B.program([{ ...B.harvest(), disabledReasons: ["ORPHANED_BLOCK"] }, B.move("up")]);
  assert.deepEqual(actions(await steps(json, world())), ["move:up"]);
});

test("repeat runs its body n times, nested repeats multiply", async () => {
  const out = await steps(B.program([B.repeat(3, B.repeat(2, B.harvest()), B.move("up"))]), world());
  assert.deepEqual(actions(out), ["harvest", "harvest", "move:up", "harvest", "harvest", "move:up", "harvest", "harvest", "move:up"]);
});

test("repeat with 0 or a negative count runs nothing but still takes a thinking step", async () => {
  const out = await steps(B.program([B.repeat(-2, B.harvest())]), world());
  assert.equal(out.length, 1);
  assert.equal(out[0].kind, "think");
});

test("an empty forever loop never blocks: every round is a thinking step", async () => {
  const out = await steps(B.program([B.forever()]), world(), 50);
  assert.equal(out.length, 50);
  assert.ok(out.every((s) => s.kind === "think"));
});

test("if / else chooses by the sensor at the time the block runs", async () => {
  let ready = false;
  const w = world({ ready: () => ready });
  const gen = execute(compile(B.program([B.forever(B.ifThen(B.ready(), [B.harvest()], [B.move("right")]))])), w);
  const take = () => {
    for (;;) {
      const s = gen.next().value;
      if (s.kind !== "think") return s.kind;
    }
  };
  assert.equal(take(), "move");
  ready = true;
  assert.equal(take(), "harvest");
});

test("while and until loops test before each round", async () => {
  let n = 0;
  const w = world({ col: () => n });
  const gen = execute(compile(B.program([B.whileDo(B.compare(B.col(), "LT", 3), B.move("right"))])), w);
  let moves = 0;
  for (const s of gen) if (s.kind === "move") {
    moves++;
    n++;
  }
  assert.equal(moves, 3);

  const out = await steps(B.program([B.until(B.compare(1, "EQ", 1), B.harvest())]), world());
  assert.deepEqual(actions(out), []);
});

test("variables count, and say speaks their value in German", async () => {
  const json = B.program([B.setVar("n", 0), B.repeat(4, B.changeVar("n", 1)), B.say(B.getVar("n")), B.say(B.compare(1, "LT", 2)), B.say(B.arith(7, "DIVIDE", 2))], [], ["n"]);
  assert.deepEqual(actions(await steps(json, world())), ["say:4", "say:wahr", "say:3,5"]);
});

test("remainder is never negative, so checkerboards work in every column", async () => {
  const json = B.program([B.say(B.mod(B.arith(0, "MINUS", 3), 2)), B.say(B.mod(4, 2))]);
  assert.deepEqual(actions(await steps(json, world())), ["say:1", "say:0"]);
});

test("dividing by 0 stops with a friendly error", () => {
  const gen = execute(compile(B.program([B.say(B.mod(3, 0))])), world());
  assert.throws(() => [...gen], RunError);
});

test("own blocks run their body; inputs are their own, globals are shared", async () => {
  const def = B.define("Reihe", ["k"], B.repeat(B.getVar("k"), B.harvest()), B.changeVar("total", 1));
  const json = B.program([B.call("Reihe", 2), B.call("Reihe", 1), B.say(B.getVar("total"))], [def], ["total", "k"]);
  assert.deepEqual(actions(await steps(json, world())), ["harvest", "harvest", "harvest", "say:2"]);
});

test("a block that uses itself forever stops with an error, not a crash", () => {
  const def = B.define("immer", [], B.call("immer"));
  const gen = execute(compile(B.program([B.call("immer")], [def])), world());
  assert.throws(() => [...gen], (e) => e instanceof RunError && /ineinander/.test(e.message));
});

test("used lists every block type in the program", () => {
  const p = compile(B.program([B.forever(B.ifThen(B.ready(), [B.harvest()]))]));
  for (const t of ["farm_start", "farm_forever", "controls_if", "farm_can_harvest", "farm_harvest"]) assert.ok(p.used.has(t), t);
});

test("garbage compiles to an empty program", () => {
  for (const junk of [null, 1, "x", {}, { blocks: 3 }, { blocks: { blocks: [null, 4, { type: "farm_start" }] } }]) {
    const p = compile(junk);
    assert.deepEqual(p.main, []);
  }
});

test("words", () => {
  assert.equal(words(true), "wahr");
  assert.equal(words(false), "falsch");
  assert.equal(words(2.5), "2,5");
  assert.equal(words(1 / 3), "0,33");
  assert.equal(words("Hallo"), "Hallo");
});
