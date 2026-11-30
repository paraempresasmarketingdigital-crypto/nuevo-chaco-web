# NUEVO CHACO — V7 · repositorio limpio para Cloudflare Pages

Reconstrucción sobre el último respaldo real de GitHub (nuevo-chaco-main (4).zip) y el Código.gs entregado el 30/11/2026. No contiene carpetas de parches anteriores ni funciones de Netlify. No se reinstala Apps Script; no se cambian sus datos, usuarios, activadores, listas de Drive ni redes. El directorio APPS_SCRIPT es respaldo de referencia, no una instrucción de reemplazo. El Código.gs coincide byte por byte con el último texto proporcionado. RadioNuevoChaco.gs corresponde al último ZIP.

## 1. Crear GitHub nuevo
- Repositorio privado en la misma cuenta GitHub propietaria del anterior, nombre sugerido `nuevo-chaco-web`.
- Extraer este ZIP. Entrar a la carpeta de extracción. Subir **su contenido**, no su carpeta exterior. Deben quedar `package.json`, `functions/api`, `lib`, `public`, `scripts`, `tests`, `APPS_SCRIPT` y `.github/workflows` en raíz. En GitHub comprobar que `.github/workflows/sync.yml` exista; si no, crearlo usando el archivo suministrado. No crear subcarpetas con el nombre del ZIP.
- El paquete no contiene los 43 HTML generados de noticias: `npm run build` los crea a partir del respaldo editorial incluido (`public/data/site.json`). Esto permite subir el paquete en un único commit desde la interfaz web de GitHub (menos de 100 archivos). El índice y portada inicial compilados sí se incluyen.
- En Settings → Secrets and variables → Actions → Repository secrets, cargar `GAS_WEBAPP_URL` (el /exec que ya funciona) y `GAS_EXPORT_KEY` (la clave `NC_EXPORT_KEY` de las propiedades del script actual, sin compartirla). No modificar los secretos del repositorio viejo.

## 2. Crear Cloudflare Pages nuevo
Mantener los proyectos anteriores como respaldo. Conectar el nuevo repositorio. Nombre provisional sugerido: `nuevo-chaco-web`.
- Production branch: main
- Framework preset: None
- Root directory: dejar vacío (raíz del repositorio, donde está package.json)
- Build command: npm run build
- Build output directory: public
- Variables de entorno de producción: `GAS_WEBAPP_URL` (mismo /exec) y `NODE_VERSION` (22). `SITE_URL` es opcional; la compilación detecta el dominio principal de Pages cuando Cloudflare aporta CF_PAGES_URL. No necesita clave de exportación en Cloudflare.
- Abrir `/api/health` en el dominio principal; debe devolver `release: NC-CF-7` y `ok:true` si el backend responde. Confirmar portada, noticias, cinta, clima, login, radio y fotos. No dar de baja los proyectos existentes antes de validar.

## 3. Conectar la publicación automática después de verificar la nueva web
Ejecutar manualmente una vez Actions → Publicar noticias - Nuevo Chaco → Run workflow. El workflow sincroniza el snapshot con Apps Script y recupera las fotos legadas cuando los orígenes las entregan. Solo escribe en este nuevo GitHub. Si hay cambios, Cloudflare debe construir automáticamente.

En el Apps Script existente, cuando el nuevo portal esté comprobado: cambiar solo la propiedad `NC_GITHUB_REPO` a `nuevo-chaco-web` (o al nombre exacto escogido). Mantener `NC_GITHUB_OWNER` si se usa la misma cuenta; si el token tiene alcance limitado al repositorio anterior, otorgar acceso al nuevo repositorio para Contents y Actions según el tipo de token. No cambiar `NC_EXPORT_KEY` ni el /exec. En Redacción → Ajustes, configurar `siteUrl` con la URL definitiva nueva; así las futuras fotos y enlaces apuntan al sitio nuevo. Ejecutar `solicitarPublicacion` para confirmar aceptación de GitHub. No reinstalar, ni ejecutar instalarNuevoChaco o instalarRadioNuevoChaco. Los módulos de redes quedan intactos; no se agrega Instagram automático.

## 4. Fotografías históricas
El respaldo contiene 43 noticias, 7 fotos principales editoriales con direcciones Netlify Blobs y referencias a fotos dentro de artículos. No se modifica ni se borra ninguna referencia guardada. La nueva web solicita esas imágenes a `/api/media?key=...`; la recuperación automática intenta los dos orígenes Netlify conocidos, valida los bytes WebP y almacena una copia en `public/images/legacy/` en el repositorio nuevo. Si el archivo anterior ya no puede ser leído, el portal usa un sustituto visual; no puede reconstruirse la foto original sin el archivo original o acceso al almacenamiento. No se verificó recuperación real: el entorno no accede a Netlify. No dar de baja Netlify mientras se recuperan fotografías.

## 5. Validación realizada
- npm run build: 43 noticias compiladas al momento de generar el paquete.
- npm test: 38 pruebas aprobadas (permisos, rutas Cloudflare, editor, RSS, recuperación de imágenes simulada, audio, compilación).
- Sintaxis de JS/MJS comprobada con Node 22.
- Chromium sin conexión con DOM real, CSS y grafo de módulos del portal (se adaptó la resolución de módulos y el historial para about:blank; las respuestas externas y el MP3 de Drive se simularon con datos locales): 1365, 1024 y 390 px, sin scroll horizontal, titular debajo de la imagen, cinta con movimiento y pausa/reanudación, persistencia del elemento de audio y de la cinta al abrir una noticia y regresar. No se verificó la conexión HTTP real: Chromium bloqueó la navegación de red. Montserrat usa fallback Arial si el navegador no puede cargar la fuente externa. Las fotos y el clima de la prueba son simulados; las noticias son del respaldo real. No se comprobó acceso administrativo con credenciales de producción ni reproducción real desde Drive. No se hizo acción remota alguna.
- La cinta se mueve automáticamente incluso con la preferencia de movimiento reducido del sistema, según la solicitud de movimiento continuo. El botón pausa/reanuda y recuerda la elección del usuario.
- Radio: la cortina original permanece mientras se descargan los bloques; se hacen hasta tres lecturas paralelas después de conocer el tamaño real. La política de autoplay del navegador sigue aplicando. Las pistas deben estar autorizadas y no superar 15 MiB.

## Comandos locales
`npm run build` genera portada, índice, artículos y sitemap. `npm test` ejecuta las pruebas Node. `npm run recover-images` intenta recuperar las fotos del almacenamiento anterior. `tests/browser-offline.py` es la prueba opcional sin red (requiere Python, Playwright, Chromium y BeautifulSoup; ejecutar desde raíz después del build).
