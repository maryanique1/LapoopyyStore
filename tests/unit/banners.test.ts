import assert from "node:assert/strict";
import { test } from "node:test";
import { bannerLink, bannerPhase, fromBeninInput, phaseText, toBeninInput, visibleBanners, type Banner } from "@/lib/banners";

// Vendredi 11 décembre 2026, 15 h au Bénin (14 h UTC).
const NOW = Date.parse("2026-12-11T14:00:00Z");
const at = (benin: string) => fromBeninInput(benin)!;

function banner(over: Partial<Banner>): Banner {
  return {
    id: "b",
    kind: "promotion",
    title: "Promo",
    message: null,
    platform: null,
    linkUrl: null,
    buttonLabel: null,
    tone: "rose",
    startsAt: at("2026-12-10T09:00"),
    endsAt: at("2026-12-20T00:00"),
    displayFrom: at("2026-12-10T09:00"),
    displayUntil: at("2026-12-20T00:00"),
    priority: 2,
    ...over,
  };
}

test("heure du Bénin : champ « date et heure » ↔ date ISO", () => {
  assert.equal(fromBeninInput("2026-12-12T20:00"), "2026-12-12T19:00:00.000Z");
  assert.equal(toBeninInput("2026-12-12T19:00:00.000Z"), "2026-12-12T20:00");
  assert.equal(toBeninInput("2026-12-31T23:30:00Z"), "2027-01-01T00:30");
  assert.equal(fromBeninInput("12/12/2026 20:00"), null);
  assert.equal(fromBeninInput("2026-02-31T20:00"), null);
  assert.equal(toBeninInput(null), "");
});

test("live : « À venir », puis « En direct », puis « Terminé »", () => {
  const live = banner({ kind: "live", platform: "TikTok", startsAt: at("2026-12-12T20:00"), endsAt: at("2026-12-12T22:00") });
  assert.deepEqual(phaseText(live, NOW), { badge: "À venir", detail: "Demain à 20 h sur TikTok" });
  assert.deepEqual(phaseText(live, Date.parse(at("2026-12-12T20:30"))), { badge: "En direct", detail: "Maintenant sur TikTok" });
  assert.equal(phaseText(live, Date.parse(at("2026-12-12T22:00"))).badge, "Terminé");
  const later = { ...live, startsAt: at("2026-12-19T18:30"), endsAt: at("2026-12-19T20:00") };
  assert.equal(phaseText(later, NOW).detail, "Samedi 19 décembre à 18 h 30 sur TikTok");
  assert.equal(phaseText({ ...live, startsAt: at("2026-12-11T19:00") }, NOW).detail, "Aujourd'hui à 19 h sur TikTok");
});

test("promotion : bientôt, en cours jusqu'à sa fin, minuit pile compte pour la veille", () => {
  assert.deepEqual(phaseText(banner({}), NOW), { badge: "Promotion", detail: "Jusqu'au samedi 19 décembre" });
  assert.deepEqual(phaseText(banner({ endsAt: at("2026-12-11T18:00") }), NOW), { badge: "Promotion", detail: "Jusqu'à 18 h" });
  assert.equal(phaseText(banner({ endsAt: at("2026-12-12T00:00") }), NOW).detail, "Jusqu'à ce soir minuit");
  assert.equal(phaseText(banner({ endsAt: at("2026-12-12T18:00") }), NOW).detail, "Jusqu'à demain 18 h");
  const soon = banner({ kind: "destockage", startsAt: at("2026-12-14T09:00") });
  assert.deepEqual(phaseText(soon, NOW), { badge: "Bientôt", detail: "Dès le lundi 14 décembre à 9 h" });
  assert.equal(bannerPhase(soon, NOW), "a_venir");
});

test("bannières affichées : dans la période, la plus prioritaire d'abord, un live en direct devant", () => {
  const list = [
    banner({ id: "basse", priority: 1 }),
    banner({ id: "finie", displayUntil: at("2026-12-11T12:00") }),
    banner({ id: "pas-encore", displayFrom: at("2026-12-11T16:00") }),
    banner({ id: "promo", priority: 2, startsAt: at("2026-12-01T09:00") }),
    banner({ id: "direct", kind: "live", priority: 2, startsAt: at("2026-12-11T14:30"), endsAt: at("2026-12-11T16:00") }),
    banner({ id: "haute", priority: 3 }),
  ];
  assert.deepEqual(
    visibleBanners(list, NOW).map((b) => b.id),
    ["haute", "direct", "promo", "basse"],
  );
});

test("lien d'une bannière : une page du site ou une adresse https", () => {
  assert.equal(bannerLink(""), "");
  assert.equal(bannerLink(" /catalogue?categorie=filles "), "/catalogue?categorie=filles");
  assert.equal(bannerLink("tiktok.com/@lapoopyy/live"), "https://tiktok.com/@lapoopyy/live");
  assert.equal(bannerLink("http://facebook.com/lapoopyy"), "https://facebook.com/lapoopyy");
  assert.equal(bannerLink("//autre-site.com"), null);
  assert.equal(bannerLink("javascript:alert(1)"), null);
  assert.equal(bannerLink("lapoopyy"), null);
  assert.equal(bannerLink("/a b"), null);
});
