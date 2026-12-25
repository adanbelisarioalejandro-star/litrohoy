// Google recorta los títulos hacia los 60 caracteres y las descripciones hacia los 160: se usa la primera opción que cabe (o la última).
const cabe = (max, ops) => ops.find((o) => o.length <= max) ?? ops.at(-1);
export const tituloSeo = (...ops) => cabe(62, ops);
export const descripcionSeo = (...ops) => cabe(160, ops);
/** «San Vicente del Raspeig/Sant Vicent del Raspeig» → «San Vicente del Raspeig» (solo para el título; la página muestra el nombre completo) */
export const corto = (nombre) => nombre.split('/')[0].trim();
