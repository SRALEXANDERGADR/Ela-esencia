import { useState } from 'react'
import { Check, Link as Enlace } from 'lucide-react'
import { WhatsApp } from './ui'

/**
 * Compartir la tienda (dentro del menú). Todo se envía como MENSAJE, nunca
 * como publicación:
 * - WhatsApp: abre wa.me con el texto y el enlace listos.
 * - Messenger: abre la app en modo «enviar» (fb-messenger://share); si no está
 *   instalada, usa el menú de compartir del teléfono o el de Facebook.
 * - Instagram: no tiene ningún enlace público para enviar texto a un chat, así
 *   que se usa el menú de compartir del teléfono; ahí sale Instagram y el
 *   enlace llega a Direct. En la computadora se copia el enlace.
 */
const ESPERA_APP_MS = 1600

const InstagramIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7">
    <rect x="3" y="3" width="18" height="18" rx="5.5" />
    <circle cx="12" cy="12" r="4.2" />
    <circle cx="17" cy="7" r="1.1" fill="currentColor" stroke="none" />
  </svg>
)

const MessengerIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">
    <path d="M12 2C6.48 2 2 6.15 2 11.26c0 2.91 1.44 5.51 3.7 7.21V22l3.38-1.86c.9.25 1.87.38 2.92.38 5.52 0 10-4.15 10-9.26C22 6.15 17.52 2 12 2Zm1.02 12.47-2.55-2.72-4.98 2.72 5.48-5.82 2.61 2.72 4.92-2.72-5.48 5.82Z" />
  </svg>
)

export function ShareButton({ title }: { title: string }) {
  const [copiado, setCopiado] = useState<'' | 'enlace' | 'instagram'>('')
  const url = () => `${window.location.origin}/`
  const abrir = (destino: string) => window.open(destino, '_blank', 'noopener,noreferrer,width=600,height=640')
  const copiar = async (cual: 'enlace' | 'instagram') => {
    try { await navigator.clipboard.writeText(url()); setCopiado(cual); setTimeout(() => setCopiado(''), 1800) } catch { window.prompt('Copia este enlace:', url()) }
  }
  const nativo = async () => { try { await navigator.share({ title, text: title, url: url() }) } catch { /* se cerró el menú de compartir */ } }
  const instagram = () => void (typeof navigator.share === 'function' ? nativo() : copiar('instagram'))
  // Si la página pierde el foco a tiempo, la app abrió; si no, va el respaldo.
  const messenger = () => {
    let abrio = false
    const alSalir = () => { abrio = true }
    window.addEventListener('blur', alSalir, { once: true })
    window.location.href = `fb-messenger://share?link=${encodeURIComponent(url())}&app_id=0`
    setTimeout(() => {
      window.removeEventListener('blur', alSalir)
      if (abrio || document.hidden) return
      if (typeof navigator.share === 'function') void nativo()
      else abrir(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url())}`)
    }, ESPERA_APP_MS)
  }
  return <div className="compartir">
    <p className="menu-fila">Compartir la tienda</p>
    <div className="compartir-opciones">
      <button type="button" onClick={() => abrir(`https://wa.me/?text=${encodeURIComponent(`${title} ${url()}`)}`)}><span><WhatsApp size={21} /></span>WhatsApp</button>
      <button type="button" onClick={instagram}><span><InstagramIcon /></span>{copiado === 'instagram' ? 'Enlace copiado' : 'Instagram'}</button>
      <button type="button" onClick={messenger}><span><MessengerIcon /></span>Messenger</button>
      <button type="button" onClick={() => void copiar('enlace')}><span>{copiado === 'enlace' ? <Check size={20} aria-hidden="true" /> : <Enlace size={20} aria-hidden="true" />}</span>{copiado === 'enlace' ? 'Copiado' : 'Copiar enlace'}</button>
    </div>
  </div>
}
