import assert from "node:assert/strict";
import { test } from "node:test";
import { formatPhone, normalizeWhatsapp } from "@/lib/phone";

test("numéro du Bénin : au format international, avec le 01 des numéros à 10 chiffres", () => {
  assert.equal(normalizeWhatsapp("01 53 76 52 52"), "+2290153765252");
  assert.equal(normalizeWhatsapp("01.53.76.52.52"), "+2290153765252");
  assert.equal(normalizeWhatsapp("00229 01 53 76 52 52"), "+2290153765252");
  assert.equal(normalizeWhatsapp("+229 01 53 76 52 52"), "+2290153765252");
});

test("ancien numéro à 8 chiffres : le 01 est ajouté", () => {
  assert.equal(normalizeWhatsapp("53 76 52 52"), "+2290153765252");
  assert.equal(normalizeWhatsapp("+229 53 76 52 52"), "+2290153765252");
});

test("numéro étranger gardé tel quel", () => {
  assert.equal(normalizeWhatsapp("+33 6 12 34 56 78"), "+33612345678");
});

test("saisie qui n'est pas un numéro : refusée", () => {
  for (const v of ["", "12345", "abc", "+0123456789", "+229 01 53 76 52 52 99 99 99"]) {
    assert.equal(normalizeWhatsapp(v), null, v);
  }
});

test("nouveau numéro incomplet (8 chiffres commençant par 0) : refusé, pas complété en un faux numéro", () => {
  for (const v of ["01 53 76 52", "+229 01 53 76 52", "08 53 76 52"]) {
    assert.equal(normalizeWhatsapp(v), null, v);
  }
});

test("affichage lisible des numéros du Bénin seulement", () => {
  assert.equal(formatPhone("+2290153765252"), "+229 01 53 76 52 52");
  assert.equal(formatPhone("+33612345678"), "+33612345678");
});
