// Intermediario mínimo y cerrado para el bot: la API del Ministerio no acepta conexiones desde GitHub Actions (EE. UU.).
// Solo reenvía GET a las dos consultas de precios que usa scripts/lib/fuente.mjs, y solo con la clave del bot (secreto CLAVE).
// No es un proxy abierto: el destino es fijo y la ruta se valida. Se despliega con scripts/desplegar-worker.mjs.
const ORIGEN = 'https://energia.serviciosmin.gob.es/ServiciosRestCarburantes/PreciosCarburantes/';
const RUTA = /^(EstacionesTerrestres\/|EstacionesTerrestresHist\/\d{2}-\d{2}-\d{4})$/;

export default {
  async fetch(req, env) {
    if (req.method !== 'GET' || !env.CLAVE || req.headers.get('x-clave') !== env.CLAVE) return new Response('No autorizado', { status: 403 });
    const ruta = new URL(req.url).pathname.replace(/^\/+/, '');
    if (!RUTA.test(ruta)) return new Response('Ruta no permitida', { status: 404 });
    const r = await fetch(ORIGEN + ruta, { headers: { Accept: 'application/json' } });
    // x-colo: centro de Cloudflare que ha hecho la petición (para diagnosticar desde dónde sale)
    return new Response(r.body, { status: r.status, headers: { 'content-type': r.headers.get('content-type') ?? 'application/json', 'x-colo': req.cf?.colo ?? '' } });
  },
};
