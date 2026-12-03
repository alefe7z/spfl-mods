"use strict";
// A folha do uniforme (vista Frente e costas), em vetor (SVG), sobre o desenho base do usuário:
// static/base2d.svg (CorelDRAW, 03/12/2026). Usa do app.js: S, roles(), panelUrl(), shade(), lum(), BY.
//
// O desenho traz as costas à esquerda e a frente à direita, cada uma com camisa, calção e meiões;
// a frente é a cópia das costas deslocada para a direita (FRONT_DX). Os <path> do arquivo, na ordem
// (trocar o desenho mantendo a ordem basta; F = frente, C = costas):
//   0 F, 1 C    o avesso da barra de trás, visto por baixo da camisa
//   2 C         a camisa das costas, com as mangas
//   3 F         o avesso da nuca, visto pelo decote da frente (a borda de cima é a gola das costas)
//   4 F         a gola
//   5 F         a camisa da frente, com as mangas
//   6 F, 7 C    o calção
//   8 F, 9 C    boca da manga esquerda (o avesso);  10 F, 11 C  a da direita
//   12 F, 13 C  boca da perna esquerda (o avesso);  14 F, 15 C  a da direita
//   16 F, 17 C  o cós de trás, visto por cima
//   18 F, 19 C  meião esquerdo, perna com o pé;  20 F, 21 C  a faixa dele
//   22 F, 23 C  faixa do meião direito;          24 F, 25 C  a perna com o pé
// Os <text> do arquivo ("Costas", "Frente") entram na folha como títulos das vistas.

const PARTS = {
  hem: [0, 1], shirt: [5, 2], neckIn: [3, 3], collar: [4, 4], shorts: [6, 7],
  mouthL: [8, 9], mouthR: [10, 11], legL: [12, 13], legR: [14, 15], waist: [16, 17],
  sockL: [18, 19], sockBandL: [20, 21], sockBandR: [22, 23], sockR: [24, 25],
};
let BASE = null;                   // os "d" dos paths do base2d.svg
let LABELS = [];                   // os textos do base2d.svg
let VIEWBOX = [0, 0, 47240, 22495];
const NPARTS = 26;
const MID = 6631;                  // o meio da camisa e do calção das costas
let FRONT_DX = 29999.43;           // a frente = as costas + FRONT_DX em x (medido no arquivo)

fetch("base2d.svg").then((r) => r.text()).then((t) => {
  const doc = new DOMParser().parseFromString(t, "image/svg+xml");
  const own = (e) => !e.closest("font, defs");           // não os glifos da fonte embutida
  BASE = [...doc.querySelectorAll("path")].filter(own).map((p) => p.getAttribute("d"));
  LABELS = [...doc.querySelectorAll("text")].filter(own).map((e) =>
    ({ x: +e.getAttribute("x"), y: +e.getAttribute("y"), text: e.textContent.trim() }));
  const vb = (doc.documentElement.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(Number);
  if (vb.length === 4 && vb.every(isFinite)) VIEWBOX = vb;
  const a = BASE[PARTS.mouthL[0]], b = BASE[PARTS.mouthL[1]];
  const m0 = (d) => +(/^M\s*(-?[\d.]+)/.exec(d || "") || [0, NaN])[1];
  if (isFinite(m0(a) - m0(b))) FRONT_DX = m0(a) - m0(b);
  if (typeof render === "function" && S.view === "front") render();
}).catch(() => { BASE = []; });

// os pontos absolutos de um path (M, C, L, Z; maiúsculas ou minúsculas) em trechos cúbicos
function cubics(d) {
  const tok = d.match(/[MmCcLlZz]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) || [];
  const out = [];
  let i = 0, cmd = "", x = 0, y = 0, sx = 0, sy = 0;
  const num = () => +tok[i++];
  while (i < tok.length) {
    if (/[A-Za-z]/.test(tok[i])) cmd = tok[i++];
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? x : 0, oy = rel ? y : 0;
    if (cmd === "M" || cmd === "m") { x = ox + num(); y = oy + num(); sx = x; sy = y; cmd = rel ? "l" : "L"; }
    else if (cmd === "C" || cmd === "c") {
      const p = [ox + num(), oy + num(), ox + num(), oy + num(), ox + num(), oy + num()];
      out.push({ a: [x, y], c: p }); x = p[4]; y = p[5];
    } else if (cmd === "L" || cmd === "l") {
      const nx = ox + num(), ny = oy + num();
      out.push({ a: [x, y], c: [x, y, nx, ny, nx, ny] }); x = nx; y = ny;
    } else { x = sx; y = sy; }                            // Z
  }
  return out;
}

// a borda de cima de um path (os trechos mais deitados que em pé, no alto), como linha aberta
function topEdge(d, dx = 0) {
  const cs = cubics(d);
  if (!cs.length) return "";
  const top = Math.min(...cs.map((s) => s.a[1]));
  const ok = cs.map((s) => Math.max(s.a[1], s.c[5]) < top + 400 && Math.abs(s.c[4] - s.a[0]) > Math.abs(s.c[5] - s.a[1]));
  let best = [0, 0];
  for (let i = 0; i < cs.length;) {
    if (!ok[i]) { i++; continue; }
    let j = i;
    while (j < cs.length && ok[j]) j++;
    if (j - i > best[1] - best[0]) best = [i, j];
    i = j;
  }
  const f = (v, k) => (k % 2 ? v : v + dx).toFixed(1);
  const run = cs.slice(...best);
  return run.length ? `M${f(run[0].a[0], 0)} ${f(run[0].a[1], 1)}` + run.map((s) => " C" + s.c.map(f).join(" ")).join("") : "";
}

// um path deslocado em x (só os comandos absolutos mudam)
function shiftX(d, dx) {
  if (!dx) return d;
  return d.replace(/([MCL])([^MmCcLlZz]*)/g, (_, c, args) => c + (args.match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) || [])
    .map((v, k) => (k % 2 ? v : (+v + dx).toFixed(2))).join(" ") + " ");
}

// as partes de um lado, nas coordenadas das costas (a frente volta FRONT_DX)
function side(back) {
  const o = {};
  for (const [name, [f, b]] of Object.entries(PARTS)) {
    if (back && f === b) continue;                       // a gola e o avesso da nuca são só da frente
    o[name] = shiftX(BASE[back ? b : f] || "", back ? 0 : -FRONT_DX);
  }
  if (back) o.neckTop = topEdge(BASE[PARTS.neckIn[0]], -FRONT_DX);
  return o;
}

// a manga: o lado de fora da costura que vai do ombro à cava (o desenho é uma peça só)
const SLEEVE_CLIP = { l: "M-1000 1000 L3775 1000 L2609 8000 L-1000 8000 Z" };
SLEEVE_CLIP.r = SLEEVE_CLIP.l.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${+(2 * MID - x).toFixed(1)} ${y}`);
// a boca da manga vai de A (em cima, por fora) a B (na cava); N aponta para o ombro
const CUFF = { A: [352, 5730], B: [1336, 7173], N: [0.826, -0.564] };
// o painel do kitmaker sobre a camisa, e os logos nas frações da textura do jogo
// (server.py: x = (tx - 640) / 768, y = (ty - 905) / 900)
const PANEL = { x: 268, y: 2042, w: 12720, h: 12150 };
const frac = (fx, fy) => [PANEL.x + fx * PANEL.w, PANEL.y + fy * PANEL.h];
const LOGOS = {
  crest: { at: frac(0.660, 0.267), s: 1500 },
  brand: { at: frac(0.341, 0.272), s: 1250 },
  sponsor: { at: frac(0.504, 0.419), w: 6200, h: 1900 },
};

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const img = (href, cx, cy, w, h) =>
  href ? `<image href="${esc(href)}" x="${cx - w / 2}" y="${cy - h / 2}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet"/>` : "";
const mx = (side, x) => (side === "l" ? x : 2 * MID - x);

// a cor que aparece sobre `bg`: a dos detalhes se contrastar, senão preto ou branco
function inkOn(bg, prefer) {
  if (prefer && Math.abs(lum(prefer) - lum(bg)) > 0.28) return prefer;
  return lum(bg) > 0.55 ? "#1b1f24" : "#ffffff";
}

// uma faixa paralela à boca da manga, de t0 a t1 para dentro
function cuffBand(side, t0, t1, color) {
  const { A, B, N } = CUFF;
  const q = (p, t) => `${mx(side, p[0] + N[0] * t).toFixed(0)},${(p[1] + N[1] * t).toFixed(0)}`;
  return `<polygon points="${q(A, t0)} ${q(B, t0)} ${q(B, t1)} ${q(A, t1)}" fill="${color}"/>`;
}

function shirt(id, back, R) {
  const d = side(back);
  const sleeveFill = R.hoopSleeves ? S.second : R.sleeves;
  const ink = inkOn(S.body, S.trim);
  const num = String(S.number ?? "10").slice(0, 2);
  const name = String(S.player || "").toUpperCase().slice(0, 14);
  const sleeve = (sd) => `
    <g clip-path="url(#${id}sl${sd})">
      <rect x="-1000" y="1000" width="15400" height="8000" fill="${sleeveFill}"/>
      ${R.hoopSleeves ? cuffBand(sd, 650, 900, S.body) + cuffBand(sd, 1150, 1400, S.body) : ""}
      ${cuffBand(sd, -400, 380, R.cuffs)}
      <rect x="-1000" y="1000" width="15400" height="8000" fill="url(#gSleeve${sd})"/>
    </g>`;
  return `
  <defs>
    <clipPath id="${id}cs"><path d="${d.shirt}"/></clipPath>
    <clipPath id="${id}top"><rect x="-1000" y="0" width="15400" height="2900"/></clipPath>
    <clipPath id="${id}sll"><path d="${SLEEVE_CLIP.l}"/></clipPath>
    <clipPath id="${id}slr"><path d="${SLEEVE_CLIP.r}"/></clipPath>
  </defs>
  ${back ? "" : `<path d="${d.neckIn}" fill="${shade(S.body, lum(S.body) > 0.5 ? 0.8 : 0.68)}" class="ol"/>`}
  <path d="${d.mouthL}" fill="${shade(sleeveFill, 0.7)}" class="ol"/>
  <path d="${d.mouthR}" fill="${shade(sleeveFill, 0.7)}" class="ol"/>
  <path d="${d.hem}" fill="${shade(S.body, 0.72)}" class="ol"/>
  <g clip-path="url(#${id}cs)">
    <rect x="-1000" y="1000" width="15400" height="14000" fill="${S.body}"/>
    <image href="${esc(panelUrl(S.pattern, 520, back ? "back" : null))}" x="${PANEL.x}" y="${PANEL.y}" width="${PANEL.w}" height="${PANEL.h}" preserveAspectRatio="none"/>
    ${sleeve("l")}${sleeve("r")}
    <rect x="2272" y="2042" width="8700" height="12300" fill="url(#gSide)"/>
    <rect x="-1000" y="2042" width="15400" height="12300" fill="url(#gDown)"/>
    <path d="M3775 1000 L2609 8000 M${2 * MID - 3775} 1000 L${2 * MID - 2609} 8000" stroke="#000" stroke-opacity=".2" stroke-width="40" stroke-dasharray="120 120"/>
    ${back ? `
      ${d.neckTop ? `<g clip-path="url(#${id}top)"><path d="${d.neckTop}" fill="none" stroke="${R.collar}" stroke-width="520" stroke-linecap="square"/></g>` : ""}
      ${name ? `<text x="${MID}" y="4940" class="pname" fill="${ink}">${esc(name)}</text>` : ""}
      <text x="${MID}" y="${name ? 9640 : 9340}" class="pnum" fill="${ink}">${esc(num)}</text>` : `
      ${img(S.logos.crest, ...LOGOS.crest.at, LOGOS.crest.s, LOGOS.crest.s)}
      ${img(S.logos.brand, ...LOGOS.brand.at, LOGOS.brand.s, LOGOS.brand.s)}
      ${img(S.logos.sponsor, ...LOGOS.sponsor.at, LOGOS.sponsor.w, LOGOS.sponsor.h)}`}
  </g>
  ${back && d.neckTop ? `<path d="${d.neckTop}" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="40" transform="translate(0 260)"/>` : ""}
  <path d="${d.shirt}" class="ol"/>
  ${back ? "" : `<path d="${d.collar}" fill="${R.collar}" class="ol"/>`}`;
}

function shorts(id, back, R) {
  const d = side(back);
  const ink = inkOn(R.shorts, S.trim);
  const num = String(S.number ?? "10").slice(0, 2);
  const inside = shade(R.shorts, 0.72);
  return `
  <defs><clipPath id="${id}cp"><path d="${d.shorts}"/></clipPath></defs>
  <path d="${d.waist}" fill="${inside}" class="ol"/>
  <path d="${d.legL}" fill="${inside}" class="ol"/>
  <path d="${d.legR}" fill="${inside}" class="ol"/>
  <g clip-path="url(#${id}cp)">
    <rect x="-1000" y="14042" width="15400" height="9000" fill="${R.shorts}"/>
    <rect x="-1000" y="14042" width="15400" height="1150" fill="${shade(R.shorts, 0.86)}"/>
    <path d="M1972 15192 L11272 15192" stroke="#000" stroke-opacity=".25" stroke-width="40"/>
    <rect x="1472" y="14042" width="10300" height="8500" fill="url(#gSide)"/>
    <rect x="-1000" y="14042" width="15400" height="8500" fill="url(#gDown)"/>
    ${back ? "" : `
      <path d="M${MID} 15192 Q${MID + 120} 17042 ${MID} 19342" stroke="#000" stroke-opacity=".22" stroke-width="40" fill="none"/>
      <text x="9272" y="19942" class="snum" fill="${ink}">${esc(num)}</text>
      ${img(S.logos.crest, 9272, 20742, 900, 900)}
      ${img(S.logos.brand, 3872, 20792, 850, 850)}`}
  </g>
  <path d="${d.shorts}" class="ol"/>`;
}

function socks(back, R) {
  const d = side(back);
  const leg = (band, part) => `
    <path d="${part}" fill="${R.socks}" class="ol"/>
    <path d="${part}" fill="url(#gSock)"/>
    <path d="${band}" fill="${R.socksTop}" class="ol"/>
    <path d="${band}" fill="url(#gSock)"/>`;
  return leg(d.sockBandL, d.sockL) + leg(d.sockBandR, d.sockR);
}

function drawSheet() {
  const host = $("#canvas");
  if (!BASE) { host.innerHTML = ""; return; }           // o base2d.svg ainda vem
  if (BASE.length < NPARTS) { host.innerHTML = '<p class="hint">Não encontrei o desenho base (base2d.svg).</p>'; return; }
  const R = roles();
  const p = BY[S.pattern];
  const [vx, vy, vw, vh] = VIEWBOX;
  const X = vx - 900, Y = vy - 900, W = vw + 1800, H = vh + 1700;
  const cx = (17300 + FRONT_DX) / 2;                     // o meio, entre as costas e a frente
  const big = S.logos.crest ? img(S.logos.crest, cx, 8600, 5600, 5600) : "";
  const grad = (id, a, b, c) => `<linearGradient id="${id}" x1="0" x2="1">
      <stop offset="0" stop-color="#000" stop-opacity="${a}"/><stop offset=".45" stop-color="#fff" stop-opacity="${b}"/>
      <stop offset="1" stop-color="#000" stop-opacity="${c}"/></linearGradient>`;
  const view = (back) => `${shirt(back ? "b" : "f", back, R)}${shorts(back ? "sb" : "sf", back, R)}${socks(back, R)}`;
  host.innerHTML = `
<svg class="kit sheet" viewBox="${X} ${Y} ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="gPaper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6f7f8"/><stop offset="1" stop-color="#e4e7ea"/></linearGradient>
    ${grad("gSide", ".13", ".05", ".13")}
    ${grad("gSock", ".18", ".1", ".22")}
    ${grad("gSleevel", ".16", ".03", ".04")}
    ${grad("gSleever", ".04", ".03", ".16")}
    <linearGradient id="gDown" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity=".08"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity=".1"/>
    </linearGradient>
  </defs>
  <rect x="${X}" y="${Y}" width="${W}" height="${H}" rx="420" fill="url(#gPaper)"/>
  ${LABELS.map((l) => `<text x="${l.x}" y="${l.y}" class="slabel">${esc(l.text)}</text>`).join("")}
  <text x="${cx}" y="1500" class="stitle" style="text-anchor:middle">${esc(S.name || "Uniforme")}</text>
  <text x="${cx}" y="2300" class="ssub" style="text-anchor:middle">${esc(p ? p.family_name : "")}${S.collarModel ? ` · gola ${esc(S.collarModel)} do jogo` : ""}</text>
  <g>${view(true)}</g>
  <g transform="translate(${FRONT_DX} 0)">${view(false)}</g>
  ${big}
  <text x="${vx + vw}" y="${vy + vh + 600}" class="smark">spfl-mods · FL Mod Studio</text>
</svg>`;
}
