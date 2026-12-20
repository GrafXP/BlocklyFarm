// Was das Spiel sich merkt, in localStorage unter „pips-garten:<name>“: der
// Spielstand, das Programm und kleine Einstellungen. localStorage kann fehlen,
// voll oder gesperrt sein (privates Fenster); dann merkt sich das Spiel nichts.

const PREFIX = "pips-garten:";

export function loadLocal(name, fallback = null, storage = globalThis.localStorage) {
  try {
    const text = storage?.getItem(PREFIX + name);
    return text == null ? fallback : JSON.parse(text);
  } catch {
    return fallback;
  }
}

export function saveLocal(name, value, storage = globalThis.localStorage) {
  try {
    if (!storage) return false;
    storage.setItem(PREFIX + name, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeLocal(name, storage = globalThis.localStorage) {
  try {
    storage?.removeItem(PREFIX + name);
    return true;
  } catch {
    return false;
  }
}

// Ob es schon einen Spielstand gibt.
export const hasSave = () => loadLocal("farm") !== null;

// Alles vergessen, für ein neues Spiel.
export function forgetAll() {
  for (const name of ["farm", "program"]) removeLocal(name);
}
