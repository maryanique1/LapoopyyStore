// Tests du code du site (npm test), lancés par Node seul, sans Next : les fichiers .ts sont lus tels quels
// (Node retire les types). Ici, les imports s'écrivent comme dans le site : « @/lib/phone » → src/lib/phone.ts.
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

const SRC = new URL("../../src/", import.meta.url);

/** « …/src/lib/phone » → « …/src/lib/phone.ts » (Next accepte les imports sans extension, Node non). */
function withExtension(url) {
  if (/\.[cm]?[jt]sx?$/.test(url.pathname)) return url.href;
  for (const ext of [".ts", "/index.ts"]) {
    const candidate = new URL(url.href + ext);
    if (existsSync(fileURLToPath(candidate))) return candidate.href;
  }
  return url.href;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) return nextResolve(withExtension(new URL(specifier.slice(2), SRC)), context);
    const fromSite = context.parentURL?.startsWith(SRC.href);
    if (fromSite && (specifier.startsWith("./") || specifier.startsWith("../"))) {
      return nextResolve(withExtension(new URL(specifier, context.parentURL)), context);
    }
    return nextResolve(specifier, context);
  },
});
