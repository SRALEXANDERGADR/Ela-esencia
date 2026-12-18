// La tienda pública. Aquí viven los datos y las acciones (bolsa, citas,
// historial, compartir); cada parte que se ve está en src/components/tienda.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, MouseEvent } from 'react'
import { Link, useRouter } from '@tanstack/react-router'
import { CalendarHeart, Menu, MessageCircle, Search, ShoppingBag, X } from 'lucide-react'
import { cancelMyAppointment, cancelMyOrder, createAppointment, createOrder, getMyHistory, moveMyAppointment, type CartLine } from '@/lib/store'
import { puede, type Plan } from '@/lib/plan'
import { BRAND } from '@/lib/brand'
import { trasCerrarCapas } from './atras'
import { ShareButton } from './ShareButton'
import { AvisoProvider, Capa, Foto, IconoProducto, IconoServicio, Marca, RESPALDO, WhatsApp, useAviso } from './ui'
import { Bolsa, type PasoBolsa, type PedidoListo } from './tienda/Bolsa'
import { Ficha } from './tienda/Ficha'
import { Historial } from './tienda/Historial'
import { Contacto, Pie, PorQue, Preguntas } from './tienda/Pie'
import { Portada } from './tienda/Portada'
import { Reserva, type CitaLista } from './tienda/Reserva'
import { Precio, TarjetaProducto, TarjetaServicio, type Permisos } from './tienda/Tarjetas'
import { BOLSA_CLAVE, dinero, enRebaja, fechaLarga, guardarClienta, guardarLlave, leerClienta, leerLlaves, numeroWa, sinTildes, textoPrecio, type Articulo, type DatosClienta, type Historial as DatosHistorial, type Llaves, type MiCita, type MiPedido } from './tienda/util'

type Props = { data: { products: Articulo[]; content: Record<string, string>; plan?: Plan }; initialDetailId?: number }
type Orden = 'destacados' | 'menor' | 'mayor' | 'nombre'
const POR_PAGINA = 12

export function Storefront(props: Props) {
  return <AvisoProvider><Tienda {...props} /></AvisoProvider>
}

/** Qué sección se está viendo, para marcarla en los menús. */
function useSeccion(ids: string[]) {
  const [actual, setActual] = useState('')
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const visibles = new Set<string>()
    const ojo = new IntersectionObserver((entradas) => {
      for (const e of entradas) { if (e.isIntersecting) visibles.add(e.target.id); else visibles.delete(e.target.id) }
      setActual(ids.find((id) => visibles.has(id)) ?? '')
    }, { rootMargin: '-35% 0px -60% 0px' })
    ids.forEach((id) => { const seccion = document.getElementById(id); if (seccion) ojo.observe(seccion) })
    return () => ojo.disconnect()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return actual
}

function Tienda({ data, initialDetailId }: Props) {
  const { products, content: textos } = data
  const marca = (textos.brandName || '').trim() || BRAND.name
  const router = useRouter()
  const { avisar, quitar } = useAviso()
  // Qué trae el plan (ver src/lib/plan.ts). Lo que el plan no incluye NO sale:
  // sin botones muertos. Sin plan definido = completo.
  const plan: Plan = data.plan ?? 'completo'
  const conCarrito = puede(plan, 'carrito')
  const conCitas = puede(plan, 'citas')
  const conExistencia = puede(plan, 'existencia')
  const conHistorial = puede(plan, 'historial') && (conCarrito || conCitas)
  const conAmiga = puede(plan, 'enviarAmiga')
  const conRetoque = puede(plan, 'retoque')
  const permisos = useMemo<Permisos>(() => ({ carrito: conCarrito, citas: conCitas, existencia: conExistencia, amiga: conAmiga, retoque: conRetoque }), [conCarrito, conCitas, conExistencia, conAmiga, conRetoque])
  const servicios = useMemo(() => products.filter((p) => p.kind === 'servicio'), [products])
  const articulos = useMemo(() => products.filter((p) => p.kind === 'producto'), [products])

  const [menu, setMenu] = useState(false)
  const [buscador, setBuscador] = useState(false)
  const [ficha, setFicha] = useState<Articulo | null>(null)
  const [bolsa, setBolsa] = useState<CartLine[]>([])
  const [paso, setPaso] = useState<PasoBolsa | null>(null)
  const [pedidoListo, setPedidoListo] = useState<PedidoListo | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [errorPedido, setErrorPedido] = useState('')
  const [reserva, setReserva] = useState<Articulo | null>(null)
  const [citaLista, setCitaLista] = useState<CitaLista | null>(null)
  const [agendando, setAgendando] = useState(false)
  const [errorCita, setErrorCita] = useState('')
  const bolsaCargada = useRef(false)

  // Catálogo
  const [busca, setBusca] = useState('')
  const [categoria, setCategoria] = useState('Todos')
  const [orden, setOrden] = useState<Orden>('destacados')
  const [soloHay, setSoloHay] = useState(false)
  const [soloRebaja, setSoloRebaja] = useState(false)
  const [cuantos, setCuantos] = useState(POR_PAGINA)

  // Mis citas y pedidos
  const [historialAbierto, setHistorialAbierto] = useState(false)
  const [pestana, setPestana] = useState<'citas' | 'pedidos'>('citas')
  const [guardados, setGuardados] = useState({ orders: 0, appointments: 0 })
  const [historial, setHistorial] = useState<DatosHistorial>({ orders: [], appointments: [] })
  const [cargandoHistorial, setCargandoHistorial] = useState(false)
  const [errorHistorial, setErrorHistorial] = useState('')
  const [ocupado, setOcupado] = useState('')
  const [clienta, setClienta] = useState<DatosClienta | null>(null)
  useEffect(() => {
    if (!conHistorial) return
    const llaves = leerLlaves()
    setGuardados({ orders: llaves.orders.length, appointments: llaves.appointments.length })
    setClienta(leerClienta())
  }, [conHistorial])
  const totalGuardados = guardados.orders + guardados.appointments

  // Enlace de un artículo (/catalogo/<id>): su ficha se abre sola. Al
  // cerrarla, la dirección vuelve a la de la tienda.
  const desdeEnlace = useRef(false)
  useEffect(() => {
    const articulo = initialDetailId ? products.find((item) => item.id === initialDetailId) : undefined
    if (articulo) setFicha(articulo)
  }, [initialDetailId]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const enEnlace = window.location.pathname.startsWith('/catalogo/')
    if (ficha) { if (enEnlace) desdeEnlace.current = true; return }
    if (desdeEnlace.current && enEnlace) {
      desdeEnlace.current = false
      trasCerrarCapas(() => window.history.replaceState(window.history.state, '', `/${window.location.search}`))
    }
  }, [ficha])

  // La bolsa se guarda en este teléfono: si la clienta cierra la página,
  // al volver sigue ahí. Se ajusta a las unidades que haya hoy.
  useEffect(() => {
    if (!conCarrito) return // plan Básico: no hay bolsa
    try {
      const guardada = JSON.parse(localStorage.getItem(BOLSA_CLAVE) || '[]') as CartLine[]
      const validas = guardada.flatMap((linea) => {
        const producto = products.find((item) => item.id === linea.productId && item.kind === 'producto')
        if (!producto || producto.stock <= 0) return []
        return [{ ...linea, name: producto.name, price: producto.price, image: producto.image, quantity: Math.min(Math.max(1, Math.floor(linea.quantity)), producto.stock) }]
      })
      if (validas.length) setBolsa(validas)
    } catch { /* sin almacenamiento: la bolsa empieza vacía */ }
    bolsaCargada.current = true
  }, [products, conCarrito])
  useEffect(() => {
    if (!conCarrito || !bolsaCargada.current) return
    try { localStorage.setItem(BOLSA_CLAVE, JSON.stringify(bolsa)) } catch { /* ignorar */ }
  }, [bolsa]) // eslint-disable-line react-hooks/exhaustive-deps

  // Fotos que fallaron antes de que la página terminara de cargar (el
  // onError de React todavía no existía): se cambian por la de respaldo.
  useEffect(() => {
    document.querySelectorAll<HTMLImageElement>('.tienda img').forEach((img) => {
      if (img.complete && img.naturalWidth === 0 && img.loading !== 'lazy' && !img.src.endsWith(RESPALDO)) { img.removeAttribute('srcset'); img.src = RESPALDO }
    })
  }, [])

  const whatsapp = numeroWa(textos.whatsapp)
  const enlaceWa = useCallback((texto: string) => (whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(texto)}` : ''), [whatsapp])
  const abrirWa = (texto: string) => { if (whatsapp) window.open(enlaceWa(texto), '_blank', 'noopener') }
  // Métodos de pago: se editan en el panel (Textos → Contacto y redes).
  const pagos = puede(plan, 'metodosPago') ? [...new Set(String(textos.paymentMethods ?? 'Efectivo, Transferencia').split(/[,\n]+/).map((item) => item.trim()).filter(Boolean))].slice(0, 12) : []
  // Sin bolsa ni citas en la web (plan Básico), se pide o agenda por WhatsApp.
  const textoPedir = (a: Articulo) => a.price > 0 ? `Hola, quiero pedir este producto de la web: ${a.name} (${dinero(a.price)}).` : `Hola, ¿cuál es el precio de ${a.name}? Lo vi en la web.`
  const textoAgendar = (a: Articulo) => `Hola, quiero agendar este servicio de la web: ${a.name}${a.price > 0 ? ` (${dinero(a.price)})` : ''}.`

  const piezas = bolsa.reduce((suma, linea) => suma + linea.quantity, 0)
  const existencia = (id: number) => articulos.find((item) => item.id === id)?.stock ?? 0
  const enBolsa = (id: number) => bolsa.find((linea) => linea.productId === id)?.quantity ?? 0

  // ─── Bolsa ───
  // Al agregar NO se abre la bolsa: sale un aviso con «Ver bolsa» y la clienta
  // sigue viendo productos.
  function agregar(producto: Articulo, cantidad = 1) {
    // Sin precio no se puede pedir por la web: se pregunta por WhatsApp.
    if (producto.price <= 0) { abrirWa(textoPedir(producto)); return }
    const tiene = enBolsa(producto.id)
    const verBolsa = { accion: 'Ver bolsa', alTocar: () => { setFicha(null); abrirBolsa() } }
    if (tiene >= producto.stock) { avisar({ titulo: `Ya tienes en la bolsa todas las que hay (${producto.stock})`, texto: producto.name, imagen: producto.image, ...verBolsa }); return }
    const ahora = Math.min(tiene + cantidad, producto.stock)
    setBolsa((actual) => actual.some((linea) => linea.productId === producto.id)
      ? actual.map((linea) => linea.productId === producto.id ? { ...linea, quantity: ahora } : linea)
      : [...actual, { productId: producto.id, name: producto.name, price: producto.price, quantity: ahora, image: producto.image }])
    avisar({ titulo: ahora > 1 ? `Agregado a tu bolsa, ya son ${ahora}` : 'Agregado a tu bolsa', texto: producto.name, imagen: producto.image, ...verBolsa })
  }
  // La cantidad nunca baja de 1 ni pasa de lo que hay: para quitar está la ✕.
  const cambiarCantidad = (id: number, cantidad: number) => setBolsa((actual) => actual.map((linea) => linea.productId === id ? { ...linea, quantity: Math.max(1, Math.min(Math.floor(cantidad) || 1, Math.max(1, existencia(id)))) } : linea))
  function quitarLinea(linea: CartLine) {
    const lugar = bolsa.findIndex((item) => item.productId === linea.productId)
    setBolsa((actual) => actual.filter((item) => item.productId !== linea.productId))
    avisar({ titulo: 'Quitado de tu bolsa', texto: linea.name, imagen: linea.image, accion: 'Deshacer', dura: 5000, alTocar: () => setBolsa((actual) => actual.some((item) => item.productId === linea.productId) ? actual : [...actual.slice(0, lugar), linea, ...actual.slice(lugar)]) })
  }
  function abrirBolsa() { quitar(); setPedidoListo(null); setErrorPedido(''); setPaso('bolsa') }
  const cerrarBolsa = () => { setPaso(null); setErrorPedido('') }

  async function enviarPedido(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (enviando) return
    setEnviando(true); setErrorPedido('')
    const form = new FormData(event.currentTarget)
    const dato = (campo: string) => String(form.get(campo) || '')
    try {
      const name = dato('name')
      const result = await createOrder({ data: { name, phone: dato('phone'), email: dato('email'), address: dato('address'), items: bolsa } })
      const summary = [`Hola, soy ${name}. Acabo de hacer el pedido ${result.orderNumber} en la web:`, ...bolsa.map((linea) => `• ${linea.quantity} × ${linea.name}`), `Total: ${dinero(result.total)}`].join('\n')
      setPedidoListo({ ...result, summary })
      setPaso('listo')
      setBolsa([])
      if (conHistorial && result.token) {
        guardarLlave('orders', { number: result.orderNumber, token: result.token })
        setClienta(guardarClienta({ name, phone: dato('phone'), email: dato('email'), address: dato('address') }))
        setGuardados((actual) => ({ ...actual, orders: leerLlaves().orders.length }))
      }
    } catch (fallo) {
      setErrorPedido(fallo instanceof Error ? fallo.message : 'No pudimos enviar el pedido.')
    } finally { setEnviando(false) }
  }

  // ─── Citas ───
  function agendar(servicio: Articulo) {
    if (!conCitas) { abrirWa(textoAgendar(servicio)); return }
    setFicha(null); setCitaLista(null); setErrorCita(''); setReserva(servicio)
  }
  async function enviarCita(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!reserva || agendando) return
    setAgendando(true); setErrorCita('')
    const form = new FormData(event.currentTarget)
    const dato = (campo: string) => String(form.get(campo) || '')
    try {
      const name = dato('name'); const date = dato('date'); const time = dato('time')
      const result = await createAppointment({ data: { name, phone: dato('phone'), email: dato('email'), serviceId: reserva.id, date, time, notes: dato('notes') } })
      setCitaLista({ ...result, date, time, summary: `Hola, soy ${name}. Acabo de agendar la cita ${result.appointmentNumber} en la web: ${reserva.name}, el ${fechaLarga(date)} a las ${time}.` })
      if (conHistorial && result.token) {
        guardarLlave('appointments', { number: result.appointmentNumber, token: result.token })
        setClienta(guardarClienta({ name, phone: dato('phone'), email: dato('email') }))
        setGuardados((actual) => ({ ...actual, appointments: leerLlaves().appointments.length }))
      }
    } catch (fallo) {
      setErrorCita(fallo instanceof Error ? fallo.message : 'No pudimos agendar la cita.')
    } finally { setAgendando(false) }
  }

  // ─── Mis citas y pedidos ───
  async function cargarHistorial() {
    const llaves = leerLlaves()
    setGuardados({ orders: llaves.orders.length, appointments: llaves.appointments.length })
    if (!llaves.orders.length && !llaves.appointments.length) { setHistorial({ orders: [], appointments: [] }); return }
    setCargandoHistorial(true); setErrorHistorial('')
    try { setHistorial(await getMyHistory({ data: llaves })) } catch { setErrorHistorial('No pudimos cargar tus citas y pedidos. Revisa tu conexión e inténtalo otra vez.') } finally { setCargandoHistorial(false) }
  }
  function abrirHistorial(cual?: 'citas' | 'pedidos') {
    const llaves = leerLlaves()
    setPestana(cual ?? (llaves.appointments.length || !llaves.orders.length ? 'citas' : 'pedidos'))
    setMenu(false); setPaso(null); setReserva(null)
    setHistorialAbierto(true)
    void cargarHistorial()
  }
  const llaveDe = (tipo: keyof Llaves, numero: string) => leerLlaves()[tipo].find((item) => item.number === numero)
  async function accionHistorial(id: string, accion: () => Promise<unknown>) {
    setOcupado(id); setErrorHistorial('')
    try { await accion(); await cargarHistorial(); return true } catch (fallo) { setErrorHistorial(fallo instanceof Error ? fallo.message : 'No pudimos hacer el cambio.'); return false } finally { setOcupado('') }
  }
  const moverCita = async (cita: MiCita, date: string, time: string) => {
    const llave = llaveDe('appointments', cita.number)
    const bien = llave ? await accionHistorial(cita.number, () => moveMyAppointment({ data: { ...llave, date, time } })) : false
    if (bien) avisar({ titulo: 'Fecha cambiada', texto: 'Te escribimos para confirmar el nuevo horario' })
    return bien
  }
  const cancelarCita = (cita: MiCita) => {
    const llave = llaveDe('appointments', cita.number)
    if (llave) void accionHistorial(cita.number, () => cancelMyAppointment({ data: llave })).then((bien) => { if (bien) avisar({ titulo: 'Cita cancelada', texto: cita.serviceName }) })
  }
  /** Cancela el pedido (si sigue pendiente). Con `rellenar`, lo que tenía
   * vuelve a la bolsa para cambiarlo y enviarlo otra vez. */
  const cambiarPedido = (pedido: MiPedido, rellenar: boolean) => {
    const llave = llaveDe('orders', pedido.number)
    if (!llave) return
    void accionHistorial(pedido.number, async () => {
      const result = await cancelMyOrder({ data: llave })
      if (rellenar) {
        // Las unidades acaban de volver: se cuentan como disponibles aunque la
        // página todavía muestre la existencia de antes.
        setBolsa((actual) => {
          const nueva = [...actual]
          for (const item of result.items) {
            const producto = articulos.find((entry) => entry.id === item.productId)
            if (!producto) continue
            const en = nueva.findIndex((linea) => linea.productId === producto.id)
            const cabe = producto.stock + item.quantity - (en >= 0 ? nueva[en].quantity : 0)
            const quantity = Math.min(item.quantity, cabe)
            if (quantity <= 0) continue
            if (en >= 0) nueva[en] = { ...nueva[en], quantity: nueva[en].quantity + quantity }
            else nueva.push({ productId: producto.id, name: producto.name, price: producto.price, quantity, image: producto.image })
          }
          return nueva
        })
        setHistorialAbierto(false)
        abrirBolsa()
      } else avisar({ titulo: 'Pedido cancelado', texto: pedido.number })
      void router.invalidate() // la existencia de la tienda se pone al día
    })
  }

  /** «Enviar a una amiga»: comparte el enlace del artículo (menú de compartir
   * del teléfono o, si no hay, copia el enlace). */
  async function enviarAmiga(a: Articulo) {
    const url = `${window.location.origin}/catalogo/${a.id}`
    const text = `Mira esto de ${marca}: ${a.name} · ${a.price > 0 ? dinero(a.price) : 'precio a consultar'}`
    const nav = navigator as Navigator & { share?: (datos: ShareData) => Promise<void> }
    if (nav.share) {
      try { await nav.share({ title: a.name, text, url }); return } catch (fallo) { if ((fallo as Error)?.name === 'AbortError') return }
    }
    try {
      await navigator.clipboard.writeText(url)
      avisar({ titulo: 'Enlace copiado', texto: 'Pégalo en WhatsApp para enviárselo a tu amiga', imagen: a.image })
    } catch { window.prompt('Copia este enlace:', url) }
  }

  // Las tarjetas están memorizadas: reciben siempre la misma función, que
  // llama a la versión más nueva de cada acción.
  const acciones = useRef({ agregar, agendar, enviarAmiga, preguntar: (a: Articulo) => abrirWa(textoPedir(a)) })
  acciones.current = { agregar, agendar, enviarAmiga, preguntar: (a: Articulo) => abrirWa(textoPedir(a)) }
  const alAgregar = useCallback((a: Articulo) => acciones.current.agregar(a), [])
  const alAgendar = useCallback((a: Articulo) => acciones.current.agendar(a), [])
  const alEnviar = useCallback((a: Articulo) => void acciones.current.enviarAmiga(a), [])
  const alPreguntar = useCallback((a: Articulo) => acciones.current.preguntar(a), [])

  // ─── Catálogo ───
  const categorias = useMemo(() => ['Todos', ...new Set(articulos.map((a) => a.category).filter(Boolean))], [articulos])
  const hayRebajas = useMemo(() => articulos.some(enRebaja), [articulos])
  const hayAgotados = conExistencia && articulos.some((a) => a.stock === 0)
  const visibles = useMemo(() => {
    const palabras = sinTildes(busca).split(/\s+/).filter(Boolean)
    const lista = articulos.filter((a) => {
      if (categoria !== 'Todos' && a.category !== categoria) return false
      if (soloHay && a.stock === 0) return false
      if (soloRebaja && !enRebaja(a)) return false
      const texto = sinTildes(`${a.name} ${a.category} ${a.description}`)
      return palabras.every((p) => texto.includes(p))
    })
    const precio = (a: Articulo) => (a.price > 0 ? a.price : orden === 'menor' ? Infinity : -1)
    if (orden === 'menor') lista.sort((a, b) => precio(a) - precio(b))
    else if (orden === 'mayor') lista.sort((a, b) => precio(b) - precio(a))
    else if (orden === 'nombre') lista.sort((a, b) => a.name.localeCompare(b.name, 'es'))
    else lista.sort((a, b) => Number(conExistencia && a.stock === 0) - Number(conExistencia && b.stock === 0) || Number(b.featured) - Number(a.featured))
    return lista
  }, [articulos, categoria, busca, orden, soloHay, soloRebaja, conExistencia])
  useEffect(() => setCuantos(POR_PAGINA), [categoria, busca, orden, soloHay, soloRebaja])
  const filtrando = Boolean(busca) || categoria !== 'Todos' || soloHay || soloRebaja
  const limpiar = () => { setBusca(''); setCategoria('Todos'); setSoloHay(false); setSoloRebaja(false) }

  const seccion = useSeccion(['servicios', 'catalogo', 'beneficios', 'contacto'])
  /** Va a una sección desde una capa abierta: primero se cierra la capa. */
  const irA = (id: string) => (event: MouseEvent) => {
    event.preventDefault()
    setMenu(false); setBuscador(false)
    trasCerrarCapas(() => document.getElementById(id)?.scrollIntoView())
  }
  const enlaces: Array<[string, string]> = [['servicios', textos.navServices], ['catalogo', textos.navCatalog], ['beneficios', textos.navBenefits], ['contacto', textos.navContact]]
  const fotoPorQue = (servicios[1] ?? servicios[0] ?? articulos[0])?.image

  return <div className="tienda">
    <a className="saltar" href="#servicios">Saltar al contenido</a>
    <header className="cabeza">
      <div className="cabeza-in">
        <button type="button" className="btn-icono cabeza-menu" onClick={() => setMenu(true)} aria-label="Abrir menú"><Menu size={23} aria-hidden="true" /></button>
        <a className="cabeza-marca" href="#inicio" aria-label={`${marca}, ir al inicio`}><Marca nombre={marca} /></a>
        <nav className="cabeza-nav" aria-label="Principal">{enlaces.map(([id, nombre]) => <a key={id} href={`#${id}`} aria-current={seccion === id ? 'true' : undefined}>{nombre}</a>)}</nav>
        <div className="cabeza-acciones">
          <button type="button" className="btn-icono" onClick={() => setBuscador(true)} aria-label="Buscar"><Search size={21} aria-hidden="true" /></button>
          {conHistorial && totalGuardados > 0 && <button type="button" className="btn-icono solo-grande" onClick={() => abrirHistorial()} aria-label="Mis citas y pedidos" title="Mis citas y pedidos"><CalendarHeart size={21} aria-hidden="true" /></button>}
          {whatsapp && <a className="btn-icono solo-grande cabeza-wa" href={enlaceWa(`Hola ${marca}, quiero información.`)} target="_blank" rel="noreferrer" aria-label="Escríbenos por WhatsApp" title="Escríbenos por WhatsApp"><WhatsApp size={22} /></a>}
          {conCarrito && <button type="button" className="cabeza-bolsa solo-grande" onClick={abrirBolsa}><ShoppingBag size={20} aria-hidden="true" />Bolsa{piezas > 0 && <b className="cuenta" key={piezas}>{piezas}</b>}</button>}
        </div>
      </div>
    </header>

    <main>
      <Portada textos={textos} marca={marca} servicio={servicios[0]} producto={articulos[0]} />

      <section className="servicios" id="servicios">
        <div className="ancho">
          <div className="titulo"><h2>{textos.servicesTitle}</h2><p>{textos.servicesDescription}</p></div>
          {servicios.length
            ? <div className="servicios-lista">{servicios.map((servicio) => <TarjetaServicio key={servicio.id} servicio={servicio} permisos={permisos} alVer={setFicha} alAgendar={alAgendar} alEnviar={alEnviar} />)}</div>
            : <div className="vacio"><IconoServicio size={44} /><h3>Muy pronto nuevos servicios</h3><p>Vuelve pronto para agendar tu cita.</p></div>}
        </div>
      </section>

      <section className="productos" id="catalogo">
        <div className="ancho">
          <div className="titulo"><h2>{textos.catalogTitle}</h2><p>{textos.catalogDescription}</p></div>
          <div className="herramientas">
            <label className="buscar"><Search size={19} aria-hidden="true" /><span className="solo-lector">Buscar producto</span><input type="search" value={busca} onChange={(event) => setBusca(event.target.value)} placeholder="Buscar" autoComplete="off" enterKeyHint="search" />{busca && <button type="button" onClick={() => setBusca('')} aria-label="Borrar la búsqueda"><X size={18} aria-hidden="true" /></button>}</label>
            <label className="ordenar"><span>Ordenar por</span><select className="entrada" value={orden} onChange={(event) => setOrden(event.target.value as Orden)}><option value="destacados">Destacados</option><option value="menor">Menor precio</option><option value="mayor">Mayor precio</option><option value="nombre">Nombre</option></select></label>
            <div className="categorias" role="group" aria-label="Categorías">
              {categorias.map((item) => <button type="button" key={item} aria-pressed={categoria === item} onClick={() => setCategoria(item)}>{item}<span>{item === 'Todos' ? articulos.length : articulos.filter((a) => a.category === item).length}</span></button>)}
              {hayRebajas && <button type="button" aria-pressed={soloRebaja} onClick={() => setSoloRebaja(!soloRebaja)}>Rebajados</button>}
              {hayAgotados && <button type="button" aria-pressed={soloHay} onClick={() => setSoloHay(!soloHay)}>Disponibles</button>}
            </div>
          </div>
          <p className="cuenta-resultados" role="status">{filtrando && visibles.length > 0 && <>{visibles.length} {visibles.length === 1 ? 'producto' : 'productos'} <button type="button" className="enlace" onClick={limpiar}>Quitar filtros</button></>}</p>
          {visibles.length
            ? <div className="repisa">{visibles.slice(0, cuantos).map((producto) => <TarjetaProducto key={producto.id} producto={producto} permisos={permisos} enBolsa={enBolsa(producto.id)} hayWhatsApp={Boolean(whatsapp)} alVer={setFicha} alAgregar={alAgregar} alPreguntar={alPreguntar} alEnviar={alEnviar} />)}</div>
            : <div className="vacio"><Search size={40} strokeWidth={1.3} aria-hidden="true" /><h3>No encontramos ese producto</h3><p>Prueba otra palabra o categoría{whatsapp ? ', o pregúntanos por WhatsApp' : ''}.</p>{filtrando && <button type="button" className="btn btn-2" onClick={limpiar}>Ver todos los productos</button>}</div>}
          {visibles.length > cuantos && <div className="ver-mas"><p>Viendo {cuantos} de {visibles.length}</p><button type="button" className="btn btn-2" onClick={() => setCuantos(cuantos + POR_PAGINA)}>Ver más productos</button></div>}
        </div>
      </section>

      <PorQue textos={textos} marca={marca} foto={fotoPorQue} />
      <Preguntas citas={conCitas} carrito={conCarrito} historial={conHistorial} retoque={conRetoque && products.some((a) => (a.guaranteeDays ?? 0) > 0)} pagos={pagos} textos={textos} />
    </main>
    <Contacto textos={textos} whatsapp={whatsapp} enlaceWa={enlaceWa} marca={marca} pagos={pagos} />
    <Pie textos={textos} marca={marca} />

    {/* En el teléfono, todo lo importante queda al alcance del pulgar. */}
    <nav className="barra" aria-label="Accesos rápidos">
      <a href="#servicios" aria-current={seccion === 'servicios' ? 'true' : undefined}><IconoServicio />{textos.navServices}</a>
      <a href="#catalogo" aria-current={seccion === 'catalogo' ? 'true' : undefined}><IconoProducto />{textos.navCatalog}</a>
      {whatsapp && <a className="barra-wa" href={enlaceWa(`Hola ${marca}, quiero información.`)} target="_blank" rel="noreferrer"><span><WhatsApp size={25} /></span>WhatsApp</a>}
      {conHistorial ? <button type="button" onClick={() => abrirHistorial()}><CalendarHeart size={22} strokeWidth={1.7} aria-hidden="true" />Mis citas</button> : !conCarrito && <a href="#contacto" aria-current={seccion === 'contacto' ? 'true' : undefined}><MessageCircle size={22} strokeWidth={1.7} aria-hidden="true" />{textos.navContact}</a>}
      {conCarrito && <button type="button" onClick={abrirBolsa}><ShoppingBag size={22} strokeWidth={1.7} aria-hidden="true" />Bolsa{piezas > 0 && <b className="cuenta" key={piezas}>{piezas}</b>}</button>}
    </nav>

    <Capa abierta={menu} alCerrar={() => setMenu(false)} lado="izquierda" nombre="Menú" className="menu">
      <div className="menu-cabeza"><Marca nombre={marca} /><button type="button" className="btn-icono" onClick={() => setMenu(false)} aria-label="Cerrar menú"><X size={22} aria-hidden="true" /></button></div>
      <div className="capa-cuerpo">
        <nav className="menu-grande" aria-label="Secciones">
          <a href="#servicios" onClick={irA('servicios')}>{textos.navServices}</a>
          <a href="#catalogo" onClick={irA('catalogo')}>{textos.navCatalog}</a>
          <a href="#beneficios" onClick={irA('beneficios')}>{textos.navBenefits}</a>
          <a href="#historia" onClick={irA('historia')}>Nuestra historia</a>
          <a href="#contacto" onClick={irA('contacto')}>{textos.navContact}</a>
        </nav>
        {conHistorial && <button type="button" className="menu-fila" onClick={() => abrirHistorial()}><CalendarHeart size={20} aria-hidden="true" />Mis citas y pedidos{totalGuardados > 0 && <b className="cuenta">{totalGuardados}</b>}</button>}
        <ShareButton title={marca} />
        <div className="menu-chico">
          <a href="#preguntas" onClick={irA('preguntas')}>Preguntas frecuentes</a>
          <Link to="/politicas">Políticas</Link>
          <Link to="/terminos">Términos y condiciones</Link>
          <a href="/admin">Entrar al panel administrativo</a>
        </div>
      </div>
    </Capa>

    <Buscador abierto={buscador} alCerrar={() => setBuscador(false)} todos={products} permisos={permisos} alVer={(a) => { setBuscador(false); setFicha(a) }} />

    <Ficha articulo={ficha} todos={products} permisos={permisos} enBolsa={enBolsa} enlacePedir={(a) => enlaceWa(textoPedir(a))} enlaceAgendar={(a) => enlaceWa(textoAgendar(a))} alCerrar={() => setFicha(null)} alVer={setFicha} alAgregar={agregar} alAgendar={agendar} alEnviar={alEnviar} verBolsa={() => { setFicha(null); abrirBolsa() }} />

    {conCarrito && <Bolsa paso={paso} alPaso={setPaso} alCerrar={cerrarBolsa} lineas={bolsa} existencia={existencia} alCantidad={cambiarCantidad} alQuitar={quitarLinea} alEnviar={enviarPedido} enviando={enviando} error={errorPedido} listo={pedidoListo} textos={textos} marca={marca} clienta={conHistorial ? clienta : null} pagos={pagos} enlaceWa={enlaceWa} verHistorial={conHistorial ? () => abrirHistorial('pedidos') : undefined} />}

    {conCitas && <Reserva servicio={reserva} alCerrar={() => setReserva(null)} alEnviar={enviarCita} enviando={agendando} error={errorCita} lista={citaLista} textos={textos} marca={marca} clienta={conHistorial ? clienta : null} retoque={conRetoque} enlaceWa={enlaceWa} verHistorial={conHistorial ? () => abrirHistorial('citas') : undefined} />}

    {conHistorial && <Historial abierto={historialAbierto} alCerrar={() => setHistorialAbierto(false)} pestana={pestana} alPestana={setPestana} cuantos={guardados} datos={historial} cargando={cargandoHistorial} error={errorHistorial} ocupado={ocupado} alRecargar={() => void cargarHistorial()} enlaceWa={enlaceWa} alMover={moverCita} alCancelar={cancelarCita} alCambiar={cambiarPedido} />}
  </div>
}

/** La lupa del encabezado: busca a la vez en servicios y productos. */
function Buscador({ abierto, alCerrar, todos, permisos, alVer }: { abierto: boolean; alCerrar: () => void; todos: Articulo[]; permisos: Permisos; alVer: (a: Articulo) => void }) {
  const [texto, setTexto] = useState('')
  const campo = useRef<HTMLInputElement>(null)
  useEffect(() => { if (!abierto) return; setTexto(''); const t = setTimeout(() => campo.current?.focus(), 60); return () => clearTimeout(t) }, [abierto])
  const palabras = sinTildes(texto).split(/\s+/).filter(Boolean)
  const resultados = palabras.length ? todos.filter((a) => palabras.every((p) => sinTildes(`${a.name} ${a.category} ${a.description}`).includes(p))).slice(0, 12) : todos.filter((a) => a.featured).slice(0, 6)
  return <Capa abierta={abierto} alCerrar={alCerrar} nombre="Buscar" ancho={620} llena className="buscador">
    <div className="buscador-campo"><Search size={20} aria-hidden="true" /><input ref={campo} type="search" value={texto} onChange={(event) => setTexto(event.target.value)} placeholder="¿Qué buscas?" aria-label="Buscar servicios y productos" autoComplete="off" enterKeyHint="search" /><button type="button" className="btn-icono" onClick={alCerrar} aria-label="Cerrar"><X size={22} aria-hidden="true" /></button></div>
    <div className="capa-cuerpo">
      <p className="buscador-nota" role="status">{!palabras.length ? 'Destacados' : resultados.length ? `${resultados.length} ${resultados.length === 1 ? 'resultado' : 'resultados'}` : ''}</p>
      <ul>{resultados.map((a) => <li key={a.id}><button type="button" onClick={() => alVer(a)}><Foto className={a.kind === 'servicio' ? 'mini-arco' : 'mini-repisa'} src={a.image} alt="" sizes="60px" /><span><b>{a.name}</b><small>{a.category}{a.kind === 'producto' && permisos.existencia && a.stock === 0 ? ', agotado' : ''}</small></span>{a.price > 0 ? <Precio articulo={a} /> : <em>{textoPrecio(a.price)}</em>}</button></li>)}</ul>
      {palabras.length > 0 && !resultados.length && <div className="vacio"><Search size={36} strokeWidth={1.3} aria-hidden="true" /><h3>Nada con «{texto.trim()}»</h3><p>Prueba con otra palabra, como «cejas» o «jabón».</p></div>}
    </div>
  </Capa>
}
