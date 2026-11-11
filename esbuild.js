const esbuild = require("esbuild");
const fs = require("fs");

fs.rmSync("lib", { recursive: true, force: true });

// One bundled file per format; dependencies (axios) stay external.
const shared = {
  entryPoints: ["src/index.ts"],
  bundle: true,
  packages: "external",
  sourcemap: true,
  platform: "neutral",
};

Promise.all([
  esbuild.build({ ...shared, target: "esnext", outfile: "lib/esm/index.js", format: "esm" }),
  esbuild.build({ ...shared, target: "es2015", outfile: "lib/cjs/index.js", format: "cjs" }),
])
  // Node treats lib/esm/*.js as ESM only with this marker, since the root package is CommonJS.
  .then(() => fs.writeFileSync("lib/esm/package.json", JSON.stringify({ type: "module" }) + "\n"))
  .catch(() => process.exit(1));
