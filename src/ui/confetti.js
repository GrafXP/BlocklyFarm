// Konfetti für geschaffte Aufgaben und das große Fest: bunte Schnipsel, die von
// oben herabfallen. Nur CSS-Animationen; jeder Schnipsel entfernt sich selbst.

const COLOURS = ["#ec7426", "#2f9e50", "#2f78dc", "#e8323f", "#ffd34d", "#8a52d6", "#0e9c9c"];

export function confetti(root, count = 80) {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const layer = document.createElement("div");
  layer.className = "confetti";
  for (let i = 0; i < count; i++) {
    const p = document.createElement("i");
    p.style.left = `${Math.random() * 100}%`;
    p.style.background = COLOURS[i % COLOURS.length];
    p.style.animationDelay = `${Math.random() * 0.6}s`;
    p.style.animationDuration = `${1.8 + Math.random() * 1.4}s`;
    p.style.setProperty("--drift", `${(Math.random() - 0.5) * 160}px`);
    p.style.setProperty("--spin", `${(Math.random() - 0.5) * 1440}deg`);
    layer.appendChild(p);
  }
  root.appendChild(layer);
  setTimeout(() => layer.remove(), 4000);
}
