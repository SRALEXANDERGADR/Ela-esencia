// Lo que se mueve en la tienda. Los estilos están al final de «tienda.css», en
// «Movimiento». Sin JavaScript, o si el equipo pide menos movimiento, todo se
// ve quieto y completo.
//  · En todas partes: las piezas aparecen al bajar y también al subir.
//  · Con ratón: lo hace el CSS con :hover, y la portada lo acompaña.
//  · Con el dedo: el producto que va por el centro de la pantalla se realza
//    solo, porque ahí no hay ratón que lo señale.
import { useEffect, type RefObject } from 'react'

const PIEZAS = [
  '.portada-texto', '.tocador', '.titulo', '.servicio', '.herramientas', '.producto', '.ver-mas',
  '.porque-foto', '.porque h2', '.porque dl > div', '.historia', '.preguntas-titulo', '.preguntas details',
  '.contacto > .rama', '.contacto-arriba', '.contacto li',
].join(',')
const TARJETAS = '.producto, .servicio'
const BOLSA = '.cabeza-bolsa, .barra > button:last-child'

const quieto = () => typeof window === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches
let tocado: Element | null = null

/** Al agregar, una copia de la foto vuela hasta la bolsa. */
export function volarALaBolsa() {
  // De la tarjeta tocada o, si se agregó desde la ficha, de la foto que se ve ahí.
  const lugar = tocado?.closest(TARJETAS) ?? tocado?.closest('[role="dialog"]')
  const foto = [...(lugar?.querySelectorAll('img') ?? [])]
    .map((img) => ({ img, r: img.getBoundingClientRect() }))
    .filter(({ r }) => r.width > 60 && r.left + r.width / 2 > 0 && r.left + r.width / 2 < innerWidth)
    .sort((x, y) => y.r.width * y.r.height - x.r.width * x.r.height)[0]?.img
  const bolsa = [...document.querySelectorAll<HTMLElement>(BOLSA)].find((una) => una.getClientRects().length > 0)
  if (!foto || !bolsa || quieto() || !foto.animate) return
  const de = foto.getBoundingClientRect(); const a = bolsa.getBoundingClientRect()
  const copia = foto.cloneNode() as HTMLImageElement
  copia.removeAttribute('class'); copia.removeAttribute('id'); copia.alt = ''; copia.setAttribute('aria-hidden', 'true')
  copia.style.cssText = `position:fixed;z-index:95;left:${de.left}px;top:${de.top}px;width:${de.width}px;height:${de.height}px;max-width:none;object-fit:cover;pointer-events:none;border-radius:6px`
  document.body.append(copia)
  const x = a.left + a.width / 2 - de.left - de.width / 2; const y = a.top + a.height / 2 - de.top - de.height / 2
  const vuelo = copia.animate([
    { transform: 'none', opacity: 1 },
    { transform: `translate(${x * .45}px, ${y * .45 - 60}px) scale(.55)`, opacity: 1, offset: .5 },
    { transform: `translate(${x}px, ${y}px) scale(.1)`, opacity: .5 },
  ], { duration: 680, easing: 'cubic-bezier(.45, .05, .35, 1)' })
  const llegar = () => { copia.remove(); bolsa.animate([{ scale: 1 }, { scale: 1.2 }, { scale: 1 }], { duration: 340, easing: 'ease-out' }) }
  vuelo.onfinish = llegar; vuelo.oncancel = () => copia.remove()
}

export function useMovimiento(raiz: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const tienda = raiz.current
    if (!tienda || typeof IntersectionObserver === 'undefined' || quieto()) return
    const conocidas = new WeakSet<Element>()
    const esconder = (pieza: HTMLElement, lado: 'abajo' | 'arriba') => { pieza.dataset.asoma = lado }

    const entra = new IntersectionObserver((entradas) => {
      const nuevas = entradas.filter((e) => e.isIntersecting && ['abajo', 'arriba'].includes((e.target as HTMLElement).dataset.asoma ?? ''))
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left)
      // Las que llegan juntas entran una detrás de otra.
      nuevas.forEach(({ target }, i) => {
        const pieza = target as HTMLElement
        pieza.style.setProperty('--tarda', `${Math.min(i, 5) * 65}ms`)
        pieza.dataset.asoma = 'si'
      })
    }, { rootMargin: '0px 0px -7% 0px' })
    // Se vuelven a guardar solo cuando ya salieron del todo, con margen: así
    // nunca parpadean en el borde de la pantalla.
    const sale = new IntersectionObserver((entradas) => {
      for (const { target, isIntersecting, boundingClientRect } of entradas) if (!isIntersecting) esconder(target as HTMLElement, boundingClientRect.top > 0 ? 'abajo' : 'arriba')
    }, { rootMargin: '90px 0px 90px 0px' })
    const centro = matchMedia('(hover: none)').matches
      ? new IntersectionObserver((entradas) => { for (const { target, isIntersecting } of entradas) (target as HTMLElement).toggleAttribute('data-centro', isIntersecting) }, { rootMargin: '-44% 0px -44% 0px' })
      : null

    const registrar = (alAbrir: boolean) => {
      for (const pieza of tienda.querySelectorAll<HTMLElement>(PIEZAS)) {
        if (conocidas.has(pieza)) continue
        conocidas.add(pieza)
        const { top, bottom } = pieza.getBoundingClientRect()
        // Lo que ya se está viendo al abrir no se esconde: lo anima la entrada.
        if (!alAbrir || top > innerHeight) esconder(pieza, 'abajo')
        else if (bottom < 0) esconder(pieza, 'arriba')
        entra.observe(pieza); sale.observe(pieza)
        if (pieza.matches(TARJETAS)) centro?.observe(pieza)
      }
    }
    registrar(true)
    // Al filtrar o tocar «Ver más» llegan tarjetas nuevas: también aparecen.
    const cambios = new MutationObserver(() => registrar(false))
    cambios.observe(tienda, { childList: true, subtree: true })

    const tocar = (e: Event) => { tocado = e.target as Element }
    document.addEventListener('click', tocar, true)
    // Sin esto, Safari de iPhone no muestra lo que pasa al presionar.
    const nada = () => {}
    tienda.addEventListener('touchstart', nada, { passive: true })

    // La portada se mueve un poco con el ratón.
    const portada = tienda.querySelector<HTMLElement>('.portada')
    let cuadro = 0
    const seguir = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !portada) return
      cancelAnimationFrame(cuadro)
      cuadro = requestAnimationFrame(() => {
        const r = portada.getBoundingClientRect()
        portada.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 2 - 1).toFixed(3))
        portada.style.setProperty('--my', ((e.clientY - r.top) / r.height * 2 - 1).toFixed(3))
      })
    }
    const soltar = () => { cancelAnimationFrame(cuadro); portada?.style.setProperty('--mx', '0'); portada?.style.setProperty('--my', '0') }
    portada?.addEventListener('pointermove', seguir, { passive: true })
    portada?.addEventListener('pointerleave', soltar)

    // El encabezado se despega de la página al empezar a bajar.
    const cabeza = tienda.querySelector<HTMLElement>('.cabeza')
    const alBajar = () => { if (cabeza) cabeza.dataset.bajo = String(scrollY > 40) }
    alBajar()
    addEventListener('scroll', alBajar, { passive: true })

    return () => {
      entra.disconnect(); sale.disconnect(); centro?.disconnect(); cambios.disconnect()
      document.removeEventListener('click', tocar, true); tienda.removeEventListener('touchstart', nada)
      cancelAnimationFrame(cuadro); portada?.removeEventListener('pointermove', seguir); portada?.removeEventListener('pointerleave', soltar)
      removeEventListener('scroll', alBajar)
      tienda.querySelectorAll<HTMLElement>('[data-asoma]').forEach((pieza) => { delete pieza.dataset.asoma; pieza.removeAttribute('data-centro') })
    }
  }, [raiz])
}
