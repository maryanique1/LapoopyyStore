import assert from "node:assert/strict";
import { test } from "node:test";
import { safeNext } from "@/lib/auth/redirect";

test("retour après connexion : un chemin du site est gardé", () => {
  assert.equal(safeNext("/compte/commandes?statut=a_payer#liste"), "/compte/commandes?statut=a_payer#liste");
  assert.equal(safeNext("  /panier "), "/panier");
  assert.equal(safeNext("/catalogue/../compte"), "/compte");
});

test("retour après connexion : jamais vers un autre site", () => {
  const traps = ["https://piege.com", "//piege.com", "/\\piege.com", "/\t/piege.com", "piege.com", "javascript:alert(1)", " //piege.com"];
  for (const v of traps) assert.equal(safeNext(v), null, JSON.stringify(v));
});

test("retour après connexion : valeur absente ou fichier", () => {
  assert.equal(safeNext(null), null);
  assert.equal(safeNext(undefined), null);
  assert.equal(safeNext(""), null);
  assert.equal(safeNext(new File([], "x.txt")), null);
});
