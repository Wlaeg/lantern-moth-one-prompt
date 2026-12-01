import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const botDir = process.env.MAKEFUN_BOT_DIR || '/bot';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const sourcePath = join(botDir, 'POST.json');
const targetPath = join(outputDir, 'POST.json');

mkdirSync(outputDir, { recursive: true });

if (!existsSync(sourcePath)) {
  console.error(`Missing POST.json at ${sourcePath}`);
  process.exit(1);
}

try {
  copyFileSync(sourcePath, targetPath);
} catch (err) {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`Failed to copy POST.json from ${botDir}: ${message}`);
  process.exit(1);
}
