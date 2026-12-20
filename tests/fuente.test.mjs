import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validar, compactar, agregarCSV, leerCSV, fechaISO, FormatoError } from '../scripts/lib/fuente.mjs';
import { actualizar, haceDias } from '../scripts/update.mjs';
import { estacionRaw, rawCon, rawGrande } from './fixture.mjs';

test('validar acepta el formato real', () => {
  assert.equal(validar(rawCon([estacionRaw(1), estacionRaw(2)]), 2).length, 2);
});

test('validar detecta cambios de formato', () => {
  assert.throws(() => validar({ ListaEESSPrecio: [] }, 1), FormatoError);
  assert.throws(() => validar(rawCon([estacionRaw(1)]), 100), /Solo 1 estaciones/);
  const sinCampo = estacionRaw(1); delete sinCampo['Precio Gasoleo A'];
  assert.throws(() => validar(rawCon([sinCampo]), 1), /Precio Gasoleo A/);
  assert.throws(() => validar(rawCon([estacionRaw(1, { ga: '15,000' })]), 1), /fuera de rango/);
  assert.throws(() => validar(rawCon([estacionRaw(1, { ga: '' }), estacionRaw(2, { ga: '' })]), 1), /gasóleo A/);
});

test('fechaISO y haceDias', () => {
  assert.equal(fechaISO('16/11/2026 2:19:02'), '2026-11-16');
  assert.deepEqual(haceDias('2026-11-16', 365), { iso: '2025-11-16', api: '16-11-2025' });
});

test('compactar convierte comas decimales y omite precios vacíos', () => {
  const [e] = compactar([estacionRaw(7, { ga: '1,459', g95: '' })]);
  assert.equal(e.ga, 1.459);
  assert.equal(e.g95, undefined);
  assert.equal(e.lat, 40.416775);
});

test('agregarCSV calcula medias y recuentos por municipio y leerCSV lo recupera', () => {
  const est = compactar([estacionRaw(1, { ga: '1,400' }), estacionRaw(2, { ga: '1,600' }), estacionRaw(3, { mi: '9', ga: '1,500' })]);
  const filas = leerCSV(agregarCSV(est));
  const m1 = filas.find((f) => f.id === '1');
  assert.equal(m1.ga, 1.5);
  assert.equal(m1.nga, 2);
  assert.equal(filas.find((f) => f.id === '9').nga, 1);
});

test('actualizar escribe histórico, municipios y foto del día (sin red)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'upd-'));
  const r = await actualizar(null, dir, rawGrande());
  assert.equal(r.fecha, '2026-11-16');
  assert.ok(existsSync(join(dir, 'historico', '2026-11-16.csv')));
  assert.equal(JSON.parse(readFileSync(join(dir, 'actual.json'), 'utf8')).estaciones.length, 8100);
  assert.equal(Object.keys(JSON.parse(readFileSync(join(dir, 'municipios.json'), 'utf8'))).length, 50);
});

test('actualizar con fecha histórica no toca la foto del día', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'upd-'));
  await actualizar('01-10-2026', dir, { ...rawGrande(), Fecha: '01/10/2026 0:00:00' });
  assert.ok(existsSync(join(dir, 'historico', '2026-10-01.csv')));
  assert.ok(!existsSync(join(dir, 'actual.json')));
});

test('actualizar rechaza datos con formato roto', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'upd-'));
  await assert.rejects(actualizar(null, dir, rawCon([estacionRaw(1)])), FormatoError);
});

test('descargar: primero el Worker (con su clave) y, si falla, los dominios del Ministerio', async () => {
  const { descargar, APIS } = await import('../scripts/lib/fuente.mjs');
  const pedidas = [], original = globalThis.fetch;
  process.env.PROXY_URL = 'https://proxy.example/'; process.env.PROXY_CLAVE = 'k';
  globalThis.fetch = async (url, o) => {
    pedidas.push([String(url), o.headers['x-clave'] ?? null]);
    if (String(url).startsWith('https://proxy.example')) return new Response('', { status: 522 });
    return Response.json({ ok: true });
  };
  try {
    assert.deepEqual(await descargar(null, 1), { ok: true });
    assert.deepEqual(pedidas, [['https://proxy.example/EstacionesTerrestres/', 'k'], [`${APIS[0]}/EstacionesTerrestres/`, null]]);
  } finally {
    globalThis.fetch = original; delete process.env.PROXY_URL; delete process.env.PROXY_CLAVE;
  }
});

test('actualizarHoy: si la consulta del día llega vacía usa el histórico oficial de ayer (o anteayer), sin retroceder', async () => {
  const { actualizarHoy } = await import('../scripts/update.mjs');
  const vacia = { ...rawGrande(), Fecha: '20/12/2026 15:39:01', ListaEESSPrecio: [] };
  const hist = (api) => ({ ...rawGrande(), Fecha: `${api.replaceAll('-', '/')} 0:00:00` });

  // ayer disponible
  let dir = mkdtempSync(join(tmpdir(), 'upd-')); let pedidas = [];
  let r = await actualizarHoy(dir, '2026-12-20', async (f) => { pedidas.push(f); return f === null ? vacia : hist(f); });
  assert.deepEqual(pedidas, [null, '19-12-2026']);
  assert.equal(r.fecha, '2026-12-19'); assert.equal(r.respaldo, '2026-12-19'); assert.equal(r.estaciones, 8100);
  const a = JSON.parse(readFileSync(join(dir, 'actual.json'), 'utf8'));
  assert.equal(a.fecha, '2026-12-19'); assert.equal(a.origen, 'historico'); assert.equal(a.actualizado, '19/12/2026');
  assert.ok(existsSync(join(dir, 'historico', '2026-12-19.csv')));

  // ayer aún sin publicar -> anteayer
  dir = mkdtempSync(join(tmpdir(), 'upd-')); pedidas = [];
  r = await actualizarHoy(dir, '2026-12-20', async (f) => {
    pedidas.push(f);
    if (f === null) return vacia;
    if (f === '19-12-2026') throw new Error('HTTP 400');
    return hist(f);
  });
  assert.deepEqual(pedidas, [null, '19-12-2026', '18-12-2026']);
  assert.equal(r.fecha, '2026-12-18');

  // ya hay una foto igual o más reciente: no se retrocede ni se descarga el histórico
  pedidas = [];
  r = await actualizarHoy(dir, '2026-12-19', async (f) => { pedidas.push(f); return f === null ? vacia : hist(f); });
  assert.deepEqual(pedidas, [null]);
  assert.equal(r.respaldo, 'sin cambios'); assert.equal(r.fecha, '2026-12-18');

  // sin histórico tampoco: sigue siendo FormatoError (aviso y exit 2), con el detalle de los dos intentos
  await assert.rejects(actualizarHoy(mkdtempSync(join(tmpdir(), 'upd-')), '2026-12-20', async (f) => (f === null ? vacia : { ...vacia, Fecha: '19/12/2026 0:00:00' })),
    (e) => e instanceof FormatoError && /Solo 0 estaciones/.test(e.message) && /2026-12-18/.test(e.message));

  // con la consulta del día correcta no hay respaldo
  dir = mkdtempSync(join(tmpdir(), 'upd-'));
  r = await actualizarHoy(dir, '2026-11-16', async () => rawGrande());
  assert.equal(r.respaldo, undefined);
  assert.equal(JSON.parse(readFileSync(join(dir, 'actual.json'), 'utf8')).origen, undefined);

  // otros fallos no se tapan con el histórico
  await assert.rejects(actualizarHoy(dir, '2026-12-20', async () => { throw new Error('HTTP 503'); }), /HTTP 503/);
  const roto = estacionRaw(1); delete roto['Precio Gasoleo A'];
  await assert.rejects(actualizarHoy(dir, '2026-12-20', async () => rawCon(Array.from({ length: 8100 }, () => roto))), /Precio Gasoleo A/);
});
