// ───────────────────────────────────────────────────────────────────────
// APP «<marca> Admin» Y NOTIFICACIONES — igual que en JB Tech Store. El panel
// se instala como app y cada cita o pedido nuevo manda un aviso al
// teléfono (con el punto en el ícono), aunque la app esté cerrada.
// La lógica es la de siempre; solo cambió cómo se ve.
// ───────────────────────────────────────────────────────────────────────
import { useEffect, useState } from 'react'
import { Bell, BellOff, Check, Smartphone, X } from 'lucide-react'
import { getPushSetup, removePushSubscription, savePushSubscription, sendTestPush } from '@/lib/store'
import { fromBase64Url, toBase64Url } from '@/lib/push'
import { Girando } from '../ui'
import { NOMBRE_APP, shortDate, usePanel } from './comun'
import { Cabecera } from './piezas'

type PushState = 'cargando' | 'no-soportado' | 'bloqueado' | 'apagado' | 'activo'
type PushDevice = { id: number; endpoint: string; label: string; createdAt: string }
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

function deviceLabel() {
  const ua = navigator.userAgent
  const system = /Android/i.test(ua) ? 'Android' : /iPhone|iPad/i.test(ua) ? 'iPhone' : /Windows/i.test(ua) ? 'Windows' : /Mac/i.test(ua) ? 'Mac' : 'Computadora'
  const browser = /SamsungBrowser/i.test(ua) ? 'Samsung Internet' : /Edg\//i.test(ua) ? 'Edge' : /Firefox/i.test(ua) ? 'Firefox' : /Chrome/i.test(ua) ? 'Chrome' : 'Navegador'
  return `${system} · ${browser}`
}

// Chrome avisa "se puede instalar" con el evento beforeinstallprompt. Se
// guarda aquí (y se evita su cartelito automático) para que la única forma
// de instalar sea el botón «Instalar app» del panel, ya con la sesión abierta.
let deferredInstall: InstallPromptEvent | null = null
const installListeners = new Set<(event: InstallPromptEvent | null) => void>()
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    if (!window.location.pathname.startsWith('/admin')) return
    event.preventDefault()
    deferredInstall = event as InstallPromptEvent
    installListeners.forEach((listener) => listener(deferredInstall))
  })
  window.addEventListener('appinstalled', () => {
    deferredInstall = null
    installListeners.forEach((listener) => listener(null))
  })
}

/** Qué app se instala desde /admin: sin sesión, la TIENDA (así una clienta
 * que llegue aquí e instale desde el menú de Chrome se lleva la tienda, que
 * abre en el inicio); con la sesión abierta, «<marca> Admin». Al salir del panel
 * se quita, para que en la tienda nunca se ofrezca instalar el panel. */
export function setAdminManifest(mode: 'admin' | 'store' | 'off') {
  let link = document.getElementById('admin-manifest') as HTMLLinkElement | null
  if (mode === 'off') { link?.remove(); return }
  if (!link) {
    link = document.createElement('link')
    link.id = 'admin-manifest'
    link.rel = 'manifest'
    document.head.appendChild(link)
  }
  const href = mode === 'admin' ? '/admin.webmanifest' : '/site.webmanifest'
  if (link.getAttribute('href') !== href) link.setAttribute('href', href)
}

function isInstalledApp() {
  return typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true)
}

/** Revisa rápido si este aparato ya tiene los avisos activados (para el
 * recordatorio de Inicio). No pide permisos ni registra nada. */
export async function pushActiveHere() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return true
  if (Notification.permission !== 'granted') return false
  const registration = await navigator.serviceWorker.getRegistration('/admin')
  return Boolean(await registration?.pushManager.getSubscription())
}

// Si alguien toca «Apagar» en un aparato, se respeta: no se vuelve a
// encender sola ahí hasta que toque «Activar notificaciones» otra vez.
const PUSH_OFF_KEY = 'tienda-avisos-apagados'
const pushTurnedOff = () => { try { return localStorage.getItem(PUSH_OFF_KEY) === '1' } catch { return false } }
const setPushTurnedOff = (off: boolean) => { try { if (off) localStorage.setItem(PUSH_OFF_KEY, '1'); else localStorage.removeItem(PUSH_OFF_KEY) } catch { /* sin almacenamiento */ } }

/** Mantiene los avisos siempre encendidos en este aparato: cada vez que se
 * abre el panel (o se vuelve a él) revisa que el aparato siga suscrito y
 * guardado en la tienda; si se perdió (el navegador cambió la dirección, la
 * tienda lo borró porque dejó de responder, se actualizó la app…), lo vuelve
 * a crear solo, sin preguntar nada. Solo funciona si ya se dio el permiso. */
let healing: Promise<void> | null = null
let lastHeal = 0
export function ensurePushActive(force = false): Promise<void> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return Promise.resolve()
  if (Notification.permission !== 'granted' || pushTurnedOff()) return Promise.resolve()
  if (healing) return healing
  if (!force && Date.now() - lastHeal < 5 * 60 * 1000) return Promise.resolve()
  healing = (async () => {
    const registration = await navigator.serviceWorker.register('/admin-sw.js', { scope: '/admin' })
    registration.update().catch(() => {})
    await navigator.serviceWorker.ready
    const setup = await getPushSetup()
    let subscription = await registration.pushManager.getSubscription()
    const currentKey = subscription?.options?.applicationServerKey
    if (subscription && currentKey && toBase64Url(currentKey) !== setup.publicKey) {
      await subscription.unsubscribe().catch(() => false)
      subscription = null
    }
    if (!subscription) subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromBase64Url(setup.publicKey) })
    if (!setup.devices.some((device) => device.endpoint === subscription!.endpoint)) {
      const json = subscription.toJSON()
      await savePushSubscription({ data: { endpoint: subscription.endpoint, p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '', label: deviceLabel() } })
    }
    lastHeal = Date.now()
  })().catch(() => { /* se intenta otra vez la próxima vez que se abra */ }).finally(() => { healing = null })
  return healing
}

export function AppYAvisos() {
  const { confirmar } = usePanel()
  const [state, setState] = useState<PushState>('cargando')
  const [devices, setDevices] = useState<PushDevice[]>([])
  const [endpoint, setEndpoint] = useState('')
  const [working, setWorking] = useState(false)
  const [message, setMessage] = useState('')
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(() => deferredInstall)
  const [installed, setInstalled] = useState(false)

  async function load() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) { setState('no-soportado'); return }
    await ensurePushActive(true)
    const registration = await navigator.serviceWorker.register('/admin-sw.js', { scope: '/admin' })
    const setup = await getPushSetup()
    setDevices(setup.devices as unknown as PushDevice[])
    const subscription = await registration.pushManager.getSubscription()
    setEndpoint(subscription?.endpoint ?? '')
    if (Notification.permission === 'denied') setState('bloqueado')
    else if (subscription && setup.devices.some((device) => device.endpoint === subscription.endpoint)) setState('activo')
    else setState('apagado')
  }

  useEffect(() => {
    setInstalled(isInstalledApp())
    load().catch(() => setState('no-soportado'))
    setInstallEvent(deferredInstall)
    const listener = (event: InstallPromptEvent | null) => {
      setInstallEvent(event)
      if (!event) setInstalled(true)
    }
    installListeners.add(listener)
    return () => { installListeners.delete(listener) }
  }, [])

  async function act(action: () => Promise<void>) {
    setWorking(true)
    setMessage('')
    try { await action() } catch (caught) { setMessage(caught instanceof Error ? caught.message : 'Algo salió mal. Intenta de nuevo.') } finally { setWorking(false) }
  }

  const enable = () => act(async () => {
    setPushTurnedOff(false)
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') {
      setState(permission === 'denied' ? 'bloqueado' : 'apagado')
      throw new Error('Para recibir los avisos tienes que tocar «Permitir» cuando el teléfono pregunte.')
    }
    const registration = await navigator.serviceWorker.register('/admin-sw.js', { scope: '/admin' })
    await navigator.serviceWorker.ready
    const setup = await getPushSetup()
    // Si había una suscripción vieja (ej. de otras claves), se cambia por una nueva.
    const old = await registration.pushManager.getSubscription()
    if (old) await old.unsubscribe().catch(() => false)
    const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromBase64Url(setup.publicKey) })
    const json = subscription.toJSON()
    await savePushSubscription({ data: { endpoint: subscription.endpoint, p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '', label: deviceLabel() } })
    try {
      await sendTestPush({ data: subscription.endpoint })
    } finally {
      await load() // la pantalla siempre muestra el estado real, aunque la prueba falle
    }
    setMessage('Listo. Te acaba de llegar una notificación de prueba: así te van a llegar las citas y los pedidos.')
  })

  const disable = () => act(async () => {
    const registration = await navigator.serviceWorker.getRegistration('/admin')
    const subscription = await registration?.pushManager.getSubscription()
    if (subscription) {
      await removePushSubscription({ data: subscription.endpoint })
      await subscription.unsubscribe().catch(() => false)
    }
    setPushTurnedOff(true)
    await load()
    setMessage('Notificaciones apagadas en este aparato.')
  })

  const test = () => act(async () => {
    try {
      await sendTestPush({ data: endpoint })
    } finally {
      await load()
    }
    setMessage('Prueba enviada. Debe llegarte en unos segundos.')
  })

  const removeDevice = (device: PushDevice) => act(async () => {
    if (!await confirmar({ titulo: `¿Dejar de avisar a «${device.label || 'ese aparato'}»?`, texto: 'Ese aparato ya no recibirá las citas y los pedidos. Puedes volver a activarlo desde él.', si: 'Sí, quitarlo', peligro: true })) return
    await removePushSubscription({ data: device.endpoint })
    await load()
  })

  const install = () => act(async () => {
    if (!installEvent) return
    await installEvent.prompt()
    const choice = await installEvent.userChoice
    if (choice.outcome === 'accepted') setInstalled(true)
    deferredInstall = null
    setInstallEvent(null)
  })
  const enIphone = typeof navigator !== 'undefined' && /iPhone|iPad/i.test(navigator.userAgent)
  const encendido = state === 'activo'
  return <div className="app-avisos">
    <Cabecera titulo="App y avisos" detalle="Lleva el panel en el teléfono y entérate al momento." />
    <section className="hoja app-pasos">
      <div className="app-cara"><img src="/admin-192.png?v=3" alt="" width={72} height={72} /><div><h2>{NOMBRE_APP}</h2><p>El panel como app en tu teléfono. Te avisa con cada cita y cada pedido nuevo, aunque la app esté cerrada.</p></div></div>

      <ol>
        <li data-listo={installed}>
          <h3>Instala la app</h3>
          {installed
            ? <p className="app-listo"><Check size={18} aria-hidden="true" />Ya la estás usando como app.</p>
            : installEvent
              ? <button type="button" className="btn btn-1" disabled={working} onClick={install}><Smartphone size={18} aria-hidden="true" />Instalar app</button>
              : <p>{enIphone ? <>En Safari, toca <b>Compartir</b> y luego <b>«Agregar a inicio»</b>.</> : <>Si en unos segundos no sale aquí el botón de instalar, toca el menú <b>⋮</b> de Chrome y escoge <b>«Instalar app»</b> o <b>«Agregar a la pantalla principal»</b>. En iPhone se hace desde Safari: <b>Compartir</b> y <b>«Agregar a inicio»</b>.</>}</p>}
        </li>
        <li data-listo={encendido}>
          <h3>Activa los avisos en este aparato</h3>
          {state === 'cargando' && <p className="app-listo"><Girando texto="Revisando…" /></p>}
          {state === 'no-soportado' && (enIphone
            ? <p>En iPhone los avisos solo funcionan con la app en la pantalla de inicio: abre <b>{window.location.host}/admin</b> en <b>Safari</b>, entra con la contraseña, toca <b>Compartir</b> (el cuadrito con la flecha) y <b>«Agregar a inicio»</b>. Luego abre la app desde el ícono y vuelve aquí. Necesita iPhone con iOS 16.4 o más nuevo.</p>
            : <p>Este navegador no puede recibir notificaciones. Abre el panel en Chrome o Edge (Android, Windows o Mac), Firefox o Samsung Internet.</p>)}
          {state === 'bloqueado' && <p className="aviso-error">Las notificaciones están bloqueadas para esta página. Toca el candado junto a la dirección (o Ajustes del teléfono, Apps, {NOMBRE_APP}, Notificaciones), ponlas en «Permitir» y vuelve aquí.</p>}
          {state === 'apagado' && <><p>Toca el botón y luego «Permitir» cuando el teléfono pregunte.</p><button type="button" className="btn btn-1" disabled={working} onClick={enable}>{working ? <Girando texto="Activando…" /> : <><Bell size={18} aria-hidden="true" />Activar avisos</>}</button></>}
          {encendido && <><p className="app-listo"><Check size={18} aria-hidden="true" />Activados en este aparato.</p>
            <div className="botones"><button type="button" className="btn btn-2 btn-ch" disabled={working} onClick={test}><Bell size={17} aria-hidden="true" />Enviar una prueba</button><button type="button" className="btn btn-2 btn-ch" disabled={working} onClick={disable}><BellOff size={17} aria-hidden="true" />Apagar aquí</button></div></>}
        </li>
      </ol>
      {message && <p className="aviso-suave" role="status">{message}</p>}
    </section>

    <section className="hoja">
      <h2>Aparatos que reciben avisos</h2>
      {devices.length > 0 ? <ul className="app-aparatos">{devices.map((device) => <li key={device.id}>
        <Smartphone size={20} aria-hidden="true" />
        <div><strong>{device.label || 'Aparato'}{device.endpoint === endpoint ? ' (este)' : ''}</strong><span>Desde {shortDate(device.createdAt)}</span></div>
        <button type="button" className="btn-icono" aria-label={`Quitar ${device.label || 'aparato'}`} disabled={working} onClick={() => removeDevice(device)}><X size={20} aria-hidden="true" /></button>
      </li>)}</ul> : <p className="nota">Todavía no hay ninguno. Cuando actives los avisos en un teléfono o computadora, saldrá aquí.</p>}
      <p className="nota">¿Otra persona también atiende? Que entre al panel desde su teléfono y haga los mismos pasos. Al tocar un aviso se abre la app en Citas o Pedidos.</p>
    </section>
  </div>
}
