import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const envFilePath = path.join(rootDir, '.env');
const devTargetPath = path.join(rootDir, 'src', 'environments', 'environment.ts');
const prodTargetPath = path.join(rootDir, 'src', 'environments', 'environment.prod.ts');

function parseDotEnv(filePath) {
  const result = {};
  if (!fs.existsSync(filePath)) return result;

  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

const isProdTarget =
  process.argv.includes('--target=production') ||
  process.env.SYNC_ENV_TARGET === 'production';

const fileEnv = parseDotEnv(envFilePath);
// Strictly allow only public admin API URL (never backend secrets)
const apiUrl = (process.env.API_URL ?? fileEnv.API_URL ?? '').trim();

const writeEnv = (targetPath, production, url) => {
  const content = `export const environment = {\n  production: ${production},\n  apiUrl: ${JSON.stringify(url)}\n};\n`;
  fs.writeFileSync(targetPath, content, 'utf8');
};

if (isProdTarget) {
  writeEnv(prodTargetPath, true, apiUrl || 'https://api.wellnexmedicalcenter.in/api');
} else {
  writeEnv(devTargetPath, false, apiUrl || 'http://localhost:5000/api');
}
