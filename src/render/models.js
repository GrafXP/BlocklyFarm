import * as THREE from "three";

// Die Modelle: Pip, die Pflanzen, der Zaun und die Wiese rundherum. Alles aus
// einfachen Formen gebaut, ohne Dateien. Geometrien und Materialien werden
// geteilt, damit viele Pflanzen auf einem iPad flüssig bleiben.

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, flatShading: true, ...extra });
const smooth = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0, ...extra });

export const M = {
  grass: mat("#7ec850"),
  grassDark: mat("#6cb844"),
  grassWet: mat("#5aa63c"),
  soil: mat("#9a6440"),
  soilWet: mat("#5f3a24"),
  furrow: mat("#7d4e30"),
  furrowWet: mat("#4a2c1a"),
  blade: mat("#5bb53a"),
  bladeRipe: mat("#e3c454"),
  trunk: mat("#8a5a32"),
  leaf: mat("#3f9c3e"),
  leafLight: mat("#58b54a"),
  carrotLeaf: mat("#4fb548"),
  carrot: mat("#f08a24"),
  bush: mat("#2f8f45"),
  bushDry: mat("#9aa65a"),
  flower: mat("#ffffff"),
  berry: smooth("#e8323f"),
  stem: smooth("#f3e9d6"),
  cap: smooth("#d9412f"),
  capSad: smooth("#a39388"),
  dot: smooth("#ffffff"),
  wood: mat("#b98552"),
  woodDark: mat("#94663b"),
  meadow: mat("#a5d977"),
  dirt: mat("#8b5a37"),
  dirtDark: mat("#6e452a"),
  rim: mat("#93cf62"),
  stone: mat("#b9b4aa"),
  petalRed: mat("#ff6b7d"),
  petalYellow: mat("#ffd34d"),
  petalBlue: mat("#7fb2ff"),
  // Pip
  body: smooth("#fbf6ec", { roughness: 0.35 }),
  band: smooth("#ec7426", { roughness: 0.4 }),
  visor: smooth("#22303f", { roughness: 0.2 }),
  eye: new THREE.MeshBasicMaterial({ color: "#7ff3ff" }),
  wheel: smooth("#3a3f47", { roughness: 0.6 }),
  sprout: smooth("#5cc23c"),
  straw: mat("#ecc96b"),
  hatBand: smooth("#e0453a"),
  shadow: new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.18, depthWrite: false }),
};

const G = {
  blade: new THREE.ConeGeometry(0.035, 0.42, 4).translate(0, 0.21, 0),
  trunk: new THREE.CylinderGeometry(0.06, 0.09, 0.42, 7).translate(0, 0.21, 0),
  canopy: new THREE.IcosahedronGeometry(0.3, 0),
  canopySmall: new THREE.IcosahedronGeometry(0.2, 0),
  leaf: new THREE.ConeGeometry(0.045, 0.3, 4).translate(0, 0.15, 0),
  carrot: new THREE.ConeGeometry(0.085, 0.26, 7).rotateX(Math.PI).translate(0, 0.02, 0),
  bush: new THREE.SphereGeometry(0.26, 8, 6),
  berry: new THREE.SphereGeometry(0.055, 8, 6),
  flower: new THREE.SphereGeometry(0.035, 6, 4),
  stem: new THREE.CylinderGeometry(0.05, 0.065, 0.2, 10).translate(0, 0.1, 0),
  cap: new THREE.SphereGeometry(0.16, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  dot: new THREE.SphereGeometry(0.025, 6, 4),
};

// Kleine Zufallsfolge pro Feld, damit jede Pflanze ein bisschen anders aussieht
// – aber immer gleich, wenn sie neu gebaut wird.
function rand(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 2 ** 32;
  };
}

function mesh(geo, material, { cast = false } = {}) {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = cast;
  return m;
}

// Eine Pflanze als Gruppe. `parts` enthält Teile, die sich beim Wachsen ändern.
export function makeCrop(kind, seed) {
  const r = rand(seed + 1);
  const group = new THREE.Group();
  const parts = { kind };
  switch (kind) {
    case "grass": {
      parts.blades = [];
      for (let i = 0; i < 9; i++) {
        const b = mesh(G.blade, M.blade);
        const a = r() * Math.PI * 2;
        const d = 0.08 + r() * 0.26;
        b.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
        b.rotation.set((r() - 0.5) * 0.5, r() * Math.PI, (r() - 0.5) * 0.5);
        b.scale.setScalar(0.7 + r() * 0.5);
        group.add(b);
        parts.blades.push(b);
      }
      break;
    }
    case "tree": {
      group.add(mesh(G.trunk, M.trunk, { cast: true }));
      const c1 = mesh(G.canopy, M.leaf, { cast: true });
      c1.position.y = 0.55;
      c1.rotation.y = r() * Math.PI;
      const c2 = mesh(G.canopySmall, M.leafLight, { cast: true });
      c2.position.set(0.12, 0.72, 0.05);
      const c3 = mesh(G.canopySmall, M.leaf, { cast: true });
      c3.position.set(-0.13, 0.66, -0.06);
      group.add(c1, c2, c3);
      break;
    }
    case "carrot": {
      for (let i = 0; i < 4; i++) {
        const l = mesh(G.leaf, M.carrotLeaf);
        l.rotation.set(0.35, (i / 4) * Math.PI * 2 + r(), 0);
        l.rotation.order = "YXZ";
        l.position.y = 0.05;
        group.add(l);
      }
      parts.root = mesh(G.carrot, M.carrot);
      parts.root.position.y = 0.06;
      group.add(parts.root);
      break;
    }
    case "strawberry": {
      parts.bush = mesh(G.bush, M.bush);
      parts.bush.scale.set(1, 0.55, 1);
      parts.bush.position.y = 0.1;
      group.add(parts.bush);
      parts.flowers = [];
      parts.berries = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + r() * 0.5;
        const f = mesh(G.flower, M.flower);
        f.position.set(Math.cos(a) * 0.17, 0.2, Math.sin(a) * 0.17);
        const b = mesh(G.berry, M.berry);
        b.position.set(Math.cos(a) * 0.2, 0.16, Math.sin(a) * 0.2);
        group.add(f, b);
        parts.flowers.push(f);
        parts.berries.push(b);
      }
      break;
    }
    case "mushroom": {
      parts.caps = [];
      const spots = [
        [0, 0, 1],
        [0.18, 0.12, 0.6],
        [-0.16, -0.14, 0.7],
      ];
      for (const [x, z, s] of spots) {
        const m = new THREE.Group();
        m.add(mesh(G.stem, M.stem, { cast: true }));
        const cap = mesh(G.cap, M.cap, { cast: true });
        cap.position.y = 0.17;
        cap.scale.set(1, 0.8, 1);
        m.add(cap);
        parts.caps.push(cap);
        for (let i = 0; i < 4; i++) {
          const d = mesh(G.dot, M.dot);
          const a = (i / 4) * Math.PI * 2 + r();
          d.position.set(Math.cos(a) * 0.09, 0.17 + 0.1, Math.sin(a) * 0.09);
          m.add(d);
        }
        m.position.set(x, 0, z);
        m.scale.setScalar(s);
        m.rotation.y = r() * Math.PI;
        group.add(m);
      }
      break;
    }
  }
  return { group, parts };
}

// Zeigt, wie weit die Pflanze ist. `ripe` und `growing` ändern Farben und Teile.
export function showGrowth({ group, parts }, growth, { ripe, growing }) {
  const g = Math.max(0, Math.min(1, growth));
  switch (parts.kind) {
    case "grass": {
      group.scale.set(0.7 + 0.3 * g, 0.2 + 0.8 * g, 0.7 + 0.3 * g);
      const m = ripe ? M.bladeRipe : M.blade;
      for (const b of parts.blades) b.material = m;
      break;
    }
    case "tree":
      group.scale.setScalar(0.3 + 0.7 * g);
      break;
    case "carrot":
      group.scale.setScalar(0.35 + 0.65 * g);
      parts.root.visible = g > 0.55;
      parts.root.scale.setScalar(ripe ? 1.15 : 0.8);
      break;
    case "strawberry":
      group.scale.setScalar(0.4 + 0.6 * g);
      parts.bush.material = growing || ripe ? M.bush : M.bushDry;
      for (const f of parts.flowers) f.visible = g > 0.35 && !ripe;
      for (const b of parts.berries) b.visible = ripe;
      break;
    case "mushroom":
      group.scale.setScalar(0.3 + 0.7 * g);
      for (const c of parts.caps) c.material = growing || ripe ? M.cap : M.capSad;
      break;
  }
}

// --- Pip ---------------------------------------------------------------------

// Pip, der Garten-Roboter: ein runder Körper mit orangem Gürtel, ein dunkles
// Gesicht mit leuchtenden Augen, ein Keimling als Antenne, ein Rad unten.
export function makeRobot() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.position.y = 0.41;

  const shell = mesh(new THREE.SphereGeometry(0.28, 28, 20), M.body, { cast: true });
  shell.scale.set(1, 0.95, 1);
  body.add(shell);

  const band = mesh(new THREE.TorusGeometry(0.272, 0.035, 10, 36), M.band);
  band.rotation.x = Math.PI / 2;
  band.position.y = -0.05;
  body.add(band);

  // Das Gesicht: ein Stück Kugel vorne. Bei Three liegt +z (vorne) bei phi = π/2.
  // Weit oben, weil die Kamera von schräg oben schaut: so schaut Pip zu dir hoch.
  const visor = mesh(new THREE.SphereGeometry(0.287, 28, 16, Math.PI / 2 - 0.68, 1.36, 0.32, 0.72), M.visor);
  visor.scale.set(1, 0.95, 1);
  body.add(visor);

  const eyes = new THREE.Group();
  const eyeGeo = new THREE.CapsuleGeometry(0.03, 0.045, 4, 8);
  for (const x of [-0.085, 0.085]) {
    const e = mesh(eyeGeo, M.eye);
    // Auf der Kugel, ein wenig über der Mitte, zur Oberfläche gekippt.
    e.position.set(x, 0.18, Math.sqrt(0.29 ** 2 - 0.18 ** 2 - x * x));
    e.rotation.x = -0.68;
    eyes.add(e);
  }
  body.add(eyes);

  for (const x of [-0.29, 0.29]) {
    const arm = mesh(new THREE.SphereGeometry(0.06, 12, 8), M.band, { cast: true });
    arm.position.set(x, -0.08, 0.02);
    body.add(arm);
  }

  const antenna = new THREE.Group();
  antenna.position.y = 0.25;
  const stalk = mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.16, 6).translate(0, 0.08, 0), M.sprout);
  antenna.add(stalk);
  for (const side of [-1, 1]) {
    const leaf = mesh(new THREE.SphereGeometry(0.06, 10, 6), M.sprout, { cast: true });
    leaf.scale.set(1, 0.32, 0.55);
    leaf.position.set(side * 0.05, 0.17, 0);
    leaf.rotation.z = side * 0.45;
    antenna.add(leaf);
  }
  body.add(antenna);

  const wheel = mesh(new THREE.SphereGeometry(0.1, 16, 12), M.wheel, { cast: true });
  wheel.position.y = -0.3;
  body.add(wheel);

  const hat = new THREE.Group();
  const brim = mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.025, 28), M.straw, { cast: true });
  const crown = mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.13, 20).translate(0, 0.07, 0), M.straw, { cast: true });
  const ribbon = mesh(new THREE.CylinderGeometry(0.192, 0.192, 0.035, 20).translate(0, 0.025, 0), M.hatBand);
  hat.add(brim, crown, ribbon);
  // Nach hinten gekippt, damit man Pips Gesicht von oben noch sieht.
  hat.position.set(0, 0.23, -0.08);
  hat.rotation.set(-0.5, 0, -0.1);
  hat.visible = false;
  body.add(hat);

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.26, 24), M.shadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.002;
  root.add(shadow);

  return { root, body, eyes, antenna, hat, shadow };
}

// --- Rund um das Feld ----------------------------------------------------------

// Der Sockel, die Wiese, der Zaun und ein paar Blumen für ein Feld der Größe n.
export function makeSurroundings(n) {
  const group = new THREE.Group();
  const half = n / 2;

  const pad = 0.55;
  const slab = mesh(new THREE.BoxGeometry(n + pad * 2, 0.5, n + pad * 2), M.dirt);
  slab.position.y = -0.33;
  slab.receiveShadow = true;
  group.add(slab);
  const rim = mesh(new THREE.BoxGeometry(n + pad * 2, 0.06, n + pad * 2), M.rim);
  rim.position.y = -0.06;
  rim.receiveShadow = true;
  group.add(rim);

  const meadow = mesh(new THREE.CylinderGeometry(n * 1.6 + 4, n * 1.6 + 4.4, 0.4, 48), M.meadow);
  meadow.position.y = -0.62;
  meadow.receiveShadow = true;
  group.add(meadow);
  const under = mesh(new THREE.CylinderGeometry(n * 1.6 + 4.4, n * 1.2 + 2, 1.4, 48), M.dirtDark);
  under.position.y = -1.5;
  group.add(under);

  // Zaun: Pfosten an jeder Ecke der Felder, zwei Latten dazwischen.
  const edge = half + pad * 0.55;
  const postGeo = new THREE.BoxGeometry(0.09, 0.42, 0.09).translate(0, 0.21 - 0.03, 0);
  const railGeo = new THREE.BoxGeometry(1, 0.05, 0.04);
  const fence = new THREE.Group();
  const side = (fx, fz, along) => {
    for (let i = 0; i <= n; i++) {
      const t = -half + i;
      const p = mesh(postGeo, M.woodDark, { cast: true });
      p.position.set(along === "x" ? t : fx, 0, along === "x" ? fz : t);
      fence.add(p);
      if (i < n) {
        for (const h of [0.12, 0.28]) {
          const r = mesh(railGeo, M.wood, { cast: true });
          r.position.set(along === "x" ? t + 0.5 : fx, h, along === "x" ? fz : t + 0.5);
          if (along === "z") r.rotation.y = Math.PI / 2;
          fence.add(r);
        }
      }
    }
  };
  side(0, -edge, "x");
  side(-edge, 0, "z");
  side(edge, 0, "z");
  // Vorne bleibt der Zaun offen, damit man gut aufs Feld sieht: nur Eckpfosten.
  for (const x of [-edge, edge]) {
    const p = mesh(postGeo, M.woodDark, { cast: true });
    p.position.set(x, 0, edge);
    fence.add(p);
  }
  group.add(fence);

  // Blumen und Steine auf der Wiese, immer an denselben Stellen.
  const r = rand(n * 7);
  const petals = [M.petalRed, M.petalYellow, M.petalBlue, M.flower];
  const flowerGeo = new THREE.SphereGeometry(0.06, 6, 4);
  const stemGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.16, 4).translate(0, 0.08, 0);
  const stoneGeo = new THREE.DodecahedronGeometry(0.14, 0);
  for (let i = 0; i < 46; i++) {
    const a = r() * Math.PI * 2;
    const d = half + 1.0 + r() * (n * 0.9 + 2.5);
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (z > half + 0.5 && Math.abs(x) < half + 1.5 && r() < 0.7) continue; // vorne Platz lassen
    if (r() < 0.2) {
      const s = mesh(stoneGeo, M.stone);
      s.position.set(x, -0.42, z);
      s.scale.set(1 + r(), 0.6, 1 + r());
      s.rotation.y = r() * 3;
      group.add(s);
    } else {
      const f = new THREE.Group();
      f.add(mesh(stemGeo, M.leaf));
      const head = mesh(flowerGeo, petals[Math.floor(r() * petals.length)]);
      head.position.y = 0.17;
      f.add(head);
      f.position.set(x, -0.42, z);
      group.add(f);
    }
  }
  return group;
}

export function makeTile() {
  const group = new THREE.Group();
  const top = mesh(new THREE.BoxGeometry(0.95, 0.16, 0.95), M.grass);
  top.position.y = -0.08;
  top.receiveShadow = true;
  group.add(top);
  const furrows = new THREE.Group();
  const furrowGeo = new THREE.BoxGeometry(0.8, 0.03, 0.08);
  for (const z of [-0.27, 0, 0.27]) {
    const f = mesh(furrowGeo, M.furrow);
    f.position.set(0, 0.005, z);
    f.receiveShadow = true;
    furrows.add(f);
  }
  furrows.visible = false;
  group.add(furrows);
  return { group, top, furrows };
}
