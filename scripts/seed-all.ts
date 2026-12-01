/**
 * seed-all.ts
 * -----------
 * Runs every seed stage in order:
 *   1. prisma/seed.ts          full generated base seed (DESTRUCTIVE)
 *   2. prisma/seed/seed.ts     latest CSV + ACES-H + accommodations
 *   3. seed-acesh-config.ts    ACES-H scoring defaults (idempotent)
 *   4. acesh-sample-situ-gede  Situ Gede demo (skips if missing)
 *
 * Usage:
 *   npm run seed
 *   npm run seed -- --dry-run
 *   npm run seed -- --skip-base
 */

import { spawnSync } from "node:child_process";

interface SeedStage {
    label: string;
    file: string;
}

const STAGES: SeedStage[] = [
    { label: "Base seed (generated, destructive)", file: "prisma/seed.ts" },
    { label: "Tourism CSV + ACES-H + accommodations", file: "prisma/seed/seed.ts" },
    { label: "ACES-H scoring defaults", file: "scripts/seed-acesh-config.ts" },
    { label: "ACES-H Situ Gede sample", file: "scripts/acesh-sample-situ-gede.ts" },
];

function main() {
    const args = new Set(process.argv.slice(2));
    const dryRun = args.has("--dry-run");
    const skipBase = args.has("--skip-base");
    const stages = skipBase ? STAGES.slice(1) : STAGES;

    console.log("[seed-all] Seed stages:");
    stages.forEach((stage, index) => {
        console.log(`  ${index + 1}. ${stage.label} (${stage.file})`);
    });

    if (!skipBase && !dryRun) {
        console.log(
            "\n[seed-all] WARNING: tahap pertama menghapus data lokal (users, destinations, UMKM, accommodations, reviews, dll).",
        );
    }

    if (dryRun) {
        console.log("\n[seed-all] Dry run selesai. Tidak ada perintah yang dijalankan.");
        return;
    }

    for (const [index, stage] of stages.entries()) {
        console.log(`\n[seed-all] ${index + 1}/${stages.length} ${stage.label}`);
        const result = spawnSync("npx", ["tsx", stage.file], {
            stdio: "inherit",
            shell: true,
            env: process.env,
        });

        if (result.error) {
            console.error(`[seed-all] Gagal memulai ${stage.file}:`, result.error);
            process.exitCode = 1;
            return;
        }

        if (result.status !== 0) {
            console.error(
                `[seed-all] ${stage.label} gagal dengan exit code ${result.status}.`,
            );
            process.exitCode = result.status ?? 1;
            return;
        }
    }

    console.log("\n[seed-all] Semua seed selesai.");
}

main();
