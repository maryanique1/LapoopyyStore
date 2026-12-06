import assert from "node:assert/strict";
import { test } from "node:test";
import { beninToday, isExpenseCategory, parseAmount, periodBounds } from "@/lib/benefices";

test("montants saisis comme on les écrit", () => {
  assert.equal(parseAmount("12500"), 12500);
  assert.equal(parseAmount("12 500"), 12500);
  assert.equal(parseAmount("12.500"), 12500);
  assert.equal(parseAmount("12 500 F"), 12500);
  assert.equal(parseAmount("12 500 FCFA"), 12500);
  assert.equal(parseAmount(""), null);
  assert.ok(Number.isNaN(parseAmount("douze mille")));
  assert.ok(Number.isNaN(parseAmount("-500")));
  assert.ok(Number.isNaN(parseAmount("1234567890")));
});

test("jour du Bénin (UTC+1) : le 31 décembre à 23 h 30 UTC, c'est déjà le 1er janvier", () => {
  assert.equal(beninToday(Date.UTC(2026, 11, 31, 23, 30)), "2027-01-01");
  assert.equal(beninToday(Date.UTC(2026, 11, 6, 10, 0)), "2026-12-06");
});

test("périodes du rapport", () => {
  assert.deepEqual(periodBounds("mois", "2026-12-06"), { from: "2026-12-01", to: "2026-12-06" });
  assert.deepEqual(periodBounds("mois-dernier", "2026-03-10"), { from: "2026-02-01", to: "2026-02-28" });
  assert.deepEqual(periodBounds("mois-dernier", "2026-01-15"), { from: "2025-12-01", to: "2025-12-31" });
  assert.deepEqual(periodBounds("annee", "2026-12-06"), { from: "2026-01-01", to: "2026-12-06" });
});

test("catégories de dépenses : seulement celles prévues", () => {
  assert.ok(isExpenseCategory("douane"));
  assert.ok(!isExpenseCategory("toString"));
  assert.ok(!isExpenseCategory(""));
});
