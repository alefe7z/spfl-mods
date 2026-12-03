"use strict";
// A folha do uniforme (vista Desenho): camisa de frente e de costas, calção de frente e de costas
// e o par de meiões, em vetor (SVG). O desenho é próprio do spfl-mods. Usa do app.js: S, roles(),
// panelUrl(), shade(), lum(), BY.

const SHEET_W = 1120, SHEET_H = 700;

// ---- formas (coordenadas locais: x 0 no meio, y 0 no alto) ------------------------------------
const SH = {
  // camisa: gola, ombro, cava, lateral e barra curva
  bodyCrew: "M-46 6 Q0 44 46 6 L150 26 Q141 70 138 118 Q131 190 132 250 L136 336 Q0 362 -136 336 L-132 250 Q-131 190 -138 118 Q-141 70 -150 26 Z",
  bodyV: "M-46 6 L0 72 L46 6 L150 26 Q141 70 138 118 Q131 190 132 250 L136 336 Q0 362 -136 336 L-132 250 Q-131 190 -138 118 Q-141 70 -150 26 Z",
  bodyBack: "M-46 6 Q0 20 46 6 L150 26 Q141 70 138 118 Q131 190 132 250 L136 336 Q0 362 -136 336 L-132 250 Q-131 190 -138 118 Q-141 70 -150 26 Z",
  sleeveL: "M-150 26 Q-214 50 -252 112 L-212 160 Q-178 134 -138 118 Q-141 70 -150 26 Z",
  cuffL: "M-252 112 L-212 160 L-199 150.5 L-239 102.5 Z",
  innerCrew: "M-46 6 Q0 -5 46 6 Q0 44 -46 6 Z",
  innerV: "M-46 6 Q0 -5 46 6 L0 72 Z",
  collarCrew: "M-55 3 Q0 54 55 3 L46 6 Q0 42 -46 6 Z M-46 6 Q0 -6 46 6 L45 1 Q0 -12 -45 1 Z",
  collarV: "M-56 3 L0 86 L56 3 L46 6 L0 70 L-46 6 Z M-46 6 Q0 -6 46 6 L45 1 Q0 -12 -45 1 Z",
  collarBack: "M-55 3 Q0 26 55 3 L46 6 Q0 18 -46 6 Z",
  // calção: cós, pernas e o gancho
  shorts: "M-124 0 L124 0 L143 168 Q92 181 12 176 L0 116 L-12 176 Q-92 181 -143 168 Z",
  waist: "M-124 0 L124 0 L126 18 L-126 18 Z",
  // meião de perfil, com o pé para a esquerda
  sock: "M-24 0 L24 0 Q30 92 18 172 L17 204 Q20 230 2 238 L-50 237 Q-68 230 -54 213 Q-38 203 -20 196 Q-28 100 -24 0 Z",
  heel: "M17 210 Q21 232 2 238 L-2 226 Q8 222 8 210 Z",
  toe: "M-36 237.5 L-50 237 Q-68 230 -54 213 L-44 210 Q-54 224 -36 237.5 Z",
};
const mirrorX = (d) => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${+(-x).toFixed(1)} ${y}`);
SH.sleeveR = mirrorX(SH.sleeveL);
SH.cuffR = mirrorX(SH.cuffL);

// onde o desenho do corpo (o painel do kitmaker) cobre a camisa, e onde os logos ficam: as frações
// da textura do jogo (server.py: x = (tx - 640) / 768, y = (ty - 905) / 900)
const PANEL = { x: -205, y: 4, w: 410, h: 356 };
const frac = (fx, fy) => [PANEL.x + fx * PANEL.w, PANEL.y + fy * PANEL.h];
const LOGOS = {
  crest: { at: frac(0.660, 0.267), w: 53, h: 53 },
  brand: { at: frac(0.341, 0.272), w: 42, h: 42 },
  sponsor: { at: frac(0.504, 0.419), w: 200, h: 62 },
};

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const img = (href, cx, cy, w, h, extra = "") =>
  href ? `<image href="${esc(href)}" x="${cx - w / 2}" y="${cy - h / 2}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" ${extra}/>` : "";

// a cor que aparece sobre `bg`: a dos detalhes se contrastar, senão preto ou branco
function inkOn(bg, prefer) {
  if (prefer && Math.abs(lum(prefer) - lum(bg)) > 0.28) return prefer;
  return lum(bg) > 0.55 ? "#1b1f24" : "#ffffff";
}

// faixas da manga (desenhos de manga listrada): paralelas ao punho, para dentro
function sleeveHoops(side, color) {
  if (!color) return "";
  const s = side === "l" ? 1 : -1;
  const band = (t0, t1) => {
    const p = [[-252, 112], [-212, 160]].map(([x, y]) => [x * s, y]);
    const n = [13 / 16 * s, -9.5 / 16];
    const q = (pt, t) => `${(pt[0] + n[0] * t).toFixed(1)},${(pt[1] + n[1] * t).toFixed(1)}`;
    return `<polygon points="${q(p[0], t0)} ${q(p[1], t0)} ${q(p[1], t1)} ${q(p[0], t1)}" fill="${color}"/>`;
  };
  return band(26, 38) + band(52, 64);
}

function shirt(id, back, R) {
  const body = back ? SH.bodyBack : S.collar === "v" ? SH.bodyV : SH.bodyCrew;
  const sleeveFill = R.hoopSleeves ? S.second : R.sleeves;
  const hoopColor = R.hoopSleeves ? S.body : null;
  const ink = inkOn(S.body, S.trim);
  const num = String(S.number ?? "10").slice(0, 2);
  const name = String(S.player || "").toUpperCase().slice(0, 14);
  const sleeve = (side) => `
    <clipPath id="${id}cs${side}"><path d="${side === "l" ? SH.sleeveL : SH.sleeveR}"/></clipPath>
    <path d="${side === "l" ? SH.sleeveL : SH.sleeveR}" fill="${sleeveFill}"/>
    <g clip-path="url(#${id}cs${side})">
      ${sleeveHoops(side, hoopColor)}
      <path d="${side === "l" ? SH.cuffL : SH.cuffR}" fill="${R.cuffs}"/>
      <rect x="-260" y="20" width="520" height="160" fill="url(#gSleeve)" ${side === "r" ? 'transform="scale(-1 1)"' : ""}/>
      <path d="${side === "l" ? "M-170 70 Q-196 96 -206 128" : "M170 70 Q196 96 206 128"}" stroke="#000" stroke-opacity=".05" stroke-width="5" fill="none" filter="url(#fBlur)"/>
    </g>
    <path d="${side === "l" ? SH.sleeveL : SH.sleeveR}" class="ol"/>`;
  return `
  <defs><clipPath id="${id}cb"><path d="${body}"/></clipPath></defs>
  ${sleeve("l")}${sleeve("r")}
  ${back ? "" : `<path d="${S.collar === "v" ? SH.innerV : SH.innerCrew}" fill="${shade(S.body, lum(S.body) > 0.5 ? 0.8 : 0.7)}"/>`}
  <path d="${body}" fill="${S.body}"/>
  <g clip-path="url(#${id}cb)">
    <image href="${esc(panelUrl(S.pattern, 520, back ? "back" : null))}" x="${PANEL.x}" y="${PANEL.y}" width="${PANEL.w}" height="${PANEL.h}" preserveAspectRatio="none"/>
    <rect x="-150" y="0" width="300" height="370" fill="url(#gSide)"/>
    <rect x="-150" y="0" width="300" height="370" fill="url(#gDown)"/>
    <path d="M-60 300 Q-40 318 -12 322 M70 292 Q52 312 28 320" stroke="#000" stroke-opacity=".07" stroke-width="4" fill="none" filter="url(#fBlur)"/>
    <path d="M-150 26 Q-141 70 -138 118 M150 26 Q141 70 138 118" stroke="#000" stroke-opacity=".22" stroke-width="1.2" stroke-dasharray="3 3" fill="none"/>
    ${back ? `
      ${name ? `<text x="0" y="96" class="pname" fill="${ink}">${esc(name)}</text>` : ""}
      <text x="0" y="${name ? 236 : 224}" class="pnum" fill="${ink}">${esc(num)}</text>` : `
      ${img(S.logos.crest, ...LOGOS.crest.at, LOGOS.crest.w, LOGOS.crest.h)}
      ${img(S.logos.brand, ...LOGOS.brand.at, LOGOS.brand.w, LOGOS.brand.h)}
      ${img(S.logos.sponsor, ...LOGOS.sponsor.at, LOGOS.sponsor.w, LOGOS.sponsor.h)}`}
  </g>
  <path d="${back ? SH.collarBack : S.collar === "v" ? SH.collarV : SH.collarCrew}" fill="${R.collar}"/>
  <path d="${body}" class="ol"/>
  <path d="${back ? SH.collarBack : S.collar === "v" ? SH.collarV : SH.collarCrew}" class="ol thin"/>`;
}

function shorts(id, back, R) {
  const ink = inkOn(R.shorts, S.trim);
  const num = String(S.number ?? "10").slice(0, 2);
  return `
  <defs><clipPath id="${id}cp"><path d="${SH.shorts}"/></clipPath></defs>
  <path d="${SH.shorts}" fill="${R.shorts}"/>
  <g clip-path="url(#${id}cp)">
    <path d="${SH.waist}" fill="${shade(R.shorts, 0.82)}"/>
    <path d="M-124 18 L124 18" stroke="#000" stroke-opacity=".25" stroke-width="1.2"/>
    <rect x="-150" y="0" width="300" height="190" fill="url(#gSide)"/>
    <rect x="-150" y="0" width="300" height="190" fill="url(#gDown)"/>
    ${back ? `<path d="M0 18 L0 118" stroke="#000" stroke-opacity=".16" stroke-width="1.4"/>` : `
      <path d="M0 18 Q4 70 0 116" stroke="#000" stroke-opacity=".22" stroke-width="1.4" fill="none"/>
      <text x="76" y="128" class="snum" fill="${ink}">${esc(num)}</text>
      ${img(S.logos.crest, 76, 150, 26, 26)}
      ${img(S.logos.brand, -88, 152, 24, 24)}`}
    <path d="M-60 60 Q-50 110 -64 150 M60 60 Q50 110 64 150" stroke="#000" stroke-opacity=".05" stroke-width="5" fill="none" filter="url(#fBlur)"/>
  </g>
  <path d="${SH.shorts}" class="ol"/>`;
}

function sock(id, R) {
  return `
  <defs><clipPath id="${id}ck"><path d="${SH.sock}"/></clipPath></defs>
  <path d="${SH.sock}" fill="${R.socks}"/>
  <g clip-path="url(#${id}ck)">
    <rect x="-40" y="0" width="80" height="28" fill="${R.socksTop}"/>
    <rect x="-40" y="28" width="80" height="2.5" fill="#000" opacity=".18"/>
    <path d="${SH.heel}" fill="${shade(R.socks, 0.78)}"/>
    <path d="${SH.toe}" fill="${shade(R.socks, 0.78)}"/>
    <rect x="-70" y="0" width="100" height="240" fill="url(#gSock)"/>
  </g>
  <path d="${SH.sock}" class="ol"/>`;
}

function drawSheet() {
  const host = $("#canvas");
  const R = roles();
  const p = BY[S.pattern];
  const big = S.logos.crest ? `<image href="${esc(S.logos.crest)}" x="500" y="548" width="120" height="120" preserveAspectRatio="xMidYMid meet"/>` : "";
  host.innerHTML = `
<svg class="kit sheet" viewBox="0 0 ${SHEET_W} ${SHEET_H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="gPaper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6f7f8"/><stop offset="1" stop-color="#e4e7ea"/></linearGradient>
    <linearGradient id="gSide" x1="0" x2="1">
      <stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".14" stop-color="#000" stop-opacity=".04"/>
      <stop offset=".45" stop-color="#fff" stop-opacity=".08"/><stop offset=".86" stop-color="#000" stop-opacity=".04"/>
      <stop offset="1" stop-color="#000" stop-opacity=".22"/>
    </linearGradient>
    <linearGradient id="gDown" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity=".10"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity=".12"/>
    </linearGradient>
    <linearGradient id="gSleeve" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity=".14"/><stop offset=".6" stop-color="#fff" stop-opacity=".04"/>
      <stop offset="1" stop-color="#000" stop-opacity=".10"/>
    </linearGradient>
    <linearGradient id="gSock" x1="0" x2="1">
      <stop offset="0" stop-color="#000" stop-opacity=".2"/><stop offset=".45" stop-color="#fff" stop-opacity=".1"/>
      <stop offset="1" stop-color="#000" stop-opacity=".22"/>
    </linearGradient>
    <filter id="fBlur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>
  </defs>
  <rect x="0" y="0" width="${SHEET_W}" height="${SHEET_H}" rx="14" fill="url(#gPaper)"/>
  <text x="30" y="44" class="stitle">${esc(S.name || "Uniforme")}</text>
  <text x="30" y="68" class="ssub">${esc(p ? p.family_name : "")}${S.collarModel ? ` · gola ${esc(S.collarModel)} do jogo` : ""}</text>
  <g transform="translate(290 92)">${shirt("f", false, R)}</g>
  <g transform="translate(830 92)">${shirt("b", true, R)}</g>
  <g transform="translate(518 286)">${sock("k1", R)}</g>
  <g transform="translate(606 286)">${sock("k2", R)}</g>
  <g transform="translate(290 466)">${shorts("sf", false, R)}</g>
  <g transform="translate(830 466)">${shorts("sb", true, R)}</g>
  ${big}
  <text x="${SHEET_W - 24}" y="${SHEET_H - 18}" class="smark">spfl-mods · FL Mod Studio</text>
</svg>`;
}
