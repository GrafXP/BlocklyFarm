import * as THREE from "three";
import { CROPS, RESOURCE } from "../game/content.js";
import { M, makeCrop, makeRobot, makeSurroundings, makeTile, showGrowth } from "./models.js";

// Das Feld in 3D. Liest den Zustand der Farm in jedem Bild und zeichnet ihn;
// ändert ihn nie. Effekte (Funken, „+3 🪵“, Sprechblasen) kommen aus den
// Ereignissen der Farm (effect()).
//
// Koordinaten: Feld (x, y) liegt bei Welt (x − (n−1)/2, 0, (n−1)/2 − y). Reihe 1
// ist vorne, nah an der Kamera; „hoch“ fährt vom Betrachter weg.

const FACING = { down: 0, right: Math.PI / 2, up: Math.PI, left: -Math.PI / 2 };
const PITCH = (52 * Math.PI) / 180;
// Mehr Funken auf einmal gibt es nicht; bei 8× würden es sonst Hunderte.
const MAX_PARTICLES = 200;

export class FarmView {
  constructor(host, farm) {
    this.host = host;
    this.farm = farm;
    this.time = 0;
    this.idle = 0;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.className = "field-canvas";
    host.appendChild(this.renderer.domElement);

    this.overlay = document.createElement("div");
    this.overlay.className = "field-overlay";
    host.appendChild(this.overlay);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
    this.camDistance = 0;

    const hemi = new THREE.HemisphereLight("#eaf6ff", "#7fae5c", 1.7);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight("#fff1d6", 2.4);
    sun.position.set(-4, 10, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.02;
    this.sun = sun;
    this.scene.add(sun, sun.target);

    this.tiles = [];
    this.crops = [];
    this.size = 0;
    this.surroundings = null;

    this.robot = makeRobot();
    this.scene.add(this.robot.root);
    this.robotYaw = 0;
    this.blink = 2;
    this.happy = 0;

    this.particles = [];
    this.particleGeo = new THREE.BoxGeometry(0.06, 0.06, 0.06);
    this.dropGeo = new THREE.SphereGeometry(0.035, 6, 4);

    this.labels = [];
    this.bubble = null;
    this.bubbleTime = 0;

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    this.rebuild();
  }

  // --- Aufbau -----------------------------------------------------------------

  rebuild() {
    const n = this.farm.size;
    if (n === this.size) return;
    this.size = n;
    for (const t of this.tiles) this.scene.remove(t.group);
    for (const c of this.crops) if (c) this.scene.remove(c.group);
    if (this.surroundings) this.scene.remove(this.surroundings);
    this.surroundings = makeSurroundings(n);
    this.scene.add(this.surroundings);
    this.tiles = [];
    this.crops = new Array(n * n).fill(null);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const t = makeTile();
        t.group.position.copy(this.at(x, y));
        this.scene.add(t.group);
        this.tiles.push(t);
      }
    }
    const s = n / 2 + 2;
    Object.assign(this.sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 30 });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.makeLabels();
    this.fitCamera(true);
  }

  at(x, y, out = new THREE.Vector3()) {
    const h = (this.size - 1) / 2;
    return out.set(x - h, 0, h - y);
  }

  makeLabels() {
    for (const l of this.labels) l.el.remove();
    this.labels = [];
    const n = this.size;
    const h = (n - 1) / 2;
    for (let i = 0; i < n; i++) {
      this.labels.push({ el: this.label(String(i + 1), "col"), pos: new THREE.Vector3(i - h, 0.02, h + 0.95) });
      this.labels.push({ el: this.label(String(i + 1), "row"), pos: new THREE.Vector3(-h - 1.0, 0.02, h - i) });
    }
  }

  label(text, kind) {
    const el = document.createElement("div");
    el.className = `coord coord-${kind}`;
    el.textContent = text;
    this.overlay.appendChild(el);
    return el;
  }

  resize() {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.fitCamera(true);
  }

  // Die Kamera so nah wie möglich, aber so, dass das ganze Feld mit Zaun und
  // Nummern hineinpasst – im Quer- wie im Hochformat. Gesucht wird die kleinste
  // Entfernung, bei der alle Ecken im Bild liegen.
  fitCamera(now = false) {
    const n = this.size || 3;
    const h = n / 2;
    const corners = [];
    for (const x of [-(h + 1.15), h + 0.65]) {
      for (const z of [-(h + 0.55), h + 1.1]) corners.push(new THREE.Vector3(x, 0, z));
      corners.push(new THREE.Vector3(x, 0.5, -(h + 0.55)));
    }
    const fits = (d) => {
      this.placeAt(d);
      return corners.every((c) => {
        const p = c.clone().project(this.camera);
        return Math.abs(p.x) <= 0.96 && Math.abs(p.y) <= 0.94;
      });
    };
    let lo = 1;
    let hi = 120;
    for (let i = 0; i < 26; i++) {
      const mid = (lo + hi) / 2;
      if (fits(mid)) hi = mid;
      else lo = mid;
    }
    this.camTarget = hi;
    if (now || !this.camDistance) this.camDistance = hi;
    this.placeCamera();
  }

  placeAt(d) {
    const tx = -0.2;
    const tz = 0.25;
    this.camera.position.set(tx, Math.sin(PITCH) * d, tz + Math.cos(PITCH) * d);
    this.camera.lookAt(tx, 0, tz);
    this.camera.updateMatrixWorld();
  }

  placeCamera() {
    this.placeAt(this.camDistance);
    this.labelsDirty = true;
  }

  // --- Jedes Bild ---------------------------------------------------------------

  render(dt) {
    this.time += dt;
    if (this.farm.size !== this.size) this.rebuild();
    if (Math.abs(this.camDistance - this.camTarget) > 0.01) {
      this.camDistance += (this.camTarget - this.camDistance) * Math.min(1, dt * 4);
      this.placeCamera();
    }
    this.drawTiles();
    this.drawRobot(dt);
    this.drawParticles(dt);
    this.drawOverlay(dt);
    this.renderer.render(this.scene, this.camera);
  }

  drawTiles() {
    const farm = this.farm;
    const n = this.size;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const i = y * n + x;
        const tile = farm.tile(x, y);
        const view = this.tiles[i];
        const wet = tile.wet > 0;
        const soil = tile.ground === "soil";
        view.top.material = soil ? (wet ? M.soilWet : M.soil) : wet ? M.grassWet : (x + y) % 2 ? M.grassDark : M.grass;
        view.furrows.visible = soil;
        if (soil) for (const f of view.furrows.children) f.material = wet ? M.furrowWet : M.furrow;

        let crop = this.crops[i];
        const kind = tile.crop?.kind ?? null;
        if (crop && crop.parts.kind !== kind) {
          view.group.remove(crop.group);
          crop = this.crops[i] = null;
        }
        if (!crop && kind) {
          crop = this.crops[i] = makeCrop(kind, i * 31 + Math.floor(farm.s.time * 10));
          view.group.add(crop.group);
        }
        if (crop) {
          const ripe = tile.crop.growth >= 1;
          const growing = farm.growthRate(x, y) > 0;
          showGrowth(crop, tile.crop.growth, { ripe, growing });
          // Reife Pflanzen wippen leicht, damit man sie sieht.
          if (ripe) {
            const k = 1 + Math.sin(this.time * 4 + i) * 0.035;
            crop.group.scale.multiplyScalar(k);
            crop.group.rotation.z = Math.sin(this.time * 2 + i * 1.7) * 0.05;
          } else crop.group.rotation.z = 0;
        }
      }
    }
  }

  drawRobot(dt) {
    const { root, body, eyes, antenna, hat } = this.robot;
    const farm = this.farm;
    const r = farm.robot;
    const a = farm.action;
    const pos = this.at(r.x, r.y);
    let lift = 0;
    let lean = 0;
    let tilt = 0;
    let scale = 1;
    let yaw = FACING[r.facing] ?? 0;
    const p = a ? Math.min(1, a.t / a.dur) : 0;
    const ease = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;

    if (a) this.idle = 0;
    else this.idle += dt;

    if (a?.kind === "move") {
      const from = this.at(a.from.x, a.from.y);
      const to = this.at(a.to.x, a.to.y);
      if (!a.wrap) pos.lerpVectors(from, to, ease);
      else {
        // Über den Rand: halb hinaus, verschwinden, auf der anderen Seite wieder herein.
        const [dx, dz] = { up: [0, -1], down: [0, 1], right: [1, 0], left: [-1, 0] }[a.dir];
        if (p < 0.5) {
          pos.copy(from).add(new THREE.Vector3(dx, 0, dz).multiplyScalar(ease * 1.2));
          scale = 1 - p * 2;
        } else {
          pos.copy(to).add(new THREE.Vector3(-dx, 0, -dz).multiplyScalar((1 - ease) * 1.2));
          scale = (p - 0.5) * 2;
        }
      }
      lift = Math.sin(Math.PI * p) * 0.07;
      lean = 0.18 * Math.sin(Math.PI * p);
    } else if (a?.kind === "harvest") {
      lean = Math.sin(Math.PI * p) * 0.45;
      lift = -Math.sin(Math.PI * p) * 0.04;
    } else if (a?.kind === "plant") {
      lift = -Math.sin(Math.PI * p) * 0.09;
      lean = Math.sin(Math.PI * p) * 0.25;
    } else if (a?.kind === "till") {
      tilt = Math.sin(p * Math.PI * 6) * 0.15;
      lift = Math.abs(Math.sin(p * Math.PI * 3)) * 0.05;
    } else if (a?.kind === "water") {
      tilt = Math.sin(Math.PI * p) * 0.3;
    } else if (!a && this.idle > 1.2) {
      yaw = 0; // schaut zu dir
    }
    if (a?.kind === "think") antenna.rotation.z = Math.sin(this.time * 30) * 0.12;
    else antenna.rotation.z = Math.sin(this.time * 2.2) * 0.08;

    // Sanft drehen, den kürzeren Weg.
    let dy = yaw - this.robotYaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.robotYaw += dy * Math.min(1, dt * 12);

    const bob = Math.sin(this.time * 3) * 0.012;
    root.position.copy(pos);
    root.rotation.y = this.robotYaw;
    body.position.y = 0.41 + lift + bob;
    body.rotation.x = lean;
    body.rotation.z = tilt;
    body.scale.setScalar(Math.max(0.001, scale));
    this.robot.shadow.scale.setScalar(Math.max(0.001, scale) * (1 - lift));
    hat.visible = farm.has("hat");

    // Blinzeln, und fröhliche Augen nach einer Ernte.
    this.blink -= dt;
    if (this.blink < -0.12) this.blink = 2 + Math.random() * 3;
    this.happy = Math.max(0, this.happy - dt);
    eyes.scale.y = this.blink < 0 ? 0.15 : this.happy > 0 ? 0.45 : 1;
    eyes.position.y = this.happy > 0 ? 0.012 : 0;
  }

  // --- Effekte ------------------------------------------------------------------

  effect(e) {
    switch (e.type) {
      case "harvest": {
        const colour = { grass: "#e3c454", tree: "#8a5a32", carrot: "#f08a24", strawberry: "#e8323f", mushroom: "#d9412f" }[e.kind];
        this.burst(e.x, e.y, colour, 14);
        this.burst(e.x, e.y, "#7ec850", 6);
        const text = Object.entries(e.yields)
          .map(([id, n]) => `+${n} ${RESOURCE[id].emoji}`)
          .join(" ");
        this.floatText(e.x, e.y, text);
        this.happy = 0.5;
        break;
      }
      case "plant":
        this.burst(e.x, e.y, "#8b5a37", 8, 0.6);
        break;
      case "till":
        this.burst(e.x, e.y, "#7d4e30", 16, 0.9);
        break;
      case "water":
        this.rain(e.x, e.y);
        break;
      case "say":
        this.say(e.text, "say", 2.2);
        break;
      case "fail":
        this.say(e.text, "fail", 2.4);
        break;
    }
  }

  burst(x, y, colour, count, power = 1) {
    if (this.particles.length >= MAX_PARTICLES) return;
    const at = this.at(x, y);
    const material = this.particleMaterial(colour);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.particleGeo, material);
      m.position.set(at.x + (Math.random() - 0.5) * 0.4, 0.25, at.z + (Math.random() - 0.5) * 0.4);
      const a = Math.random() * Math.PI * 2;
      const v = new THREE.Vector3(Math.cos(a) * 1.2, 2.2 + Math.random() * 1.5, Math.sin(a) * 1.2).multiplyScalar(power);
      this.scene.add(m);
      this.particles.push({ mesh: m, v, life: 0.7 + Math.random() * 0.3, age: 0, spin: Math.random() * 10 });
    }
  }

  // Ein Material pro Farbe, für alle Funken dieser Farbe.
  particleMaterial(colour) {
    this.materials ??= new Map();
    if (!this.materials.has(colour)) this.materials.set(colour, new THREE.MeshBasicMaterial({ color: colour }));
    return this.materials.get(colour);
  }

  rain(x, y) {
    if (this.particles.length >= MAX_PARTICLES) return;
    const at = this.at(x, y);
    const material = this.particleMaterial("#5fb4ff");
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(this.dropGeo, material);
      m.position.set(at.x + (Math.random() - 0.5) * 0.7, 1.0 + Math.random() * 0.5, at.z + (Math.random() - 0.5) * 0.7);
      this.scene.add(m);
      this.particles.push({ mesh: m, v: new THREE.Vector3(0, -1.5 - Math.random(), 0), life: 0.6 + Math.random() * 0.2, age: 0, spin: 0 });
    }
  }

  drawParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      p.v.y -= 7 * dt;
      p.mesh.position.addScaledVector(p.v, dt);
      p.mesh.rotation.x += p.spin * dt;
      p.mesh.rotation.y += p.spin * dt;
      p.mesh.scale.setScalar(Math.max(0.01, 1 - p.age / p.life));
      if (p.age >= p.life || p.mesh.position.y < -0.05) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  // --- Über dem Bild: Zahlen, Sprechblase, schwebende Texte ---------------------

  screen(v) {
    const p = v.clone().project(this.camera);
    return { x: ((p.x + 1) / 2) * this.host.clientWidth, y: ((1 - p.y) / 2) * this.host.clientHeight };
  }

  floatText(x, y, text) {
    const s = this.screen(this.at(x, y).setY(0.6));
    const el = document.createElement("div");
    el.className = "float-text";
    el.textContent = text;
    el.style.left = `${s.x}px`;
    el.style.top = `${s.y}px`;
    el.addEventListener("animationend", () => el.remove());
    this.overlay.appendChild(el);
  }

  say(text, kind, seconds) {
    if (!this.bubble) {
      this.bubble = document.createElement("div");
      this.overlay.appendChild(this.bubble);
    }
    this.bubble.className = `bubble bubble-${kind}`;
    this.bubble.textContent = text;
    this.bubbleTime = seconds;
  }

  drawOverlay(dt) {
    if (this.labelsDirty) {
      this.labelsDirty = false;
      for (const l of this.labels) {
        const s = this.screen(l.pos);
        l.el.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -50%)`;
      }
    }
    if (this.bubble) {
      this.bubbleTime -= dt;
      if (this.bubbleTime <= 0) {
        this.bubble.remove();
        this.bubble = null;
      } else {
        const head = this.robot.root.position.clone().setY(1.05);
        const s = this.screen(head);
        this.bubble.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -100%)`;
      }
    }
  }

  // Welches Feld unter einem Punkt im Bild liegt (für Antippen), oder null.
  pick(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    if (!ray.ray.intersectPlane(plane, hit)) return null;
    const h = (this.size - 1) / 2;
    const x = Math.round(hit.x + h);
    const y = Math.round(h - hit.z);
    return x >= 0 && y >= 0 && x < this.size && y < this.size ? { x, y } : null;
  }

  tileInfo(x, y) {
    const tile = this.farm.tile(x, y);
    const ground = tile.ground === "soil" ? "🟫 Erde" : "🟩 Wiese";
    const wet = tile.wet > 0 ? ", nass 💧" : "";
    const where = `Spalte ${x + 1}, Reihe ${y + 1}`;
    if (!tile.crop) return `${where}: ${ground}${wet}, hier wächst nichts`;
    const def = CROPS[tile.crop.kind];
    const pct = Math.floor(tile.crop.growth * 100);
    let state = tile.crop.growth >= 1 ? "reif!" : `${pct} % gewachsen`;
    if (tile.crop.growth < 1 && this.farm.growthRate(x, y) <= 0) state += def.needsWater ? " – braucht Wasser" : def.needsTree ? " – braucht einen Baum daneben" : "";
    return `${where}: ${def.emoji} ${def.name}, ${state}${wet}`;
  }

  showInfo(x, y) {
    const s = this.screen(this.at(x, y).setY(0.3));
    const el = document.createElement("div");
    el.className = "tile-info";
    el.textContent = this.tileInfo(x, y);
    el.style.left = `${s.x}px`;
    el.style.top = `${s.y}px`;
    this.overlay.querySelector(".tile-info")?.remove();
    this.overlay.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  dispose() {
    this.ro.disconnect();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.overlay.remove();
  }
}
