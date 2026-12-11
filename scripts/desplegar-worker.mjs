// Despliega cloudflare/worker.js en la cuenta de Cloudflare del titular con la API oficial (sin dependencias).
// Lee de .env (fuera del repositorio): CLOUDFLARE_API_TOKEN (permiso único: Workers Scripts · Edit) y CLOUDFLARE_ACCOUNT_ID.
// La clave que comparten el bot y el Worker (PROXY_CLAVE) se genera aquí la primera vez y se guarda en .env. Nunca se imprime.
// Uso: node scripts/desplegar-worker.mjs [--placement <región>]
// Por defecto se ejecuta en Madrid: el Ministerio solo acepta conexiones desde España (desde EE. UU. da 522). Probado el 11-12-2026.
import { readFileSync, appendFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

process.loadEnvFile('.env');
const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: cuenta } = process.env;
if (!token || !cuenta) throw new Error('Faltan CLOUDFLARE_API_TOKEN o CLOUDFLARE_ACCOUNT_ID en .env');
let clave = process.env.PROXY_CLAVE;
if (!clave) {
  clave = randomBytes(32).toString('base64url');
  appendFileSync('.env', `\nPROXY_CLAVE=${clave}\n`);
  console.log('Clave del bot generada y guardada en .env (PROXY_CLAVE).');
}
const NOMBRE = 'litrohoy-datos';
const API = `https://api.cloudflare.com/client/v4/accounts/${cuenta}/workers`;
const llamar = async (ruta, opciones = {}) => {
  const r = await fetch(API + ruta, { ...opciones, headers: { Authorization: `Bearer ${token}`, ...opciones.headers } });
  const j = await r.json().catch(() => ({}));
  if (!j.success) throw new Error(`${opciones.method ?? 'GET'} ${ruta}: HTTP ${r.status} ${JSON.stringify(j.errors ?? j)}`);
  return j.result;
};

const i = process.argv.indexOf('--placement');
const region = i > 0 ? process.argv[i + 1] : 'gcp:europe-southwest1';
const metadata = { main_module: 'worker.js', compatibility_date: '2026-12-01',
  bindings: [{ type: 'secret_text', name: 'CLAVE', text: clave }],
  placement: { region } };
const form = new FormData();
form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
form.append('worker.js', new Blob([readFileSync('cloudflare/worker.js')], { type: 'application/javascript+module' }), 'worker.js');
await llamar(`/scripts/${NOMBRE}`, { method: 'PUT', body: form });
await llamar(`/scripts/${NOMBRE}/subdomain`, { method: 'POST', body: JSON.stringify({ enabled: true }), headers: { 'Content-Type': 'application/json' } });
const { subdomain } = await llamar('/subdomain');
console.log(`Worker desplegado: https://${NOMBRE}.${subdomain}.workers.dev/ (placement ${region})`);
