// Alles, was es im Spiel gibt: Vorräte, Pflanzen, Erfindungen der Werkstatt und
// die Aufgaben. Reine Daten (und kleine Prüf-Funktionen), damit node sie testen
// kann (test/content.test.js) und scripts/balance.js damit rechnen kann.

export const START_SIZE = 3;
export const MAX_SIZE = 8;

// Die Vorräte, in der Reihenfolge der Leiste oben.
export const RESOURCES = [
  { id: "hay", emoji: "🌾", name: "Heu" },
  { id: "wood", emoji: "🪵", name: "Holz" },
  { id: "carrot", emoji: "🥕", name: "Karotten" },
  { id: "strawberry", emoji: "🍓", name: "Erdbeeren" },
  { id: "mushroom", emoji: "🍄", name: "Pilze" },
];
export const RESOURCE = Object.fromEntries(RESOURCES.map((r) => [r.id, r]));

// Pflanzen. `grow`: Sekunden bis reif (bei Tempo 1×, trockener Boden).
// `soil`: braucht umgegrabene Erde. `needsWater`: wächst nur auf nassem Boden.
// `needsTree`: wächst nur direkt neben einem Baum. Nasser Boden lässt alles
// doppelt so schnell wachsen (Erdbeeren wachsen dort überhaupt erst).
export const CROPS = {
  grass: { emoji: "🌾", name: "Gras", grow: 3, yields: { hay: 1 }, cost: {} },
  tree: { emoji: "🌳", name: "Baum", grow: 9, yields: { wood: 3 }, cost: {} },
  carrot: { emoji: "🥕", name: "Karotte", plural: "Karotten", grow: 7, yields: { carrot: 3 }, cost: {}, soil: true },
  strawberry: { emoji: "🍓", name: "Erdbeere", plural: "Erdbeeren", grow: 8, yields: { strawberry: 4 }, cost: {}, soil: true, needsWater: true },
  mushroom: { emoji: "🍄", name: "Pilz", grow: 10, yields: { mushroom: 4 }, cost: {}, needsTree: true },
};
export const CROP_ORDER = ["grass", "tree", "carrot", "strawberry", "mushroom"];

// Die Erfindungen der Werkstatt, in der Reihenfolge, in der man sie meistens
// kauft. `requires`: was man vorher haben muss, damit sie überhaupt erscheint.
// `blocks`: welche Blöcke dazukommen (src/blockly/toolbox.js). `crops`: welche
// Pflanzen man nun pflanzen kann. `field`: neue Feldgröße. `speed`: Stufe der
// Räder (nur Pip wird schneller). `tempo`: so schnell darf die ganze Zeit laufen,
// Pip und Pflanzen; jede Stufe braucht die passenden Räder. `hat`: nur zum
// Anschauen. `final`: das große Ziel.
export const UNLOCKS = [
  {
    id: "repeat",
    emoji: "🔁",
    name: "Wiederholen",
    text: "Der Block „wiederhole 3 mal“ macht Dinge mehrmals hintereinander.",
    cost: { hay: 5 },
    requires: [],
    blocks: ["controls_repeat_ext"],
  },
  {
    id: "field4",
    emoji: "🟩",
    name: "Größeres Feld",
    text: "Dein Feld wächst auf 4 × 4 Felder. Mehr Platz für Pflanzen!",
    cost: { hay: 15 },
    requires: ["repeat"],
    field: 4,
  },
  {
    id: "trees",
    emoji: "🌳",
    name: "Bäume",
    text: "Pip kann jetzt pflanzen. Bäume wachsen langsam, geben aber Holz.",
    cost: { hay: 25 },
    requires: ["repeat"],
    blocks: ["farm_plant"],
    crops: ["grass", "tree"],
  },
  {
    id: "hat",
    emoji: "👒",
    name: "Strohhut",
    text: "Ein schicker Hut für Pip. Er macht nichts, sieht aber toll aus!",
    cost: { hay: 40, wood: 6 },
    requires: ["trees"],
    hat: true,
  },
  {
    id: "forever",
    emoji: "♾️",
    name: "Für immer",
    text: "Der Block „wiederhole für immer“ hört nie auf. Pip arbeitet, bis du Stopp drückst.",
    cost: { hay: 40, wood: 10 },
    requires: ["trees"],
    blocks: ["farm_forever"],
  },
  {
    id: "speed1",
    emoji: "⚡",
    name: "Turbo-Räder",
    text: "Pip fährt und arbeitet schneller.",
    cost: { hay: 70, wood: 25 },
    requires: ["forever"],
    speed: 1,
  },
  {
    id: "ifs",
    emoji: "❓",
    name: "Wenn … dann",
    text: "Pip kann nachdenken: „wenn ist reif? dann ernte“.",
    cost: { hay: 90, wood: 40 },
    requires: ["forever"],
    blocks: ["controls_if", "farm_can_harvest"],
  },
  {
    id: "tempo2",
    emoji: "🐇",
    name: "Hasen-Tempo",
    text: "Alles geht doppelt so schnell, Pip und die Pflanzen! Das Tempo stellst du neben ▶ Los! ein.",
    cost: { hay: 120, wood: 50 },
    requires: ["speed1"],
    tempo: 2,
  },
  {
    id: "field5",
    emoji: "🟩",
    name: "Noch größeres Feld",
    text: "Dein Feld wächst auf 5 × 5 Felder.",
    cost: { hay: 150, wood: 80 },
    requires: ["field4", "ifs"],
    field: 5,
  },
  {
    id: "carrots",
    emoji: "🥕",
    name: "Karotten",
    text: "Pip kann den Boden umgraben. Auf Erde wachsen Karotten.",
    cost: { hay: 150, wood: 100 },
    requires: ["ifs"],
    blocks: ["farm_till"],
    crops: ["carrot"],
  },
  {
    id: "sensors",
    emoji: "🔍",
    name: "Gute Augen",
    text: "Pip sieht, was wächst und wie der Boden ist. Dazu: „sonst“, „nicht“, „und“, „oder“ und „wiederhole solange“.",
    cost: { wood: 120, carrot: 60 },
    requires: ["carrots"],
    blocks: ["farm_plant_is", "farm_ground_is", "controls_if_else", "logic_negate", "logic_operation", "controls_whileUntil"],
  },
  {
    id: "water",
    emoji: "💧",
    name: "Gießkanne",
    text: "Pip kann gießen. Auf nassem Boden wächst alles doppelt so schnell.",
    cost: { wood: 180, carrot: 120 },
    requires: ["sensors"],
    blocks: ["farm_water", "farm_is_dry"],
  },
  {
    id: "strawberries",
    emoji: "🍓",
    name: "Erdbeeren",
    text: "Erdbeeren wachsen auf Erde – aber nur, wenn sie nass ist.",
    cost: { wood: 200, carrot: 200 },
    requires: ["water"],
    crops: ["strawberry"],
  },
  {
    id: "speed2",
    emoji: "⚡",
    name: "Super-Räder",
    text: "Pip wird noch schneller.",
    cost: { hay: 250, wood: 300, carrot: 150 },
    requires: ["speed1", "carrots"],
    speed: 2,
  },
  {
    id: "tempo4",
    emoji: "🐎",
    name: "Pferde-Tempo",
    text: "Im Galopp: Alles geht viermal so schnell.",
    cost: { hay: 400, wood: 350, carrot: 250 },
    requires: ["tempo2", "speed2"],
    tempo: 4,
  },
  {
    id: "field6",
    emoji: "🟩",
    name: "Riesenfeld",
    text: "Dein Feld wächst auf 6 × 6 Felder.",
    cost: { carrot: 300, strawberry: 80 },
    requires: ["field5", "strawberries"],
    field: 6,
  },
  {
    id: "coords",
    emoji: "📍",
    name: "Kompass",
    text: "Pip kennt seine Spalte und Reihe. Dazu: Zahlen vergleichen und rechnen.",
    cost: { wood: 300, strawberry: 120 },
    requires: ["strawberries"],
    blocks: ["farm_col", "farm_row", "farm_size", "logic_compare", "math_arithmetic", "math_modulo", "math_random_int"],
  },
  {
    id: "mushrooms",
    emoji: "🍄",
    name: "Pilze",
    text: "Pilze wachsen überall – aber nur direkt neben einem Baum.",
    cost: { wood: 400, strawberry: 200 },
    requires: ["coords"],
    crops: ["mushroom"],
  },
  {
    id: "memory",
    emoji: "🧠",
    name: "Gedächtnis",
    text: "Variablen: Pip merkt sich Zahlen. Und Pip weiß, wie viel im Vorrat ist.",
    cost: { carrot: 400, mushroom: 60 },
    requires: ["mushrooms"],
    blocks: ["variables", "farm_stock"],
  },
  {
    id: "myblocks",
    emoji: "🧩",
    name: "Eigene Blöcke",
    text: "Baue dir eigene Blöcke aus anderen Blöcken – und benutze sie, so oft du willst.",
    cost: { strawberry: 400, mushroom: 120 },
    requires: ["memory"],
    blocks: ["procedures"],
  },
  {
    id: "speed3",
    emoji: "🚀",
    name: "Raketen-Räder",
    text: "Pip saust über das Feld!",
    cost: { wood: 800, strawberry: 400, mushroom: 150 },
    requires: ["speed2", "mushrooms"],
    speed: 3,
  },
  {
    id: "tempo8",
    emoji: "🐆",
    name: "Geparden-Tempo",
    text: "Schneller geht es nicht: Alles läuft achtmal so schnell!",
    cost: { hay: 500, wood: 800, carrot: 500, strawberry: 400, mushroom: 150 },
    requires: ["tempo4", "speed3"],
    tempo: 8,
  },
  {
    id: "field8",
    emoji: "🟩",
    name: "Gigantisches Feld",
    text: "Dein Feld wächst auf 8 × 8 Felder.",
    cost: { carrot: 1000, mushroom: 250 },
    requires: ["field6", "mushrooms"],
    field: 8,
  },
  {
    id: "festival",
    emoji: "🏆",
    name: "Großes Erntefest",
    text: "Das große Ziel: Ein Fest für das ganze Dorf mit allem, was Pip geerntet hat!",
    cost: { hay: 800, wood: 3000, carrot: 3000, strawberry: 2500, mushroom: 1500 },
    requires: ["myblocks", "field8"],
    final: true,
  },
];
export const UNLOCK = Object.fromEntries(UNLOCKS.map((u) => [u.id, u]));

// Die Blöcke, die man von Anfang an hat.
export const START_BLOCKS = ["farm_move", "farm_harvest", "farm_say"];

// Die Aufgaben, eine nach der anderen. `check(g)` bekommt
//   { stats, run, unlocked: Set, resources, size }
// `stats`: alles bisher (harvested/planted nach Art, runs); `run`: der jetzige
// oder letzte Durchlauf (harvested, planted, total, used: Set der Blocktypen).
export const TASKS = [
  {
    id: "start",
    title: "Drücke ▶ Los!",
    text: "Pip wartet auf dein Programm. Drücke unten auf ▶ Los! und schau zu, wie Pip das Gras erntet.",
    hint: "Der grüne Knopf unter dem Feld startet dein Programm.",
    check: (g) => (g.stats.harvested.hay ?? 0) >= 1,
    reward: { hay: 2 },
  },
  {
    id: "three",
    title: "Ernte 3 Gras auf einmal",
    text: "Ziehe „fahre ➡ rechts“ aus 🤖 Pip unter „ernte“. Dann noch ein „ernte“ … Schaffst du 3 Gras in einem Durchlauf?",
    hint: "ernte → fahre ➡ rechts → ernte → fahre ➡ rechts → ernte",
    check: (g) => (g.run.harvested.hay ?? 0) >= 3,
    reward: { hay: 3 },
  },
  {
    id: "buyRepeat",
    title: "Kaufe 🔁 Wiederholen",
    text: "Öffne die 🔨 Werkstatt oben rechts und kaufe „Wiederholen“. Du brauchst 5 🌾.",
    hint: "Hast du noch nicht genug Heu? Drücke noch ein paar Mal ▶ Los!",
    check: (g) => g.unlocked.has("repeat"),
    reward: { hay: 2 },
  },
  {
    id: "useRepeat",
    title: "Eine Reihe mit „wiederhole“",
    text: "Lege „ernte“ und „fahre ➡ rechts“ in einen „wiederhole 3 mal“-Block. So erntet Pip eine ganze Reihe mit nur 3 Blöcken!",
    hint: "wiederhole 3 mal: [ ernte, fahre ➡ rechts ]",
    check: (g) => g.run.used.has("controls_repeat_ext") && (g.run.harvested.hay ?? 0) >= 3,
    reward: { hay: 5 },
  },
  {
    id: "wholeField",
    title: "Das ganze Feld ernten",
    text: "Ernte 9 Gras in einem Durchlauf. Tipp: Ein „wiederhole“ darf in einem anderen „wiederhole“ stecken!",
    hint: "wiederhole 3 mal: [ wiederhole 3 mal: [ ernte, fahre ➡ rechts ], fahre ⬆ hoch ]",
    check: (g) => (g.run.harvested.hay ?? 0) >= 9,
    reward: { hay: 10 },
  },
  {
    id: "buyField",
    title: "Mehr Platz!",
    text: "Kaufe in der Werkstatt das größere Feld. Passe dann dein Programm an: Jetzt ist jede Reihe 4 Felder lang.",
    hint: "Aus „wiederhole 3 mal“ wird „wiederhole 4 mal“.",
    check: (g) => g.unlocked.has("field4"),
    reward: { hay: 5 },
  },
  {
    id: "plantTree",
    title: "Pflanze einen Baum",
    text: "Kaufe 🌳 Bäume in der Werkstatt. Dann gibt es den Block „pflanze 🌳 Baum“. Bäume kosten nichts.",
    hint: "Ein Baum darf auch auf Gras gepflanzt werden – das Gras verschwindet dann.",
    check: (g) => (g.stats.planted.tree ?? 0) >= 1,
    reward: { hay: 5 },
  },
  {
    id: "wood",
    title: "Sammle 10 Holz",
    text: "Bäume brauchen eine Weile. Wenn ein Baum groß ist, kann Pip ihn ernten und bekommt 3 🪵.",
    hint: "Ernte das Gras, pflanze Bäume, und ernte sie, wenn sie groß sind.",
    check: (g) => (g.stats.harvested.wood ?? 0) >= 10,
    reward: { wood: 4 },
  },
  {
    id: "forever",
    title: "Pip arbeitet für immer",
    text: "Kaufe ♾️ „Für immer“. Lass Pip in einem Durchlauf 30 Dinge ernten.",
    hint: "wiederhole für immer: [ ernte, fahre ➡ rechts … ]",
    check: (g) => g.run.used.has("farm_forever") && g.run.total >= 30,
    reward: { hay: 20, wood: 5 },
  },
  {
    id: "useIf",
    title: "Nur Reifes ernten",
    text: "Kaufe ❓ „Wenn … dann“. Mit „wenn ist reif? dann ernte“ verschwendet Pip keine Zeit mit kleinen Pflanzen.",
    hint: "Lege „ist reif?“ in die Lücke vom „wenn“-Block und „ernte“ hinein.",
    check: (g) => g.run.used.has("controls_if") && g.run.used.has("farm_can_harvest") && g.run.total >= 5,
    reward: { wood: 15 },
  },
  {
    id: "carrots",
    title: "Karotten pflanzen",
    text: "Kaufe 🥕 Karotten. Karotten brauchen Erde: zuerst „grabe um“, dann „pflanze 🥕 Karotte“.",
    hint: "Umgraben musst du nur einmal. Die Erde bleibt Erde.",
    check: (g) => (g.stats.planted.carrot ?? 0) >= 1,
    reward: { hay: 20, wood: 10 },
  },
  {
    id: "carrots30",
    title: "Sammle 30 Karotten",
    text: "Pflanze Karotten, warte bis sie reif sind, ernte sie – und pflanze gleich neue.",
    hint: "wenn ist reif? dann [ ernte, pflanze 🥕 Karotte ]",
    check: (g) => (g.stats.harvested.carrot ?? 0) >= 30,
    reward: { carrot: 10 },
  },
  {
    id: "eyes",
    title: "Pip schaut genau hin",
    text: "Kaufe 🔍 Gute Augen. Pflanze nur dort, wo nichts wächst. Lass Pip in einem Durchlauf 5 Pflanzen pflanzen.",
    hint: "wenn hier wächst nichts? dann pflanze 🥕 Karotte",
    check: (g) => g.run.used.has("farm_plant_is") && g.run.plantedTotal >= 5,
    reward: { carrot: 20 },
  },
  {
    id: "strawberry",
    title: "Erdbeeren brauchen Wasser",
    text: "Kaufe 💧 Gießkanne und 🍓 Erdbeeren. Erdbeeren wachsen nur auf nasser Erde – also gieße sie!",
    hint: "wenn ist trocken? dann gieße",
    check: (g) => (g.stats.harvested.strawberry ?? 0) >= 1,
    reward: { carrot: 30 },
  },
  {
    id: "strawberry50",
    title: "Sammle 50 Erdbeeren",
    text: "Ein ganzes Feld voller Erdbeeren! Vergiss das Gießen nicht.",
    hint: "Gieße jedes Feld, wenn es trocken ist, und ernte, wenn es reif ist.",
    check: (g) => (g.stats.harvested.strawberry ?? 0) >= 50,
    reward: { strawberry: 15 },
  },
  {
    id: "compass",
    title: "Wo bin ich?",
    text: "Kaufe 📍 Kompass. Lass Pip sagen, in welcher Spalte er gerade steht: „sage Spalte“.",
    hint: "Ziehe „Spalte“ aus 👀 Fühlen in die Lücke vom „sage“-Block.",
    check: (g) => g.run.used.has("farm_say") && (g.run.used.has("farm_col") || g.run.used.has("farm_row")),
    reward: { wood: 50 },
  },
  {
    id: "mushroom",
    title: "Pilze im Schatten",
    text: "Kaufe 🍄 Pilze. Pilze wachsen nur direkt neben einem Baum. Pflanze Bäume und Pilze abwechselnd – wie ein Schachbrett!",
    hint: "Schachbrett: wenn Rest von (Spalte + Reihe) ÷ 2 = 0 dann Baum, sonst Pilz.",
    check: (g) => (g.stats.harvested.mushroom ?? 0) >= 1,
    reward: { strawberry: 30 },
  },
  {
    id: "mushroom40",
    title: "Sammle 40 Pilze",
    text: "Ein Pilzwald! Achte darauf, dass jeder Pilz einen Baum als Nachbarn hat.",
    hint: "Wenn du einen Baum erntest, wachsen die Pilze daneben nicht mehr. Pflanze gleich einen neuen Baum.",
    check: (g) => (g.stats.harvested.mushroom ?? 0) >= 40,
    reward: { mushroom: 10 },
  },
  {
    id: "variable",
    title: "Pip zählt",
    text: "Kaufe 🧠 Gedächtnis. Erstelle eine Variable, zähle damit, wie oft Pip erntet, und lass Pip die Zahl sagen.",
    hint: "setze Ernte auf 0 … erhöhe Ernte um 1 … sage Ernte",
    check: (g) => g.run.used.has("math_change") && g.run.used.has("farm_say") && g.run.used.has("variables_get"),
    reward: { carrot: 50 },
  },
  {
    id: "myblock",
    title: "Ein eigener Block",
    text: "Kaufe 🧩 Eigene Blöcke. Baue einen Block, zum Beispiel „Reihe ernten“, und benutze ihn in deinem Programm.",
    hint: "Gib deinem Block einen Namen und lege Blöcke hinein. Dann findest du ihn in 🧩 Meine Blöcke.",
    check: (g) => g.run.used.has("procedures_callnoreturn") && g.run.total >= 1,
    reward: { strawberry: 50 },
  },
  {
    id: "festival",
    title: "Das große Erntefest",
    text: "Sammle von allem ganz viel und kaufe 🏆 das Große Erntefest!",
    hint: "Ein großes Feld, schnelle Räder und ein kluges Programm helfen.",
    check: (g) => g.unlocked.has("festival"),
    reward: {},
  },
];

// Die Felder einer Kosten- oder Ertragsliste, als „2 🌾 1 🪵“.
export const amountText = (amounts) =>
  Object.entries(amounts)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => `${n} ${RESOURCE[id].emoji}`)
    .join(" ");
