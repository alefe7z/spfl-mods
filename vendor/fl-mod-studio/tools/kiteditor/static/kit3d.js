// Vista 3D do editor de kits: camisa e calção em malha própria (gerada aqui, sem modelo de
// terceiros), vestidos com a textura de 2048 x 2048 que vai para o jogo.
//
// As coordenadas de textura seguem o mapa do kitpatterns/kitmaker do FL Mod Studio:
//   frente   x 640..1408, y = 1805 - v (barra em 1805, ombros em v = 900)
//   costas   o mesmo painel girado meia volta: y = v, x espelhado
//   mangas   caixas (0,124,640,1240) e (1408,124,2048,1240), punho na borda de fora
//   gola     faixa (671,1888,1376,1960)
//   calção   x 8..656 e 1392..2040, y 1264..1840, cós do lado do corpo, escudo em (125,1690)
// A malha não é a do jogo: a silhueta é uma aproximação, as cores e os desenhos são os da textura.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const TEX = 2048;
const D2R = Math.PI / 180;
const uv = (x, y) => [x / TEX, 1 - y / TEX];
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- superfícies em grade -------------------------------------------------------------------

// grid[i][j] = Vector3; i em volta (fechado quando wrap), j ao longo. Normais por diferenças na grade.
function gridNormals(grid, wrap) {
  const ni = grid.length, nj = grid[0].length, out = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < ni; i++) {
    out.push([]);
    const ip = wrap ? (i + 1) % ni : Math.min(i + 1, ni - 1), im = wrap ? (i - 1 + ni) % ni : Math.max(i - 1, 0);
    for (let j = 0; j < nj; j++) {
      const jp = Math.min(j + 1, nj - 1), jm = Math.max(j - 1, 0);
      a.subVectors(grid[ip][j], grid[im][j]);
      b.subVectors(grid[i][jp], grid[i][jm]);
      out[i].push(new THREE.Vector3().crossVectors(b, a).normalize());
    }
  }
  return out;
}

// geometria das colunas cols (índices na grade) com uvs uvOf(i, j)
function sheet(grid, normals, cols, uvOf, flip) {
  const nj = grid[0].length, pos = [], nor = [], tex = [], idx = [];
  cols.forEach((i, c) => {
    for (let j = 0; j < nj; j++) {
      const p = grid[i][j], n = normals[i][j];
      pos.push(p.x, p.y, p.z);
      nor.push(flip ? -n.x : n.x, flip ? -n.y : n.y, flip ? -n.z : n.z);
      tex.push(...uvOf(i, j, c));
    }
  });
  for (let c = 0; c < cols.length - 1; c++) {
    for (let j = 0; j < nj - 1; j++) {
      const a = c * nj + j, b = (c + 1) * nj + j;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  // a face da frente dos triângulos tem de olhar para o mesmo lado das normais
  const P = (k) => new THREE.Vector3(pos[3 * k], pos[3 * k + 1], pos[3 * k + 2]);
  let agree = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]];
    const f = new THREE.Vector3().crossVectors(P(b).sub(P(a)), P(c).sub(P(a)));
    agree += f.dot(new THREE.Vector3(nor[3 * a], nor[3 * a + 1], nor[3 * a + 2]));
  }
  if (agree < 0) for (let t = 0; t < idx.length; t += 3) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(tex, 2));
  g.setIndex(idx);
  return g;
}

// as normais apontam para fora? (comparando com o centro da grade)
function outward(grid, normals) {
  const c = new THREE.Vector3();
  let n = 0;
  grid.forEach((col) => col.forEach((p) => { c.add(p); n++; }));
  c.divideScalar(n);
  let s = 0;
  grid.forEach((col, i) => col.forEach((p, j) => { s += normals[i][j].dot(p.clone().sub(c)); }));
  return s > 0;
}

// ---- camisa ---------------------------------------------------------------------------------

const NA = 256;            // colunas em volta do tronco (frente 0..128, costas 128..256)
const NB = 56, NS = 40;    // linhas: do bainha à axila, da axila à gola
const YA = 0.47;           // altura da axila

function superellipse(w, d, th, n = 2.6) {
  const s = Math.sin(th), c = Math.cos(th);
  return [w * Math.sign(s) * Math.abs(s) ** (2 / n), d * Math.sign(c) * Math.abs(c) ** (2 / n)];
}

// largura e profundidade (frente, costas) do tronco na altura y
function torsoSize(y) {
  const k = [[0, 0.205, 0.128, 0.126], [0.2, 0.192, 0.121, 0.12], [0.38, 0.197, 0.137, 0.128], [YA, 0.2, 0.128, 0.122]];
  for (let i = 0; i < k.length - 1; i++) {
    if (y <= k[i + 1][0]) {
      const t = smooth(k[i][0], k[i + 1][0], y);
      return [lerp(k[i][1], k[i + 1][1], t), lerp(k[i][2], k[i + 1][2], t), lerp(k[i][3], k[i + 1][3], t)];
    }
  }
  return k[k.length - 1].slice(1);
}

function torsoXZ(y, th) {
  const [w, df, db] = torsoSize(y);
  return superellipse(w, Math.cos(th) >= 0 ? df : db, th);
}

// altura da gola em volta do pescoço (gola redonda ou em V)
function neckY(th, collar) {
  const c = Math.cos(th), front = Math.max(0, c);
  let y = lerp(0.662, 0.672, Math.max(0, -c)) - 0.05 * front ** 3;
  if (collar === "v") y -= 0.085 * Math.max(0, 1 - Math.abs(Math.atan2(Math.sin(th), c)) / (34 * D2R)) ** 1.4;
  return y;
}

function torsoGrid(collar) {
  const grid = [];
  for (let i = 0; i < NA; i++) {
    const th = (-90 + (360 * i) / NA) * D2R, s = Math.abs(Math.sin(th));
    const col = [];
    // do bainha à axila
    for (let j = 0; j < NB; j++) {
      const y = (YA * j) / NB;
      const [x, z] = torsoXZ(y, th);
      col.push([x, y, z]);
    }
    // da axila à gola: curva de Bézier pelo ombro
    const [ax, az] = torsoXZ(YA, th);
    const kc = 1 + 0.06 * s;
    const cy = lerp(0.575, 0.645, s ** 1.2);
    const [nx, nz] = superellipse(0.071, Math.cos(th) >= 0 ? 0.062 : 0.068, th, 2.2);
    const ny = neckY(th, collar);
    for (let j = 0; j <= NS; j++) {
      const t = j / NS, a = (1 - t) ** 2, b = 2 * (1 - t) * t, c = t * t;
      col.push([a * ax + b * ax * kc + c * nx, a * YA + b * cy + c * ny, a * az + b * az * kc + c * (nz - 0.012)]);
    }
    grid.push(col);
  }
  // dobras: ondas suaves na cintura e na barra, nada nos ombros
  return grid.map((col, i) => {
    const th = (-90 + (360 * i) / NA) * D2R;
    return col.map(([x, y, z]) => {
      const r = Math.hypot(x, z) || 1;
      const hem = smooth(0.16, 0, y), waist = Math.exp(-(((y - 0.2) / 0.09) ** 2)) * smooth(0.55, 0.95, Math.abs(Math.sin(th)));
      const d = 0.0045 * hem * Math.sin(th * 9 + 0.6) + 0.0035 * waist * Math.sin(y * 70 + th * 2) * (y < YA ? 1 : 0);
      return new THREE.Vector3(x + (x / r) * d, y, z + (z / r) * d);
    });
  });
}

// fração do comprimento: em volta (por linha) e ao longo (por coluna)
function arcs(grid, cols) {
  const nj = grid[0].length, along = [], round = [];
  cols.forEach((i) => {
    const L = [0];
    for (let j = 1; j < nj; j++) L.push(L[j - 1] + grid[i][j].distanceTo(grid[i][j - 1]));
    along.push(L.map((l) => l / L[nj - 1]));
  });
  for (let j = 0; j < nj; j++) {
    const L = [0];
    for (let c = 1; c < cols.length; c++) L.push(L[c - 1] + grid[cols[c]][j].distanceTo(grid[cols[c - 1]][j]));
    round.push(L.map((l) => l / L[L.length - 1]));
  }
  return { along, round };
}

function torso(collar) {
  const grid = torsoGrid(collar);
  let normals = gridNormals(grid, true);
  if (!outward(grid, normals)) normals = normals.map((c) => c.map((n) => n.negate()));
  const front = [...Array(NA / 2 + 1).keys()];
  const back = [...Array(NA / 2 + 1).keys()].map((k) => (k + NA / 2) % NA);
  const fa = arcs(grid, front), ba = arcs(grid, back);
  const gf = sheet(grid, normals, front, (i, j, c) => uv(640 + fa.round[j][c] * 768, 1805 - 900 * fa.along[c][j]));
  const gb = sheet(grid, normals, back, (i, j, c) => uv(1408 - ba.round[j][c] * 768, 900 * ba.along[c][j]));
  // anel da gola: onde a camisa termina
  const ring = grid.map((col) => col[col.length - 1]);
  return { parts: [gf, gb], ring };
}

// a gola: uma faixa redonda na borda do pescoço, da cor da faixa da gola na textura
function collarBand(ring) {
  const pts = ring.map((p) => p.clone());
  const n = pts.length, R = 0.0085, NM = 10, grid = [];
  const center = new THREE.Vector3();
  pts.forEach((p) => center.add(p));
  center.divideScalar(n);
  for (let m = 0; m <= NM; m++) {
    const a = (m / NM) * Math.PI * 2, col = [];
    for (let i = 0; i <= n; i++) {
      const p = pts[i % n], q = pts[(i + 1) % n], o = pts[(i - 1 + n) % n];
      const tan = q.clone().sub(o).normalize();
      const out = new THREE.Vector3(p.x - center.x, 0, p.z - center.z).normalize();
      const up = new THREE.Vector3().crossVectors(tan, out).normalize();
      if (up.y < 0) up.negate();
      col.push(p.clone().addScaledVector(out, R * 0.6 * Math.cos(a)).addScaledVector(up, R * Math.sin(a) + R * 0.4));
    }
    grid.push(col);
  }
  // a grade fecha em volta do tubo (m), então as colunas de m são o "em volta"
  const g2 = grid.slice(0, NM);
  const normals = gridNormals(g2, true);
  const flip = !outward(g2, normals);
  return sheet(g2.concat([g2[0]]), normals.concat([normals[0]]), [...Array(NM + 1).keys()], () => uv(1024, 1924), flip);
}

// ---- tubos: mangas e pernas do calção -------------------------------------------------------

// tubo ao longo de axis(s) com seção elíptica rx, rz(s); seamAt: ângulo da costura (graus)
function tube({ start, dir, side, len, radius, n = 72, m = 36, seamAt = 0, uvOf, bend = () => 0 }) {
  const d = dir.clone().normalize();
  const up = side.clone().sub(d.clone().multiplyScalar(side.dot(d))).normalize();
  const fw = new THREE.Vector3().crossVectors(d, up).normalize();
  const grid = [];
  for (let i = 0; i < n; i++) {
    const a = (seamAt + (360 * i) / n) * D2R, col = [];
    for (let j = 0; j <= m; j++) {
      const s = j / m;
      const [ru, rf] = radius(s, a);
      const c = start.clone().addScaledVector(d, s * len).addScaledVector(up, bend(s));
      col.push(c.addScaledVector(up, ru * Math.cos(a)).addScaledVector(fw, rf * Math.sin(a)));
    }
    grid.push(col);
  }
  let normals = gridNormals(grid, true);
  const flip = !outward(grid, normals);
  const cols = [...Array(n + 1).keys()].map((k) => k % n);
  // a última coluna repete a primeira com u = 1 (costura)
  return sheet(grid, normals, cols, (i, j, c) => uvOf(j / m, c / n), flip);
}

function sleeve(sign) {
  // sign +1: braço esquerdo de quem veste (x > 0), caixa da esquerda da textura
  const alpha = 52 * D2R;
  return tube({
    start: new THREE.Vector3(sign * 0.118, 0.548, -0.004),
    dir: new THREE.Vector3(sign * Math.cos(alpha), -Math.sin(alpha), 0.06),
    side: new THREE.Vector3(sign * Math.sin(alpha), Math.cos(alpha), 0),
    len: 0.27,
    radius: (s, a) => {
      const r = lerp(0.082, 0.066, smooth(0.2, 1, s)) * (1 + 0.035 * Math.sin(a * 3 + s * 6) * smooth(0.4, 1, s));
      return [r, r * 0.93];
    },
    seamAt: 180,
    uvOf: (s, f) => {
      // ao longo: do ombro (borda interna) ao punho (borda de fora); o punho ocupa os últimos 5%
      const x = s < 0.95 ? lerp(632, 10, s / 0.95) : lerp(8, 1, (s - 0.95) / 0.05);
      return uv(sign > 0 ? x : TEX - x, lerp(140, 600, f));
    },
  });
}

function leg(sign) {
  // sign +1: perna esquerda (x > 0), caixa da esquerda (a do escudo, cós em x = 656)
  const y0 = 1690 - 1264, seam = 93.75;
  return tube({
    // as duas pernas começam dentro da camisa e se cruzam no meio até o gancho: sem peça de
    // cintura, a frente do calção fica contínua
    start: new THREE.Vector3(sign * 0.088, 0.03, 0.0),
    dir: new THREE.Vector3(sign * 0.1, -1, 0),
    side: new THREE.Vector3(sign, 0, 0),
    len: 0.33,
    radius: (s, a) => {
      // dentro da camisa no alto (largura 0.205, fundo 0.128 na barra), mais largo embaixo
      const w = s < 0.3 ? lerp(0.106, 0.1, smooth(0, 0.3, s)) : lerp(0.1, 0.114, smooth(0.3, 1, s));
      return [w * (1 + 0.03 * Math.sin(a * 5) * smooth(0.6, 1, s)), lerp(0.116, 0.12, smooth(0, 0.3, s))];
    },
    seamAt: sign > 0 ? 90 + seam : 90 - seam,
    uvOf: (s, f) => {
      // f = 0 na costura de fora; em volta: y = 1264 + (y0 + β/360*576) mod 576 com β = 0 na frente
      const x = lerp(640, 12, s);
      return uv(sign > 0 ? x : TEX - x, 1264 + f * 576);
    },
  });
}

// ---- meião ---------------------------------------------------------------------------------

// O meião não está na textura do uniforme: no jogo ele vem do modelo do corpo, pintado com o
// SocksColor do config.txt. Aqui é um perfil girado (canela, panturrilha, tornozelo) abaixo do calção.
function sockGeometry() {
  const lathe = (pts) => {
    const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 56);
    g.scale(1, 1, 1.12);         // a canela é mais funda do que larga
    return g;
  };
  // a faixa do topo (a parte dobrada), um pouco mais larga que a canela
  const band = lathe([[0.047, 0.0], [0.0525, -0.006], [0.0535, -0.05], [0.0515, -0.062], [0.049, -0.066]]);
  const leg = lathe([
    [0.0495, -0.058], [0.0545, -0.09], [0.0575, -0.14], [0.0555, -0.2], [0.047, -0.28],
    [0.0385, -0.35], [0.035, -0.39], [0.0345, -0.41],
  ]);
  // o pé: uma cápsula deitada para a frente, saindo do tornozelo
  const foot = new THREE.CapsuleGeometry(0.036, 0.11, 8, 24);
  foot.rotateX(Math.PI / 2 - 0.25);
  foot.scale(1, 0.8, 1);
  foot.translate(0, -0.43, 0.05);
  return { band, leg, foot };
}

// ---- material: tecido ---------------------------------------------------------------------

// mapa de normais de malha de poliéster (furinhos em diagonal), gerado aqui
function knitNormal() {
  const S = 64, cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const ctx = cv.getContext("2d"), img = ctx.createImageData(S, S);
  const h = (x, y) => {
    const u = (x / S) * Math.PI * 2 * 4, v = (y / S) * Math.PI * 2 * 4;
    const rib = Math.cos(u + v * 0.5) * 0.5 + 0.5;
    const hole = Math.max(0, Math.cos(u * 2) * Math.cos(v * 2));
    return rib * 0.6 - hole ** 3 * 0.9;
  };
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = h((x + 1) % S, y) - h((x - 1 + S) % S, y), dy = h(x, (y + 1) % S) - h(x, (y - 1 + S) % S);
      const n = new THREE.Vector3(-dx, -dy, 0.9).normalize(), k = 4 * (y * S + x);
      img.data[k] = (n.x * 0.5 + 0.5) * 255;
      img.data[k + 1] = (n.y * 0.5 + 0.5) * 255;
      img.data[k + 2] = (n.z * 0.5 + 0.5) * 255;
      img.data[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(220, 220);
  return t;
}

// uma malha do modelo do jogo (extrair_modelos.py) como geometria do three.js
function gameGeometry(m, part) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(m.positions, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(m.normals, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(m.uvs, 2));
  const idx = m.indices.slice();
  // o Fox Engine enrola os triângulos no sentido horário; o three.js espera o anti-horário
  for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]];
  g.setIndex(idx);
  g.translate(0, -0.95, 0);
  g.userData.part = part;
  return g;
}

// ---- cena -----------------------------------------------------------------------------------

export class Kit3D {
  constructor(host) {
    this.host = host;
    this.collar = "crew";
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }));
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.domElement.className = "kit3d";
    host.appendChild(r.domElement);

    const scene = (this.scene = new THREE.Scene());
    const pm = new THREE.PMREMGenerator(r);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.55;

    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(-1.2, 1.9, 2.2);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = key.shadow.camera.bottom = -1.0;
    key.shadow.camera.right = key.shadow.camera.top = 1.0;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.01;
    key.shadow.radius = 4;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xdfe8ff, 1.3);
    rim.position.set(1.8, 1.2, -1.6);
    scene.add(rim);
    const fill = new THREE.DirectionalLight(0xffffff, 0.45);
    fill.position.set(1.6, 0.2, 1.4);
    scene.add(fill);

    const ground = new THREE.Mesh(new THREE.CircleGeometry(0.9, 48), new THREE.ShadowMaterial({ opacity: 0.22 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.875;
    ground.receiveShadow = true;
    scene.add(ground);

    this.camera = new THREE.PerspectiveCamera(28, 1, 0.05, 20);
    this.camera.position.set(0, 0.02, 3.3);
    const c = (this.controls = new OrbitControls(this.camera, r.domElement));
    c.target.set(0, -0.12, 0);
    c.enableDamping = true;
    c.enablePan = false;
    c.minDistance = 1.0;
    c.maxDistance = 4.5;
    c.minPolarAngle = 0.55;
    c.maxPolarAngle = 1.95;
    c.update();

    this.map = new THREE.Texture();
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = r.capabilities.getMaxAnisotropy();
    const knit = knitNormal();
    const mat = (side) => new THREE.MeshPhysicalMaterial({
      map: this.map, normalMap: knit, normalScale: new THREE.Vector2(0.28, 0.28), roughness: 0.78,
      sheen: 0.6, sheenRoughness: 0.75, sheenColor: new THREE.Color(0x777777), side,
    });
    this.outer = mat(THREE.FrontSide);
    // o avesso (visto pela gola e pelas mangas) um pouco mais escuro
    this.inner = mat(THREE.BackSide);
    this.inner.color = new THREE.Color(0x8a8a8a);
    this.both = mat(THREE.DoubleSide);
    this.group = new THREE.Group();
    scene.add(this.group);
    this.game = null;
    this.collarModel = 1;
    this.collarGeo = null;
    const sockMat = () => new THREE.MeshPhysicalMaterial({
      color: 0xffffff, normalMap: knit, normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.85,
      sheen: 0.5, sheenRoughness: 0.8, sheenColor: new THREE.Color(0x666666),
    });
    this.sockMat = sockMat();
    this.bandMat = sockMat();
    this.sockGeo = sockGeometry();
    this.build();
    this.loadGameModel();

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      c.update();
      r.render(scene, this.camera);
    };
    loop();
  }

  // o modelo do próprio jogo (models/uniforme.json, gerado por tools/extrair_modelos.py a partir
  // do dt35_g4.cpk do usuário); sem ele fica a malha aproximada
  async loadGameModel() {
    try {
      const r = await fetch("models/uniforme.json");
      if (!r.ok) return;
      const data = await r.json();
      this.game = Object.entries(data.partes).flatMap(([part, ms]) => ms.map((m) => gameGeometry(m, part)));
      this.build();
      this.host.dispatchEvent(new Event("kit3d-model"));
    } catch (e) { /* sem modelo do jogo: segue a malha aproximada */ }
  }

  addSocks() {
    for (const x of [-0.108, 0.108]) {
      for (const [g, mat] of [[this.sockGeo.band, this.bandMat], [this.sockGeo.leg, this.sockMat], [this.sockGeo.foot, this.sockMat]]) {
        const m = new THREE.Mesh(g, mat);
        m.position.set(x, -0.405, 0.005);
        m.castShadow = m.receiveShadow = true;
        this.group.add(m);
      }
    }
  }

  // cor do meião e da faixa do topo
  setSocks(color, band) {
    this.sockMat.color.set(color);
    this.bandMat.color.set(band || color);
  }

  // a gola do jogo de número n (models/golas/<n>.json), a do config.txt do Kit Server
  async setCollarModel(n) {
    n = Number(n) || 1;
    if (n === this.collarModel && this.collarGeo) return;
    this.collarModel = n;
    try {
      const r = await fetch(`models/golas/${n}.json`);
      if (!r.ok || n !== this.collarModel) return;
      this.collarGeo = (await r.json()).map((m) => gameGeometry(m, "gola"));
      this.build();
    } catch (e) { /* sem as golas extraídas: fica a do modelo */ }
  }

  build() {
    this.group.clear();
    this.addSocks();
    if (this.game) {
      const parts = this.game.filter((g) => !(this.collarGeo && g.userData.part === "gola")).concat(this.collarGeo || []);
      for (const g of parts) {
        // o calção tem abas que dobram para dentro: os dois lados na mesma cor
        const mats = g.userData.part === "calcao" ? [this.both] : [this.outer, this.inner];
        for (const m of mats) {
          const mesh = new THREE.Mesh(g, m);
          mesh.castShadow = m === this.outer;
          mesh.receiveShadow = true;
          this.group.add(mesh);
        }
      }
      return;
    }
    const add = (g) => {
      for (const m of [this.outer, this.inner]) {
        const mesh = new THREE.Mesh(g, m);
        mesh.castShadow = m === this.outer;
        mesh.receiveShadow = true;
        this.group.add(mesh);
      }
    };
    const t = torso(this.collar);
    t.parts.forEach(add);
    add(collarBand(t.ring));
    add(sleeve(1));
    add(sleeve(-1));
    add(leg(1));
    add(leg(-1));
  }

  setCollar(v) {
    if (v === this.collar) return;
    this.collar = v;
    this.build();
  }

  setTexture(url) {
    const img = new Image();
    img.onload = () => {
      this.map.image = img;
      this.map.needsUpdate = true;
    };
    img.src = url;
  }

  view(side) {
    const d = this.camera.position.distanceTo(this.controls.target);
    this.camera.position.set(0, 0.02, side === "back" ? -d : d);
    this.controls.update();
  }

  // vista fixa de frente ou de costas (as vistas Frente e Costas): sem girar nem aproximar
  fixed(side) {
    this.controls.enabled = false;
    this.camera.position.set(0, 0.02, side === "back" ? -3.3 : 3.3);
    this.controls.target.set(0, -0.12, 0);
    this.controls.update();
  }

  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

window.Kit3D = Kit3D;
window.dispatchEvent(new Event("kit3d-ready"));
