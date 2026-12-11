// Descarga, validación y agregación de los precios oficiales de carburantes (MITECO / Geoportal).
// El servicio pasó de sedeaplicaciones.minetur.gob.es (503 desde el 3-12-2026) a energia.serviciosmin.gob.es, con el mismo
// formato, pero el nuevo no acepta conexiones desde GitHub Actions (EE. UU.). Por eso el bot llama primero al Worker de
// Cloudflare fijado en Madrid (cloudflare/worker.js; PROXY_URL y PROXY_CLAVE en GitHub) y, si falla, a los dos dominios.
export const APIS = ['https://energia.serviciosmin.gob.es/ServiciosRestCarburantes/PreciosCarburantes',
  'https://sedeaplicaciones.minetur.gob.es/ServiciosRESTCarburantes/PreciosCarburantes'];
export const API = APIS[0];

export const CARBURANTES = {
  g95: { campo: 'Precio Gasolina 95 E5', nombre: 'Gasolina 95' },
  ga: { campo: 'Precio Gasoleo A', nombre: 'Gasóleo A (diésel)' },
  g98: { campo: 'Precio Gasolina 98 E5', nombre: 'Gasolina 98' },
  gp: { campo: 'Precio Gasoleo Premium', nombre: 'Diésel premium' },
  glp: { campo: 'Precio Gases licuados del petróleo', nombre: 'GLP / autogás' },
  gb: { campo: 'Precio Gasoleo B', nombre: 'Gasóleo B (agrícola)' },
};
const CLAVES = Object.keys(CARBURANTES);
const OBLIGATORIOS = ['IDEESS', 'IDMunicipio', 'Municipio', 'IDProvincia', 'Provincia', 'IDCCAA', 'Rótulo',
  'Dirección', 'Horario', 'C.P.', 'Latitud', 'Longitud (WGS84)', ...CLAVES.map((k) => CARBURANTES[k].campo)];

export class FormatoError extends Error {}

const num = (s) => (s ? Number(String(s).replace(',', '.')) : null);

/** Descarga con reintentos. fecha: 'DD-MM-YYYY' para el histórico, o null para hoy. */
export async function descargar(fecha = null, intentos = 3) {
  const { PROXY_URL: proxy, PROXY_CLAVE: clave } = process.env;
  const fuentes = [...(proxy && clave ? [{ api: proxy.replace(/\/+$/, ''), cabeceras: { 'x-clave': clave } }] : []), ...APIS.map((api) => ({ api }))];
  const errores = [];
  for (const { api, cabeceras } of fuentes) {
    try { return await descargarDe(api, fecha, intentos, cabeceras); } catch (e) { errores.push(e.message); }
  }
  throw new Error(errores.join(' | '));
}

async function descargarDe(api, fecha, intentos, cabeceras = {}) {
  const url = fecha ? `${api}/EstacionesTerrestresHist/${fecha}` : `${api}/EstacionesTerrestres/`;
  let ultimo;
  for (let i = 1; i <= intentos; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(180_000), headers: { Accept: 'application/json', ...cabeceras } });
      if (!r.ok) throw new Error(`HTTP ${r.status} en ${url}`);
      return await r.json();
    } catch (e) {
      ultimo = e;
      if (i < intentos) await new Promise((res) => setTimeout(res, 5000 * i));
    }
  }
  // fetch solo dice "fetch failed": la causa de red (ECONNRESET, ETIMEDOUT, certificado...) va en cause
  const causa = ultimo?.cause ? ` (${ultimo.cause.code ?? ''} ${ultimo.cause.message ?? ''})`.replace('( ', '(') : '';
  throw new Error(`No se pudo descargar ${url}: ${ultimo?.message}${causa}`);
}

/** Comprueba que la fuente mantiene el formato esperado. Lanza FormatoError con el detalle. */
export function validar(raw, minEstaciones = 8000) {
  if (!raw || typeof raw.Fecha !== 'string' || !/^\d{2}\/\d{2}\/\d{4}/.test(raw.Fecha))
    throw new FormatoError('Falta el campo "Fecha" o no tiene formato DD/MM/AAAA');
  const lista = raw.ListaEESSPrecio;
  if (!Array.isArray(lista)) throw new FormatoError('Falta la lista "ListaEESSPrecio"');
  if (lista.length < minEstaciones)
    throw new FormatoError(`Solo ${lista.length} estaciones (mínimo esperado ${minEstaciones})`);
  const faltan = OBLIGATORIOS.filter((k) => !(k in lista[0]));
  if (faltan.length) throw new FormatoError(`Campos desaparecidos o renombrados: ${faltan.join(', ')}`);
  let conDiesel = 0;
  for (const s of lista) {
    for (const k of CLAVES) {
      const p = num(s[CARBURANTES[k].campo]);
      if (p !== null && !(p > 0.3 && p < 5)) throw new FormatoError(`Precio fuera de rango (${p}) en estación ${s.IDEESS}`);
    }
    if (s['Precio Gasoleo A']) conDiesel++;
  }
  if (conDiesel / lista.length < 0.8) throw new FormatoError(`Solo ${conDiesel} estaciones con gasóleo A: posible cambio de formato`);
  return lista;
}

/** '16/11/2026 2:19:02' -> '2026-11-16' */
export function fechaISO(fecha) {
  const [d, m, y] = fecha.split(' ')[0].split('/');
  return `${y}-${m}-${d}`;
}

/** Registro compacto por estación (lo que necesita el sitio). */
export function compactar(lista) {
  return lista.map((s) => {
    const e = {
      id: s.IDEESS, r: s['Rótulo'].trim(), d: s['Dirección'].trim(), l: s.Localidad?.trim() ?? '', cp: s['C.P.'],
      h: s.Horario, mi: s.IDMunicipio, m: s.Municipio.trim(), p: s.IDProvincia, c: s.IDCCAA,
      lat: num(s.Latitud), lon: num(s['Longitud (WGS84)']), mg: s.Margen, // margen: D/I según el sentido de los km
    };
    for (const k of CLAVES) { const v = num(s[CARBURANTES[k].campo]); if (v) e[k] = v; }
    return e;
  });
}

export const CSV_CABECERA = ['id', ...CLAVES.flatMap((k) => [k, 'n' + k])].join(',');

/** Media y nº de estaciones por municipio y carburante -> CSV (una línea por municipio). */
export function agregarCSV(estaciones) {
  const acc = new Map();
  for (const e of estaciones) {
    let a = acc.get(e.mi);
    if (!a) acc.set(e.mi, (a = Object.fromEntries(CLAVES.map((k) => [k, [0, 0]]))));
    for (const k of CLAVES) if (e[k]) { a[k][0] += e[k]; a[k][1]++; }
  }
  const filas = [...acc].sort((x, y) => Number(x[0]) - Number(y[0])).map(([id, a]) =>
    [id, ...CLAVES.flatMap((k) => (a[k][1] ? [(a[k][0] / a[k][1]).toFixed(3), a[k][1]] : ['', '']))].join(','));
  return [CSV_CABECERA, ...filas].join('\n') + '\n';
}

export function leerCSV(texto) {
  const [cab, ...filas] = texto.trim().split('\n');
  const cols = cab.split(',');
  return filas.map((f) => {
    const v = f.split(',');
    const o = { id: v[0] };
    cols.forEach((c, i) => { if (i && v[i] !== '') o[c] = Number(v[i]); });
    return o;
  });
}
