// Applique au projet Supabase en ligne les migrations de supabase/migrations qui ne le sont pas encore.
// Historique tenu dans supabase_migrations.schema_migrations (même format que la CLI Supabase).
// Lancer : npm run db:migrate   (lit SUPABASE_DB_URL dans .env.local)
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("SUPABASE_DB_URL manquante : la renseigner dans .env.local (voir .env.example).");
  process.exit(1);
}

const sql = postgres(url, { ssl: "require", max: 1, onnotice: () => {} });
try {
  await sql`create schema if not exists supabase_migrations`;
  await sql`create table if not exists supabase_migrations.schema_migrations (
    version text primary key, statements text[], name text)`;
  const applied = new Set((await sql`select version from supabase_migrations.schema_migrations`).map((r) => r.version));

  const dir = join("supabase", "migrations");
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  let count = 0;
  for (const file of files) {
    const [version, ...rest] = file.replace(/\.sql$/, "").split("_");
    if (applied.has(version)) continue;
    const body = readFileSync(join(dir, file), "utf8");
    await sql.begin(async (tx) => {
      await tx.unsafe(body);
      await tx`insert into supabase_migrations.schema_migrations (version, name, statements)
               values (${version}, ${rest.join("_")}, ${[body]})`;
    });
    console.log("appliquée :", file);
    count++;
  }
  console.log(count ? `${count} migration(s) appliquée(s).` : "Base déjà à jour.");
} finally {
  await sql.end();
}
