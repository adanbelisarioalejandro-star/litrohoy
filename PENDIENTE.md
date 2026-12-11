# Lo que tienes que hacer tú (en orden)

Cada paso que cueste dinero o cree una cuenta necesita tu decisión. Nunca pegues contraseñas, datos bancarios ni de tarjeta en el chat: escríbelos tú en el navegador. **Activa la verificación en dos pasos en cada cuenta** (GitHub, Google y el registrador del dominio).

## 1. Repositorio y despliegue (gratis)
1. Si no tienes cuenta de GitHub, créala en https://github.com/signup y activa la verificación en dos pasos: https://github.com/settings/security
2. Crea un repositorio **público** llamado `litrohoy`, sin README: https://github.com/new (GitHub Pages y Actions son gratis en repositorios públicos).
3. Sube el código desde esta carpeta (el navegador te pedirá iniciar sesión en GitHub):
   ```
   git remote add origin https://github.com/TU_USUARIO/litrohoy.git
   git push -u origin main
   ```
4. Activa Pages con Actions: `Settings → Pages → Build and deployment → Source: GitHub Actions` (https://github.com/TU_USUARIO/litrohoy/settings/pages).
5. Lanza el bot por primera vez: `Actions → bot → Run workflow` (marca "semanal"). Desde ahí se ejecuta solo cada día.
   Vista previa en github.io: retirada el 11-12-2026 (ahora redirige a https://litrohoy.com/).

## 2. Dominio propio
Hecho (11-12-2026). **litrohoy.com** comprado en Cloudflare. En el DNS de Cloudflare, todos en «DNS only» (nube gris): 4 `A` y 4 `AAAA` para `@` con las IP de GitHub Pages, y `CNAME` `www` → `adanbelisarioalejandro-star.github.io`. En GitHub Pages: dominio `litrohoy.com`, certificado emitido y **Enforce HTTPS** activo; `SITE_URL=https://litrohoy.com` y `BASE_PATH` borrada (sin `noindex`). www y github.io redirigen a https://litrohoy.com/.
- Falta: verificar el dominio en https://github.com/settings/pages («Add a domain», registro TXT `_github-pages-challenge-…` en Cloudflare) para que nadie más pueda usarlo en GitHub Pages.
- Activa la verificación en dos pasos en Cloudflare y revisa que la renovación automática del dominio está activa.

## 3. Datos legales (personales: solo tú)
Hecho (18-11-2026). Los datos del titular están en las variables del repositorio `TITULAR_NOMBRE`, `TITULAR_NIF`, `TITULAR_DOMICILIO` y `TITULAR_CORREO` (`Settings → Secrets and variables → Actions → Variables`) y se insertan al compilar; no están en el código. Para cambiarlos, edita la variable y lanza el bot. Si falta alguna, el control de calidad bloquea la publicación.

## 4. Search Console (gratis)
1. Añade la propiedad de tipo **Dominio** `litrohoy.com` en https://search.google.com/search-console y verifícala con el registro TXT que te indique.
2. Envía el sitemap: `Sitemaps → https://litrohoy.com/sitemap.xml`.
3. Opcional, para que el bot mida visitas (**solo lectura**, necesita tu OK porque conecta servicios):
   - En https://console.cloud.google.com crea un proyecto, activa "Google Search Console API" y crea una cuenta de servicio **sin roles**. Descarga su clave JSON. Si Google Cloud te pide tarjeta, para y avísame.
   - En Search Console: `Configuración → Usuarios y permisos → Añadir usuario` con el correo de la cuenta de servicio y permiso **Restringido**.
   - En GitHub, `Settings → Secrets and variables → Actions → Secrets`: `GSC_CREDENTIALS` = contenido del JSON, `GSC_SITE` = `sc-domain:litrohoy.com`. Borra el JSON de tu ordenador después.

## 5. AdSense (cuando el sitio lleve unas semanas publicado con dominio)
1. Regístrate en https://adsense.google.com, añade el sitio `litrohoy.com` y verifica la cuenta de Google con la verificación en dos pasos.
2. Copia tu ID de editor (`ca-pub-…`) en la variable `PUBLIC_ADSENSE_ID` (Variables de Actions, no es secreto). En el siguiente despliegue se cargan solos el código de AdSense y `ads.txt`.
3. En AdSense: `Privacidad y mensajes → Reglamentos europeos` → crea y **publica** el mensaje de consentimiento (CMP de Google, certificada TCF). Es obligatorio para el tráfico de la UE.
4. Pide la revisión del sitio en AdSense.
5. Cuando te aprueben: `Anuncios → Por bloque de anuncios → Anuncios de display` (adaptable) y copia el ID del bloque en la variable `PUBLIC_ADSENSE_SLOT`.
6. **Cobros (solo tú; yo nunca los toco):** en `Pagos → Configuración de pagos` añade tus datos fiscales y la forma de cobro. Google paga al superar el umbral de pago que muestra tu cuenta.
7. Opcional, para que el bot lea los ingresos (**solo lectura**, necesita tu OK): crea un cliente OAuth "Aplicación de escritorio" en Google Cloud, activa la "AdSense Management API" y obtén un refresh token con el scope `https://www.googleapis.com/auth/adsense.readonly`. Guarda `ADSENSE_CLIENT_ID`, `ADSENSE_CLIENT_SECRET` y `ADSENSE_REFRESH_TOKEN` como Secrets. Te guío paso a paso cuando llegues aquí.
