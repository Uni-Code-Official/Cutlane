import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createServer } from "vite";

const destination = process.argv[2];
const vite = await createServer({
  appType: "custom",
  server: { middlewareMode: true, watch: null, ws: false },
});

try {
  const { parseCatalog, validRecipe } = await vite.ssrLoadModule("/src/preset-downloads.ts");
  const catalog = parseCatalog(JSON.parse(await readFile(join(destination, "catalog.json"), "utf8")));
  const bundles = new Map();

  for (const entry of catalog.entries) {
    const { id, kind, bundle, offset, length } = entry;
    if (!bundle || offset === undefined || length === undefined) {
      throw new Error(`Missing preset download for ${kind}/${id}.`);
    }
    const file = join(destination, kind, bundle);
    if (!bundles.has(file)) bundles.set(file, await readFile(file));
    const recipe = bundles.get(file).subarray(offset, offset + length);
    if (recipe.length !== length || !validRecipe(kind, JSON.parse(recipe))) {
      throw new Error(`The Cutlane client rejects the download for ${kind}/${id}.`);
    }
  }

  console.log(`The Cutlane client accepts all ${catalog.entries.length} preset downloads.`);
} finally {
  await vite.close();
}
