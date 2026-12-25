// Zona que ocupan las gasolineras de cada provincia (latMin, lonMin, latMax, lonMax), para elegir qué JSON cargar.
import { provincias } from '../../lib/datos.mjs';

export function GET() {
  const filas = provincias.map((p) => {
    const g = p.est.filter((e) => e.lat && e.lon);
    const lat = g.map((e) => e.lat), lon = g.map((e) => e.lon);
    return [p.id, Math.min(...lat), Math.min(...lon), Math.max(...lat), Math.max(...lon)];
  });
  return new Response(JSON.stringify(filas), { headers: { 'Content-Type': 'application/json' } });
}
