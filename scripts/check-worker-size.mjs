// Fails when the gzipped Worker bundle approaches the Workers Free plan limit
// (3 MiB compressed). Run after `npm run cf:build`.
import { execFileSync } from "node:child_process"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const FREE_PLAN_LIMIT_KIB = 3072
// Leave headroom so a deploy never fails at the limit.
const BUDGET_KIB = Number(process.env.WORKER_GZIP_BUDGET_KIB ?? 2800)

const outdir = mkdtempSync(join(tmpdir(), "openbid-worker-"))
try {
  const output = execFileSync(
    "npx",
    ["wrangler", "deploy", "--dry-run", "--outdir", outdir],
    { encoding: "utf8", shell: process.platform === "win32", stdio: ["ignore", "pipe", "pipe"] }
  )
  const match = output.match(/gzip:\s*([\d.]+)\s*KiB/)
  if (!match) {
    console.error("Could not read the gzip size from wrangler output:\n" + output)
    process.exit(1)
  }
  const gzipKiB = Number(match[1])
  console.log(`Worker gzip size: ${gzipKiB} KiB (budget ${BUDGET_KIB} KiB, Free plan limit ${FREE_PLAN_LIMIT_KIB} KiB)`)
  if (gzipKiB > BUDGET_KIB) {
    console.error("Worker bundle exceeds the size budget. Remove heavy server dependencies before merging.")
    process.exit(1)
  }
} finally {
  rmSync(outdir, { recursive: true, force: true })
}
