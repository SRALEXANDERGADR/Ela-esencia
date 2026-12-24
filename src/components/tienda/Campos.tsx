// Lo que comparten los formularios de la tienda: el error al lado de cada dato
// (sin el globo del navegador) y el número que se puede copiar.
import { useRef, useState } from 'react'
import type { FocusEvent, FormEvent } from 'react'
import { AlertCircle, Check, Copy } from 'lucide-react'

type Reglas = Record<string, (valor: string) => string>

/** Revisa al enviar y, si un dato quedó mal, lo dice ahí mismo y lleva a él.
 * Mientras se corrige, el aviso se quita solo. */
export function useRevision(reglas: Reglas) {
  const [fallos, setFallos] = useState<Record<string, string>>({})
  const poner = (nombre: string, texto: string) => setFallos((actual) => (actual[nombre] ?? '') === texto ? actual : { ...actual, [nombre]: texto })
  function revisar(form: HTMLFormElement) {
    const datos = new FormData(form)
    const nuevos = Object.fromEntries(Object.entries(reglas).map(([nombre, regla]) => [nombre, regla(String(datos.get(nombre) ?? ''))]))
    setFallos(nuevos)
    const primero = Object.keys(nuevos).find((nombre) => nuevos[nombre])
    if (!primero) return true
    const lugar = form.querySelector<HTMLElement>(`[data-dato='${primero}']`) ?? form.querySelector<HTMLElement>(`[name='${primero}']`)
    const campo = lugar?.matches('input, textarea') ? lugar : lugar?.querySelector<HTMLElement>("button[tabindex='0'], button:not(:disabled)") ?? lugar
    campo?.focus({ preventScroll: true }); (lugar?.closest('.campo') ?? lugar)?.scrollIntoView({ block: 'center' })
    return false
  }
  const escucha = {
    noValidate: true,
    onInput: (event: FormEvent<HTMLFormElement>) => { const c = event.target as HTMLInputElement; if (fallos[c.name]) poner(c.name, reglas[c.name]?.(c.value) ?? '') },
    onBlur: (event: FocusEvent<HTMLFormElement>) => { const c = event.target as unknown as HTMLInputElement; if (c.name && c.value?.trim() && reglas[c.name]) poner(c.name, reglas[c.name](c.value)) },
  }
  const campo = (nombre: string) => ({ 'aria-invalid': fallos[nombre] ? true : undefined, 'aria-describedby': fallos[nombre] ? `falla-${nombre}` : undefined })
  const falla = (nombre: string) => fallos[nombre] ? <strong className="falla" id={`falla-${nombre}`}><AlertCircle size={16} aria-hidden="true" />{fallos[nombre]}</strong> : null
  return { revisar, escucha, campo, falla, limpiar: () => setFallos({}), quitar: (nombre: string) => poner(nombre, '') }
}

/** El número de la cita o del pedido, con su botón para copiarlo. */
export function Numero({ valor }: { valor: string }) {
  const [copiado, setCopiado] = useState(false)
  const texto = useRef<HTMLSpanElement>(null)
  const copiar = async () => {
    try { await navigator.clipboard.writeText(valor); setCopiado(true); setTimeout(() => setCopiado(false), 2200) } catch { if (texto.current) window.getSelection()?.selectAllChildren(texto.current) }
  }
  return <p className="numero"><span className="cifra" ref={texto}>{valor}</span><button type="button" className="enlace" onClick={() => void copiar()} aria-live="polite">{copiado ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}{copiado ? 'Copiado' : 'Copiar número'}</button></p>
}
