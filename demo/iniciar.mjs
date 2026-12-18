// Arranca la prueba local de Alma Esencial: una base de datos en esta
// computadora y la web en http://ela.localhost:5101 (panel: /admin).
//   node demo/iniciar.mjs
//   --reiniciar    borra los datos de prueba y los vuelve a crear
//   --desarrollo   recarga la página con cada cambio del código (más lenta)
//   --sin-compilar usa la última compilación
//   --abrir        abre la tienda y el panel en el navegador cuando estén listos
import { spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const raiz = fileURLToPath(new URL('..', import.meta.url))
const aqui = fileURLToPath(new URL('.', import.meta.url))

if (!existsSync(new URL('./node_modules/@electric-sql/pglite', import.meta.url))) {
  console.log('Primera vez: instalando lo que usa la prueba (solo en demo/node_modules)…')
  const instala = spawnSync('npm install --no-package-lock --no-audit --no-fund', { cwd: aqui, stdio: 'inherit', shell: true })
  if (instala.status !== 0) process.exit(instala.status ?? 1)
}

// La configuración local (con el acceso ficticio del panel) no va al repositorio:
// la primera vez se crea desde la plantilla, con claves al azar.
const configuracion = new URL('./wrangler.jsonc', import.meta.url)
if (!existsSync(configuracion)) {
  const azar = (bytes) => randomBytes(bytes).toString('base64url')
  const plantilla = readFileSync(new URL('./wrangler.ejemplo.jsonc', import.meta.url), 'utf8')
  writeFileSync(configuracion, plantilla
    .replace('CLAVE_DE_LA_BASE_LOCAL', azar(9))
    .replace('CLAVE_FICTICIA_DEL_PANEL', `prueba-${azar(6)}`)
    .replace('SECRETO_DE_SESION_LOCAL', azar(32)))
  console.log('Se creó demo/wrangler.jsonc. Ahí está la clave ficticia para entrar al panel de prueba (ADMIN_PASSWORD).')
}

const clave = /"ADMIN_PASSWORD":\s*"([^"]+)"/.exec(readFileSync(configuracion, 'utf8'))?.[1]
const enlaces = () => console.log(`\n  Tienda: http://ela.localhost:5101/\n  Panel:  http://ela.localhost:5101/admin\n  Clave ficticia del panel: ${clave}\n`)
const responde = () => fetch('http://127.0.0.1:5101/').then((r) => r.ok, () => false)
const abrir = () => { for (const url of ['http://ela.localhost:5101/', 'http://ela.localhost:5101/admin']) spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore' }) }
if (await responde()) {
  console.log('La prueba ya está encendida en otra ventana.'); enlaces()
  if (process.argv.includes('--abrir')) abrir()
  process.exit(0)
}

const { iniciarBase } = await import('./base-de-datos.mjs')
await iniciarBase({ reiniciar: process.argv.includes('--reiniciar') })

const orden = (accion) => [raiz + 'node_modules/vite/bin/vite.js', accion, '--config', 'demo/vite.config.ts']
const desarrollo = process.argv.includes('--desarrollo')
if (!desarrollo && !process.argv.includes('--sin-compilar')) {
  console.log('Compilando la web…')
  const compila = spawnSync(process.execPath, [...orden('build'), '--logLevel', 'warn'], { cwd: raiz, stdio: 'inherit' })
  if (compila.status !== 0) process.exit(compila.status ?? 1)
}
const vite = spawn(process.execPath, orden(desarrollo ? 'dev' : 'preview'), { cwd: raiz, stdio: 'inherit' })
for (let i = 0; i < 90 && !await responde(); i += 1) await new Promise((r) => setTimeout(r, 1000))
enlaces()
if (process.argv.includes('--abrir')) abrir()
vite.on('exit', (codigo) => process.exit(codigo ?? 0))
for (const aviso of ['SIGINT', 'SIGTERM']) process.on(aviso, () => { vite.kill(); process.exit(0) })
