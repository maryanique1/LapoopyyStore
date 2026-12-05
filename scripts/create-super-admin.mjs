// Crée (ou promeut) le compte super admin, une seule fois à l'installation.
// Lancer : npm run admin:super -- email@exemple.com "Nom affiché"   [--remplacer]
//
// Le script n'envoie aucun email et ne fixe aucun mot de passe : il affiche un lien à usage
// unique (valable 1 heure) qui ouvre le site et fait choisir son mot de passe au super admin.
import { existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: secretKey, SUPABASE_DB_URL: dbUrl } = process.env;
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

const args = process.argv.slice(2);
const replace = args.includes("--remplacer");
const [emailArg, nameArg] = args.filter((a) => !a.startsWith("--"));
const email = emailArg?.trim().toLowerCase();
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
  console.error('Usage : npm run admin:super -- email@exemple.com "Nom affiché"');
  process.exit(1);
}
if (!url || !secretKey || !dbUrl) {
  console.error("Il manque NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY ou SUPABASE_DB_URL dans .env.local.");
  process.exit(1);
}

const supabase = createClient(url, secretKey, { auth: { autoRefreshToken: false, persistSession: false } });
const sql = postgres(dbUrl, { ssl: "require", max: 1, onnotice: () => {} });

try {
  const existing = await sql`select id, email from public.profiles where role = 'super_admin'`;
  const [found] = await sql`select id from auth.users where lower(email) = ${email}`;
  const others = existing.filter((p) => p.id !== found?.id);
  if (others.length && !replace) {
    console.error(`Un super admin existe déjà (${others.map((p) => p.email).join(", ")}).`);
    console.error("Ajoutez --remplacer pour le repasser admin et nommer le nouveau.");
    process.exit(1);
  }

  let userId = found?.id;
  if (!userId) {
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      email_confirm: true,
      user_metadata: { full_name: nameArg ?? "" },
    });
    if (error) throw error;
    userId = data.user.id;
    console.log("Compte créé :", email);
  } else {
    console.log("Compte existant :", email);
  }

  await sql.begin(async (tx) => {
    if (others.length) {
      await tx`update public.profiles set role = 'admin' where id = any(${others.map((p) => p.id)})`;
    }
    await tx`update public.profiles
             set role = 'super_admin', is_active = true,
                 full_name = case when full_name = '' then ${nameArg ?? ""} else full_name end
             where id = ${userId}`;
    await tx`insert into public.admin_logs (actor_id, action, target_type, target_id, data)
             values (null, 'super_admin_defini', 'profile', ${userId},
                     ${sql.json({ email, via: "script", remplace: others.map((p) => p.email) })})`;
  });
  console.log("Rôle : super admin.");

  const { data: link, error: linkError } = await supabase.auth.admin.generateLink({ type: "recovery", email });
  if (linkError) throw linkError;
  const suite = encodeURIComponent("/compte/nouveau-mot-de-passe?premiere=1");
  const href = `${siteUrl}/auth/confirm?token_hash=${link.properties.hashed_token}&type=recovery&suite=${suite}`;
  console.log("\nLien pour choisir le mot de passe (usage unique, valable 1 heure) :\n" + href + "\n");
} finally {
  await sql.end();
}
