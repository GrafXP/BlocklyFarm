// Was das Spiel sich merkt, in localStorage unter „pips-garten:<name>“: der
// Spielstand, das Programm und kleine Einstellungen. Der Spielstand bleibt, bis
// jemand auf dem Titelbild „Neu anfangen“ wählt (forgetAll); sonst löscht ihn nichts.

const PREFIX = "pips-garten:";

// Sind Cookies in Safari ganz gesperrt, wirft schon der Zugriff auf localStorage.
function browserStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadLocal(name, fallback = null, storage = browserStorage()) {
  try {
    const text = storage?.getItem(PREFIX + name);
    return text == null ? fallback : JSON.parse(text);
  } catch {
    return fallback;
  }
}

export function saveLocal(name, value, storage = browserStorage()) {
  try {
    if (!storage) return false;
    storage.setItem(PREFIX + name, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeLocal(name, storage = browserStorage()) {
  try {
    storage?.removeItem(PREFIX + name);
    return true;
  } catch {
    return false;
  }
}

// Ob es schon einen Spielstand gibt.
export const hasSave = () => loadLocal("farm") !== null;

// Ob der Browser überhaupt etwas speichert.
export const canSave = () => saveLocal("check", 1);

// Bittet den Browser, den Spielstand nie von selbst aufzuräumen. Das gibt es
// nur über https (oder localhost); ohne geht es auch, nur ohne Zusage.
export function keepForever() {
  try {
    globalThis.navigator?.storage?.persist?.()?.catch(() => {});
  } catch {
    // Dann eben ohne Zusage.
  }
}

// --- Wem der Spielstand gehört ----------------------------------------------
//
// Auf dem iPad bleiben alte Tabs leicht offen. Jeder hat seinen eigenen Garten
// im Speicher, und ein alter Tab würde den neueren Spielstand überschreiben.
// Darum gehört er immer dem Tab, der zuletzt zu spielen begonnen hat; nur der
// darf speichern.

const OWNER = "player";

// Übernimmt den Spielstand. Gibt eine Funktion zurück, die sagt, ob er noch
// diesem Tab gehört (auch dann, wenn der Browser gar nichts speichert).
export function claimSave(storage = browserStorage()) {
  const id = `${Date.now()}-${Math.random()}`;
  saveLocal(OWNER, id, storage);
  return () => {
    const owner = loadLocal(OWNER, null, storage);
    return owner === null || owner === id;
  };
}

// Alles vergessen, für ein neues Spiel. Ein alter Tab darf den alten Garten
// danach nicht wieder zurückschreiben.
export function forgetAll(storage = browserStorage()) {
  claimSave(storage);
  for (const name of ["farm", "program"]) removeLocal(name, storage);
}
