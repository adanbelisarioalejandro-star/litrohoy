// Búsqueda de municipios por nombre (navegador y tests). lista: [[nombre, provincia (id), url o null]], de más a menos gasolineras.
export const normalizar = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Municipios cuyo nombre empieza por el texto; después, los que tienen una palabra que empieza así ("coruna" -> A Coruña). */
export function buscarMunicipios(lista, texto, max = 8) {
  const q = normalizar(texto);
  if (q.length < 2) return [];
  const empieza = [], palabra = [];
  for (const m of lista) {
    const n = normalizar(m[0]);
    if (n.startsWith(q)) empieza.push(m);
    else if (n.includes(' ' + q)) palabra.push(m);
  }
  // el nombre exacto, el primero: "Toledo" antes que otro que solo empiece igual y tenga más gasolineras
  empieza.sort((a, b) => (normalizar(b[0]) === q) - (normalizar(a[0]) === q));
  return [...empieza, ...palabra].slice(0, max);
}
const RAD = Math.PI / 180;
/** Distancia en km entre dos coordenadas (haversine). */
export function km(la1, lo1, la2, lo2) {
  const x = Math.sin((la2 - la1) * RAD / 2) ** 2 + Math.cos(la1 * RAD) * Math.cos(la2 * RAD) * Math.sin((lo2 - lo1) * RAD / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(x));
}
/** Provincias que pueden tener gasolineras a `r` km. cajas: [[id, latMin, lonMin, latMax, lonMax]] con la zona que ocupan sus gasolineras. */
export const provinciasCerca = (cajas, lat, lon, r) => cajas
  .filter(([, a, b, c, d]) => km(lat, lon, Math.min(Math.max(lat, a), c), Math.min(Math.max(lon, b), d)) <= r).map(([id]) => id);
