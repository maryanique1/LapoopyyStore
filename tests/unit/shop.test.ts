import assert from "node:assert/strict";
import { test } from "node:test";
import { SIGN_PHONE } from "@/lib/phone";
import { readShopSettings } from "@/lib/shop-settings";
import { socialUrl } from "@/lib/social-url";

test("paramètres pas encore enregistrés : les valeurs d'origine", () => {
  const shop = readShopSettings([]);
  assert.equal(shop.phone, SIGN_PHONE);
  assert.equal(shop.lockMinutes, 15);
  assert.equal(shop.hours[0].days, "Lun – Sam");
  assert.match(shop.socials.instagram, /^https:\/\/www\.instagram\.com\//);
});

test("paramètres enregistrés : repris tels quels, un réseau vide est masqué", () => {
  const shop = readShopSettings([
    { key: "whatsapp_number", value: "+2290197000000" },
    { key: "payment_lock_minutes", value: 20 },
    { key: "opening_hours", value: [{ days: "Lun – Ven", hours: "8h – 18h" }, { days: "", hours: "?" }, "abîmé"] },
    { key: "social_links", value: { facebook: "", tiktok: "https://www.tiktok.com/@autre" } },
  ]);
  assert.equal(shop.phoneDisplay, "+229 01 97 00 00 00");
  assert.equal(shop.lockMinutes, 20);
  assert.deepEqual(shop.hours, [{ days: "Lun – Ven", hours: "8h – 18h" }]);
  assert.equal(shop.socials.facebook, "");
  assert.equal(shop.socials.tiktok, "https://www.tiktok.com/@autre");
  assert.match(shop.socials.instagram, /instagram\.com/);
});

test("lien d'un réseau : une page de ce réseau, en https", () => {
  assert.equal(socialUrl("", "facebook"), "");
  assert.equal(socialUrl("www.instagram.com/l.s_showroom_229/", "instagram"), "https://www.instagram.com/l.s_showroom_229/");
  assert.equal(socialUrl("http://www.tiktok.com/@lapoopyy.store229", "tiktok"), "https://www.tiktok.com/@lapoopyy.store229");
  assert.equal(socialUrl("https://m.facebook.com/share/1Dpq3Fna8a/", "facebook"), "https://m.facebook.com/share/1Dpq3Fna8a/");
});

test("lien d'un réseau : une autre adresse est refusée", () => {
  for (const [v, k] of [
    ["https://piege.com/facebook.com", "facebook"],
    ["https://facebook.com.piege.com", "facebook"],
    ["https://www.facebook.com/x", "instagram"],
    ["javascript:alert(1)", "tiktok"],
    [`https://www.tiktok.com/@${"x".repeat(200)}`, "tiktok"],
  ] as const) {
    assert.equal(socialUrl(v, k), null, v);
  }
});
