import assert from "node:assert/strict";
import { test } from "node:test";
import { publicationKeepMessage, publicationMissingMessage } from "@/lib/publication";

test("mise en ligne refusée par la base : ce qui manque, en clair", () => {
  assert.equal(
    publicationMissingMessage('new row violates: PUBLICATION_INCOMPLETE:photo,stock'),
    "Pour mettre l'article en ligne, il manque au moins une photo, un exemplaire en stock.",
  );
});

test("article en ligne : ce qu'il doit garder", () => {
  assert.match(publicationKeepMessage("PUBLICATION_INCOMPLETE:prix") ?? "", /doit garder un prix \(ou « Prix sur demande »\)/);
});

test("une autre erreur n'est pas une règle de publication", () => {
  assert.equal(publicationMissingMessage("duplicate key value"), null);
  assert.equal(publicationKeepMessage("permission denied"), null);
});
