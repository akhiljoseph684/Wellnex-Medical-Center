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

function readPublicEnv(fileValues) {
  // Strictly allow only public client-safe variables (never backend secrets)
  return {
    apiUrl: (process.env.API_URL ?? fileValues.API_URL ?? '').trim(),
    publicUrl: (process.env.PUBLIC_URL ?? process.env.PUBLIC_SITE_URL ?? fileValues.PUBLIC_URL ?? fileValues.PUBLIC_SITE_URL ?? '').trim(),
    gaMeasurementId: (process.env.GA_MEASUREMENT_ID ?? fileValues.GA_MEASUREMENT_ID ?? '').trim()
  };
}

function writeEnvironmentFile(targetPath, production, values) {
  const safeString = (v) => JSON.stringify(v);
  const content = `export const environment = {\n  production: ${production},\n  apiUrl: ${safeString(values.apiUrl)},\n  publicUrl: ${safeString(values.publicUrl)},\n  gaMeasurementId: ${safeString(values.gaMeasurementId)}\n};\n`;
  fs.writeFileSync(targetPath, content, 'utf8');
}

const isProdTarget =
  process.argv.includes('--target=production') ||
  process.env.SYNC_ENV_TARGET === 'production';

const fileEnv = parseDotEnv(envFilePath);
const publicVars = readPublicEnv(fileEnv);

if (isProdTarget) {
  const fallbackProd = {
    apiUrl: 'https://api.wellnexmedicalcenter.in/api',
    publicUrl: 'https://www.wellnexmedicalcenter.in',
    gaMeasurementId: ''
  };
  writeEnvironmentFile(prodTargetPath, true, {
    apiUrl: publicVars.apiUrl || fallbackProd.apiUrl,
    publicUrl: publicVars.publicUrl || fallbackProd.publicUrl,
    gaMeasurementId: publicVars.gaMeasurementId || fallbackProd.gaMeasurementId
  });
} else {
  const devApi = publicVars.apiUrl || 'http://localhost:5000/api';
  const devPublic = publicVars.publicUrl || 'http://localhost:4200';
  writeEnvironmentFile(devTargetPath, false, {
    apiUrl: devApi,
    publicUrl: devPublic,
    gaMeasurementId: publicVars.gaMeasurementId
  });
}
