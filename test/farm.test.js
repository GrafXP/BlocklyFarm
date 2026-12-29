import { test } from "node:test";
import assert from "node:assert/strict";
import { Farm, newState, sanitize, SAVE_VERSION, WET_TIME } from "../src/game/farm.js";
import { CROPS, START_SIZE, UNLOCK } from "../src/game/content.js";
import * as B from "../src/game/build.js";
import { makeFarm, run, seeded } from "./helpers.js";

test("a new game: a 3×3 meadow, Pip in the bottom left corner, nothing in store", () => {
  const farm = new Farm(newState(seeded(1)));
  assert.equal(farm.size, START_SIZE);
  assert.equal(farm.s.tiles.length, 9);
  assert.ok(farm.s.tiles.every((t) => t.ground === "grass" && t.crop?.kind === "grass"));
  assert.deepEqual([farm.robot.x, farm.robot.y], [0, 0]);
  assert.ok(Object.values(farm.resources).every((n) => n === 0));
});

test("harvesting a row of ripe grass gives hay; grass grows back", () => {
  const farm = makeFarm();
  run(farm, B.program([B.repeat(3, B.harvest(), B.move("right"))]));
  assert.equal(farm.resources.hay, 3);
  assert.equal(farm.s.stats.harvested.hay, 3);
  assert.equal(farm.s.run.harvested.hay, 3);
  assert.deepEqual([farm.robot.x, farm.robot.y], [0, 0], "three moves right on a 3 wide field come back round");
  // regrows
  const tile = farm.tile(0, 0);
  assert.equal(tile.crop.kind, "grass");
  farm.update(2.1); // sprouts again
  farm.update(CROPS.grass.grow + 0.1);
  assert.equal(tile.crop.growth, 1);
});

test("moving off an edge comes back on the other side", () => {
  const farm = makeFarm();
  run(farm, B.program([B.move("left"), B.move("down")]));
  assert.deepEqual([farm.robot.x, farm.robot.y], [2, 2]);
});

test("unripe plants can't be harvested: a friendly message, nothing lost", () => {
  const farm = makeFarm({ ripe: false });
  farm.tile(0, 0).crop.growth = 0.2;
  run(farm, B.program([B.harvest()]));
  assert.equal(farm.resources.hay, 0);
  assert.ok(farm.tile(0, 0).crop);
  assert.ok(farm.takeEvents().some((e) => e.type === "fail" && /reif/.test(e.text)));
});

test("planting is free, replaces grass but nothing else, and needs the crop unlocked", () => {
  const farm = makeFarm({ unlocked: ["repeat", "trees"] });
  run(farm, B.program([B.plant("tree"), B.move("right"), B.plant("tree"), B.move("left"), B.plant("grass")]));
  assert.equal(farm.tile(0, 0).crop.kind, "tree");
  assert.equal(farm.tile(1, 0).crop.kind, "tree");
  assert.ok(farm.takeEvents().some((e) => e.type === "fail" && /schon etwas/.test(e.text)));
  run(farm, B.program([B.plant("carrot")]));
  assert.ok(farm.takeEvents().some((e) => e.type === "fail" && /noch nicht pflanzen/.test(e.text)));
});

test("right after a harvest the meadow is bare for a moment, so 'grows nothing' can plant", () => {
  const farm = makeFarm({ unlocked: ["repeat", "trees", "forever", "ifs", "carrots", "sensors"] });
  run(farm, B.program([B.harvest(), B.ifThen(B.grows("nothing"), [B.plant("tree")])]));
  assert.equal(farm.tile(0, 0).crop.kind, "tree");
});

test("carrots need soil; tilling turns grass to soil", () => {
  const farm = makeFarm({ unlocked: ["trees", "carrots"], resources: { hay: 10, wood: 10 } });
  run(farm, B.program([B.plant("carrot")]));
  assert.equal(farm.tile(0, 0).crop.kind, "grass");
  run(farm, B.program([B.till(), B.plant("carrot")]));
  assert.equal(farm.tile(0, 0).ground, "soil");
  assert.equal(farm.tile(0, 0).crop.kind, "carrot");
  assert.equal(farm.s.stats.planted.carrot, 1);
});

test("strawberries grow only while the soil is wet", () => {
  const farm = makeFarm({ unlocked: ["trees", "carrots", "water", "strawberries"], resources: { carrot: 10 } });
  farm.tile(0, 0).ground = "soil";
  farm.tile(0, 0).crop = { kind: "strawberry", growth: 0 };
  farm.update(20);
  assert.equal(farm.tile(0, 0).crop.growth, 0);
  run(farm, B.program([B.water()]));
  farm.update(CROPS.strawberry.grow / 2);
  assert.ok(farm.tile(0, 0).crop.growth > 0.45);
  farm.update(WET_TIME + 1);
  assert.equal(farm.tile(0, 0).wet, 0);
});

test("water doubles growth for other crops", () => {
  const a = makeFarm({ ripe: false });
  a.tile(0, 0).crop = { kind: "tree", growth: 0 };
  a.tile(1, 0).crop = { kind: "tree", growth: 0 };
  a.tile(1, 0).wet = 1;
  a.update(1);
  assert.ok(Math.abs(a.tile(1, 0).crop.growth - 2 * a.tile(0, 0).crop.growth) < 1e-9);
});

test("mushrooms grow only next to a tree", () => {
  const farm = makeFarm({ ripe: false });
  farm.tile(0, 0).crop = { kind: "mushroom", growth: 0 };
  farm.tile(2, 2).crop = { kind: "mushroom", growth: 0 };
  farm.tile(1, 0).crop = { kind: "tree", growth: 0.1 };
  farm.update(2);
  assert.ok(farm.tile(0, 0).crop.growth > 0);
  assert.equal(farm.tile(2, 2).crop.growth, 0);
});

test("sensors: ready, grows, ground, dry, column, row, size, stock", () => {
  const farm = makeFarm({ resources: { wood: 7 } });
  farm.robot.x = 2;
  farm.robot.y = 1;
  assert.equal(farm.sense("ready"), true);
  assert.equal(farm.sense("grows", "grass"), true);
  assert.equal(farm.sense("grows", "nothing"), false);
  assert.equal(farm.sense("ground", "grass"), true);
  assert.equal(farm.sense("dry"), true);
  assert.equal(farm.sense("col"), 3);
  assert.equal(farm.sense("row"), 2);
  assert.equal(farm.sense("size"), 3);
  assert.equal(farm.sense("stock", "wood"), 7);
});

test("buying: costs paid once, requirements respected, the field grows keeping what's there", () => {
  const farm = makeFarm({ resources: { hay: 100 } });
  assert.equal(farm.buy("field4"), false, "needs repeat first");
  assert.equal(farm.buy("repeat"), true);
  assert.equal(farm.buy("repeat"), false, "only once");
  farm.tile(2, 2).crop.growth = 0.5;
  assert.equal(farm.buy("field4"), true);
  assert.equal(farm.size, 4);
  assert.equal(farm.s.tiles.length, 16);
  assert.equal(farm.tile(2, 2).crop.growth, 0.5);
  assert.equal(farm.resources.hay, 100 - UNLOCK.repeat.cost.hay - UNLOCK.field4.cost.hay);
  assert.ok(farm.blocks().has("controls_repeat_ext"));
});

test("speed upgrades make Pip's actions shorter", () => {
  const farm = makeFarm();
  const before = farm.duration("move");
  farm.s.unlocked.push("speed1");
  farm.unlockedSet.add("speed1");
  assert.ok(farm.duration("move") < before);
});

test("tasks complete in order and pay their reward", () => {
  const farm = makeFarm();
  run(farm, B.program([B.harvest()]));
  const done = farm.checkTasks();
  assert.deepEqual(done.map((t) => t.id), ["start"]);
  assert.equal(farm.resources.hay, 1 + 2);
  run(farm, B.program([B.move("up"), B.harvest(), B.move("right"), B.harvest(), B.move("right"), B.harvest()]));
  assert.deepEqual(farm.checkTasks().map((t) => t.id), ["three"]);
  assert.equal(farm.currentTask().id, "buyRepeat");
});

test("a save round-trips through JSON; damaged saves fall back safely", () => {
  const farm = makeFarm({ unlocked: ["repeat"], resources: { hay: 20 } });
  assert.ok(farm.buy("field4"));
  const copy = Farm.load(JSON.parse(JSON.stringify(farm)));
  assert.deepEqual(copy.toJSON(), JSON.parse(JSON.stringify(farm.toJSON())));
  assert.ok(copy.has("field4"));

  for (const junk of [null, 3, {}, { version: SAVE_VERSION, size: 99 }, { version: SAVE_VERSION, size: 3, tiles: [1, 2] }]) {
    const s = sanitize(junk, seeded(2));
    assert.equal(s.size, START_SIZE);
    assert.equal(s.tiles.length, 9);
  }
  const odd = sanitize({ ...farm.toJSON(), unlocked: ["repeat", "nonsense"], resources: { hay: -5, wood: "x" }, robot: { x: 99 } });
  assert.deepEqual(odd.unlocked, ["repeat"]);
  assert.equal(odd.resources.hay, 0);
  assert.equal(odd.resources.wood, 0);
  assert.equal(odd.robot.x, 0);
});

test("a save with a broken field or another version keeps everything else", () => {
  const farm = makeFarm({ unlocked: ["repeat"], resources: { hay: 20 } });
  assert.ok(farm.buy("field4"));
  const save = JSON.parse(JSON.stringify(farm));
  const hay = save.resources.hay;
  for (const damage of [{ tiles: null }, { tiles: [1, 2] }, { size: 99, tiles: null }, { version: SAVE_VERSION + 1 }, { version: undefined }]) {
    const s = sanitize({ ...save, ...damage, tasksDone: ["buyRepeat"] }, seeded(2));
    assert.deepEqual(s.unlocked, ["repeat", "field4"]);
    assert.equal(s.resources.hay, hay);
    assert.deepEqual(s.tasksDone, ["buyRepeat"]);
    assert.equal(s.size, 4);
    assert.equal(s.tiles.length, 16);
  }
});

test("stopping mid-action cancels it: nothing happens", async () => {
  const { Runner } = await import("../src/game/runner.js");
  const { compile } = await import("../src/game/compiler.js");
  const farm = makeFarm();
  const runner = new Runner(farm);
  runner.start(compile(B.program([B.move("right")])));
  runner.update(0.05);
  assert.ok(farm.action);
  runner.stop();
  assert.equal(farm.action, null);
  assert.deepEqual([farm.robot.x, farm.robot.y], [0, 0]);
});

test("the result doesn't depend on the frame rate", () => {
  const json = B.program([B.forever(B.harvest(), B.move("right"))]);
  const a = makeFarm();
  const b = makeFarm();
  run(a, json, 20, 1 / 60);
  run(b, json, 20, 1 / 7);
  assert.ok(Math.abs(a.resources.hay - b.resources.hay) <= 1, `${a.resources.hay} vs ${b.resources.hay}`);
});

test("the fastest tempo allowed is the best one bought; wheels don't count", () => {
  assert.equal(makeFarm().maxTempo(), 1);
  assert.equal(makeFarm({ unlocked: ["repeat", "speed1", "speed2"] }).maxTempo(), 1);
  assert.equal(makeFarm({ unlocked: ["speed1", "tempo2"] }).maxTempo(), 2);
  assert.equal(makeFarm({ unlocked: ["tempo2", "tempo4", "tempo8"] }).maxTempo(), 8);
});
