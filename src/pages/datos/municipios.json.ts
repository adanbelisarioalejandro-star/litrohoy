// Todos los municipios con gasolinera, para buscarlos por nombre (se carga al usar el buscador). De más a menos gasolineras.
import { municipios, provincias } from '../../lib/datos.mjs';

export function GET() {
  const lista = [...municipios].sort((a, b) => b.est.length - a.est.length).map((m) => [m.nombre, m.prov, m.publicada && !m.retirada ? m.url : null]);
  return new Response(JSON.stringify({ prov: Object.fromEntries(provincias.map((p) => [p.id, p.nombre])), lista }), { headers: { 'Content-Type': 'application/json' } });
}
