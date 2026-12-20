// Análisis de los últimos 90 días de una serie diaria oficial (municipio o provincia) frente a su zona de referencia.
// Todo sale de los datos: si no hay días suficientes, no se devuelve nada y la página no muestra el apartado.
export const DIAS_SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const MIN_DIAS_ANALISIS = 30; // días diarios con dato para mostrar mínimos, máximos y comparación
export const MIN_DIAS_SEMANA = 56;   // 8 semanas para hablar de días de la semana
export const UMBRAL_DIA = 0.2;       // céntimos: por debajo, no hay un día claramente más barato

const media = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** serie y ref: [[fechaISO, €/l], ...] ya recortadas a los últimos 90 días. */
export function analizar(serie, ref = []) {
  if (serie.length < MIN_DIAS_ANALISIS) return null;
  let min = serie[0], max = serie[0];
  for (const p of serie) { if (p[1] < min[1]) min = p; if (p[1] > max[1]) max = p; }
  const r = new Map(ref);
  const comunes = serie.filter(([d]) => r.has(d));
  // misma serie que la referencia (Ceuta, Melilla: el municipio es toda la provincia): no hay nada que comparar
  if (comunes.every(([d, v]) => Math.abs(v - r.get(d)) < 0.0005)) comunes.length = 0;
  const bajo = comunes.filter(([d, v]) => v < r.get(d)).length;
  const difMedia = comunes.length ? media(comunes.map(([d, v]) => v - r.get(d))) * 100 : null; // céntimos
  // día de la semana: desviación frente a la media móvil centrada de 7 días (quita la tendencia), en céntimos
  let semana = null;
  if (serie.length >= MIN_DIAS_SEMANA) {
    const acc = DIAS_SEMANA.map(() => []);
    for (let i = 3; i < serie.length - 3; i++) {
      const mm = media(serie.slice(i - 3, i + 4).map((p) => p[1]));
      acc[new Date(serie[i][0] + 'T12:00:00Z').getUTCDay()].push((serie[i][1] - mm) * 100);
    }
    const dias = acc.map((xs) => media(xs));
    if (dias.every((x) => x != null)) {
      const orden = [1, 2, 3, 4, 5, 6, 0];
      const mejor = orden.reduce((a, b) => (dias[b] < dias[a] ? b : a));
      const peor = orden.reduce((a, b) => (dias[b] > dias[a] ? b : a));
      semana = { mejor, peor, rango: dias[peor] - dias[mejor], claro: dias[peor] - dias[mejor] >= UMBRAL_DIA };
    }
  }
  return { n: serie.length, min, max, comunes: comunes.length, bajo, difMedia, semana };
}
