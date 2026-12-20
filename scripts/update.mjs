// Tarea diaria del bot: descarga los precios de hoy, los valida y guarda instantánea + histórico.
// Uso: node scripts/update.mjs            (hoy; si la consulta del día llega vacía, el último día del histórico)
//      node scripts/update.mjs 01-10-2026 (un día del histórico oficial, sin tocar actual.json)
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { descargar, validar, compactar, agregarCSV, fechaISO, FormatoError } from './lib/fuente.mjs';

export async function actualizar(fechaHist = null, dir = 'data', raw = null, { respaldo = false } = {}) {
  raw ??= await descargar(fechaHist);
  const est = compactar(validar(raw));
  const fecha = fechaISO(raw.Fecha);
  mkdirSync(`${dir}/historico`, { recursive: true });
  writeFileSync(`${dir}/historico/${fecha}.csv`, agregarCSV(est));

  const fMun = `${dir}/municipios.json`;
  const mun = existsSync(fMun) ? JSON.parse(readFileSync(fMun, 'utf8')) : {};
  for (const e of est) mun[e.mi] = [e.m, e.p, e.c];
  // claves ordenadas, una por línea -> diffs pequeños en git
  writeFileSync(fMun, '{\n' + Object.keys(mun).sort((a, b) => a - b).map((k) => `${JSON.stringify(k)}:${JSON.stringify(mun[k])}`).join(',\n') + '\n}\n');

  // Con respaldo (histórico del día anterior) no hay hora real de actualización: solo la fecha, y se marca el origen
  if (!fechaHist) writeFileSync(`${dir}/actual.json`, JSON.stringify(respaldo
    ? { fecha, actualizado: raw.Fecha.split(' ')[0], origen: 'historico', estaciones: est }
    : { fecha, actualizado: raw.Fecha, estaciones: est }));
  return { fecha, estaciones: est.length };
}

/** La consulta del día respondió, pero sin estaciones. */
const VACIA = /^Solo \d+ estaciones/;

/**
 * Foto del día con respaldo. Desde el 18-12-2026 la consulta del día (EstacionesTerrestres/) responde "OK" con la
 * lista vacía, mientras que el histórico oficial (EstacionesTerrestresHist/DD-MM-AAAA) sí trae todas las estaciones
 * (el del día en curso aún no existe). Si la consulta del día llega vacía, se usa el último día completo del histórico
 * (ayer o anteayer) con el mismo control de formato. Nunca sustituye una foto del día más reciente. Cualquier otro
 * fallo (red, campos renombrados, precios fuera de rango) se propaga igual que antes.
 */
export async function actualizarHoy(dir = 'data', hoy = new Date().toISOString().slice(0, 10), bajar = descargar) {
  try {
    return await actualizar(null, dir, await bajar(null));
  } catch (e) {
    if (!(e instanceof FormatoError) || !VACIA.test(e.message)) throw e;
    const fActual = `${dir}/actual.json`;
    const previa = existsSync(fActual) ? JSON.parse(readFileSync(fActual, 'utf8')).fecha : null;
    const fallos = [];
    for (const dias of [1, 2]) {
      const d = haceDias(hoy, dias);
      if (previa && previa >= d.iso) return { fecha: previa, estaciones: null, respaldo: 'sin cambios', motivo: e.message };
      try {
        return { ...(await actualizar(null, dir, await bajar(d.api), { respaldo: true })), respaldo: d.iso, motivo: e.message };
      } catch (e2) { fallos.push(`${d.iso}: ${e2.message}`); }
    }
    throw new FormatoError(`${e.message}; respaldo del histórico sin datos (${fallos.join(' | ')})`);
  }
}

/** Fecha ISO -> 'DD-MM-AAAA' de hace `dias` días (formato del endpoint histórico). */
export function haceDias(iso, dias) {
  const d = new Date(new Date(iso + 'T12:00:00Z').getTime() - dias * 864e5).toISOString().slice(0, 10);
  return { iso: d, api: d.split('-').reverse().join('-') };
}

/** Días (ISO) de los últimos `n` antes de `iso` que no tienen histórico: huecos por caídas de la API o del bot. */
export const diasQueFaltan = (iso, existe, n = 14) =>
  Array.from({ length: n }, (_, i) => haceDias(iso, i + 1)).filter((d) => !existe(d.iso));

if (process.argv[1]?.endsWith('update.mjs')) {
  (process.argv[2] ? actualizar(process.argv[2]) : actualizarHoy())
    .then(async (r) => {
      // ::warning:: -> aparece como aviso en el resumen de la ejecución de GitHub Actions, sin hacerla fallar
      if (r.respaldo === 'sin cambios') console.log(`::warning::La consulta del día llegó vacía (${r.motivo}); se mantiene la foto del ${r.fecha}`);
      else if (r.respaldo) console.log(`::warning::La consulta del día llegó vacía (${r.motivo}); se usa el histórico oficial del ${r.respaldo}`);
      if (r.estaciones != null) console.log(`OK ${r.fecha}: ${r.estaciones} estaciones`);
      // El dato oficial exacto de hace un año, para la variación anual (si falla, no bloquea la actualización)
      const h = haceDias(r.fecha, 365);
      if (!process.argv[2] && !existsSync(`data/historico/${h.iso}.csv`))
        await actualizar(h.api).then((x) => console.log(`OK histórico ${x.fecha}`), (e) => console.error(`Aviso: sin histórico de ${h.iso}: ${e.message}`));
      // Huecos recientes: se rellenan con el dato oficial de ese día (si falla, no bloquea)
      if (!process.argv[2])
        for (const d of diasQueFaltan(r.fecha, (iso) => existsSync(`data/historico/${iso}.csv`)))
          await actualizar(d.api).then((x) => console.log(`OK hueco rellenado ${x.fecha}`), (e) => console.error(`Aviso: sin histórico de ${d.iso}: ${e.message}`));
    })
    .catch(async (e) => {
      const { aviso } = await import('./lib/aviso.mjs');
      if (e instanceof FormatoError)
        aviso('La fuente de datos ha cambiado de formato', e.message, 'Abre la API del Ministerio (ver scripts/lib/fuente.mjs, constante API), compara los campos con OBLIGATORIOS y adapta validar()/compactar(). Mientras tanto el sitio sigue mostrando los datos del último día válido.');
      else aviso('No se pudieron descargar los datos del Ministerio', e.message, 'Suele ser una caída temporal de la API oficial: si mañana se repite, comprueba que la URL de scripts/lib/fuente.mjs sigue funcionando.');
      console.error(e instanceof FormatoError ? `CAMBIO DE FORMATO EN LA FUENTE: ${e.message}` : `ERROR: ${e.message}`);
      process.exit(e instanceof FormatoError ? 2 : 1);
    });
}
