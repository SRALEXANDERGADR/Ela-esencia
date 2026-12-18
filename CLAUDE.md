# Contexto para trabajar en Alma Esencial (repo Ela-esencia)

Lee todo antes de tocar nada. Las notas completas del proyecto están en `AGENTS.md` (se cargan aquí abajo).

@AGENTS.md

## Quién es el desarrollador y cómo hablarle
- Es desarrollador (GADR Net) y trabaja solo desde Android con Termux. No tiene PC.
- Háblale en español, corto y sencillo, sin palabras técnicas de más. Primero haz o dile qué hacer; explica solo lo necesario.
- Los textos para sus clientes van claros y sin abreviaturas (nada de «c/u»; escribe «cada una»).

## Reglas de trabajo
- Nunca subas contraseñas, claves, tokens ni cadenas de conexión. Van en los secretos de Cloudflare o en `.dev.vars` (ese archivo no se sube).
- No borres datos reales ni hagas cambios que no se puedan deshacer en la base de datos sin preguntar antes.
- Para detener un proceso, usa su número (`kill <PID>`), nunca `pkill`.
- Antes de subir: `npm install`, `npm run build` (genera `src/routeTree.gen.ts`) y después `npx tsc --noEmit`.
- No subas `package-lock.json` (este repo no lo usa).

## Comandos para publicar (Termux)
- Sube tus cambios a la rama que te indique la sesión (`claude/…`), nunca directo a `main`.
- Al terminar, dale al desarrollador este comando completo, con el nombre real de la rama:
  ```
  cd ~/Ela-esencia && git fetch origin && git checkout main && git pull origin main && git merge --no-edit origin/<rama> && git push origin main
  ```
  (La carpeta en Termux se llama como el repositorio; si no existe, primero `git clone https://github.com/SRALEXANDERGADR/Ela-esencia.git ~/Ela-esencia`.)
- Cada push a `main` hace que Cloudflare publique solo (1 a 3 minutos) en https://almaesencial.gadrnet.workers.dev.
- Si no puedes subir a GitHub, prepara el cambio como parche (`git diff`) y dale los comandos para aplicarlo en `~/Ela-esencia`.
- Cuando termines algo importante, anótalo en este archivo para que la próxima sesión lo sepa sin leer el chat viejo.

## Estado del rediseño (18 de diciembre de 2026): guardado en local, sin publicar
- **Plan del dueño:** ninguna tienda rediseñada se publica de una vez. Se queda guardada en `C:\Proyectos\GADR Net-Webs-motor` (su computadora Windows). Cuando estén todas terminadas, otro chat de Claude las revisa en local y dice qué se puede cambiar. La tienda publicada sigue en línea; no hay que bajarla.
- **Dónde está:** en la rama local `rediseno/alma-esencial`, con commit solo en esta computadora (no está en GitHub). No borres la rama ni uses `git reset --hard` ni `git clean`.
- **No hagas** push, ni toques `main`, ni publiques en Cloudflare sin una autorización expresa y aparte. Aprobar el diseño no autoriza publicarlo.
- **Para revisarla:** doble clic en `demo/abrir-prueba.cmd` (o `node demo/iniciar.mjs`). Abre la tienda en http://ela.localhost:5101 y el panel en http://ela.localhost:5101/admin, con datos ficticios; la clave de prueba sale en esa ventana. Para volver a los datos iniciales: `node demo/iniciar.mjs --reiniciar`.
- **Qué mirar:** la identidad, los colores y las pruebas están en «Rediseño de la tienda y del panel», al final de `AGENTS.md`. Cada tienda conserva sus propios colores; no se usa el estilo de JB Tech Store.
- **Sin comprobar todavía:** un teléfono real (todo se probó con emulación), las notificaciones y los correos reales.
- **Propuesta que cambia la lógica:** hoy dos clientas pueden pedir la misma hora para una cita.
