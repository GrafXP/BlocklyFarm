import * as Blockly from "blockly/core";
import "blockly/blocks";
import * as De from "blockly/msg/de";
import { BLOCKS, MESSAGES } from "./blocks.js";

// Blockly für Pips Garten: deutsche Wörter, Zelos-Blöcke (groß und rund, gut
// für Finger auf dem iPad), ein eigenes Farbschema und Blocklys Bilder und
// Töne aus dieser App (vite.config.js), nie von static.blockly.com.

export const MEDIA = `${import.meta.env.BASE_URL}blockly-media/`;

const FONT = 'ui-rounded, "SF Pro Rounded", "Nunito", "Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif';

// Farben der Blockfamilien. Weiße Schrift auf allen.
export const COLOURS = {
  start: "#2f9e50",
  pip: "#ec7426",
  sense: "#0e9c9c",
  loop: "#8a52d6",
  logic: "#2f78dc",
  math: "#dd5145",
  memory: "#c04c97",
  mine: "#8a6446",
  text: "#f3a35f",
};

let ready = false;
function setUp() {
  if (ready) return;
  ready = true;
  Blockly.setLocale(De);
  Object.assign(Blockly.Msg, MESSAGES);
  Blockly.common.defineBlocksWithJsonArray(BLOCKS);
}

let theme = null;
function gardenTheme() {
  if (theme) return theme;
  const style = (c) => ({ colourPrimary: c });
  theme = Blockly.Theme.defineTheme("garden", {
    base: Blockly.Themes.Classic,
    blockStyles: {
      start_blocks: style(COLOURS.start),
      pip_blocks: style(COLOURS.pip),
      sense_blocks: style(COLOURS.sense),
      loop_blocks: style(COLOURS.loop),
      logic_blocks: style(COLOURS.logic),
      math_blocks: style(COLOURS.math),
      text_blocks: style(COLOURS.text),
      variable_blocks: style(COLOURS.memory),
      variable_dynamic_blocks: style(COLOURS.memory),
      procedure_blocks: style(COLOURS.mine),
    },
    categoryStyles: {
      pip_category: { colour: COLOURS.pip },
      sense_category: { colour: COLOURS.sense },
      loop_category: { colour: COLOURS.loop },
      logic_category: { colour: COLOURS.logic },
      math_category: { colour: COLOURS.math },
      variable_category: { colour: COLOURS.memory },
      procedure_category: { colour: COLOURS.mine },
    },
    componentStyles: {
      workspaceBackgroundColour: "#fbf8f0",
      toolboxBackgroundColour: "#f1e9d6",
      toolboxForegroundColour: "#3a2e1f",
      flyoutBackgroundColour: "#e8dec6",
      flyoutForegroundColour: "#3a2e1f",
      flyoutOpacity: 0.96,
      scrollbarColour: "#b4a27f",
      scrollbarOpacity: 0.5,
      insertionMarkerColour: "#000000",
      insertionMarkerOpacity: 0.25,
    },
    fontStyle: { family: FONT, weight: "700", size: 13 },
    startHats: true,
  });
  return theme;
}

// „🧩 Meine Blöcke“: ein neuer eigener Block, und jeder, den das Programm schon hat.
function myBlocksFlyout(workspace) {
  // Ohne Namen bliebe das Namensfeld leer; Blocklys eigener Werkzeugkasten gibt ihn auch mit.
  const items = [{ kind: "block", type: "procedures_defnoreturn", fields: { NAME: Blockly.Msg.PROCEDURES_DEFNORETURN_PROCEDURE } }];
  const [defined] = Blockly.Procedures.allProcedures(workspace);
  for (const [name, params] of [...defined].sort(([a], [b]) => a.localeCompare(b))) {
    items.push({ kind: "block", type: "procedures_callnoreturn", extraState: { name, ...(params.length && { params }) } });
  }
  return items;
}

// Ein Blockly-Editor in `host` mit dem Programm `state` (Blocklys JSON). Füllt
// `host` und folgt seiner Größe.
export function createEditor(host, { toolbox, state, onChange }) {
  setUp();
  const workspace = Blockly.inject(host, {
    toolbox,
    renderer: "zelos",
    theme: gardenTheme(),
    media: MEDIA,
    trashcan: true,
    sounds: true,
    maxInstances: { farm_start: 1 },
    zoom: { controls: true, wheel: true, pinch: true, startScale: 1, maxScale: 1.8, minScale: 0.45, scaleSpeed: 1.15 },
    move: { scrollbars: true, drag: true, wheel: true },
    grid: { spacing: 40, length: 4, colour: "#ebe3d0", snap: false },
  });
  workspace.registerToolboxCategoryCallback("MY_BLOCKS", myBlocksFlyout);

  load(workspace, state);

  // Blöcke, die nicht am Start hängen, werden blass: sie laufen nicht.
  workspace.addChangeListener(Blockly.Events.disableOrphans);
  workspace.addChangeListener((e) => {
    if (e.isUiEvent) return;
    onChange?.();
  });

  const ro = new ResizeObserver(() => Blockly.svgResize(workspace));
  ro.observe(host);

  // Kategorien mit neuen Blöcken leuchten, bis das Kind sie öffnet – auch
  // wenn der Werkzeugkasten zwischendurch neu gebaut wird.
  const fresh = new Set();
  const showNew = () => {
    const box = workspace.getToolbox();
    for (const id of fresh) box?.getToolboxItemById(id)?.getDiv()?.classList.add("is-new");
  };
  workspace.addChangeListener((e) => {
    if (e.type !== Blockly.Events.TOOLBOX_ITEM_SELECT || !e.newItem) return;
    // Das Ereignis nennt den Namen der Kategorie, nicht ihre Kennung.
    const item = workspace
      .getToolbox()
      ?.getToolboxItems()
      .find((i) => i.getName?.() === e.newItem);
    if (item && fresh.delete(item.getId())) item.getDiv()?.classList.remove("is-new");
  });

  let highlighted = null;
  return {
    workspace,
    save: () => Blockly.serialization.workspaces.save(workspace),
    setToolbox(tb) {
      workspace.updateToolbox(tb);
      showNew();
    },
    // Hebt den Block hervor, an dem Pip gerade ist (oder keinen bei null).
    highlight(id) {
      if (id === highlighted) return;
      highlighted = id;
      workspace.highlightBlock(id && workspace.getBlockById(id) ? id : null);
    },
    undo: (redo) => workspace.undo(redo),
    tidy() {
      workspace.cleanUp();
      workspace.scrollCenter();
    },
    // Markiert eine Kategorie im Werkzeugkasten als neu, bis sie geöffnet wird.
    markNew(ids) {
      for (const id of ids) fresh.add(id);
      showNew();
    },
    dispose() {
      ro.disconnect();
      workspace.dispose();
    },
  };
}

// Lädt ein Programm; ist es kaputt oder fehlt der Startblock, kommt das Startprogramm.
function load(workspace, state) {
  Blockly.Events.disable();
  try {
    if (state) Blockly.serialization.workspaces.load(state, workspace);
  } catch (e) {
    console.warn("Programm nicht lesbar, Startprogramm stattdessen", e);
    workspace.clear();
  } finally {
    Blockly.Events.enable();
  }
  if (!workspace.getBlocksByType("farm_start", false).length) {
    Blockly.serialization.workspaces.load(starterProgram(), workspace);
  }
  for (const b of workspace.getBlocksByType("farm_start", false)) b.setDeletable(false);
}

// Das erste Programm: „wenn ▶ Los gedrückt → ernte“.
export function starterProgram() {
  return {
    blocks: {
      languageVersion: 0,
      blocks: [{ type: "farm_start", id: "start", x: 40, y: 40, deletable: false, next: { block: { type: "farm_harvest", id: "first-harvest" } } }],
    },
  };
}

export { Blockly };
