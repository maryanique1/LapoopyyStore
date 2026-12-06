// Teste les migrations et les règles métier sur une base PostgreSQL locale (PGlite),
// avec une imitation minimale de l'environnement Supabase (auth, storage, rôles).
// Lancer : npm run test:db
import { readdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const db = new PGlite();

// --- Imitation de Supabase -------------------------------------------------
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean,
    file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  grant usage on schema storage to anon, authenticated;
`);

// --- Migrations ---------------------------------------------------------
const dir = join(root, "migrations");
for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
  await db.exec(readFileSync(join(dir, file), "utf8"));
  console.log("migration appliquée :", file);
}
await db.exec(readFileSync(join(root, "seed.sql"), "utf8"));

// --- Outils de test ------------------------------------------------------
let passed = 0;
const failures = [];
function check(name, condition, detail = "") {
  if (condition) passed++;
  else failures.push(`${name}${detail ? ` (${detail})` : ""}`);
}
async function as(userId, fn) {
  // userId : uuid d'un compte, "anon" pour un visiteur, null pour le superutilisateur
  if (userId === null) {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', '', false)");
  } else if (userId === "anon") {
    await db.exec("set role anon");
    await db.query("select set_config('request.jwt.claim.sub', '', false)");
  } else {
    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId]);
  }
  try {
    return await fn();
  } finally {
    await db.exec("reset role");
  }
}
async function expectError(name, code, fn) {
  try {
    await fn();
    failures.push(`${name} : aucune erreur, ${code} attendu`);
  } catch (e) {
    check(name, String(e.message).includes(code), `reçu « ${e.message} »`);
  }
}
const one = async (sql, params) => (await db.query(sql, params)).rows[0];
const all = async (sql, params) => (await db.query(sql, params)).rows;

// --- Comptes ---------------------------------------------------------------
const ids = {
  superAdmin: "00000000-0000-0000-0000-00000000000a",
  admin: "00000000-0000-0000-0000-00000000000b",
  c1: "00000000-0000-0000-0000-0000000000c1",
  c2: "00000000-0000-0000-0000-0000000000c2",
  c3: "00000000-0000-0000-0000-0000000000c3",
};
for (const [name, id] of Object.entries(ids)) {
  await db.query("insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)", [
    id,
    `${name}@test.local`,
    // un petit malin tente de se déclarer admin dans ses métadonnées : ignoré
    { full_name: name, whatsapp_phone: "+22900000000", role: "super_admin" },
  ]);
}
check("profils créés à l'inscription", (await one("select count(*)::int n from public.profiles")).n === 5);
check(
  "rôle des métadonnées ignoré",
  (await one("select role from public.profiles where id = $1", [ids.c1])).role === "client",
);
await db.query("update public.profiles set role = 'super_admin' where id = $1", [ids.superAdmin]);
await db.query("update public.profiles set role = 'admin' where id = $1", [ids.admin]);

// --- Catalogue (par l'admin) ------------------------------------------------
const { v1, v2 } = await as(ids.admin, async () => {
  const cat = await one("select id from public.categories where slug = 'filles'");
  const robe = await one(
    "insert into public.products (hanger_image_path, category_id, name, slug, price, status) values ('test/cintre.webp', $1, 'Robe fleurie', 'robe-fleurie', 8000, 'publiee') returning id",
    [cat.id],
  );
  const v1 = await one(
    "insert into public.product_variants (product_id, reference, size, stock_qty) values ($1, 'LPS-0001', '4 ans', 1) returning id",
    [robe.id],
  );
  const pantalon = await one(
    "insert into public.products (hanger_image_path, category_id, name, slug, price, status) values ('test/cintre.webp', $1, 'Pantalon', 'pantalon', 5000, 'publiee') returning id",
    [cat.id],
  );
  const v2 = await one(
    "insert into public.product_variants (product_id, reference, size, stock_qty) values ($1, 'LPS-0002', '6 ans', 2) returning id",
    [pantalon.id],
  );
  const brouillon = await one(
    "insert into public.products (name, slug, price) values ('Pièce en préparation', 'brouillon', 3000) returning id",
  );
  return { robe: robe.id, v1: v1.id, pantalon: pantalon.id, v2: v2.id, brouillon: brouillon.id };
});
check(
  "stock initial inscrit aux mouvements",
  (await one("select count(*)::int n from public.stock_movements where type = 'ajout'")).n === 2,
);

// --- Visiteur ----------------------------------------------------------------
await as("anon", async () => {
  const slugs = (await all("select slug from public.products order by slug")).map((r) => r.slug);
  check("visiteur : voit les pièces publiées", slugs.includes("robe-fleurie"));
  check("visiteur : ne voit pas les brouillons", !slugs.includes("brouillon"));
  await expectError("visiteur : aucun accès aux profils", "permission denied", () =>
    db.query("select * from public.profiles"),
  );
  await expectError("visiteur : aucun accès aux commandes", "permission denied", () =>
    db.query("select * from public.orders"),
  );
  await expectError("visiteur : pas de panier", "permission denied", () =>
    db.query("select public.add_to_cart($1)", [v1]),
  );
  const av = await one("select * from public.variant_availability($1)", [[v1]]);
  check("visiteur : disponibilité lisible", av.available_qty === 1 && av.is_blocked === false);
});

// --- Clients : panier, alerte -------------------------------------------------
await as(ids.c1, () => db.query("select public.add_to_cart($1)", [v1]));
await as(ids.c2, () => db.query("select public.add_to_cart($1)", [v1]));
check(
  "alerte : C1 prévenu quand C2 ajoute la même pièce unique",
  (await one("select count(*)::int n from public.interest_alerts where recipient_id = $1", [ids.c1])).n === 1,
);
check(
  "alerte : jamais pour celui qui vient d'ajouter",
  (await one("select count(*)::int n from public.interest_alerts where recipient_id = $1", [ids.c2])).n === 0,
);
await as(ids.c1, async () => {
  const cart = await all("select * from public.get_my_cart()");
  check("panier C1 : alerte affichée", cart[0]?.has_alert === true);
  await db.query("select public.mark_alerts_seen()");
});

// C3 passe une commande « Être contacté » sur la robe : rien n'est réservé
const orderC3 = await as(ids.c3, async () => {
  const r = await one(
    "select public.create_order($1, 'etre_contacte', 'retrait', null, 'Client 3', '+22900000003', true) as r",
    [JSON.stringify([{ variant_id: v1, quantity: 1 }])],
  );
  return r.r.order_id;
});
check("commande sans paiement : rien n'est verrouillé", (await one("select public.locked_qty($1) n", [v1])).n === 0);

// --- C1 paie : verrou, pièce bloquée pour les autres ---------------------------
const orderC1 = await as(ids.c1, async () => {
  const r = await one(
    "select public.create_order($1, 'maintenant', 'coursier', 'Cotonou, Fidjrossè', 'Client 1', '+22900000001', true) as r",
    [JSON.stringify([{ variant_id: v1, quantity: 1 }])],
  );
  check("payer maintenant : verrou posé", r.r.lock_expires_at !== null);
  check("commande : retirée du panier", (await all("select * from public.get_my_cart()")).length === 0);
  return r.r.order_id;
});
await as(ids.c2, async () => {
  const cart = await all("select * from public.get_my_cart()");
  check("panier C2 : pièce bloquée pendant le paiement de C1", cart[0]?.state === "bloquee", cart[0]?.state);
  await expectError("C2 ne peut pas rajouter une pièce bloquée", "BLOQUEE", () =>
    db.query("select public.add_to_cart($1)", [v1]),
  );
  await expectError("C2 ne peut pas commander une pièce bloquée", "BLOQUEE", () =>
    db.query("select public.create_order($1, 'etre_contacte', 'retrait', null, 'C2', '+229', true)", [
      JSON.stringify([{ variant_id: v1, quantity: 1 }]),
    ]),
  );
  await expectError("C2 ne voit pas les numéros de dépôt de C1", "COMMANDE_INTROUVABLE", () =>
    db.query("select public.get_payment_details($1)", [orderC1]),
  );
  check("C2 ne lit pas les numéros de dépôt", (await all("select * from public.deposit_accounts")).length === 0);
  check("C2 ne lit pas les verrous", (await all("select * from public.payment_locks")).length === 0);
});
await as(ids.c3, () =>
  expectError("C3 ne peut pas payer : un autre paiement est en cours", "BLOQUEE", () =>
    db.query("select public.pay_now($1)", [orderC3]),
  ),
);
await db.query("insert into public.deposit_accounts (operator, number, holder_name) values ('MTN MoMo', '+22990000000', 'Lapoopyy Store')");
await as(ids.c1, async () => {
  const d = (await one("select public.get_payment_details($1) as d", [orderC1])).d;
  check("C1 voit les numéros de dépôt pendant son verrou", d.accounts.length === 1 && d.amount === 8000);
});

// Le verrou expire sans capture : la pièce redevient libre
await db.query("update public.payment_locks set expires_at = now() - interval '1 minute' where order_id = $1", [orderC1]);
await as(ids.c2, async () => {
  const cart = await all("select * from public.get_my_cart()");
  check("verrou expiré : la pièce se débloque", cart[0]?.state === "disponible", cart[0]?.state);
});
check("tâche planifiée : libère le verrou expiré", (await one("select public.release_expired_locks() n")).n === 1);

// C1 envoie sa capture en retard mais la pièce est encore libre : le verrou est repris
await as(ids.c1, () => db.query("select public.submit_payment_proof($1, $2)", [orderC1, `${ids.c1}/capture.jpg`]));
check(
  "capture : statut « paiement à vérifier »",
  (await one("select status from public.orders where id = $1", [orderC1])).status === "paiement_a_verifier",
);
check(
  "capture : le verrou tient jusqu'à l'admin",
  (await one("select count(*)::int n from public.payment_locks where order_id = $1 and status = 'active' and expires_at is null", [orderC1])).n === 1,
);
await as(ids.c1, () =>
  expectError("capture : refusée hors de son dossier", "CHEMIN_INVALIDE", () =>
    db.query("select public.submit_payment_proof($1, $2)", [orderC1, `${ids.c2}/x.jpg`]),
  ),
);

// --- Admin : infirme, puis confirme ----------------------------------------------
await as(ids.c1, () =>
  expectError("client : ne peut pas valider un paiement", "RESERVE_ADMIN", () =>
    db.query("select public.validate_payment($1)", [orderC1]),
  ),
);
await as(ids.admin, () => db.query("select public.reject_payment($1, 'Montant incorrect')", [orderC1]));
await as(ids.c2, async () => {
  const cart = await all("select * from public.get_my_cart()");
  check("paiement infirmé : la pièce se débloque dans les paniers", cart[0]?.state === "disponible", cart[0]?.state);
});
await as(ids.c1, () => db.query("select public.submit_payment_proof($1, $2)", [orderC1, `${ids.c1}/capture-2.jpg`]));
await as(ids.admin, () => db.query("select public.validate_payment($1)", [orderC1]));
check("paiement confirmé : stock à 0", (await one("select stock_qty from public.product_variants where id = $1", [v1])).stock_qty === 0);
check(
  "paiement confirmé : la pièce disparaît du panier de C2",
  (await one("select count(*)::int n from public.cart_items where variant_id = $1", [v1])).n === 0,
);
check(
  "paiement confirmé : la commande de C3 passe en « Plus disponible »",
  (await one("select status from public.orders where id = $1", [orderC3])).status === "plus_disponible",
);
check(
  "paiement confirmé : mouvement de stock « vente en ligne »",
  (await one("select count(*)::int n from public.stock_movements where type = 'vente_en_ligne' and order_id = $1", [orderC1])).n === 1,
);
await as(ids.c2, () =>
  expectError("pièce vendue : plus d'ajout au panier", "PLUS_DISPONIBLE", () =>
    db.query("select public.add_to_cart($1)", [v1]),
  ),
);

// --- Statuts -----------------------------------------------------------------
await as(ids.admin, async () => {
  await db.query("select public.set_order_status($1, 'prete')", [orderC1]);
  await db.query("select public.set_order_status($1, 'terminee')", [orderC1]);
  await expectError("statut : « Payée » impossible à la main", "TRANSITION_INTERDITE", () =>
    db.query("select public.set_order_status($1, 'payee')", [orderC3]),
  );
});
await expectError("« Payée » impossible sans capture, même en écriture directe", "PAYEE_SANS_CAPTURE", () =>
  db.query("update public.orders set status = 'payee' where id = $1", [orderC3]),
);

// --- Pièce en 2 exemplaires et vente en boutique -----------------------------------
const orderC2 = await as(ids.c2, async () => {
  const r = await one(
    "select public.create_order($1, 'maintenant', 'retrait', null, 'Client 2', '+22900000002', true) as r",
    [JSON.stringify([{ variant_id: v2, quantity: 1 }])],
  );
  return r.r.order_id;
});
await as(ids.c3, async () => {
  await db.query("select public.add_to_cart($1)", [v2]);
  const cart = await all("select * from public.get_my_cart()");
  check("2 exemplaires dont 1 en paiement : l'autre reste disponible", cart[0]?.state === "disponible", cart[0]?.state);
});
await as(ids.admin, async () => {
  const left = (await one("select public.record_shop_sale($1) n", [v2])).n;
  check("vente en boutique : stock baisse d'un exemplaire", left === 1);
  await expectError("vente en boutique refusée si un paiement en ligne est en cours", "PAIEMENT_EN_COURS", () =>
    db.query("select public.record_shop_sale($1)", [v2]),
  );
});
check(
  "vente en boutique : le dernier exemplaire libre part, la pièce est bloquée chez C3",
  (await as(ids.c3, () => all("select * from public.get_my_cart()")))[0]?.state === "bloquee",
);
await as(ids.c2, () => db.query("select public.submit_payment_proof($1, $2)", [orderC2, `${ids.c2}/cap.jpg`]));
await as(ids.admin, () => db.query("select public.validate_payment($1)", [orderC2]));
check(
  "dernier exemplaire vendu : retiré du panier de C3",
  (await one("select count(*)::int n from public.cart_items where user_id = $1", [ids.c3])).n === 0,
);

// --- Droits ------------------------------------------------------------------------
await as(ids.c1, async () => {
  await expectError("client : ne peut pas changer son rôle", "permission denied", () =>
    db.query("update public.profiles set role = 'admin' where id = $1", [ids.c1]),
  );
  await db.query("update public.profiles set full_name = 'Nouveau nom' where id = $1", [ids.c1]);
  await expectError("client : ne peut pas modifier le stock", "permission denied", () =>
    db.query("update public.product_variants set stock_qty = 99 where id = $1", [v2]),
  );
  const others = await all("select * from public.orders where user_id <> $1", [ids.c1]);
  check("client : ne voit pas les commandes des autres", others.length === 0);
  check("client : ne lit pas le journal", (await all("select * from public.admin_logs")).length === 0);
  await expectError("client : ne peut pas créer de pièce", "row-level security", () =>
    db.query("insert into public.products (name, slug, price) values ('x', 'x', 1)"),
  );
});
check("client : nom modifié", (await one("select full_name from public.profiles where id = $1", [ids.c1])).full_name === "Nouveau nom");
await as(ids.admin, async () => {
  check("admin : ne lit pas le journal (réservé au super admin)", (await all("select * from public.admin_logs")).length === 0);
});
await as(ids.superAdmin, async () => {
  check("super admin : lit le journal", (await all("select * from public.admin_logs")).length > 0);
});

// --- Tableaux de bord --------------------------------------------------------------
await as(ids.c1, async () => {
  await expectError("client : tableau de bord admin refusé", "RESERVE_ADMIN", () =>
    db.query("select public.admin_dashboard()"),
  );
  const d = (await one("select public.client_dashboard() d")).d;
  check("tableau client : ses commandes comptées", d.orders_total >= 1, JSON.stringify(d));
  check("tableau client : total dépensé = commandes payées", d.total_spent === 8000, String(d.total_spent));
  check("tableau client : membre depuis", Boolean(d.member_since));
});
await as("anon", async () => {
  await expectError("visiteur : tableau client refusé", "permission denied", () =>
    db.query("select public.client_dashboard()"),
  );
});

// --- L'équipe n'a que le back-office -------------------------------------------------
for (const who of ["admin", "superAdmin"]) {
  await as(ids[who], async () => {
    await expectError(`${who} : pas de tableau client`, "RESERVE_CLIENT", () => db.query("select public.client_dashboard()"));
    await expectError(`${who} : pas de panier`, "RESERVE_CLIENT", () => db.query("select public.add_to_cart($1)", [v2]));
    await expectError(`${who} : pas de commande`, "RESERVE_CLIENT", () =>
      db.query("select public.create_order($1, 'etre_contacte', 'retrait', null, 'Équipe', '+22900000009', true)", [
        JSON.stringify([{ variant_id: v2, quantity: 1 }]),
      ]),
    );
  });
}
await as(ids.admin, async () => {
  const d = (await one("select public.admin_dashboard() d")).d;
  check("tableau admin : commandes par statut", Object.values(d.orders_by_status).reduce((a, b) => a + b, 0) === d.orders_total);
  check("tableau admin : ventes en ligne et en boutique", d.units_sold_online >= 1 && d.units_sold_shop === 1, JSON.stringify(d));
  check("tableau admin : clients comptés", d.clients_total === 3, String(d.clients_total));
  const days = d.revenue_by_day;
  const sum = (k) => days.reduce((a, x) => a + Number(x[k]), 0);
  check("tableau admin : 14 jours de chiffre d'affaires", days.length === 14, String(days.length));
  check("tableau admin : CA en ligne du jour = CA en ligne", sum("online") === Number(d.revenue_online), JSON.stringify(days.at(-1)));
  check("tableau admin : CA boutique compté", Number(d.revenue_shop) > 0 && sum("shop") === Number(d.revenue_shop), String(d.revenue_shop));
});

// --- Prix sur demande (chaussures, accessoires…) ----------------------------------------------
const vSurDemande = await as(ids.admin, async () => {
  const cat = await one("select id from public.categories where slug = 'chaussures-accessoires'");
  const sac = await one(
    "insert into public.products (hanger_image_path, category_id, name, slug, price, price_on_request, featured, status) values ('test/cintre.webp', $1, 'Sac nœud', 'sac-noeud', 0, true, true, 'publiee') returning id",
    [cat.id],
  );
  return (await one("insert into public.product_variants (product_id, reference, stock_qty) values ($1, 'LPS-0003', 1) returning id", [sac.id])).id;
});
await as(ids.c3, async () => {
  check("prix sur demande : lisible par les clients", (await one("select price_on_request, featured from public.products where slug = 'sac-noeud'"))?.price_on_request === true);
  await expectError("prix sur demande : pas de panier", "PRIX_SUR_DEMANDE", () => db.query("select public.add_to_cart($1)", [vSurDemande]));
  await expectError("prix sur demande : pas de commande en ligne", "PRIX_SUR_DEMANDE", () =>
    db.query("select public.create_order($1, 'maintenant', 'retrait', null, 'Client 3', '+22900000003', true)", [
      JSON.stringify([{ variant_id: vSurDemande, quantity: 1 }]),
    ]),
  );
});

// --- Panier : plafond au disponible, article passé en prix sur demande -------------------------
const vBascule = await as(ids.admin, async () => {
  const cat = await one("select id from public.categories where slug = 'chaussures-accessoires'");
  const p = await one(
    "insert into public.products (hanger_image_path, category_id, name, slug, price, status) values ('test/cintre.webp', $1, 'Claquettes', 'claquettes', 5000, 'publiee') returning id",
    [cat.id],
  );
  return (await one("insert into public.product_variants (product_id, reference, stock_qty) values ($1, 'LPS-0004', 2) returning id", [p.id])).id;
});
await as(ids.c3, () => db.query("select public.add_to_cart($1)", [vBascule]));
await as(ids.c2, () =>
  db.query("select public.create_order($1, 'maintenant', 'retrait', null, 'Client 2', '+22900000002', true)", [
    JSON.stringify([{ variant_id: vBascule, quantity: 1 }]),
  ]),
);
await as(ids.c3, async () => {
  await db.query("select public.set_cart_quantity($1, 5)", [vBascule]);
  const q = (await one("select quantity from public.cart_items where variant_id = $1", [vBascule]))?.quantity;
  check("panier : quantité plafonnée aux exemplaires libres (2 en stock, 1 en paiement)", q === 1, `quantité ${q}`);
});
await as(ids.admin, () => db.query("update public.products set price_on_request = true where slug = 'claquettes'"));
await as(ids.c3, async () => {
  const line = await one("select state from public.get_my_cart() where variant_id = $1", [vBascule]);
  check("panier : article passé en prix sur demande, plus commandable", line?.state === "sur_demande", line?.state);
});

// --- Vente en boutique : prix de la vente gardé, prix sur demande à saisir -----------------------
const vComptoir = await as(ids.admin, async () => {
  const cat = await one("select id from public.categories where slug = 'chaussures-accessoires'");
  const p = await one(
    "insert into public.products (hanger_image_path, category_id, name, slug, price, price_on_request, status) values ('test/cintre.webp', $1, 'Serre-tête', 'serre-tete', 0, true, 'publiee') returning id",
    [cat.id],
  );
  return (await one("insert into public.product_variants (product_id, reference, stock_qty) values ($1, 'LPS-0005', 3) returning id", [p.id])).id;
});
await as(ids.admin, async () => {
  const before = Number((await one("select public.admin_dashboard() d")).d.revenue_shop);
  await expectError("vente en boutique : prix à saisir pour un article sur demande", "PRIX_INVALIDE", () =>
    db.query("select public.record_shop_sale($1, 1)", [vComptoir]),
  );
  const left = (await one("select public.record_shop_sale($1, 2, 'Payé en espèces', 3000) n", [vComptoir])).n;
  check("vente en boutique au prix saisi : stock baisse de 2", left === 1, String(left));
  const m = await one("select unit_price, note from public.stock_movements where variant_id = $1 and type = 'vente_boutique'", [vComptoir]);
  check("vente en boutique : prix unitaire et note gardés", m?.unit_price === 3000 && m?.note === "Payé en espèces", JSON.stringify(m));
  await db.query("update public.products set price = 9000, price_on_request = false where slug = 'serre-tete'");
  const after = Number((await one("select public.admin_dashboard() d")).d.revenue_shop);
  check("CA boutique au prix de la vente, même après un changement de prix", after - before === 6000, `${before} → ${after}`);
});
await as(ids.c3, () =>
  expectError("vente en boutique : réservée à l'équipe", "RESERVE_ADMIN", () => db.query("select public.record_shop_sale($1, 1, null, 1)", [vComptoir])),
);

// --- Suppression douce : réservée au super admin, rien ne quitte la base ---------------------------
const corbeille = await as(ids.admin, async () => {
  const cat = await one("select id from public.categories where slug = 'filles'");
  const p = await one(
    "insert into public.products (hanger_image_path, category_id, name, slug, price, status) values ('test/cintre.webp', $1, 'Jupe plissée', 'jupe-plissee', 4000, 'publiee') returning id",
    [cat.id],
  );
  const v = await one("insert into public.product_variants (product_id, reference, stock_qty) values ($1, 'LPS-0006', 2) returning id", [p.id]);
  const w = await one("insert into public.product_variants (product_id, reference, stock_qty) values ($1, 'LPS-0007', 1) returning id", [p.id]);
  return { p: p.id, v: v.id, w: w.id };
});
await as(ids.c2, () => db.query("select public.add_to_cart($1, 1)", [corbeille.v]));
await as(ids.admin, async () => {
  await expectError("suppression d'article : refusée à un admin", "RESERVE_SUPER_ADMIN", () =>
    db.query("select public.soft_delete_products($1)", [[corbeille.p]]),
  );
  await expectError("suppression d'exemplaire : refusée à un admin", "RESERVE_SUPER_ADMIN", () =>
    db.query("select public.soft_delete_variant($1)", [corbeille.v]),
  );
  await db.query("delete from public.products where id = $1", [corbeille.p]);
  check("suppression définitive impossible (admin)", (await one("select count(*)::int n from public.products where id = $1", [corbeille.p])).n === 1);
  await expectError("colonnes de suppression intouchables en direct", "RESERVE_SUPER_ADMIN", () =>
    db.query("update public.products set deleted_at = now() where id = $1", [corbeille.p]),
  );
});
await as(ids.superAdmin, async () => {
  await db.query("delete from public.product_variants where id = $1", [corbeille.w]);
  check("suppression définitive impossible (super admin)", (await one("select count(*)::int n from public.product_variants where id = $1", [corbeille.w])).n === 1);
  await db.query("select public.soft_delete_variant($1)", [corbeille.w]);
  const w = await one("select stock_qty, deleted_at from public.product_variants where id = $1", [corbeille.w]);
  check("exemplaire supprimé : stock à 0, marqué supprimé", w.stock_qty === 0 && w.deleted_at !== null, JSON.stringify(w));
  const m = await one("select quantity from public.stock_movements where variant_id = $1 and note = 'Exemplaire supprimé'", [corbeille.w]);
  check("exemplaire supprimé : sortie de stock inscrite", m?.quantity === -1, JSON.stringify(m));
  await expectError("exemplaire supprimé : pas de stock ajouté", "product_variants_supprime_sans_stock", () =>
    db.query("select public.adjust_stock($1, 1, 'ajout')", [corbeille.w]),
  );
});
await as("anon", async () => {
  const seen = await all("select id from public.product_variants where product_id = $1", [corbeille.p]);
  check("exemplaire supprimé : invisible des visiteurs", seen.length === 1 && seen[0].id === corbeille.v, JSON.stringify(seen));
});
const busyOrder = await one(
  "select i.product_id from public.order_items i join public.orders o on o.id = i.order_id where o.status = any (public._orders_in_progress()) limit 1",
);
await as(ids.superAdmin, async () => {
  const r = (await one("select public.soft_delete_products($1) r", [[corbeille.p, busyOrder?.product_id].filter(Boolean)])).r;
  check("article supprimé, celui d'une commande en cours gardé", r.supprimes.length === 1 && r.gardes.length === (busyOrder ? 1 : 0), JSON.stringify(r));
  const p = await one("select status, deleted_at, deleted_by from public.products where id = $1", [corbeille.p]);
  check("article supprimé : hors ligne, date et auteur gardés", p.status === "archivee" && p.deleted_at && p.deleted_by === ids.superAdmin, JSON.stringify(p));
  await expectError("article supprimé : ne se remet pas en ligne", "products_supprime_hors_ligne", () =>
    db.query("update public.products set status = 'publiee' where id = $1", [corbeille.p]),
  );
  await db.query("select public.restore_product($1)", [corbeille.p]);
  const back = await one("select status, deleted_at from public.products where id = $1", [corbeille.p]);
  check("article restauré, en brouillon", back.status === "brouillon" && back.deleted_at === null, JSON.stringify(back));
  await db.query("select public.restore_variant($1)", [corbeille.w]);
  check("exemplaire restauré", (await one("select deleted_at from public.product_variants where id = $1", [corbeille.w])).deleted_at === null);
});
check("article supprimé : retiré des paniers", (await one("select count(*)::int n from public.cart_items where variant_id = $1", [corbeille.v])).n === 0);
check("article supprimé : journal", (await one("select count(*)::int n from public.admin_logs where action = 'piece_supprimee' and target_id = $1", [corbeille.p])).n === 1);

// --- Suppression du compte par le client : refusée avec une commande en cours, rien n'est effacé ---------
const c4 = "00000000-0000-0000-0000-0000000000c4";
await db.query("insert into auth.users (id, email, raw_user_meta_data) values ($1, 'c4@test.local', $2)", [c4, { full_name: "Cliente 4", whatsapp_phone: "+22900000004" }]);
await as(c4, () => db.query("select public.add_to_cart($1, 1)", [vComptoir]));
const busyClient = await one(
  "select o.user_id from public.orders o join public.profiles p on p.id = o.user_id where p.role = 'client' and p.is_active and o.status = any (public._orders_in_progress()) limit 1",
);
if (busyClient) {
  await as(busyClient.user_id, () =>
    expectError("suppression du compte : refusée avec une commande en cours", "COMMANDE_EN_COURS", () => db.query("select public.delete_my_account()")),
  );
} else {
  failures.push("suppression du compte : aucun client avec une commande en cours pour le test");
}
await as(ids.admin, () => expectError("suppression du compte : pas pour l'équipe", "RESERVE_CLIENT", () => db.query("select public.delete_my_account()")));
await as(c4, () => db.query("select public.delete_my_account()"));
const gone = await one("select is_active, deleted_at, full_name, email from public.profiles where id = $1", [c4]);
check("compte supprimé : fermé, mais profil gardé", gone && !gone.is_active && gone.deleted_at && gone.full_name === "Cliente 4" && gone.email === "c4@test.local", JSON.stringify(gone));
check("compte supprimé : panier vidé", (await one("select count(*)::int n from public.cart_items where user_id = $1", [c4])).n === 0);
check("compte supprimé : inscrit au journal", (await one("select count(*)::int n from public.admin_logs where action = 'compte_supprime_par_client' and target_id = $1", [c4])).n === 1);
await as(c4, () => expectError("compte supprimé : plus de panier", "COMPTE_DESACTIVE", () => db.query("select public.add_to_cart($1, 1)", [vComptoir])));

// --- Références des étiquettes : la numérotation LP-<n°> continue ------------------------------------
await as(ids.admin, async () => {
  const cat = await one("select id from public.categories where slug = 'filles'");
  const ancien = await one("insert into public.products (category_id, name, slug, price) values ($1, 'Article de l''inventaire', 'inventaire-207', 4000) returning id", [cat.id]);
  await db.query("insert into public.product_variants (product_id, reference, stock_qty) values ($1, 'LP-207', 1)", [ancien.id]);
  const nouveau = await one("insert into public.products (category_id, name, slug, price) values ($1, 'Nouvel article', 'nouvel-article', 4000) returning id", [cat.id]);
  const refs = await db.query(
    "insert into public.product_variants (product_id, size, stock_qty, position) values ($1, '2 ans', 1, 0), ($1, '4 ans', 1, 1) returning reference",
    [nouveau.id],
  );
  check("référence : un nouvel article prend le numéro suivant", refs.rows[0].reference === "LP-208", JSON.stringify(refs.rows));
  check("référence : une autre taille du même article prend -2", refs.rows[1].reference === "LP-208-2", JSON.stringify(refs.rows));
  const autre = await one("insert into public.product_variants (product_id, size, stock_qty, position) values ($1, '6 ans', 1, 2) returning reference", [ancien.id]);
  check("référence : une taille ajoutée plus tard suit son article", autre.reference === "LP-207-2", autre.reference);
  const donnee = await one("insert into public.product_variants (product_id, reference, stock_qty) values ($1, 'LPS-0099', 1) returning reference", [ancien.id]);
  check("référence : une référence donnée est gardée", donnee.reference === "LPS-0099", donnee.reference);
});

// --- Bénéfices : prix d'achat et dépenses, réservés au super admin --------------------------------------
const gain = await as(ids.admin, async () => {
  const cat = await one("select id from public.categories where slug = 'filles'");
  const p = await one("insert into public.products (hanger_image_path, category_id, name, slug, price, status) values ('test/cintre.webp', $1, 'Robe à marge', 'robe-a-marge', 10000, 'publiee') returning id", [cat.id]);
  const v = await one("insert into public.product_variants (product_id, reference, stock_qty) values ($1, 'LPS-0100', 5) returning id", [p.id]);
  const q = await one("insert into public.products (hanger_image_path, category_id, name, slug, price, status) values ('test/cintre.webp', $1, 'Jupe sans prix d''achat', 'jupe-sans-cout', 5000, 'publiee') returning id", [cat.id]);
  const w = await one("insert into public.product_variants (product_id, reference, stock_qty) values ($1, 'LPS-0101', 2) returning id", [q.id]);
  return { p: p.id, v: v.id, q: q.id, w: w.id };
});
const ALL = ["2000-01-01", "2100-01-01"];
const report = async () => (await one("select public.profit_report($1, $2) r", ALL)).r;
const r0 = await as(ids.superAdmin, async () => {
  await db.query("select public.set_product_costs($1)", [JSON.stringify([{ product_id: gain.p, unit_cost: 4000 }])]);
  return report();
});
await as(ids.admin, async () => {
  await expectError("bénéfices : rapport refusé à un admin", "RESERVE_SUPER_ADMIN", () => db.query("select public.profit_report($1, $2)", ALL));
  await expectError("bénéfices : prix d'achat refusé à un admin", "RESERVE_SUPER_ADMIN", () =>
    db.query("select public.set_product_costs($1)", [JSON.stringify([{ product_id: gain.p, unit_cost: 1 }])]),
  );
  await expectError("bénéfices : dépense refusée à un admin", "RESERVE_SUPER_ADMIN", () =>
    db.query("select public.add_expense(current_date, 'autre', 'Essai', 100)"),
  );
  check("bénéfices : un admin ne lit pas les prix d'achat", (await one("select count(*)::int n from public.product_costs")).n === 0);
  await expectError("bénéfices : un admin ne lit pas les coûts des ventes", "permission denied", () => db.query("select * from public.sale_costs"));
  await db.query("select public.record_shop_sale($1, 2)", [gain.v]); // 2 × 10 000, prix d'achat 4 000
  await db.query("select public.record_shop_sale($1, 1)", [gain.w]); // 5 000, prix d'achat inconnu
});
const r1 = await as(ids.superAdmin, async () => {
  await db.query("select public.set_product_costs($1)", [JSON.stringify([{ product_id: gain.p, unit_cost: 6000 }])]); // nouvel arrivage plus cher
  return report();
});
check("bénéfices : ventes comptées", r1.revenue - r0.revenue === 25000, `${r0.revenue} → ${r1.revenue}`);
check("bénéfices : prix d'achat gardé au moment de la vente", r1.cost - r0.cost === 8000, `${r0.cost} → ${r1.cost}`);
check("bénéfices : vente sans prix d'achat signalée", r1.units_without_cost - r0.units_without_cost === 1 && r1.revenue_without_cost - r0.revenue_without_cost === 5000);
check("bénéfices : stock au prix d'achat actuel", r1.stock_cost - r0.stock_cost === 3 * 6000 - 5 * 4000, `${r0.stock_cost} → ${r1.stock_cost}`);
check("bénéfices : l'article le plus rentable", r1.top.some((t) => t.product_id === gain.p && t.cost === 8000 && t.profit === 12000), JSON.stringify(r1.top));
await as(ids.superAdmin, async () => {
  await db.query("select public.set_product_costs($1)", [JSON.stringify([{ product_id: gain.q, unit_cost: 2000 }])]);
  const r2 = await report();
  check("bénéfices : un prix d'achat ajouté après la vente compte", r2.cost - r1.cost === 2000 && r2.units_without_cost === r0.units_without_cost, `${r1.cost} → ${r2.cost}`);
  const expense = (await one("select public.add_expense(current_date, 'transport', 'Livraison de l''arrivage', 15000) id")).id;
  const r3 = await report();
  check("bénéfices : dépense comptée", r3.expenses - r2.expenses === 15000 && r3.expenses_by_category.transport >= 15000);
  await db.query("select public.set_expense_deleted($1, true)", [expense]);
  check("bénéfices : dépense supprimée retirée du calcul", (await report()).expenses === r2.expenses);
  check("bénéfices : dépense supprimée gardée en base", (await one("select deleted_at from public.expenses where id = $1", [expense])).deleted_at !== null);
  await db.query("select public.set_expense_deleted($1, false)", [expense]);
  check("bénéfices : dépense restaurée", (await report()).expenses === r3.expenses);
  await db.query("select public.set_product_costs($1)", [JSON.stringify([{ product_id: gain.q, unit_cost: null }])]);
  check("bénéfices : prix d'achat effacé", (await one("select count(*)::int n from public.product_costs where product_id = $1", [gain.q])).n === 0);
  check("bénéfices : 12 mois", (await report()).months.length === 12);
  await expectError("bénéfices : période à l'envers refusée", "PERIODE_INVALIDE", () => db.query("select public.profit_report('2026-02-01', '2026-01-01')"));
});
await as(ids.admin, async () => check("bénéfices : un admin ne lit pas les dépenses", (await one("select count(*)::int n from public.expenses")).n === 0));

// --- Robustesse : inscription, profil, exemplaire en une fois, compteurs, historique, captures ---------------
const c5 = "00000000-0000-0000-0000-0000000000c5";
await db.query("insert into auth.users (id, email, raw_user_meta_data) values ($1, 'c5@test.local', $2)", [
  c5,
  { full_name: "N".repeat(200), whatsapp_phone: "0197000000", whatsapp_opt_in: "oui" },
]);
const p5 = await one("select full_name, whatsapp_phone, whatsapp_opt_in from public.profiles where id = $1", [c5]);
check("inscription : métadonnées douteuses nettoyées", p5.full_name.length === 80 && p5.whatsapp_phone === "" && p5.whatsapp_opt_in === false, JSON.stringify(p5));
await as(c5, () =>
  expectError("profil : numéro WhatsApp au mauvais format refusé", "profiles_whatsapp_format", () =>
    db.query("update public.profiles set whatsapp_phone = '12345' where id = $1", [c5]),
  ),
);

const vEdit = await as(ids.admin, async () => {
  const cat = await one("select id from public.categories where slug = 'garcons'");
  const p = await one("insert into public.products (category_id, name, slug, price) values ($1, 'Short', 'short-test', 3000) returning id", [cat.id]);
  return (await one("insert into public.product_variants (product_id, reference, size, stock_qty) values ($1, 'LPS-0200', '4 ans', 2) returning id", [p.id])).id;
});
await as(ids.admin, async () => {
  await db.query("select public.update_variant($1, '6 ans', '5-6 ans', 'Longueur 40 cm', 5)", [vEdit]);
  const v = await one("select size, age_range, measurements, stock_qty from public.product_variants where id = $1", [vEdit]);
  check("exemplaire modifié en une fois : tailles et stock", v.size === "6 ans" && v.age_range === "5-6 ans" && v.stock_qty === 5, JSON.stringify(v));
  const m = await one("select quantity, type from public.stock_movements where variant_id = $1 and note = 'Fiche de l''article'", [vEdit]);
  check("exemplaire modifié : écart de stock inscrit", m?.quantity === 3 && m?.type === "ajout", JSON.stringify(m));
  await expectError("exemplaire : taille ou âge obligatoire", "EXEMPLAIRE_INVALIDE", () => db.query("select public.update_variant($1, '', '', null, 1)", [vEdit]));
  const locked = await one("select variant_id from public.payment_locks where status = 'active' and (expires_at is null or expires_at > now()) limit 1");
  if (locked) {
    const before = await one("select size from public.product_variants where id = $1", [locked.variant_id]);
    await expectError("exemplaire : stock sous un paiement en cours refusé", "PAIEMENT_EN_COURS", () =>
      db.query("select public.update_variant($1, 'Taille changée', null, null, 0)", [locked.variant_id]),
    );
    const after = await one("select size from public.product_variants where id = $1", [locked.variant_id]);
    check("exemplaire : rien n'est enregistré si le stock est refusé", after.size === before.size, `${before.size} → ${after.size}`);
  } else {
    failures.push("exemplaire : aucun verrou de paiement actif pour le test");
  }
  const counts = (await one("select public.order_counts() c")).c;
  const total = (await one("select count(*)::int n from public.orders")).n;
  check("compteurs de commandes par statut", Object.values(counts).reduce((a, n) => a + n, 0) === total, JSON.stringify(counts));
});
await as(ids.c3, () => expectError("compteurs de commandes : réservés à l'équipe", "RESERVE_ADMIN", () => db.query("select public.order_counts()")));

const paidOrder = await one("select id, user_id from public.orders where status in ('payee', 'prete', 'en_livraison', 'terminee') limit 1");
if (paidOrder) {
  const steps = await all("select from_status, status, actor_id from public.order_status_history where order_id = $1 order by created_at, id", [paidOrder.id]);
  check("historique : création puis changements de statut", steps.length >= 2 && steps[0].from_status === null, JSON.stringify(steps));
  check("historique : la validation du paiement garde son auteur", steps.some((s) => s.status === "payee" && s.actor_id === ids.admin), JSON.stringify(steps));
  await as(paidOrder.user_id, async () =>
    check("historique : visible du client de la commande", (await one("select count(*)::int n from public.order_status_history where order_id = $1", [paidOrder.id])).n === steps.length),
  );
  const other = Object.values(ids).find((id) => id !== paidOrder.user_id && id.endsWith("c3"));
  await as(other, async () =>
    check("historique : invisible des autres clients", (await one("select count(*)::int n from public.order_status_history where order_id = $1", [paidOrder.id])).n === 0),
  );
} else {
  failures.push("historique : aucune commande payée pour le test");
}

await db.query("grant select, insert on storage.objects to authenticated"); // comme sur Supabase
const waiting = await one("select id, user_id from public.orders where status in ('a_contacter', 'paiement_a_verifier') limit 1");
if (waiting) {
  await as(waiting.user_id, async () => {
    await db.query("insert into storage.objects (bucket_id, name) values ('payment-proofs', $1)", [`${waiting.user_id}/${waiting.id}/capture.jpg`]);
    check("capture : dépôt dans le dossier de sa commande en attente", true);
    await expectError("capture : refusée hors d'une de ses commandes", "row-level security", () =>
      db.query("insert into storage.objects (bucket_id, name) values ('payment-proofs', $1)", [`${waiting.user_id}/00000000-0000-0000-0000-000000000000/x.jpg`]),
    );
    await expectError("capture : refusée sans dossier de commande", "row-level security", () =>
      db.query("insert into storage.objects (bucket_id, name) values ('payment-proofs', $1)", [`${waiting.user_id}/x.jpg`]),
    );
  });
} else {
  failures.push("capture : aucune commande en attente de paiement pour le test");
}

// --- Règles de publication : toujours vraies pour un article en ligne -------------------------------------------
const pub = await as(ids.admin, async () => {
  const cat = await one("select id from public.categories where slug = 'filles'");
  const p = await one(
    "insert into public.products (category_id, name, slug, price, hanger_image_path) values ($1, 'Robe à publier', 'robe-a-publier', 7000, 'test/robe.webp') returning id",
    [cat.id],
  );
  const v = await one("insert into public.product_variants (product_id, reference, stock_qty) values ($1, 'LPS-0300', 0) returning id", [p.id]);
  return { p: p.id, v: v.id };
});
await as(ids.admin, async () => {
  await expectError("publication : un exemplaire en stock exigé à la mise en ligne", "PUBLICATION_INCOMPLETE:stock", () =>
    db.query("update public.products set status = 'publiee' where id = $1", [pub.p]),
  );
  await db.query("select public.adjust_stock($1, 1, 'ajout')", [pub.v]);
  await db.query("update public.products set status = 'publiee' where id = $1", [pub.p]);
  check("publication : article complet mis en ligne", (await one("select status from public.products where id = $1", [pub.p])).status === "publiee");
  await expectError("publication : la dernière photo reste", "PUBLICATION_INCOMPLETE:photo", () =>
    db.query("update public.products set hanger_image_path = null where id = $1", [pub.p]),
  );
  await expectError("publication : le prix reste", "PUBLICATION_INCOMPLETE:prix", () => db.query("update public.products set price = 0 where id = $1", [pub.p]));
  // Plusieurs étapes, jugées sur le résultat : une photo de détail remplace la photo sur cintre.
  await db.exec("begin");
  await db.query("insert into public.product_images (product_id, kind, path) values ($1, 'detail', 'test/detail.webp')", [pub.p]);
  await db.query("update public.products set hanger_image_path = null where id = $1", [pub.p]);
  await db.exec("commit");
  check("publication : photo remplacée dans la même opération", (await one("select hanger_image_path from public.products where id = $1", [pub.p])).hanger_image_path === null);
  await expectError("publication : la dernière photo de détail reste", "PUBLICATION_INCOMPLETE:photo", () =>
    db.query("delete from public.product_images where product_id = $1", [pub.p]),
  );
  await db.query("select public.adjust_stock($1, -1, 'correction')", [pub.v]);
  check("publication : un article épuisé reste en ligne", (await one("select status from public.products where id = $1", [pub.p])).status === "publiee");
});
await as(ids.superAdmin, async () => {
  await expectError("publication : le dernier exemplaire reste", "PUBLICATION_INCOMPLETE:exemplaire", () => db.query("select public.soft_delete_variant($1)", [pub.v]));
  await db.query("update public.products set status = 'brouillon' where id = $1", [pub.p]);
  await db.query("select public.soft_delete_variant($1)", [pub.v]);
  await db.query("delete from public.product_images where product_id = $1", [pub.p]);
  check("publication : un brouillon peut tout perdre", (await one("select count(*)::int n from public.product_images where product_id = $1", [pub.p])).n === 0);
});

// --- Catégories : réglées par le super admin seul (Paramètres boutique) ------------------------------------------
const cats = await all("select id, slug, name, ages, position, is_active from public.categories order by position");
check("catégories : tranche d'âge reprise", cats.find((c) => c.slug === "bebes")?.ages === "0 – 2 ans", JSON.stringify(cats));
const catRows = (change = {}) =>
  JSON.stringify(cats.map((c) => ({ id: c.id, name: c.name, ages: c.ages, position: c.position, is_active: c.is_active, ...(change[c.slug] ?? {}) })));
await as(ids.admin, async () => {
  await expectError("catégories : un admin ne modifie pas la table", "permission denied", () =>
    db.query("update public.categories set name = 'X' where slug = 'bebes'"),
  );
  await expectError("catégories : un admin n'utilise pas save_categories", "RESERVE_SUPER_ADMIN", () =>
    db.query("select public.save_categories($1::jsonb)", [catRows()]),
  );
});
await as("anon", () =>
  expectError("catégories : un visiteur n'utilise pas save_categories", "permission denied", () =>
    db.query("select public.save_categories($1::jsonb)", [catRows()]),
  ),
);
await as(ids.superAdmin, async () => {
  const n = (await one("select public.save_categories($1::jsonb) as n", [catRows({ filles: { name: "  Fillettes ", position: 1 }, bebes: { position: 2 } })])).n;
  const after = await all("select slug, name, position from public.categories order by position, slug");
  check("catégories : renommée et rangée", n === 2 && after[0].slug === "filles" && after[0].name === "Fillettes" && after[1].slug === "bebes", JSON.stringify({ n, after }));
  const log = await one("select data from public.admin_logs where action = 'categories_modifiees' order by created_at desc limit 1");
  check("catégories : journal lisible", String(log?.data?.categories ?? "").includes("Filles → Fillettes (2 – 12 ans), ordre 1, visible"), JSON.stringify(log));
  const same = catRows({ filles: { name: "Fillettes", position: 1 }, bebes: { position: 2 } });
  check("catégories : rien de changé, rien d'écrit", (await one("select public.save_categories($1::jsonb) as n", [same])).n === 0);
  await expectError("catégories : nom vide refusé", "CATEGORIES_INVALIDES", () => db.query("select public.save_categories($1::jsonb)", [catRows({ garcons: { name: " " } })]));
  await expectError("catégories : une catégorie avec des articles en ligne reste visible", "CATEGORIE_EN_LIGNE", () =>
    db.query("select public.save_categories($1::jsonb)", [catRows({ filles: { is_active: false } })]),
  );
  const bebes = cats.find((c) => c.slug === "bebes");
  const online = (await one("select count(*)::int n from public.products where category_id = $1 and status = 'publiee'", [bebes.id])).n;
  check("catégories : aucun article en ligne chez les bébés (préalable du test)", online === 0, String(online));
  await db.query("select public.save_categories($1::jsonb)", [catRows({ bebes: { is_active: false } })]);
});
await as("anon", async () => {
  const seen = (await all("select slug from public.categories")).map((c) => c.slug);
  check("catégories : une catégorie masquée n'est plus lue par les visiteurs", !seen.includes("bebes") && seen.includes("filles"), seen.join());
});
await as(ids.superAdmin, () => db.query("select public.save_categories($1::jsonb)", [catRows()]));
check(
  "catégories : remises comme avant",
  (await all("select name, is_active from public.categories where slug in ('bebes', 'filles') order by slug")).every((c) => c.is_active && c.name !== "Fillettes"),
);

// --- Événements : bannières programmées du site ------------------------------------------------------------------
const bannerSql = `insert into public.banners (kind, title, platform, link_url, starts_at, ends_at, display_from, display_until, priority)
  values ($1, $2, $3, $4, now() + $5::interval, now() + $6::interval, now() + $7::interval, now() + $8::interval, $9) returning id`;
const banners = await as(ids.admin, async () => ({
  live: (await one(bannerSql, ["live", "Live spécial Noël", "TikTok", "https://www.tiktok.com/@lapoopyy/live", "1 hour", "3 hours", "-1 hour", "9 hours", 3])).id,
  promo: (await one(bannerSql, ["promotion", "-20 % sur les robes", null, "/catalogue?categorie=filles", "-1 day", "2 days", "-1 day", "2 days", 2])).id,
  later: (await one(bannerSql, ["destockage", "Grand déstockage", null, null, "5 days", "7 days", "4 days", "7 days", 1])).id,
}));
await as(ids.c1, async () => {
  await expectError("événements : un client n'en crée pas", "row-level security", () =>
    db.query(bannerSql, ["annonce", "Faux", null, null, "0 hour", "1 hour", "0 hour", "1 hour", 1]),
  );
  await db.query("update public.banners set title = 'Piraté' where id = $1", [banners.promo]);
});
check("événements : un client n'en modifie pas", (await one("select title from public.banners where id = $1", [banners.promo])).title === "-20 % sur les robes");
await as(ids.admin, async () => {
  await expectError("événements : fin avant le début refusée", "banners_dates", () =>
    db.query(bannerSql, ["promotion", "Promo", null, null, "2 hours", "1 hour", "0 hour", "3 hours", 2]),
  );
  await expectError("événements : lien vers un autre site sans https refusé", "banners_lien", () =>
    db.query(bannerSql, ["annonce", "Annonce", null, "//autre-site.com", "0 hour", "1 hour", "0 hour", "1 hour", 2]),
  );
  await expectError("événements : clics non modifiables par l'équipe", "permission denied", () =>
    db.query("update public.banners set clicks = 1000 where id = $1", [banners.promo]),
  );
  await expectError("événements : un admin ne supprime pas", "RESERVE_SUPER_ADMIN", () => db.query("select public.set_banner_deleted($1, true)", [banners.later]));
  check("événements : l'équipe voit aussi les bannières programmées", (await one("select count(*)::int n from public.banners")).n === 3);
});
await as("anon", async () => {
  const seen = (await all("select title from public.banners order by priority desc")).map((b) => b.title);
  check("événements : un visiteur ne voit que les bannières affichées", seen.join("|") === "Live spécial Noël|-20 % sur les robes", seen.join("|"));
  const link = (await one("select public.count_banner_click($1) as link", [banners.promo])).link;
  check("événements : clic compté, lien rendu", link === "/catalogue?categorie=filles", String(link));
  check("événements : clic sur une bannière programmée ignoré", (await one("select public.count_banner_click($1) as link", [banners.later])).link === null);
});
check("événements : un clic au compteur", (await one("select clicks from public.banners where id = $1", [banners.promo])).clicks === 1);
await as(ids.admin, () => db.query("update public.banners set is_active = false where id = $1", [banners.live]));
await as("anon", async () => {
  check("événements : bannière désactivée retirée du site", (await one("select count(*)::int n from public.banners where id = $1", [banners.live])).n === 0);
});
await as(ids.superAdmin, async () => {
  await db.query("select public.set_banner_deleted($1, true)", [banners.promo]);
  const log = await one("select data from public.admin_logs where action = 'evenement_supprime' order by created_at desc limit 1");
  check("événements : suppression inscrite au journal", log?.data?.titre === "-20 % sur les robes", JSON.stringify(log));
  await expectError("événements : déjà supprimé", "BANNIERE_INTROUVABLE", () => db.query("select public.set_banner_deleted($1, true)", [banners.promo]));
});
await as("anon", async () => {
  check("événements : bannière supprimée retirée du site", (await one("select count(*)::int n from public.banners where id = $1", [banners.promo])).n === 0);
});
await as(ids.admin, async () => {
  await db.query("update public.banners set title = 'Modifiée après suppression' where id = $1", [banners.promo]);
});
check("événements : une bannière supprimée n'est plus modifiable", (await one("select title from public.banners where id = $1", [banners.promo])).title === "-20 % sur les robes");
await as(ids.superAdmin, () => db.query("select public.set_banner_deleted($1, false)", [banners.promo]));
check("événements : bannière restaurée", (await one("select deleted_at from public.banners where id = $1", [banners.promo])).deleted_at === null);

// --- Bilan ---------------------------------------------------------------------------
console.log(`\n${passed} vérifications réussies, ${failures.length} échec(s).`);
for (const f of failures) console.log("  ÉCHEC :", f);
process.exit(failures.length ? 1 : 0);
