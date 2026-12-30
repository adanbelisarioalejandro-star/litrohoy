// Comparaciones propias para guías. Siempre se compara cada gasolinera con la media de SU provincia, para que el resultado
// no dependa de en qué provincias hay más gasolineras de cada tipo.
import { estaciones, municipios, provPorId, media } from './datos.mjs';

export const difProv = (e, f) => e[f] - provPorId[e.p].stats[f].media;
const resumen = (l, f) => { const c = l.filter((e) => e[f]); return { n: c.length, media: media(c.map((e) => e[f])), dif: media(c.map((e) => difProv(e, f))) }; };

/** Abierta las 24 horas todos los días, según el horario oficial. */
export const abre24 = (h) => /^L-D: (24H|00:00-23:59)$/.test((h ?? '').trim());
/** Ningún tramo del horario oficial incluye el domingo. */
export const cierraDomingo = (h) => !!h && !/\bD\b/.test(h) && /\b(V|S)\b/.test(h);

export const porHorario = (f) => [
  ['Abiertas 24 horas todos los días', estaciones.filter((e) => abre24(e.h))],
  ['Resto de horarios', estaciones.filter((e) => !abre24(e.h))],
].map(([nombre, l]) => ({ nombre, ...resumen(l, f) }));

const SUPER = [['Alcampo', /\bALCAMPO\b/], ['Carrefour', /^(CARREFOUR|SUPECO)\b/], ['E.Leclerc', /\bLECLERC\b/], ['Eroski', /^EROSKI\b/], ['Esclatoil (Bonpreu Esclat)', /^ESCLATOIL\b/], ['bonÀrea', /^BON ?[AÀ]REA\b/], ['Costco', /^COSTCO\b/]];
export const cadenaSuper = (r) => SUPER.find(([, re]) => re.test(r.toUpperCase()))?.[0] ?? null;
export const porSuper = (f) => SUPER.map(([nombre]) => ({ nombre, ...resumen(estaciones.filter((e) => cadenaSuper(e.r) === nombre), f) })).filter((x) => x.n >= 5);
export const superFrenteResto = (f) => ({ sup: resumen(estaciones.filter((e) => cadenaSuper(e.r)), f), resto: resumen(estaciones.filter((e) => !cadenaSuper(e.r)), f) });
/** Municipios con alguna gasolinera de supermercado y otras que no lo son: en cuántos la más barata es de supermercado. */
export function superGana(f) {
  const l = municipios.map((m) => m.est.filter((e) => e[f])).filter((x) => x.length >= 3 && x.some((e) => cadenaSuper(e.r)) && x.some((e) => !cadenaSuper(e.r)));
  return { n: l.length, gana: l.filter((x) => { const min = Math.min(...x.map((e) => e[f])); return x.some((e) => e[f] === min && cadenaSuper(e.r)); }).length };
}

const TRAMOS = [[1, 1, 'Una sola gasolinera'], [2, 2, '2 gasolineras'], [3, 5, 'De 3 a 5'], [6, 10, 'De 6 a 10'], [11, 20, 'De 11 a 20'], [21, 50, 'De 21 a 50'], [51, Infinity, 'Más de 50']];
export const porCompetencia = (f) => TRAMOS.map(([a, b, nombre]) => {
  const ms = municipios.filter((m) => m.est.length >= a && m.est.length <= b);
  const dist = ms.filter((m) => m.stats[f]?.n >= 2).map((m) => m.stats[f].max - m.stats[f].min);
  return { a, nombre, municipios: ms.length, ...resumen(ms.flatMap((m) => m.est), f), reparto: media(dist) };
}).filter((x) => x.n);

/** Ciudades con 20 o más gasolineras con precio del carburante, de más barata a más cara por precio medio. */
export const MIN_CIUDAD = 20;
export const ciudades = (f) => municipios.filter((m) => m.stats[f]?.n >= MIN_CIUDAD).sort((a, b) => a.stats[f].media - b.stats[f].media);
