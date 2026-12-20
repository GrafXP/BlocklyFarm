import { TASKS } from "../game/content.js";
import { forgetAll, hasSave, loadLocal } from "../storage.js";
import { unlock as unlockAudio } from "./sound.js";

// Das Titelbild: Pip, ein großer Knopf zum Spielen, und „Neu anfangen“ für das
// nächste Kind (mit Nachfrage).

export function home(root, { onPlay }) {
  const saved = hasSave();
  const done = loadLocal("farm")?.tasksDone?.length ?? 0;
  root.innerHTML = `
    <div class="home">
      <div class="cloud c1"></div><div class="cloud c2"></div>
      <div class="home-card">
        <img class="home-pip" src="${import.meta.env.BASE_URL}icon.svg" alt="" width="160" height="160" />
        <h1>Pips Garten</h1>
        <p class="home-sub">Programmiere den kleinen Garten-Roboter Pip.<br />Er erntet, pflanzt und gießt – genau so, wie du es ihm sagst!</p>
        <button class="big-button" data-act="play">${saved ? "▶ Weiterspielen" : "▶ Spielen"}</button>
        ${saved ? `<p class="home-progress">⭐ ${done} von ${TASKS.length} Aufgaben geschafft</p>` : ""}
        ${saved ? `<button class="text-button" data-act="reset">Neu anfangen …</button>` : ""}
      </div>
      <div class="home-ground"></div>
      <div class="modal-layer" hidden></div>
    </div>`;

  const layer = root.querySelector(".modal-layer");
  const onClick = (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (!act) return;
    unlockAudio();
    if (act === "play") onPlay();
    if (act === "reset") {
      layer.hidden = false;
      layer.innerHTML = `<div class="modal-backdrop" data-act="cancel"></div>
        <div class="modal modal-confirm" role="dialog">
          <h2>Wirklich neu anfangen?</h2>
          <p>Dein ganzer Garten, alle Erfindungen und dein Programm sind dann weg.</p>
          <div class="confirm-buttons">
            <button class="big-button secondary" data-act="cancel">Nein, behalten</button>
            <button class="big-button danger" data-act="really">Ja, neu anfangen</button>
          </div>
        </div>`;
    }
    if (act === "cancel") {
      layer.hidden = true;
      layer.innerHTML = "";
    }
    if (act === "really") {
      forgetAll();
      onPlay();
    }
  };
  root.addEventListener("click", onClick);
  return () => root.removeEventListener("click", onClick);
}
