// ─── El botón «atrás» del teléfono ─────────────────────────────────────
// Cada capa abierta (ficha, bolsa, reserva, foto ampliada) deja una marca en
// el historial (history.state.capas = cuántas hay). Así «atrás» cierra primero
// la de encima y solo sale de la página cuando no queda ninguna; el catálogo
// sigue en el mismo punto, con la misma búsqueda.
//
// Las marcas se ponen con el pushState original y el aviso de «atrás» se
// detiene antes de llegar al enrutador: para él la página no cambió. Por eso
// este archivo tiene que cargarse ANTES que el enrutador (src/router.tsx lo
// importa en su primera línea).
type CapaAbierta = { id: number; atras: () => void }
/** Capas abiertas, de abajo hacia arriba. */
export const capasAbiertas: CapaAbierta[] = []

let ajuste: ReturnType<typeof setTimeout> | null = null
let saltosPropios = 0
const marcaActual = () => Number((window.history.state as { capas?: number } | null)?.capas) || 0

export function ajustarHistorial() {
  if (ajuste) clearTimeout(ajuste)
  // Se espera un momento para que pasar de una capa a otra cuente como un solo cambio.
  ajuste = setTimeout(() => {
    ajuste = null
    if (saltosPropios > 0) return
    const marca = marcaActual()
    const abiertas = capasAbiertas.length
    if (marca > abiertas) { saltosPropios += 1; window.history.go(abiertas - marca); return }
    for (let n = marca + 1; n <= abiertas; n += 1) History.prototype.pushState.call(window.history, { ...(window.history.state ?? {}), capas: n }, '')
    for (const tarea of enEspera.splice(0)) tarea()
  }, 30)
}

/** Ejecuta algo que toca el historial o salta a una sección cuando ya se
 * quitaron las marcas de las capas que se acaban de cerrar. */
const enEspera: Array<() => void> = []
export function trasCerrarCapas(tarea: () => void) {
  // Sin capas ni marcas pendientes no hay nada que esperar.
  if (!ajuste && !saltosPropios && !capasAbiertas.length && marcaActual() === 0) { tarea(); return }
  enEspera.push(tarea)
  ajustarHistorial()
}

function alVolverAtras(event: PopStateEvent) {
  const marca = Number((event.state as { capas?: number } | null)?.capas) || 0
  if (saltosPropios > 0) {
    saltosPropios -= 1
    event.stopImmediatePropagation()
    ajustarHistorial()
    return
  }
  if (marca < capasAbiertas.length) {
    event.stopImmediatePropagation()
    for (const capa of capasAbiertas.slice(marca).reverse()) capa.atras()
    ajustarHistorial() // si alguna no se cerró (se está guardando algo), recupera su marca
  } else if (marca > capasAbiertas.length) {
    event.stopImmediatePropagation()
    ajustarHistorial()
  }
}

if (typeof window !== 'undefined') {
  if (marcaActual() > 0) History.prototype.replaceState.call(window.history, { ...(window.history.state ?? {}), capas: 0 }, '')
  window.addEventListener('popstate', alVolverAtras)
}
