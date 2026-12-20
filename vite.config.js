import { defineConfig } from "vite";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Wie in BlocklyGame: Blocklys Cursor, Bilder und Töne kommen aus dieser App
// (/blockly-media/, src/blockly/workspace.js), nie von static.blockly.com, das
// ein iPad ohne Internet nicht erreicht und eine strenge CSP verbietet. Der
// Entwicklungsserver liefert sie aus node_modules; ein Build kopiert sie nach dist.
const MEDIA_URL = "/blockly-media/";
const MEDIA_DIR = fileURLToPath(new URL("./node_modules/blockly/media/", import.meta.url));
const TYPES = {
  ".cur": "image/vnd.microsoft.icon",
  ".gif": "image/gif",
  ".mp3": "audio/mpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

function blocklyMedia() {
  return {
    name: "blockly-media",
    configureServer(server) {
      server.middlewares.use(MEDIA_URL, (req, res, next) => {
        const name = decodeURIComponent(req.url.split("?")[0]).replace(/^\/+/, "");
        const file = join(MEDIA_DIR, name);
        if (!name || name.includes("..") || !existsSync(file)) return next();
        res.setHeader("Content-Type", TYPES[extname(name)] ?? "application/octet-stream");
        res.end(readFileSync(file));
      });
    },
    generateBundle() {
      for (const name of readdirSync(MEDIA_DIR)) {
        this.emitFile({ type: "asset", fileName: `${MEDIA_URL.slice(1)}${name}`, source: readFileSync(join(MEDIA_DIR, name)) });
      }
    },
  };
}

export default defineConfig({
  // Relative Pfade: dist/ läuft in jedem Ordner eines Webservers, nicht nur ganz oben.
  base: "./",
  plugins: [blocklyMedia()],
  build: {
    // Blockly allein hat vor der Kompression etwa 0,7 MB; das Spiel lädt es erst
    // nach dem Titelbild.
    chunkSizeWarningLimit: 1500,
  },
});
