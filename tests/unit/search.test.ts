import assert from "node:assert/strict";
import { test } from "node:test";
import { matchesSearch, nameScore, searchTerms } from "@/lib/catalogue-search";

test("mots cherchés : sans accents, au singulier, sans les petits mots", () => {
  assert.deepEqual(searchTerms("Bébés & ensembles"), ["bebe", "ensemble"]);
  assert.deepEqual(searchTerms("une robe pour enfant"), ["robe"]);
  assert.deepEqual(searchTerms("  "), []);
});

test("chaque mot doit se retrouver dans l'article, dans n'importe quel ordre", () => {
  const article = ["Ensemble bébé à fleurs", null, "Bébés", "Fille", "6 mois"];
  assert.ok(matchesSearch(article, searchTerms("bebe ensembles")));
  assert.ok(matchesSearch(article, searchTerms("ensem fleur")));
  assert.ok(!matchesSearch(article, searchTerms("bebe chaussure")));
  assert.ok(matchesSearch(article, []));
});

test("un nombre doit être exact : « 4 » ne trouve pas « 40 »", () => {
  assert.ok(!matchesSearch(["Basket pointure 40"], searchTerms("4")));
  assert.ok(matchesSearch(["Basket pointure 40"], searchTerms("40")));
});

test("les articles qui ont les mots dans leur nom passent devant", () => {
  const terms = searchTerms("robe rose");
  assert.equal(nameScore("Robe rose à volants", terms), 2);
  assert.equal(nameScore("Ensemble rose", terms), 1);
});
