import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";

const packageDir = process.cwd();
const sourceDir = path.join(packageDir, "src");
const outputDir = path.join(packageDir, "dist", "cjs");
const tempDir = path.join(packageDir, ".cjs-build");
const rootDir = path.resolve(packageDir, "..", "..");
const tsc = path.join(rootDir, "node_modules", "typescript", "bin", "tsc");

await rm(tempDir, { recursive: true, force: true });
await mkdir(tempDir, { recursive: true });
await cp(sourceDir, path.join(tempDir, "src"), { recursive: true });
await writeFile(path.join(tempDir, "package.json"), JSON.stringify({ type: "commonjs" }));
await writeFile(path.join(tempDir, "tsconfig.json"), JSON.stringify({
  compilerOptions: { target: "ES2022", module: "NodeNext", moduleResolution: "NodeNext", strict: true, skipLibCheck: true, rootDir: "src", outDir: outputDir, sourceMap: true, noEmitOnError: true },
  include: ["src/**/*.ts"],
}));
const result = spawnSync(process.execPath, [tsc, "-p", path.join(tempDir, "tsconfig.json")], { cwd: packageDir, stdio: "inherit" });
await rm(tempDir, { recursive: true, force: true });
if (result.status !== 0) process.exit(result.status ?? 1);
await writeFile(path.join(outputDir, "package.json"), JSON.stringify({ type: "commonjs" }, null, 2));
