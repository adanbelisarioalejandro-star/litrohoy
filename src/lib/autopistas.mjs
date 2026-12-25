// Repostar en la red principal frente a fuera de ella, con los precios del día (guía "repostar en autopista").
import { estaciones, provPorId, carreteraDe, media } from './datos.mjs';
import { km } from './buscar.mjs';

const TIPOS = [['AP', 'Autopistas (AP-)'], ['A', 'Autovías (A-1 a A-99)'], ['N', 'Carreteras nacionales (N-)'], ['', 'Resto de gasolineras']];
const tipoDe = (e) => carreteraDe(e.d)?.nombre.split('-')[0] ?? '';

/** Por tipo de vía: precio medio y diferencia media (€/l) de cada gasolinera con la media de su propia provincia. */
export function porTipoDeVia(f) {
  const con = estaciones.filter((e) => e[f]);
  return TIPOS.map(([t, nombre]) => {
    const l = con.filter((e) => tipoDe(e) === t);
    return { t, nombre, n: l.length, media: media(l.map((e) => e[f])), dif: media(l.map((e) => e[f] - provPorId[e.p].stats[f].media)) };
  }).filter((x) => x.n);
}

/** De las gasolineras de autopista, cuántas tienen otra más barata a `radio` km en línea recta y cuánto menos cuesta la mejor. */
export function alternativas(f, radio) {
  const con = estaciones.filter((e) => e[f] && e.lat && e.lon);
  const ap = con.filter((e) => tipoDe(e) === 'AP');
  const ahorros = ap.map((a) => a[f] - Math.min(a[f], ...con.filter((e) => Math.abs(e.lat - a.lat) < radio / 110 && km(a.lat, a.lon, e.lat, e.lon) <= radio).map((e) => e[f])));
  const mejores = ahorros.filter((x) => x > 0.0005);
  return { n: ap.length, con: mejores.length, ahorro: media(mejores) };
}
