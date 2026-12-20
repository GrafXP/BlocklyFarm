// Kleine Helfer für HTML.

const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

// Mit ?dev in der Adresse gibt es Test-Haken (window.game) für die Browsertests.
export const isDev = () => typeof location !== "undefined" && new URLSearchParams(location.search).has("dev");
