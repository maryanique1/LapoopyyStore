// Convertit la police Fredoka (gras) au format « typeface » de three.js, pour les lettres 3D
// de l'enseigne. Ne garde que les caractères utiles, pour un fichier léger.
// Lancer : node scripts/build-font.mjs   → public/fonts/fredoka-bold.typeface.json
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import opentype from "opentype.js";

const SRC = "node_modules/@fontsource/fredoka/files/fredoka-latin-700-normal.woff";
const OUT = "public/fonts/fredoka-bold.typeface.json";
const CHARS =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789" +
  " -–·.,:;!?'’+()&/àâäéèêëîïôöûùüçÀÂÉÈÊÎÔÛÇ";

const buf = readFileSync(SRC);
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const r = (n) => Math.round(n);

const glyphs = {};
for (const ch of new Set(CHARS)) {
  const glyph = font.charToGlyph(ch);
  if (!glyph || (glyph.index === 0 && ch !== " ")) continue;
  const parts = [];
  for (const c of glyph.path.commands) {
    if (c.type === "M") parts.push("m", r(c.x), r(c.y));
    else if (c.type === "L") parts.push("l", r(c.x), r(c.y));
    else if (c.type === "Q") parts.push("q", r(c.x), r(c.y), r(c.x1), r(c.y1));
    else if (c.type === "C") parts.push("b", r(c.x), r(c.y), r(c.x1), r(c.y1), r(c.x2), r(c.y2));
    else if (c.type === "Z") parts.push("z");
  }
  const bb = glyph.getBoundingBox();
  glyphs[ch] = { ha: r(glyph.advanceWidth), x_min: r(bb.x1), x_max: r(bb.x2), o: parts.join(" ") };
}

const head = font.tables.head;
const data = {
  glyphs,
  familyName: "Fredoka",
  ascender: r(font.ascender),
  descender: r(font.descender),
  underlinePosition: r(font.tables.post?.underlinePosition ?? -100),
  underlineThickness: r(font.tables.post?.underlineThickness ?? 50),
  boundingBox: { xMin: head.xMin, yMin: head.yMin, xMax: head.xMax, yMax: head.yMax },
  resolution: font.unitsPerEm,
  original_font_information: { format: 0, fontFamily: "Fredoka", fontSubfamily: "Bold", license: "SIL Open Font License 1.1" },
  cssFontWeight: "bold",
  cssFontStyle: "normal",
};
mkdirSync("public/fonts", { recursive: true });
writeFileSync(OUT, JSON.stringify(data));
console.log(`${Object.keys(glyphs).length} caractères → ${OUT} (${(JSON.stringify(data).length / 1024).toFixed(0)} Ko)`);
