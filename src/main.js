import "./style/base.css";
import "./style/game.css";
import { home } from "./ui/home.js";

// Zwei Bildschirme: das Titelbild und das Spiel. Das Spiel (mit Blockly und
// Three.js) wird erst geladen, wenn es gebraucht wird, damit das Titelbild
// sofort da ist.

const view = document.getElementById("view");
let cleanup = null;

function show(page) {
  try {
    cleanup?.();
  } catch (e) {
    console.error(e);
  }
  cleanup = null;
  view.innerHTML = "";
  cleanup = page(view);
}

function showHome() {
  show((el) => home(el, { onPlay: showGame }));
}

function showGame() {
  view.innerHTML = `<div class="loading">🌱 Pip wacht auf …</div>`;
  import("./ui/game.js").then(({ game }) => show((el) => game(el, { onHome: showHome })));
}

// Die Seite zoomt auf dem iPad nie: Safari beachtet user-scalable=no nicht,
// darum werden seine Pinch-Gesten hier abgelehnt. Blockly und das Feld zoomen
// über Pointer-Ereignisse selbst; das bleibt davon unberührt.
for (const type of ["gesturestart", "gesturechange", "gestureend"]) document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
document.addEventListener(
  "touchmove",
  (e) => {
    if (e.touches.length > 1 && e.cancelable) e.preventDefault();
  },
  { passive: false },
);

showHome();
