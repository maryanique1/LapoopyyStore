import assert from "node:assert/strict";
import { test } from "node:test";
import { labelPath, referenceFromCode } from "@/lib/references";

test("QR code d'une étiquette : la référence est lue dans le lien", () => {
  assert.equal(referenceFromCode("https://lapoopyy-store.vercel.app/e/LP-211-2"), "LP-211-2");
  assert.equal(referenceFromCode("https://lapoopyy-store.vercel.app/e/LP-14?source=qr"), "LP-14");
  assert.equal(referenceFromCode("http://localhost:3000/e/lp-014"), "LP-014");
});

test("référence tapée seule : acceptée, en majuscules", () => {
  assert.equal(referenceFromCode(" lp-140a "), "LP-140A");
});

test("autre QR code ou texte : refusé", () => {
  for (const v of ["https://www.google.com", "bonjour", "", "https://x/e/%E0%A4%A", "LP_014"]) assert.equal(referenceFromCode(v), null, v);
});

test("lien porté par le QR code", () => {
  assert.equal(labelPath("LP-211-2"), "/e/LP-211-2");
  assert.equal(referenceFromCode(labelPath("LP-211-2")), "LP-211-2");
});
