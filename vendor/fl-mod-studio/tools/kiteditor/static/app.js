"use strict";
// Editor de kits do spfl-mods. A ilustração é própria; o desenho do corpo e a textura do jogo vêm
// do servidor (biblioteca de desenhos do FL Mod Studio), com as mesmas regras de cor por parte.

const W = 520;
const mirror = (d) => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${+(W - x).toFixed(1)} ${y}`);

const SHAPE = {
  body: "M222 70 Q260 104 298 70 L338 84 Q345 122 342 166 L346 378 Q260 392 174 378 L178 166 Q175 122 182 84 Z",
  bodyV: "M222 70 L260 120 L298 70 L338 84 Q345 122 342 166 L346 378 Q260 392 174 378 L178 166 Q175 122 182 84 Z",
  bodyBack: "M222 70 Q260 82 298 70 L338 84 Q345 122 342 166 L346 378 Q260 392 174 378 L178 166 Q175 122 182 84 Z",
  sleeveR: "M338 84 Q380 98 406 150 L378 200 Q360 180 342 166 Q345 122 338 84 Z",
  cuffR: "M420 140 L382 214 L367 195 L396 143 Z",
  neckback: "M222 70 Q260 52 298 70 Q260 92 222 70 Z",
  neckbackV: "M222 70 Q260 52 298 70 L260 120 Z",
  collar: "M216 67 Q260 113 304 67 L297 64 Q260 100 223 64 Z M222 70 Q260 54 298 70 L296 66 Q260 49 224 66 Z",
  collarV: "M214 66 L260 129 L306 66 L297 64 L260 115 L223 64 Z M222 70 Q260 54 298 70 L296 66 Q260 49 224 66 Z",
  collarBack: "M217 67 Q260 90 303 67 L298 63 Q260 79 222 63 Z",
  shorts: "M184 404 L336 404 L352 514 Q306 522 270 518 L260 454 L250 518 Q214 522 168 514 Z",
  waist: "M176 398 L344 398 L345 419 L175 419 Z",
};
SHAPE.sleeveL = mirror(SHAPE.sleeveR);
SHAPE.cuffL = mirror(SHAPE.cuffR);

// onde o desenho do corpo e os logos ficam na ilustração (seguem o mapa da textura do kitmaker)
const PANEL_BOX = { x: 129, y: 72, w: 262, h: 310 };
// os logos nas vistas planas, convertidos das posições da textura (server.py, medidas em
// uniformes do FL27): x = 129 + (tx - 640) * 262 / 768, y = 72 + (ty - 905) * 310 / 900
const LOGO_BOX = {
  crest: { x: 285, y: 138, w: 34, h: 34 },
  brand: { x: 205, y: 143, w: 27, h: 27 },
  sponsor: { x: 196, y: 178, w: 130, h: 48 },
  shorts: { x: 306, y: 484, w: 20, h: 20 },
};

const SLOTS = [
  { key: "body", label: "Corpo" },
  { key: "second", label: "Secundária" },
  { key: "trim", label: "Detalhes" },
  { key: "shorts", label: "Short" },
  { key: "socks", label: "Meião" },
  { key: "socksTop", label: "Faixa do meião" },
];

const DEFAULT = {
  name: "Meu clube · Titular",
  pattern: "stripes-7",
  body: "#ffffff", second: "#0031a4", trim: "#0031a4", shorts: null,
  collar: "crew", view: "front", family: "all", slot: "body",
  logos: { crest: null, brand: null, sponsor: null },
  base: null, baseName: "", team: "", teamName: "", variant: "p1", socks: null, socksTop: null, collarModel: 1,
};

let S = load();
let LIB = { patterns: [], palette: [] };
let BY = {};
let CLUBS = [];          // [[id, nome], ...] do jogo e do mundo, dentro do FL Mod Studio

// dentro do FL Mod Studio: lista de clubes e "Instalar no jogo" (GET /api/suite)
async function suite() {
  let info;
  try { info = await (await fetch("/api/suite")).json(); } catch { return; }
  GAME_MODEL = !!info.models;
  if (!info.suite) return;
  document.body.classList.add("in-suite");
  $("#brandSub").textContent = info.world ? `FL Mod Studio · ${info.world}` : "FL Mod Studio";
  if (info.install) {
    $("#btnInstall").hidden = false;
    $("#btnKitServer").classList.remove("primary");
    $("#btnKitServer").classList.add("ghost");
    $("#kitServerHint").textContent = "Instalar no jogo grava o uniforme na biblioteca do Kit Server e a linha do clube no map.txt. O zip é a mesma pasta, para guardar ou compartilhar.";
  }
  loadClubs();
}

async function loadClubs() {
  try { CLUBS = await (await fetch("/api/clubs")).json(); } catch { CLUBS = []; }
  if (CLUBS.length) {
    const dl = $("#clubList");
    const frag = document.createDocumentFragment();
    for (const [id, name] of CLUBS) {
      const o = document.createElement("option");
      o.value = `${name} (${id})`;
      frag.appendChild(o);
    }
    dl.replaceChildren(frag);
    $("#club").hidden = false;
    const c = CLUBS.find((x) => String(x[0]) === String(S.team));
    if (c) { $("#club").value = `${c[1]} (${c[0]})`; S.teamName = c[1]; }
  }
}
const $ = (s) => document.querySelector(s);

function load() {
  try {
    const s = JSON.parse(localStorage.getItem("spfl-kit") || "null");
    if (s && s.pattern) return { ...DEFAULT, ...s, logos: { ...DEFAULT.logos, ...(s.logos || {}) } };
  } catch (e) { /* estado salvo ilegível: começa do padrão */ }
  return structuredClone(DEFAULT);
}
function save() {
  try { localStorage.setItem("spfl-kit", JSON.stringify(S)); }
  catch (e) {
    // a textura importada e os logos podem passar do limite do navegador: guarda sem eles
    try { localStorage.setItem("spfl-kit", JSON.stringify({ ...S, base: null, baseName: "" })); }
    catch (e2) { localStorage.setItem("spfl-kit", JSON.stringify({ ...S, base: null, baseName: "", logos: {} })); }
  }
}

// ---- cores ----------------------------------------------------------------------------------
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgbHex = (c) => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const shade = (h, k) => rgbHex(hexRgb(h).map((v) => v * k));
const lum = (h) => { const [r, g, b] = hexRgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };

function roles() {
  const p = BY[S.pattern] || { sleeves: "b", shorts: "t", collar: "t", cuffs: "t", name: "plain" };
  const r = (k) => ({ b: S.body, s: S.second, t: S.trim, h: S.second }[k]);
  let shorts = S.shorts || r(p.shorts);
  if (!S.shorts && shorts === S.body && p.name === "plain") shorts = S.second !== S.body ? S.second : S.trim;
  let collar = r(p.collar); if (collar === S.body) collar = S.second;
  let cuffs = r(p.cuffs); if (cuffs === S.body) cuffs = S.second;
  // meião automático: a cor do corpo, como o kitpics do Mod Studio põe no config.txt
  const socks = S.socks || S.body;
  // faixa automática: a cor dos detalhes, se for outra; senão a do meião
  const socksTop = S.socksTop || (S.trim !== socks ? S.trim : socks);
  return { sleeves: r(p.sleeves), hoopSleeves: p.sleeves === "h", shorts, collar, cuffs, socks, socksTop };
}

const kitWords = () => `${S.pattern} ${S.body} ${S.second} ${S.trim}` + (S.shorts ? ` ${S.shorts}` : "");
const panelUrl = (pattern, w, view) =>
  `/api/panel.png?kit=${encodeURIComponent(`${pattern} ${S.body} ${S.second} ${S.trim}`)}` + (w ? `&w=${w}` : "") + (view ? `&view=${view}` : "");

// ---- ilustração -----------------------------------------------------------------------------
function hoops(g, side, color) {
  g.innerHTML = "";
  if (!color) return;
  let a = [406, 150], b = [378, 200];
  if (side === "l") { a = [W - a[0], a[1]]; b = [W - b[0], b[1]]; }
  const ex = b[0] - a[0], ey = b[1] - a[1], el = Math.hypot(ex, ey);
  const e = [ex / el, ey / el];
  let n = [-e[1], e[0]];
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if ((260 - mid[0]) * n[0] + (100 - mid[1]) * n[1] < 0) n = [-n[0], -n[1]];
  for (const [t0, t1] of [[24, 38], [58, 72]]) {
    const pts = [[a, -40, t0], [b, 40, t0], [b, 40, t1], [a, -40, t1]]
      .map(([p, s, t]) => `${p[0] + e[0] * s + n[0] * t},${p[1] + e[1] * s + n[1] * t}`).join(" ");
    const poly = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
    poly.setAttribute("points", pts);
    poly.setAttribute("fill", color);
    g.appendChild(poly);
  }
}

function setImg(el, href, box) {
  if (!href) { el.removeAttribute("href"); el.setAttribute("width", 0); return; }
  el.setAttribute("href", href);
  for (const k of ["x", "y"]) el.setAttribute(k, box[k]);
  el.setAttribute("width", box.w);
  el.setAttribute("height", box.h);
}

function drawKit() {
  const host = $("#canvas");
  let svg = host.querySelector("svg.kit");
  if (!svg) {
    host.innerHTML = "";
    svg = $("#tplKit").content.firstElementChild.cloneNode(true);
    host.appendChild(svg);
  }
  const back = S.view === "back";
  const R = roles();
  const body = back ? SHAPE.bodyBack : S.collar === "v" ? SHAPE.bodyV : SHAPE.body;
  const set = (cls, d) => svg.querySelectorAll("." + cls).forEach((p) => p.setAttribute("d", d));
  set("p-body", body);
  set("p-sleeveL", SHAPE.sleeveL);
  set("p-sleeveR", SHAPE.sleeveR);
  set("p-cuffL", SHAPE.cuffL);
  set("p-cuffR", SHAPE.cuffR);
  set("p-shorts", SHAPE.shorts);
  // meião: canela com panturrilha e a dobra do topo
  const sock = (cx) => `M${cx - 23} 540 L${cx + 23} 540 Q${cx + 29} 602 ${cx + 19} 662 L${cx + 16} 694 Q${cx} 700 ${cx - 16} 694 L${cx - 19} 662 Q${cx - 29} 602 ${cx - 23} 540 Z`;
  set("p-sockL", sock(214));
  set("p-sockR", sock(306));
  set("p-waist", SHAPE.waist);
  set("p-neckback", back ? "" : S.collar === "v" ? SHAPE.neckbackV : SHAPE.neckback);
  set("p-collar", back ? SHAPE.collarBack : S.collar === "v" ? SHAPE.collarV : SHAPE.collar);

  const fill = (cls, c) => svg.querySelectorAll("." + cls).forEach((p) => p.setAttribute("fill", c));
  fill("fill-body", S.body);
  fill("fill-inner", shade(S.body, lum(S.body) > 0.5 ? 0.72 : 0.6));
  fill("fill-sleeve", R.hoopSleeves ? S.second : R.sleeves);
  fill("fill-cuff", R.cuffs);
  fill("fill-collar", R.collar);
  fill("fill-shorts", R.shorts);
  fill("fill-shorts-dark", shade(R.shorts, 0.82));
  fill("fill-socks", R.socks);
  fill("fill-socks-dark", shade(R.socks, 0.8));
  fill("fill-socks-top", R.socksTop);
  hoops(svg.querySelector(".hoops-l"), "l", R.hoopSleeves ? S.body : null);
  hoops(svg.querySelector(".hoops-r"), "r", R.hoopSleeves ? S.body : null);

  setImg(svg.querySelector("image.pattern"), panelUrl(S.pattern, 520, back ? "back" : null), PANEL_BOX);
  setImg(svg.querySelector(".logo-crest"), back ? null : S.logos.crest, LOGO_BOX.crest);
  setImg(svg.querySelector(".logo-brand"), back ? null : S.logos.brand, LOGO_BOX.brand);
  setImg(svg.querySelector(".logo-sponsor"), back ? null : S.logos.sponsor, LOGO_BOX.sponsor);
  setImg(svg.querySelector(".logo-shorts"), back ? null : S.logos.crest, LOGO_BOX.shorts);
}

let texUrl = null, texTimer = null, texSeq = 0;
const texBody = () => ({ kit: kitWords(), crest: S.logos.crest, sponsor: S.logos.sponsor, brand: S.logos.brand, base: S.base });
async function texture() {
  const r = await fetch("/api/texture.png", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(texBody()),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.blob();
}
// a textura do jogo, pedida ao servidor sem pressa (uma vez por rajada de mudanças)
function withTexture(use) {
  clearTimeout(texTimer);
  const seq = ++texSeq;
  texTimer = setTimeout(async () => {
    try {
      const blob = await texture();
      if (seq !== texSeq) return;
      if (texUrl) URL.revokeObjectURL(texUrl);
      texUrl = URL.createObjectURL(blob);
      use(texUrl);
    } catch (e) { toast("Não consegui gerar a textura: " + e.message); }
  }, 150);
}
function drawTexture() {
  const host = $("#canvas");
  if (!host.querySelector("img.texture")) host.innerHTML = '<img class="texture" alt="Textura do uniforme">';
  withTexture((url) => { const img = host.querySelector("img.texture"); if (img) img.src = url; });
}

// a vista 3D (kit3d.js, módulo): monta uma vez e troca só a textura e a gola
let k3d = null;
// com o modelo do jogo extraído (GET /api/suite), Frente e Costas também são o 3D, parado
let GAME_MODEL = false;
function draw3D(side) {
  const host = $("#canvas");
  if (!window.Kit3D) { window.addEventListener("kit3d-ready", () => render(), { once: true }); return; }
  if (!k3d || !host.contains(k3d.host)) {
    if (k3d) k3d.dispose();
    const hint = side ? "Vista parada · use 3D (prévia) para girar" : "Arraste para girar · role para aproximar";
    host.innerHTML = `<div class="stage3d"></div><p class="hint3d">${hint}</p>`;
    k3d = new window.Kit3D(host.querySelector(".stage3d"));
    if (side) k3d.fixed(side);
  }
  k3d.setCollar(S.collar);
  k3d.setCollarModel(S.collarModel);
  k3d.setSocks(roles().socks, roles().socksTop);
  withTexture((url) => k3d && k3d.setTexture(url));
}

function render() {
  // com uma textura importada não há desenho para as vistas planas: mostra em 3D
  if (S.base && !GAME_MODEL && (S.view === "front" || S.view === "back")) S.view = "3d";
  if (S.view === "texture") drawTexture();
  else if (S.view === "3d") draw3D();
  else if (GAME_MODEL) draw3D(S.view);
  else drawKit();
  document.querySelectorAll('#views [data-v="front"], #views [data-v="back"]').forEach((b) => { b.hidden = !!S.base && !GAME_MODEL; });
  $("#baseInfo").hidden = !S.base;
  $("#baseName").textContent = S.baseName || "textura importada";
  document.body.classList.toggle("has-base", !!S.base);
  const p = BY[S.pattern];
  const n = p ? LIB.patterns.filter((q) => q.family === p.family) : [];
  $("#meta").textContent = p ? `${p.family_name} · modelo ${n.indexOf(p) + 1} de ${n.length}` : "";
  document.querySelectorAll("#views button").forEach((b) => b.classList.toggle("on", b.dataset.v === S.view));
  document.querySelectorAll("#collar button").forEach((b) => b.classList.toggle("on", b.dataset.v === S.collar));
  renderSlots();
  renderLogos();
  $("#collarNum").textContent = S.collarModel;
  save();
}

// ---- controles ------------------------------------------------------------------------------
function renderSlots() {
  const R = roles();
  $("#slots").innerHTML = SLOTS.map(({ key, label }) => {
    const derived = key === "shorts" || key === "socks" || key === "socksTop";
    const auto = derived && !S[key];
    const c = derived ? R[key] : S[key];
    return `<label class="slot${S.slot === key ? " on" : ""}" data-k="${key}">
      <span class="sw" style="background:${c}"></span>
      <span><span class="lbl">${label}${auto ? " (auto)" : ""}</span><br><span class="hex">${c.toUpperCase()}</span></span>
      <input type="color" value="${c}"></label>`;
  }).join("");
}

function setColor(key, c) {
  S[key] = c;
  if (key === "body" || key === "second" || key === "trim") refreshThumbs();
  render();
}

function renderLogos() {
  document.querySelectorAll(".logo-slot").forEach((el) => {
    const v = S.logos[el.dataset.slot];
    el.classList.toggle("has", !!v);
    el.style.backgroundImage = v ? `url(${v}), conic-gradient(#e9edf1 25%, #d3d9e0 0 50%, #e9edf1 0 75%, #d3d9e0 0)` : "";
  });
}

function renderFamilies() {
  const fams = [["all", "Todos"]];
  for (const p of LIB.patterns) if (!fams.some(([f]) => f === p.family)) fams.push([p.family, p.family_name]);
  $("#families").innerHTML = fams.map(([f, n]) =>
    `<button data-f="${f}" class="${S.family === f ? "on" : ""}">${n}</button>`).join("");
}

const SHIRT_MASK = (() => {
  const d = [SHAPE.body, SHAPE.sleeveL, SHAPE.sleeveR].join(" ");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="100 60 320 340"><path d="${d}" fill="#000"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
})();

function renderGrid() {
  const list = LIB.patterns.filter((p) => S.family === "all" || p.family === S.family);
  $("#patCount").textContent = list.length;
  $("#grid").innerHTML = list.map((p) =>
    `<button class="thumb${p.name === S.pattern ? " on" : ""}" data-p="${p.name}" title="${p.family_name}"><div class="shirt"></div></button>`).join("");
  refreshThumbs();
}

function refreshThumbs() {
  const r = (k, p) => ({ b: S.body, s: S.second, t: S.trim, h: S.second }[p[k]]);
  document.querySelectorAll("#grid .thumb").forEach((t) => {
    const p = BY[t.dataset.p];
    const sh = t.firstElementChild;
    sh.style.backgroundColor = r("sleeves", p);
    sh.style.backgroundImage = `url(${panelUrl(p.name, 96)})`;
  });
}

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function randomKit() {
  const pal = LIB.palette;
  const body = pick(pal);
  const far = pal.filter((c) => Math.abs(lum(c) - lum(body)) > 0.35);
  S.pattern = pick(LIB.patterns).name;
  S.body = body;
  S.second = pick(far.length ? far : pal);
  S.trim = Math.random() < 0.5 ? S.second : pick(pal);
  S.shorts = null;
  renderGrid();
  render();
}

function toast(msg, ms = 3500) {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

function readFile(file) {
  return new Promise((ok, fail) => {
    const fr = new FileReader();
    fr.onload = () => ok(fr.result);
    fr.onerror = fail;
    fr.readAsDataURL(file);
  });
}

function wire() {
  $("#kitName").value = S.name;
  $("#kitName").addEventListener("input", (e) => { S.name = e.target.value; save(); });

  $("#slots").addEventListener("click", (e) => {
    const s = e.target.closest(".slot");
    if (s) { S.slot = s.dataset.k; renderSlots(); }
  });
  $("#slots").addEventListener("input", (e) => {
    if (e.target.type === "color") setColor(e.target.closest(".slot").dataset.k, e.target.value);
  });
  $("#palette").innerHTML = LIB.palette.map((c) => `<button style="background:${c}" data-c="${c}" title="${c}"></button>`).join("");
  $("#palette").addEventListener("click", (e) => { const c = e.target.dataset.c; if (c) setColor(S.slot, c); });
  $("#btnSwap").addEventListener("click", () => { [S.body, S.second] = [S.second, S.body]; refreshThumbs(); render(); });

  $("#collar").addEventListener("click", (e) => { const v = e.target.dataset.v; if (v) { S.collar = v; render(); } });
  // a gola do jogo: os números de models/golas/index.json (extrair_modelos.py), senão 1..138
  let golas = Array.from({ length: 138 }, (_, i) => i + 1);
  fetch("models/golas/index.json").then((r) => (r.ok ? r.json() : null)).then((l) => { if (l && l.length) golas = l; }).catch(() => {});
  const stepCollar = (d) => {
    const i = Math.max(0, golas.indexOf(Number(S.collarModel)));
    S.collarModel = golas[(i + d + golas.length) % golas.length];
    render();
  };
  $("#collarPrev").addEventListener("click", () => stepCollar(-1));
  $("#collarNext").addEventListener("click", () => stepCollar(1));
  $("#views").addEventListener("click", (e) => {
    const v = e.target.dataset.v;
    if (v) { if (k3d) { k3d.dispose(); k3d = null; } S.view = v; $("#canvas").innerHTML = ""; render(); }
  });

  $("#families").addEventListener("click", (e) => {
    const f = e.target.dataset.f;
    if (f) { S.family = f; renderFamilies(); renderGrid(); save(); }
  });
  $("#grid").addEventListener("click", (e) => {
    const t = e.target.closest(".thumb");
    if (!t) return;
    S.pattern = t.dataset.p;
    document.querySelectorAll("#grid .thumb").forEach((b) => b.classList.toggle("on", b === t));
    render();
  });

  document.querySelectorAll(".logo-slot").forEach((el) => {
    el.querySelector("input").addEventListener("change", async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      S.logos[el.dataset.slot] = await readFile(f);
      e.target.value = "";
      render();
    });
    el.querySelector(".x").addEventListener("click", (e) => {
      e.preventDefault();
      S.logos[el.dataset.slot] = null;
      render();
    });
  });

  $("#baseFile").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try {
      let url;
      if (/\.ftex$/i.test(f.name)) {
        const r = await fetch("/api/ftex.png", { method: "POST", body: f });
        if (!r.ok) throw new Error("não consegui ler esse .ftex");
        url = await readFile(await r.blob());
      } else {
        url = await readFile(f);
      }
      S.base = url;
      S.baseName = f.name;
      if (S.view !== "texture" && !GAME_MODEL) { if (k3d) { k3d.dispose(); k3d = null; } $("#canvas").innerHTML = ""; S.view = "3d"; }
      render();
    } catch (err) { toast("Não consegui abrir a textura: " + err.message); }
  });
  $("#btnBaseOff").addEventListener("click", () => { S.base = null; S.baseName = ""; render(); });

  $("#team").value = S.team || "";
  $("#variant").value = S.variant || "p1";
  $("#team").addEventListener("input", (e) => {
    S.team = e.target.value.replace(/\D+/g, ""); e.target.value = S.team;
    const c = CLUBS.find((x) => String(x[0]) === S.team);
    S.teamName = c ? c[1] : "";
    $("#club").value = c ? `${c[1]} (${c[0]})` : "";
    save();
  });
  $("#variant").addEventListener("change", (e) => { S.variant = e.target.value; save(); });
  $("#club").addEventListener("change", (e) => {
    const v = e.target.value.trim();
    const hit = CLUBS.find((c) => `${c[1]} (${c[0]})` === v) || CLUBS.find((c) => c[1].toLowerCase() === v.toLowerCase())
      || (/^\d+$/.test(v) ? CLUBS.find((c) => String(c[0]) === v) || [Number(v), ""] : null);
    if (!hit) { toast("Clube não encontrado. Escolha um da lista ou digite o id."); return; }
    S.team = String(hit[0]); S.teamName = hit[1];
    $("#team").value = S.team;
    e.target.value = hit[1] ? `${hit[1]} (${hit[0]})` : S.team;
    save();
  });
  $("#btnInstall").addEventListener("click", async (e) => {
    if (!S.team) { toast("Escolha o clube."); $("#club").focus(); return; }
    const b = e.target;
    b.disabled = true;
    b.textContent = "Instalando…";
    try {
      const r = await fetch("/api/install", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...texBody(), team: S.team, var: S.variant, collar: S.collarModel,
          shortsColor: roles().shorts, socksColor: roles().socks, name: S.teamName || "" }),
      });
      if (!r.ok) throw new Error(await r.text());
      const out = await r.json();
      toast(out.msg, out.ok ? 7000 : 9000);
    } catch (err) { toast("Não consegui instalar: " + err.message); }
    b.disabled = false;
    b.textContent = "Instalar no jogo";
  });

  $("#btnKitServer").addEventListener("click", async (e) => {
    if (!S.team) { toast("Informe o id do clube no jogo."); $("#team").focus(); return; }
    const b = e.target;
    b.disabled = true;
    try {
      const r = await fetch("/api/kitserver.zip", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...texBody(), team: S.team, var: S.variant, collar: S.collarModel,
          shortsColor: roles().shorts, socksColor: roles().socks }),
      });
      if (!r.ok) throw new Error(await r.text());
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await r.blob());
      a.download = `kitserver-${S.team}-${S.variant}.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (err) { toast("Não consegui gerar o pacote: " + err.message); }
    b.disabled = false;
  });

  $("#btnRandom").addEventListener("click", randomKit);
  $("#btnExport").addEventListener("click", async (e) => {
    const b = e.target;
    b.disabled = true;
    b.textContent = "Gerando…";
    try {
      const blob = await texture();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = (S.name || "kit").replace(/[^\w\- ·]+/g, "").trim().replace(/\s+/g, "_") + ".png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (err) { toast("Não consegui gerar a textura: " + err.message); }
    b.disabled = false;
    b.textContent = "Baixar textura PNG";
  });
}

(async function start() {
  document.documentElement.style.setProperty("--shirt-mask", SHIRT_MASK);
  LIB = await (await fetch("/api/patterns")).json();
  BY = Object.fromEntries(LIB.patterns.map((p) => [p.name, p]));
  if (!BY[S.pattern]) S.pattern = "stripes-7";
  await suite();
  wire();
  renderFamilies();
  renderGrid();
  render();
})();
