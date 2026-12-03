"use strict";
// A folha do uniforme (vista Frente e costas), em vetor (SVG), sobre o desenho base do usuário:
// static/base2d.svg (CorelDRAW, 03/12/2026). Usa do app.js: S, roles(), panelUrl(), shade(), lum(), BY.
//
// As partes do base2d.svg, na ordem dos <path> do arquivo (trocar o desenho mantendo a ordem basta):
//   0, 1   boca da manga esquerda e direita (o avesso)
//   2      a camisa, com as mangas
//   3      a barra das costas, vista por baixo da frente
//   4      a gola
//   5      a borda de trás da gola (linha aberta)
//   6      o calção
//   7, 8   boca da perna esquerda e direita (o avesso)
//   9      o cós de trás, visto por cima
//   10, 11 meião esquerdo: faixa e perna com o pé
//   12, 13 meião direito: faixa e perna com o pé

const PART = { mouthL: 0, mouthR: 1, shirt: 2, hemBack: 3, collar: 4, neckTop: 5, shorts: 6,
  legL: 7, legR: 8, waistBack: 9, sockBandL: 10, sockL: 11, sockBandR: 12, sockR: 13 };
let BASE = null;                   // os "d" dos paths do base2d.svg
const MID = 6656.3;                // o meio da camisa e do calção no desenho base
const BACK_DX = 18300;             // as costas ficam à direita da frente

fetch("base2d.svg").then((r) => r.text()).then((t) => {
  const doc = new DOMParser().parseFromString(t, "image/svg+xml");
  BASE = [...doc.querySelectorAll("path")].map((p) => p.getAttribute("d"));
  if (typeof render === "function" && S.view === "front") render();
}).catch(() => { BASE = []; });

// a manga: o lado de fora da costura que vai do ombro à cava (o desenho é uma peça só)
const SLEEVE_CLIP = { l: "M-1000 -1000 L3803 -1000 L2637 6000 L-1000 6000 Z" };
SLEEVE_CLIP.r = SLEEVE_CLIP.l.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${+(2 * MID - x).toFixed(1)} ${y}`);
// a boca da manga vai de A (em cima, por fora) a B (na cava); N aponta para o ombro
const CUFF = { A: [380, 3688], B: [1364, 5131], N: [0.826, -0.564] };
// o painel do kitmaker sobre a camisa, e os logos nas frações da textura do jogo
// (server.py: x = (tx - 640) / 768, y = (ty - 905) / 900)
const PANEL = { x: 296, y: 0, w: 12720, h: 12150 };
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
  const d = BASE;
  const sleeveFill = R.hoopSleeves ? S.second : R.sleeves;
  const ink = inkOn(S.body, S.trim);
  const num = String(S.number ?? "10").slice(0, 2);
  const name = String(S.player || "").toUpperCase().slice(0, 14);
  // o vão do pescoço: fechado pela borda de trás da gola; na frente é o avesso, nas costas é a camisa
  const neck = `${d[PART.neckTop]} L7800 1000 L7300 2200 L6000 2200 L5500 1000 Z`;
  const sleeve = (side) => `
    <g clip-path="url(#${id}sl${side})">
      <rect x="-1000" y="-1000" width="15400" height="8000" fill="${sleeveFill}"/>
      ${R.hoopSleeves ? cuffBand(side, 650, 900, S.body) + cuffBand(side, 1150, 1400, S.body) : ""}
      ${cuffBand(side, -400, 380, R.cuffs)}
      <rect x="-1000" y="-1000" width="15400" height="8000" fill="url(#gSleeve${side})"/>
    </g>`;
  return `
  <defs>
    <clipPath id="${id}cs"><path d="${d[PART.shirt]}"/>${back ? `<path d="${neck}"/>` : ""}</clipPath>
    <clipPath id="${id}sll"><path d="${SLEEVE_CLIP.l}"/></clipPath>
    <clipPath id="${id}slr"><path d="${SLEEVE_CLIP.r}"/></clipPath>
  </defs>
  ${back ? "" : `<path d="${neck}" fill="${shade(S.body, lum(S.body) > 0.5 ? 0.8 : 0.68)}"/>`}
  <path d="${d[PART.mouthL]}" fill="${shade(sleeveFill, 0.7)}" class="ol"/>
  <path d="${d[PART.mouthR]}" fill="${shade(sleeveFill, 0.7)}" class="ol"/>
  <path d="${d[PART.hemBack]}" fill="${shade(S.body, 0.72)}" class="ol"/>
  <g clip-path="url(#${id}cs)">
    <rect x="-1000" y="-1000" width="15400" height="14000" fill="${S.body}"/>
    <image href="${esc(panelUrl(S.pattern, 520, back ? "back" : null))}" x="${PANEL.x}" y="${PANEL.y}" width="${PANEL.w}" height="${PANEL.h}" preserveAspectRatio="none"/>
    ${sleeve("l")}${sleeve("r")}
    <rect x="2300" y="0" width="8700" height="12300" fill="url(#gSide)"/>
    <rect x="-1000" y="0" width="15400" height="12300" fill="url(#gDown)"/>
    <path d="M3803 -1000 L2637 6000 M${2 * MID - 3803} -1000 L${2 * MID - 2637} 6000" stroke="#000" stroke-opacity=".2" stroke-width="40" stroke-dasharray="120 120"/>
    ${back ? `
      ${name ? `<text x="${MID}" y="2900" class="pname" fill="${ink}">${esc(name)}</text>` : ""}
      <text x="${MID}" y="${name ? 7600 : 7300}" class="pnum" fill="${ink}">${esc(num)}</text>` : `
      ${img(S.logos.crest, ...LOGOS.crest.at, LOGOS.crest.s, LOGOS.crest.s)}
      ${img(S.logos.brand, ...LOGOS.brand.at, LOGOS.brand.s, LOGOS.brand.s)}
      ${img(S.logos.sponsor, ...LOGOS.sponsor.at, LOGOS.sponsor.w, LOGOS.sponsor.h)}`}
  </g>
  <path d="${d[PART.shirt]}" class="ol"/>
  ${back
    ? `<path d="${d[PART.neckTop]}" fill="none" stroke="${R.collar}" stroke-width="260" stroke-linecap="round"/><path d="${d[PART.neckTop]}" class="ol"/>`
    : `<path d="${d[PART.collar]}" fill="${R.collar}" class="ol"/><path d="${d[PART.neckTop]}" class="ol"/>`}`;
}

function shorts(id, back, R) {
  const d = BASE;
  const ink = inkOn(R.shorts, S.trim);
  const num = String(S.number ?? "10").slice(0, 2);
  const inside = shade(R.shorts, 0.72);
  return `
  <defs><clipPath id="${id}cp"><path d="${d[PART.shorts]}"/></clipPath></defs>
  <path d="${d[PART.waistBack]}" fill="${inside}" class="ol"/>
  <path d="${d[PART.legL]}" fill="${inside}" class="ol"/>
  <path d="${d[PART.legR]}" fill="${inside}" class="ol"/>
  <g clip-path="url(#${id}cp)">
    <rect x="-1000" y="12000" width="15400" height="9000" fill="${R.shorts}"/>
    <rect x="-1000" y="12000" width="15400" height="1150" fill="${shade(R.shorts, 0.86)}"/>
    <path d="M2000 13150 L11300 13150" stroke="#000" stroke-opacity=".25" stroke-width="40"/>
    <rect x="1500" y="12000" width="10300" height="8500" fill="url(#gSide)"/>
    <rect x="-1000" y="12000" width="15400" height="8500" fill="url(#gDown)"/>
    ${back ? "" : `
      <path d="M${MID} 13150 Q${MID + 120} 15000 ${MID} 17300" stroke="#000" stroke-opacity=".22" stroke-width="40" fill="none"/>
      <text x="9300" y="17900" class="snum" fill="${ink}">${esc(num)}</text>
      ${img(S.logos.crest, 9300, 18700, 900, 900)}
      ${img(S.logos.brand, 3900, 18750, 850, 850)}`}
  </g>
  <path d="${d[PART.shorts]}" class="ol"/>`;
}

function socks(R) {
  const d = BASE;
  const leg = (band, part) => `
    <path d="${d[part]}" fill="${R.socks}" class="ol"/>
    <path d="${d[part]}" fill="url(#gSock)"/>
    <path d="${d[band]}" fill="${R.socksTop}" class="ol"/>
    <path d="${d[band]}" fill="url(#gSock)"/>`;
  return leg(PART.sockBandL, PART.sockL) + leg(PART.sockBandR, PART.sockR);
}

function drawSheet() {
  const host = $("#canvas");
  if (!BASE) { host.innerHTML = ""; return; }           // o base2d.svg ainda vem
  if (BASE.length < 14) { host.innerHTML = '<p class="hint">Não encontrei o desenho base (base2d.svg).</p>'; return; }
  const R = roles();
  const p = BY[S.pattern];
  const big = S.logos.crest ? img(S.logos.crest, 15500, 3600, 2600, 2600) : "";
  const grad = (id, a, b, c) => `<linearGradient id="${id}" x1="0" x2="1">
      <stop offset="0" stop-color="#000" stop-opacity="${a}"/><stop offset=".45" stop-color="#fff" stop-opacity="${b}"/>
      <stop offset="1" stop-color="#000" stop-opacity="${c}"/></linearGradient>`;
  host.innerHTML = `
<svg class="kit sheet" viewBox="-900 -2600 33600 24000" xmlns="http://www.w3.org/2000/svg">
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
  <rect x="-900" y="-2600" width="33600" height="24000" rx="420" fill="url(#gPaper)"/>
  <text x="0" y="-1500" class="stitle">${esc(S.name || "Uniforme")}</text>
  <text x="0" y="-800" class="ssub">${esc(p ? p.family_name : "")}${S.collarModel ? ` · gola ${esc(S.collarModel)} do jogo` : ""}</text>
  <g>${shirt("f", false, R)}${shorts("sf", false, R)}${socks(R)}</g>
  <g transform="translate(${BACK_DX} 0)">${shirt("b", true, R)}${shorts("sb", true, R)}</g>
  ${big}
  <text x="32400" y="21100" class="smark">spfl-mods · FL Mod Studio</text>
</svg>`;
}
