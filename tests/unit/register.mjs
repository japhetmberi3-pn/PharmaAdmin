// Lance les tests unitaires avec Node seul (sans dépendance) : Node exécute le TypeScript
// en retirant les types ; ce crochet résout les imports du projet (« @/… » et fichiers .ts sans extension).
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve as resolvePath, dirname } from "node:path";

const SRC = resolvePath(dirname(fileURLToPath(import.meta.url)), "../../src");

registerHooks({
  resolve(specifier, context, next) {
    let target = null;
    if (specifier.startsWith("@/")) target = resolvePath(SRC, specifier.slice(2));
    else if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) {
      target = resolvePath(dirname(fileURLToPath(context.parentURL)), specifier);
    }
    if (target && !/\.[cm]?[jt]sx?$/.test(target)) {
      for (const ext of [".ts", ".tsx", "/index.ts"]) {
        if (existsSync(target + ext)) return next(pathToFileURL(target + ext).href, context);
      }
    }
    return next(specifier, context);
  },
});
