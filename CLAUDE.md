# Contexto para trabajar en Alma Esencial (repo Ela-esencia)

Las reglas, el estado actual y el mapa de temas están en `AGENTS.md` (se carga aquí abajo). El detalle de cada tema **no** se carga solo: abre su archivo de `docs/notas/` antes de tocarlo.

@AGENTS.md

## Comandos para publicar (Termux)
- Sube tus cambios a la rama que te indique la sesión (`claude/…`), nunca directo a `main`.
- Al terminar, dale al desarrollador este comando completo, con el nombre real de la rama:
  ```
  cd ~/Ela-esencia && git fetch origin && git checkout main && git pull origin main && git merge --no-edit origin/<rama> && git push origin main
  ```
  (La carpeta en Termux se llama como el repositorio; si no existe, primero `git clone https://github.com/SRALEXANDERGADR/Ela-esencia.git ~/Ela-esencia`.)
- Cada push a `main` hace que Cloudflare publique solo (1 a 3 minutos) en https://almaesencial.gadrnet.workers.dev.
- Si no puedes subir a GitHub, prepara el cambio como parche (`git diff`) y dale los comandos para aplicarlo en `~/Ela-esencia`.

## Trabajar desde Windows
- El rediseño vive en `C:\Proyectos\GADR Net-Webs-motor\Ela-esencia`, rama local `rediseno/alma-esencial`. Otros chats pueden tener ahí cambios sin guardar: mira `git status` antes de editar.
- Prueba local con datos ficticios: `node demo/iniciar.mjs` (o doble clic en `demo/abrir-prueba.cmd`; tienda en http://ela.localhost:5101, panel en `/admin`). No uses `--reiniciar` sin avisar al dueño: borra los productos y fotos que él haya puesto en la prueba.
- PowerShell 5.1 no acepta `&&`: corre los comandos uno por uno.
