import { CROPS, CROP_ORDER, RESOURCES } from "../game/content.js";

// Die eigenen Blöcke des Spiels als Blockly-JSON, auf Deutsch. Die Werte in den
// Auswahllisten (up, carrot …) sind feste Kennungen, die der Compiler liest
// (src/game/compiler.js); nur ihre Beschriftung ist für die Kinder.
//
// Welche Pflanzen die Listen anbieten, hängt davon ab, was schon gekauft ist:
// setCropSource() sagt es ihnen (src/ui/game.js).

let cropSource = () => CROP_ORDER;
export function setCropSource(fn) {
  cropSource = fn;
}

const cropLabel = (id) => `${CROPS[id].emoji} ${CROPS[id].name}`;

// Die schon gekauften Pflanzen. Gekauftes bleibt gekauft (und „Neu anfangen“
// löscht auch das Programm), also kann ein gespeichertes Programm sie immer laden.
function plantOptions() {
  const have = cropSource();
  return (have.length ? have : ["grass"]).map((c) => [cropLabel(c), c]);
}

function growsOptions() {
  const have = cropSource();
  return [["nichts", "nothing"], ...["grass", ...have.filter((c) => c !== "grass")].map((c) => [cropLabel(c), c])];
}

export const DIRECTIONS = [
  ["⬆ hoch", "up"],
  ["➡ rechts", "right"],
  ["⬇ runter", "down"],
  ["⬅ links", "left"],
];

export const BLOCKS = [
  {
    type: "farm_start",
    message0: "wenn ▶ Los gedrückt",
    nextStatement: null,
    style: "start_blocks",
    tooltip: "Hier beginnt Pips Programm. Alles darunter macht Pip, wenn du ▶ Los! drückst.",
  },
  {
    type: "farm_move",
    message0: "fahre %1",
    args0: [{ type: "field_dropdown", name: "DIR", options: DIRECTIONS }],
    previousStatement: null,
    nextStatement: null,
    style: "pip_blocks",
    tooltip: "Pip fährt ein Feld weiter. Am Rand kommt Pip auf der anderen Seite wieder heraus.",
  },
  {
    type: "farm_harvest",
    message0: "ernte 🧺",
    previousStatement: null,
    nextStatement: null,
    style: "pip_blocks",
    tooltip: "Pip erntet, was hier wächst – wenn es reif ist.",
  },
  {
    type: "farm_plant",
    message0: "pflanze %1",
    args0: [{ type: "field_dropdown", name: "CROP", options: plantOptions }],
    previousStatement: null,
    nextStatement: null,
    style: "pip_blocks",
    tooltip: "Pip pflanzt hier etwas. Gras darf überwachsen werden.",
  },
  {
    type: "farm_till",
    message0: "grabe um ⛏️",
    previousStatement: null,
    nextStatement: null,
    style: "pip_blocks",
    tooltip: "Aus Wiese wird Erde. Auf Erde wachsen Karotten und Erdbeeren.",
  },
  {
    type: "farm_water",
    message0: "gieße 💧",
    previousStatement: null,
    nextStatement: null,
    style: "pip_blocks",
    tooltip: "Der Boden wird nass. Auf nassem Boden wächst alles doppelt so schnell.",
  },
  {
    type: "farm_say",
    message0: "sage %1",
    args0: [{ type: "input_value", name: "TEXT" }],
    previousStatement: null,
    nextStatement: null,
    style: "pip_blocks",
    tooltip: "Pip sagt etwas in einer Sprechblase. Auch Zahlen!",
  },
  {
    type: "farm_forever",
    message0: "wiederhole für immer",
    message1: "%1",
    args1: [{ type: "input_statement", name: "DO" }],
    previousStatement: null,
    style: "loop_blocks",
    tooltip: "Macht die Blöcke darin immer wieder, bis du Stopp drückst.",
  },
  {
    type: "farm_can_harvest",
    message0: "ist reif?",
    output: "Boolean",
    style: "sense_blocks",
    tooltip: "Wahr, wenn die Pflanze hier reif ist.",
  },
  {
    type: "farm_plant_is",
    message0: "hier wächst %1 ?",
    args0: [{ type: "field_dropdown", name: "CROP", options: growsOptions }],
    output: "Boolean",
    style: "sense_blocks",
    tooltip: "Wahr, wenn hier genau das wächst.",
  },
  {
    type: "farm_ground_is",
    message0: "Boden ist %1 ?",
    args0: [
      {
        type: "field_dropdown",
        name: "GROUND",
        options: [
          ["🟩 Wiese", "grass"],
          ["🟫 Erde", "soil"],
        ],
      },
    ],
    output: "Boolean",
    style: "sense_blocks",
    tooltip: "Wahr, wenn der Boden hier Wiese oder Erde ist.",
  },
  {
    type: "farm_is_dry",
    message0: "ist trocken?",
    output: "Boolean",
    style: "sense_blocks",
    tooltip: "Wahr, wenn der Boden hier nicht nass ist.",
  },
  {
    type: "farm_col",
    message0: "Spalte",
    output: "Number",
    style: "sense_blocks",
    tooltip: "In welcher Spalte Pip steht: 1 ganz links.",
  },
  {
    type: "farm_row",
    message0: "Reihe",
    output: "Number",
    style: "sense_blocks",
    tooltip: "In welcher Reihe Pip steht: 1 ganz vorne.",
  },
  {
    type: "farm_size",
    message0: "Feldgröße",
    output: "Number",
    style: "sense_blocks",
    tooltip: "Wie viele Felder eine Reihe hat.",
  },
  {
    type: "farm_stock",
    message0: "Vorrat %1",
    args0: [{ type: "field_dropdown", name: "RES", options: RESOURCES.map((r) => [`${r.emoji} ${r.name}`, r.id]) }],
    output: "Number",
    style: "sense_blocks",
    tooltip: "Wie viel davon im Vorrat ist.",
  },
];

// Blocklys eigene Wörter, wo das Spiel sie anders sagt.
export const MESSAGES = {
  CONTROLS_REPEAT_TITLE: "wiederhole %1 mal",
  CONTROLS_REPEAT_INPUT_DO: "",
  CONTROLS_WHILEUNTIL_INPUT_DO: "",
  CONTROLS_IF_MSG_IF: "wenn",
  CONTROLS_IF_MSG_THEN: "dann",
  CONTROLS_IF_MSG_ELSE: "sonst",
  CONTROLS_IF_MSG_ELSEIF: "sonst wenn",
  MATH_RANDOM_INT_TITLE: "Zufallszahl von %1 bis %2",
  PROCEDURES_DEFNORETURN_TITLE: "🧩 Block",
  PROCEDURES_DEFNORETURN_PROCEDURE: "mein Block",
  PROCEDURES_DEFNORETURN_COMMENT: "",
  PROCEDURES_DEFNORETURN_TOOLTIP: "Dein eigener Block: Die Blöcke darin laufen überall, wo du ihn benutzt.",
  PROCEDURES_CALLNORETURN_TOOLTIP: "Macht alles, was in deinem Block „%1“ steht.",
  PROCEDURES_MUTATORCONTAINER_TITLE: "Eingaben",
  PROCEDURES_MUTATORARG_TITLE: "Name:",
  NEW_VARIABLE: "Neue Variable …",
  NEW_VARIABLE_TITLE: "Wie soll die Variable heißen?",
};
