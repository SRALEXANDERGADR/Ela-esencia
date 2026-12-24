// Panel administrativo: guarda los datos, hace las acciones y arma la pantalla.
// Cada sección está en su archivo, en src/components/panel/.
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { BellRing, CalendarDays, CalendarPlus, ExternalLink, FileText, Home, LogOut, Menu as IconoMenu, PiggyBank, Plus, RefreshCw, Search, ShoppingBag, ShoppingCart, Trash2, UserPlus, Users, Wallet, Lock } from 'lucide-react'
import { planMinimo, puede, type Funcion, type Plan } from '@/lib/plan'
import { cancelInvoice, checkSession, deleteAppointment, deleteCustomer, deleteExpense, deleteInvoice, deleteOrder, deleteProduct, deletePurchase, getAdminData, login, logout, purgeAppointment, purgeCustomer, purgeInvoice, purgeOrder, purgeProduct, restoreAppointment, restoreCustomer, restoreInvoice, restoreOrder, restoreProduct, saveContent, saveProduct, updateAppointmentStatus, updateOrderStatus } from '@/lib/store'
import { capasAbiertas, trasCerrarCapas } from './atras'
import { AvisoProvider, Capa, CapaCabeza, IconoProducto, IconoServicio, Marca, useAviso, useConfirmar } from './ui'
import { abreEse, horasPara, leerHorario } from './tienda/util'
import { FUND_LABEL, PanelContexto, TAB_IDS, blankCustomer, blankProduct, claveProducto, daysText, dinero, errorText, invoiceWarning, masDiasIso, nombrePago, perkUntil, quedaPoco, ponerNegocio, resumen, sessionExpired, todayIso, type AdminData, type Appointment, type AppointmentDraft, type Customer, type CustomerDraft, type Doc, type ExpenseDraft, type Invoice, type Order, type Panel, type Product, type ProductDraft, type Purchase, type PurchaseDraft, type SaleDraft, type Tab, type TrashKind } from './panel/comun'
import { AppYAvisos, ensurePushActive, pushActiveHere, setAdminManifest } from './panel/AppAvisos'
import { Citas } from './panel/Citas'
import { Clientes } from './panel/Clientes'
import { Finanzas } from './panel/Finanzas'
import { Pedidos } from './panel/Pedidos'
import { Buscador } from './panel/Buscador'
import { DetalleCita, DetalleCliente, DetalleCompras, DetalleFactura, DetallePedido } from './panel/Detalles'
import { Entrada, Preparando } from './panel/Entrada'
import { FormAbono, FormArticulo, FormCita, FormCliente, FormCompra, FormGasto, FormVenta, subirFoto } from './panel/Formularios'
import { Inicio } from './panel/Inicio'
import { PantallaCandado } from './panel/piezas'

// Las pantallas que no se ven al entrar se cargan aparte, al abrirlas.
const Cobros = lazy(() => import('./panel/Cobros').then((m) => ({ default: m.Cobros })))
const Catalogo = lazy(() => import('./panel/Catalogo').then((m) => ({ default: m.Catalogo })))
const Textos = lazy(() => import('./panel/Textos').then((m) => ({ default: m.Textos })))
const Papelera = lazy(() => import('./panel/Papelera').then((m) => ({ default: m.Papelera })))

type Seccion = { id: Tab; texto: string; corto?: string; detalle: string; grupo: string; icono: ReactNode; cuenta?: number; fn?: Funcion }
const CANDADOS: Partial<Record<Tab, string>> = {
  citas: 'Las clientas agendan su cita en la web y tú ves la agenda completa, con su estado.',
  pedidos: 'Las clientas hacen su pedido en la web y tú lo ves aquí, con su estado y su pago.',
  facturas: 'Cada pedido y cada cita crea su factura sola. Cobra por abonos y descarga o comparte facturas y recibos en PDF.',
  finanzas: 'Mira cuánto ganas, cuánto compraste, tus gastos y cuánto puedes retirar.',
  clientes: 'Todas tus clientas guardadas, con su historial de pedidos, citas y lo que te deben.',
  app: 'Instala el panel como app en tu teléfono y recibe un aviso con cada pedido y cada cita nueva.',
  papelera: 'Recupera lo que borraste por error durante 30 días.',
}
/** Para una cita nueva: la primera media hora libre de hoy, entre las 10 de la
 * mañana y las 6 de la tarde. Si ya no queda ninguna, las 10 de la mañana. */
/** La primera hora libre de ese día. Sin día escogido, la del próximo día que se abre. */
const primerHueco = (citas: Appointment[], horario: ReturnType<typeof leerHorario>, dia?: string): { date: string; time: string } => {
  for (let n = 0; n < (dia ? 1 : 14); n += 1) {
    const date = dia ?? masDiasIso(todayIso(), n)
    if (!dia && !abreEse(date, horario.dias)) continue
    const ocupadas = new Set(citas.filter((item) => item.date === date && item.status !== 'Cancelada').map((item) => item.time))
    const time = horasPara(horario, 0, date).find((hora) => !ocupadas.has(hora))
    if (time) return { date, time }
  }
  return { date: dia ?? todayIso(), time: '10:00' }
}
const pestanaDeLaDireccion = (): Tab => { const tab = new URLSearchParams(window.location.search).get('tab') as Tab | null; return tab && TAB_IDS.includes(tab) ? tab : 'resumen' }

export function AdminPanel() { return <AvisoProvider><PanelConSesion /></AvisoProvider> }

function PanelConSesion() {
  const { avisar } = useAviso()
  const confirmar = useConfirmar()
  const [dentro, setDentro] = useState<boolean | null>(null)
  const dentroRef = useRef(false); dentroRef.current = dentro === true
  const [data, setData] = useState<AdminData | null>(null)
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [vista, setVista] = useState<{ tab: Tab; filtro: string; n: number }>({ tab: 'resumen', filtro: '', n: 0 })
  const [avisosListos, setAvisosListos] = useState(true)
  const [actualizando, setActualizando] = useState(false)
  // Ventanas de detalle: se guarda solo el número, así siempre enseñan el dato al día.
  const [viendo, setViendo] = useState<{ tipo: 'pedido' | 'cita' | 'factura' | 'cliente' | 'compras'; id: number } | null>(null)
  const [abono, setAbono] = useState<Invoice | null>(null)
  const [articulo, setArticulo] = useState<ProductDraft | null>(null)
  const [cliente, setCliente] = useState<CustomerDraft | null>(null)
  const [cita, setCita] = useState<AppointmentDraft | null>(null)
  const [compra, setCompra] = useState<PurchaseDraft | null>(null)
  const [venta, setVenta] = useState<SaleDraft | null>(null)
  const [gasto, setGasto] = useState<ExpenseDraft | null>(null)
  const [mas, setMas] = useState(false)
  const [crear, setCrear] = useState(false)
  const [buscando, setBuscando] = useState(false)
  // Textos de la web: solo los que se cambiaron. Así, actualizar los datos del
  // panel (al volver a la app) no borra lo que se está escribiendo.
  const [cambios, setCambios] = useState<Record<string, string>>({})
  const [guardandoTextos, setGuardandoTextos] = useState(false)
  const [subiendoPortada, setSubiendoPortada] = useState(false)
  const sucio = Object.keys(cambios).length > 0

  // Plan de la web (ver src/lib/plan.ts). Lo que el plan no incluye se esconde;
  // en la demo se muestra con un candado y «Disponible en el plan …».
  const plan: Plan = data?.plan ?? 'completo'
  const demo = data?.demo ?? false
  const can = useCallback((funcion: Funcion) => puede(plan, funcion), [plan])
  const conApp = data ? can('app') : false

  const refrescar = useCallback(async () => {
    const result = await getAdminData() as unknown as AdminData
    ponerNegocio({ name: result.content.brandName, tagline: result.content.brandTagline, whatsapp: result.content.whatsapp, location: result.content.location })
    setData(result)
  }, [])
  const sesionVencida = () => { setDentro(false); setError('Tu sesión venció. Vuelve a entrar.') }

  /** Ejecuta una acción del panel: muestra el aviso de éxito, o el error en un
   * aviso (y si la sesión venció, vuelve a la pantalla de entrada). */
  const run = async (action: () => Promise<unknown>, success?: string) => {
    try {
      await action()
      await refrescar()
      if (success) avisar({ titulo: success })
      return true
    } catch (caught) {
      const message = errorText(caught)
      if (sessionExpired(message)) sesionVencida()
      else avisar({ tono: 'peligro', titulo: 'No se pudo hacer', texto: message })
      return false
    }
  }

  const iniciado = useRef(false)
  useEffect(() => {
    if (iniciado.current) return
    iniciado.current = true
    setVista((v) => ({ ...v, tab: pestanaDeLaDireccion() }))
    checkSession().then(async (ok) => { setDentro(Boolean(ok)); if (ok) await refrescar() })
      .catch((caught) => { setError(errorText(caught, 'No pudimos completar el acceso.')); setDentro(false) })
  }, [refrescar])

  // Solo con la sesión abierta se ofrece instalar el panel como app, y se
  // revisa si este aparato ya recibe los avisos (para recordarlo en Inicio).
  useEffect(() => {
    setAdminManifest(dentro === true && conApp ? 'admin' : 'store')
    if (dentro && conApp) pushActiveHere().then(setAvisosListos).catch(() => setAvisosListos(true))
  }, [dentro, vista.tab, conApp])
  // Con la sesión abierta, cada vez que se abre o se vuelve al panel se revisa
  // que los avisos sigan encendidos en este aparato (ver ensurePushActive).
  useEffect(() => {
    if (dentro !== true || !conApp) return
    void ensurePushActive(true).then(() => pushActiveHere().then(setAvisosListos)).catch(() => {})
    const alVolver = () => { if (document.visibilityState === 'visible') void ensurePushActive() }
    document.addEventListener('visibilitychange', alVolver)
    return () => document.removeEventListener('visibilitychange', alVolver)
  }, [dentro, conApp])
  useEffect(() => () => setAdminManifest('off'), [])

  // Al abrir o volver a la app se quitan el punto del ícono y las notificaciones
  // ya vistas, y se traen los datos nuevos.
  useEffect(() => {
    const alDia = () => {
      if (document.visibilityState !== 'visible') return
      try { (navigator as any).clearAppBadge?.()?.catch?.(() => {}) } catch { /* sin soporte */ }
      navigator.serviceWorker?.getRegistration('/admin').then((registration) => registration?.getNotifications().then((list) => list.forEach((item) => item.close()))).catch(() => {})
      if (dentroRef.current) refrescar().catch(() => {})
    }
    alDia()
    document.addEventListener('visibilitychange', alDia)
    return () => document.removeEventListener('visibilitychange', alDia)
  }, [refrescar])

  // «Atrás» vuelve a la pantalla anterior del panel.
  useEffect(() => {
    const alVolver = () => setVista((v) => { const tab = pestanaDeLaDireccion(); return tab === v.tab ? v : { tab, filtro: '', n: v.n + 1 } })
    window.addEventListener('popstate', alVolver)
    return () => window.removeEventListener('popstate', alVolver)
  }, [])
  // Ctrl + K o «/» abren el buscador.
  useEffect(() => {
    const alTeclear = (event: KeyboardEvent) => {
      if (!dentroRef.current || capasAbiertas.length) return
      const escribiendo = (event.target as HTMLElement).closest?.('input, textarea, select, [contenteditable]')
      if ((event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) || (event.key === '/' && !escribiendo && !event.ctrlKey && !event.metaKey && !event.altKey)) { event.preventDefault(); setBuscando(true) }
    }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  }, [])
  useEffect(() => {
    if (!sucio) return
    const alSalir = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', alSalir)
    return () => window.removeEventListener('beforeunload', alSalir)
  }, [sucio])

  const r = useMemo(() => (data ? resumen(data) : null), [data])

  if (dentro === null) return <Preparando texto="Preparando tu espacio…" />
  const entrar = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setOcupado(true); setError('')
    const form = new FormData(event.currentTarget)
    try { await login({ data: { password: String(form.get('password')) } }); await refrescar(); setDentro(true) }
    catch (caught) { setError(errorText(caught, 'No pudimos completar el acceso.')) }
    finally { setOcupado(false) }
  }
  if (!dentro) return <Entrada alEntrar={entrar} error={error} ocupado={ocupado} />
  if (!data || !r) return <Preparando texto="Cargando información…" />

  // ─── Moverse ───
  const cerrarTodo = () => { setViendo(null); setMas(false); setCrear(false); setBuscando(false) }
  const ir = (tab: Tab, filtro = '') => {
    cerrarTodo()
    setVista((v) => ({ tab, filtro, n: v.n + 1 }))
    const url = tab === 'resumen' ? '/admin' : `/admin?tab=${tab}`
    trasCerrarCapas(() => {
      if (window.location.pathname + window.location.search !== url) window.history.pushState({ ...(window.history.state ?? {}), capas: 0 }, '', url)
      window.scrollTo({ top: 0, behavior: 'instant' })
    })
  }
  const salir = async () => {
    if (sucio && !await confirmar({ titulo: '¿Salir sin guardar los textos?', texto: 'Cambiaste textos de la web y todavía no los has guardado.', si: 'Salir sin guardar', no: 'Quedarme', peligro: true })) return
    cerrarTodo(); await logout().catch(() => {})
    setDentro(false); setData(null); setCambios({}); setError('')
  }
  const actualizar = async () => { setActualizando(true); await run(async () => {}, 'Datos al día'); setActualizando(false) }

  // ─── Estados, facturas y papelera ───
  const facturaDe = (tipo: 'pedido' | 'cita', id: number) => data.invoices.find((invoice) => invoice.sourceType === tipo && invoice.sourceId === id) ?? null
  const papelera = can('papelera')
  const preguntaPapelera = (que: string, extra = '') => papelera
    ? { titulo: `¿Enviar ${que} a la papelera?`, texto: `${extra}Podrás restaurarlo durante 30 días.`, si: 'Enviar a la papelera', peligro: true }
    : { titulo: `¿Borrar ${que}?`, texto: extra || undefined, si: 'Borrar', peligro: true }
  const yaBorrado = papelera ? 'Enviado a la papelera' : 'Borrado'
  /** Hace la acción; si el servidor avisa que la factura tiene abonos, pide una
   * segunda confirmación y reintenta con `force`. */
  const conFactura = async (accion: (force?: boolean) => Promise<unknown>, exito: string) => {
    try { await accion(); await refrescar(); avisar({ titulo: exito }) }
    catch (caught) {
      const message = errorText(caught)
      if (invoiceWarning(message)) { if (await confirmar({ titulo: 'Esta factura ya tiene abonos', texto: message, si: 'Sí, continuar', peligro: true })) await run(() => accion(true), exito) }
      else if (sessionExpired(message)) sesionVencida()
      else avisar({ tono: 'peligro', titulo: 'No se pudo hacer', texto: message })
    }
  }
  const panel: Panel = {
    data, r, plan, demo, can, ocupado, ir, avisar, confirmar, run, refrescar, facturaDe,
    abonosDe: (invoiceId) => data.payments.filter((payment) => payment.invoiceId === invoiceId),
    // La factura con los artículos del pedido, para el PDF. Con «retoque» en el
    // plan, lleva también el retoque gratis o los días de cambio.
    docDe: (invoice): Doc => {
      const perks = can('retoque')
      const terms = perks ? data.content.guaranteeTerms || '' : ''
      if (invoice.sourceType === 'cita') {
        const visit = data.appointments.find((item) => item.id === invoice.sourceId)
        return visit && perks && visit.guaranteeDays > 0 ? { ...invoice, conceptNote: `Retoque gratis hasta el ${perkUntil(visit.date, visit.guaranteeDays)}`, terms } : invoice
      }
      const order = data.orders.find((item) => item.id === invoice.sourceId)
      return order ? { ...invoice, terms, lines: order.items.map((item) => ({ ...item, note: perks && (item.guaranteeDays ?? 0) > 0 ? `Cambio hasta ${daysText(item.guaranteeDays ?? 0)} después de recibirlo` : undefined })) } : invoice
    },
    cambiarEstado: async (kind, item, status, paymentStatus) => {
      const action = kind === 'order' ? updateOrderStatus : updateAppointmentStatus
      if (paymentStatus === 'Pagado' && item.paymentStatus !== 'Pagado') {
        const invoice = facturaDe(kind === 'order' ? 'pedido' : 'cita', item.id)
        const due = invoice && invoice.status !== 'Cancelada' ? invoice.total - invoice.paid : 0
        if (due > 0 && !await confirmar({ titulo: `¿Te pagaron ${dinero(due)}?`, texto: `Se registrará un abono de ${dinero(due)} en efectivo para saldar la factura ${invoice!.folio}.`, si: 'Sí, marcar pagado' })) return
      }
      await conFactura((force) => action({ data: { id: item.id, status, paymentStatus, ...(force ? { force } : {}) } }), status !== item.status ? `Ahora está: ${status.toLowerCase()}` : `Pago: ${nombrePago(paymentStatus).toLowerCase()}`)
    },
    borrarRegistro: async (kind, item) => {
      const que = kind === 'order' ? `el pedido de ${item.customerName}` : `la cita de ${item.customerName}`
      const extra = kind === 'order' && item.status !== 'Cancelado' ? 'Sus unidades vuelven al inventario. ' : ''
      if (!await confirmar(preguntaPapelera(que, extra))) return
      const action = kind === 'order' ? deleteOrder : deleteAppointment
      setViendo(null)
      await conFactura((force) => action({ data: { id: item.id, ...(force ? { force } : {}) } }), yaBorrado)
    },
    anularFactura: async (invoice) => {
      const texto = invoice.paid > 0 ? `Ya tiene ${dinero(invoice.paid)} en abonos. Anularla no borra ese historial, pero dejará de contar como saldo pendiente.` : 'Dejará de contar como saldo pendiente.'
      if (await confirmar({ titulo: `¿Anular la factura ${invoice.folio}?`, texto, si: 'Anular factura', peligro: true })) await run(() => cancelInvoice({ data: { id: invoice.id, force: invoice.paid > 0 } }), 'Factura anulada')
    },
    borrarFactura: async (invoice) => {
      const abonos = invoice.paid > 0 ? `Tiene ${dinero(invoice.paid)} en abonos. ` : ''
      if (!await confirmar(preguntaPapelera(`la factura ${invoice.folio}`, papelera && abonos ? `${abonos}Después de los 30 días se borra con sus recibos. ` : abonos))) return
      setViendo(null)
      await run(() => deleteInvoice({ data: { id: invoice.id, force: invoice.paid > 0 } }), papelera ? 'Factura enviada a la papelera' : 'Factura borrada')
    },
    borrarArticulo: async (product) => { if (await confirmar(preguntaPapelera(`«${product.name}»`, 'Deja de salir en la tienda. '))) await run(() => deleteProduct({ data: product.id }), yaBorrado) },
    // Se piden los datos frescos justo antes, para no pisar la existencia si
    // alguien compró mientras esta pantalla estaba abierta.
    alternarVisible: async (product) => {
      await run(async () => {
        const fresco = (await getAdminData() as unknown as AdminData).products.find((item) => item.id === product.id) ?? product
        await saveProduct({ data: { ...fresco, active: !product.active } })
      }, product.active ? 'Ya no se ve en la tienda' : 'Ya se ve en la tienda')
    },
    borrarCliente: async (customer) => { if (!await confirmar(preguntaPapelera(`a ${customer.name}`, 'Sus pedidos, citas y facturas se quedan. '))) return; setViendo(null); await run(() => deleteCustomer({ data: customer.id }), yaBorrado) },
    borrarCompra: async (purchase: Purchase) => {
      const sold = purchase.quantity - purchase.remainingQuantity
      const pocket = FUND_LABEL[purchase.fund === 'reinversion' ? 'reinversion' : 'capital'].toLowerCase()
      if (await confirmar(sold > 0
        ? { titulo: '¿Quitar lo que queda de esta compra?', texto: `Ya se vendieron ${sold}. Se quitan solo las ${purchase.remainingQuantity} que quedan: salen del inventario y ${dinero(purchase.remainingQuantity * purchase.unitCost)} vuelven al ${pocket}.`, si: 'Quitar lo que queda', peligro: true }
        : { titulo: '¿Borrar esta compra?', texto: `Se restan ${purchase.remainingQuantity} unidades del inventario y ${dinero(purchase.totalCost)} vuelven al ${pocket}.`, si: 'Borrar compra', peligro: true })) await run(() => deletePurchase({ data: purchase.id }), 'Compra borrada')
    },
    borrarGasto: async (expense) => { if (await confirmar({ titulo: '¿Borrar este gasto?', texto: `«${expense.description}», ${dinero(expense.amount)}. Ese dinero vuelve a contarse.`, si: 'Borrar gasto', peligro: true })) await run(() => deleteExpense({ data: expense.id }), 'Gasto borrado') },
    verPedido: (order) => setViendo({ tipo: 'pedido', id: order.id }), verCita: (item) => setViendo({ tipo: 'cita', id: item.id }),
    verFactura: (invoice) => setViendo({ tipo: 'factura', id: invoice.id }), verCliente: (customer) => setViendo({ tipo: 'cliente', id: customer.id }), verCompras: (product) => setViendo({ tipo: 'compras', id: product.id }),
    abonar: setAbono,
    // Se abre el producto completo, aunque se haya tocado una de sus opciones.
    editarArticulo: (tocado) => { const { id, options, kind, name, category, description, price, originalPrice, stock, durationMinutes, image, images, featured, active, guaranteeDays } = data.products.find((product) => product.id === tocado.id) ?? tocado; setArticulo({ id, options: options ?? [], kind, name, category, description, price, originalPrice, stock, durationMinutes, image, images: images ?? [], featured, active, guaranteeDays }) },
    nuevoArticulo: (kind) => setArticulo(blankProduct(kind)),
    reponer: (product) => { setViendo(null); setCompra({ clave: product ? claveProducto(product) : '', quantity: '', unitCost: product?.cost && !product.options?.length ? String(product.cost / 100) : '', fund: 'capital', notes: '' }) },
    vender: (product) => setVenta({ customerName: '', phone: '', notes: '', paid: true, lines: [{ clave: product ? claveProducto(product) : '', quantity: '1', price: product ? String(product.price / 100) : '' }] }),
    nuevoGasto: () => setGasto({ type: 'negocio', description: '', amount: '' }),
    nuevaCita: (datos) => { setViendo(null); setCita({ name: '', phone: '', email: '', serviceId: (r.services.find((service) => service.active) ?? r.services[0])?.id ?? 0, ...primerHueco(data.appointments, leerHorario(data.content.schedule ?? ''), datos?.date), notes: '', ...datos }) },
    editarCliente: (customer) => setCliente(customer ? { id: customer.id, name: customer.name, email: customer.email, phone: customer.phone, address: customer.address, notes: customer.notes } : { ...blankCustomer }),
  }

  const restaurar = async (kind: TrashKind, id: number) => {
    const action = { product: restoreProduct, customer: restoreCustomer, order: restoreOrder, appointment: restoreAppointment, invoice: restoreInvoice }[kind]
    if (await run(() => action({ data: id }))) avisar(kind === 'order' ? { titulo: 'Pedido restaurado como «Cancelado»', texto: 'Cambia su estado para retomarlo.' } : kind === 'appointment' ? { titulo: 'Cita restaurada como «Cancelada»', texto: 'Cambia su estado para retomarla.' } : { titulo: 'Restaurado' })
  }
  const borrarYa = async (kind: TrashKind, id: number, nombre: string) => {
    if (!await confirmar({ titulo: `¿Borrar ${nombre} para siempre?`, texto: 'Esta acción no se puede deshacer.', si: 'Borrar para siempre', peligro: true })) return
    const action = { product: purgeProduct, customer: purgeCustomer, order: purgeOrder, appointment: purgeAppointment, invoice: purgeInvoice }[kind]
    await run(() => action({ data: id }), 'Borrado para siempre')
  }

  // ─── Textos de la web ───
  const valores = { ...data.content, ...cambios }
  const cambiarTextos = (nuevos: Record<string, string>) => setCambios(Object.fromEntries(Object.entries(nuevos).filter(([clave, valor]) => valor !== (data.content[clave] ?? ''))))
  const guardarTextos = async () => {
    setGuardandoTextos(true)
    if (await run(() => saveContent({ data: cambios }))) { setCambios({}); avisar({ titulo: 'Textos guardados', texto: 'Ya se ven en la tienda.' }) }
    setGuardandoTextos(false)
  }
  const subirPortada = async (foto: File) => {
    setSubiendoPortada(true)
    try { const url = await subirFoto(foto); setCambios((actual) => ({ ...actual, heroImage: url })); avisar({ titulo: 'Foto lista', texto: 'Guarda los cambios para que salga en la tienda.' }) }
    catch (caught) { avisar({ tono: 'peligro', titulo: 'No se subió la foto', texto: errorText(caught, 'No pudimos subir la imagen.') }) }
    finally { setSubiendoPortada(false) }
  }

  // ─── Menú ───
  const secciones: Seccion[] = ([
    { id: 'resumen', texto: 'Inicio', detalle: 'Lo más importante de hoy', grupo: 'Día a día', icono: <Home size={21} aria-hidden="true" /> },
    { id: 'citas', texto: 'Citas', detalle: 'Agenda de servicios', grupo: 'Día a día', icono: <CalendarDays size={21} aria-hidden="true" />, cuenta: r.toConfirm.length, fn: 'citas' },
    { id: 'pedidos', texto: 'Pedidos', detalle: 'Compras de productos', grupo: 'Día a día', icono: <ShoppingBag size={21} aria-hidden="true" />, cuenta: r.openOrders.length, fn: 'pedidos' },
    { id: 'facturas', texto: 'Cobros', detalle: 'Facturas, abonos y saldos', grupo: 'Día a día', icono: <Wallet size={21} aria-hidden="true" />, fn: 'cobros' },
    { id: 'catalogo', texto: 'Catálogo', detalle: 'Servicios, productos y existencias', grupo: 'Tu tienda', icono: <IconoProducto size={22} />, cuenta: can('existencia') ? r.goods.filter((product) => product.active && quedaPoco(product)).length : 0 },
    { id: 'finanzas', texto: 'Finanzas', detalle: 'Ganancia, compras, gastos y lo que puedes retirar', grupo: 'Tu tienda', icono: <PiggyBank size={21} aria-hidden="true" />, fn: 'finanzas' },
    { id: 'clientes', texto: 'Clientas', detalle: 'Sus datos y su historial', grupo: 'Tu tienda', icono: <Users size={21} aria-hidden="true" />, fn: 'clientes' },
    { id: 'contenido', texto: 'Textos', detalle: 'Lo que se lee en la tienda', grupo: 'Tu tienda', icono: <FileText size={21} aria-hidden="true" /> },
    { id: 'app', texto: 'App y avisos', detalle: 'Instalar la app y recibir notificaciones', grupo: 'Ajustes', icono: <BellRing size={21} aria-hidden="true" />, fn: 'app' },
    { id: 'papelera', texto: 'Papelera', detalle: 'Lo borrado en los últimos 30 días', grupo: 'Ajustes', icono: <Trash2 size={21} aria-hidden="true" />, cuenta: r.trashCount, fn: 'papelera' },
  ] as Seccion[]).filter((seccion) => !seccion.fn || can(seccion.fn) || demo)
  const cerrada = (seccion: Seccion) => Boolean(seccion.fn && !can(seccion.fn))
  const grupos = Array.from(new Set(secciones.map((seccion) => seccion.grupo)))
  // Si alguien abre una pantalla que su plan no trae (?tab=finanzas), se vuelve a Inicio.
  const actual = secciones.find((seccion) => seccion.id === vista.tab) ?? secciones[0]
  const barra = (['resumen', 'citas', 'pedidos', 'catalogo', 'contenido'] as Tab[]).map((id) => secciones.find((seccion) => seccion.id === id)!).filter((seccion) => seccion && !cerrada(seccion)).slice(0, 3)
  const enBarra = barra.some((seccion) => seccion.id === actual.id)
  const cuentasMas = secciones.filter((seccion) => !barra.includes(seccion) && seccion.id !== 'papelera' && !cerrada(seccion)).reduce((sum, seccion) => sum + (seccion.cuenta ?? 0), 0)
  const enlaceSeccion = (seccion: Seccion) => <button key={seccion.id} type="button" aria-current={seccion.id === actual.id ? 'page' : undefined} data-cerrada={cerrada(seccion)} onClick={() => ir(seccion.id)}>{seccion.icono}<span>{seccion.texto}</span>{cerrada(seccion) ? <Lock size={15} aria-label="Con otro plan" /> : !!seccion.cuenta && <b data-quieta={seccion.id === 'papelera'}>{seccion.cuenta}</b>}</button>
  const enlaceBarra = (seccion: Seccion) => <button key={seccion.id} type="button" aria-current={seccion.id === actual.id ? 'page' : undefined} onClick={() => ir(seccion.id)}>{seccion.icono}<span>{seccion.corto ?? seccion.texto}</span>{!!seccion.cuenta && <b>{seccion.cuenta}</b>}</button>
  const crearAlgo = (accion: () => void) => () => { setCrear(false); accion() }
  const hayVenta = r.goods.some((product) => product.stock > 0)
  const vivo = <T extends { id: number }>(tipo: NonNullable<typeof viendo>['tipo'], lista: T[]) => (viendo?.tipo === tipo ? lista.find((item) => item.id === viendo.id) ?? null : null)
  const cerrarDetalle = () => setViendo(null)
  const textoBuscar = can('pedidos') ? 'Buscar clienta, pedido, artículo…' : 'Buscar un artículo o una pantalla…'

  return <PanelContexto.Provider value={panel}>
    <div className="panel">
      <a className="saltar" href="#contenido">Saltar al contenido</a>
      <aside className="lado sobre-cacao">
        <a className="lado-marca" href="/" aria-label={`${data.content.brandName}, ver la tienda`}><Marca nombre={data.content.brandName} /></a>
        <nav aria-label="Panel">{grupos.map((grupo) => <div key={grupo}><h2>{grupo}</h2>{secciones.filter((seccion) => seccion.grupo === grupo).map(enlaceSeccion)}</div>)}</nav>
        <div className="lado-pie"><a href="/" target="_blank" rel="noreferrer"><ExternalLink size={19} aria-hidden="true" />Ver la tienda</a><button type="button" onClick={salir}><LogOut size={19} aria-hidden="true" />Salir</button></div>
      </aside>

      <div className="panel-cuerpo">
        <header className="panel-tope">
          <a className="panel-marca" href="/" aria-label={`${data.content.brandName}, ver la tienda`}><Marca nombre={data.content.brandName} /></a>
          <button type="button" className="abrir-buscador" onClick={() => setBuscando(true)} aria-keyshortcuts="Control+K /"><Search size={20} aria-hidden="true" /><span>{textoBuscar}</span><kbd aria-hidden="true">Ctrl K</kbd></button>
          <button type="button" className="btn-icono" onClick={actualizar} disabled={actualizando} aria-label="Actualizar los datos" title="Actualizar"><RefreshCw size={20} aria-hidden="true" className={actualizando ? 'girando' : ''} /></button>
        </header>
        <main className="vista" id="contenido" tabIndex={-1} key={`${actual.id}-${vista.n}`}>
          <Suspense fallback={<div className="vista-cargando" role="status"><span className="solo-lector">Cargando…</span></div>}>
            {cerrada(actual) ? <PantallaCandado titulo={actual.texto} texto={CANDADOS[actual.id] ?? actual.detalle} plan={planMinimo(actual.fn!)} />
              : actual.id === 'resumen' ? <Inicio avisosListos={avisosListos} />
                : actual.id === 'citas' ? <Citas filtroInicial={vista.filtro} />
                  : actual.id === 'pedidos' ? <Pedidos filtroInicial={vista.filtro} />
                    : actual.id === 'facturas' ? <Cobros filtroInicial={vista.filtro} />
                      : actual.id === 'catalogo' ? <Catalogo filtroInicial={vista.filtro} />
                        : actual.id === 'finanzas' ? <Finanzas />
                          : actual.id === 'clientes' ? <Clientes />
                            : actual.id === 'contenido' ? <Textos valores={valores} sucio={sucio} alCambiar={cambiarTextos} alSubirFoto={subirPortada} alGuardar={guardarTextos} guardando={guardandoTextos} subiendo={subiendoPortada} />
                              : actual.id === 'app' ? <AppYAvisos />
                                : <Papelera alRestaurar={restaurar} alBorrar={borrarYa} />}
          </Suspense>
        </main>
      </div>

      <nav className="panel-barra" aria-label="Menú del panel">
        {barra.slice(0, 2).map(enlaceBarra)}
        <button type="button" className="panel-crear" onClick={() => setCrear(true)} aria-haspopup="dialog"><i><Plus size={26} aria-hidden="true" /></i><span>Crear</span></button>
        {barra.slice(2).map(enlaceBarra)}
        <button type="button" aria-haspopup="dialog" aria-current={!enBarra ? 'page' : undefined} onClick={() => setMas(true)}><IconoMenu size={21} aria-hidden="true" /><span>Más</span>{cuentasMas > 0 && <b>{cuentasMas}</b>}</button>
      </nav>
    </div>

    <Capa abierta={mas} alCerrar={() => setMas(false)} nombre="Menú del panel">
      <CapaCabeza titulo="Menú" alCerrar={() => setMas(false)} />
      <div className="capa-cuerpo menu-mas">
        {grupos.map((grupo) => <div key={grupo}><h3>{grupo}</h3><div>{secciones.filter((seccion) => seccion.grupo === grupo).map(enlaceSeccion)}</div></div>)}
        <div className="botones"><a className="btn btn-2" href="/" target="_blank" rel="noreferrer"><ExternalLink size={18} aria-hidden="true" />Ver la tienda</a><button type="button" className="btn btn-2" onClick={salir}><LogOut size={18} aria-hidden="true" />Salir</button></div>
      </div>
    </Capa>
    <Capa abierta={crear} alCerrar={() => setCrear(false)} nombre="Crear">
      <CapaCabeza titulo="¿Qué quieres crear?" alCerrar={() => setCrear(false)} />
      <div className="capa-cuerpo crear">
        {can('citas') && <button type="button" disabled={!r.services.length} onClick={crearAlgo(() => panel.nuevaCita())}><CalendarPlus size={24} aria-hidden="true" />Cita</button>}
        {can('ventaFuera') && <button type="button" disabled={!hayVenta} onClick={crearAlgo(() => panel.vender())}><ShoppingCart size={24} aria-hidden="true" />Venta</button>}
        {can('lotes') && <button type="button" disabled={!r.goods.length} onClick={crearAlgo(() => panel.reponer())}><ShoppingBag size={24} aria-hidden="true" />Compra</button>}
        {can('gastos') && <button type="button" onClick={crearAlgo(panel.nuevoGasto)}><Wallet size={24} aria-hidden="true" />Gasto</button>}
        <button type="button" onClick={crearAlgo(() => panel.nuevoArticulo('producto'))}><IconoProducto size={25} />Producto</button>
        <button type="button" onClick={crearAlgo(() => panel.nuevoArticulo('servicio'))}><IconoServicio size={25} />Servicio</button>
        {can('clientes') && <button type="button" onClick={crearAlgo(() => panel.editarCliente())}><UserPlus size={24} aria-hidden="true" />Clienta</button>}
      </div>
    </Capa>
    <Buscador abierto={buscando} alCerrar={() => setBuscando(false)} pantallas={secciones.filter((seccion) => !cerrada(seccion))} />

    <DetallePedido order={vivo<Order>('pedido', data.orders)} alCerrar={cerrarDetalle} />
    <DetalleCita item={vivo<Appointment>('cita', data.appointments)} alCerrar={cerrarDetalle} />
    <DetalleFactura invoice={vivo<Invoice>('factura', data.invoices)} alCerrar={cerrarDetalle} />
    <DetalleCliente customer={vivo<Customer>('cliente', data.customers)} alCerrar={cerrarDetalle} />
    <DetalleCompras product={vivo<Product>('compras', data.products)} alCerrar={cerrarDetalle} />

    <FormArticulo inicial={articulo} alCerrar={() => setArticulo(null)} alCrearProducto={(id) => setCompra({ clave: String(id), quantity: '', unitCost: '', fund: 'capital', notes: '' })} />
    <FormCliente inicial={cliente} alCerrar={() => setCliente(null)} />
    <FormCita inicial={cita} alCerrar={() => setCita(null)} />
    <FormAbono inicial={abono} alCerrar={() => setAbono(null)} />
    <FormCompra inicial={compra} alCerrar={() => setCompra(null)} />
    <FormVenta inicial={venta} alCerrar={() => setVenta(null)} />
    <FormGasto inicial={gasto} alCerrar={() => setGasto(null)} />
  </PanelContexto.Provider>
}
