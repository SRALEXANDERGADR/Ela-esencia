// La bolsa y el pedido en un solo cajón, en tres pasos: revisar, dejar los
// datos y recibir el número de pedido.
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { AlertCircle, ArrowLeft, CalendarHeart, Check, ShoppingBag, X } from 'lucide-react'
import { claveDe } from '@/lib/opciones'
import type { CartLine } from '@/lib/store'
import { Cantidad, Capa, CapaCabeza, Foto, Girando, WhatsApp } from '../ui'
import { Numero, useRevision } from './Campos'
import { dinero, revisarCorreo, revisarNombre, revisarTelefono, type DatosClienta } from './util'

export type PasoBolsa = 'bolsa' | 'datos' | 'listo'
export type PedidoListo = { orderNumber: string; total: number; summary: string }

export function Bolsa({ paso, alPaso, alCerrar, lineas, existencia, alCantidad, alQuitar, alVer, alEnviar, enviando, error, listo, textos, marca, clienta, pagos, enlaceWa, verHistorial }: {
  paso: PasoBolsa | null; alPaso: (paso: PasoBolsa) => void; alCerrar: () => void
  lineas: CartLine[]; existencia: (linea: CartLine) => number; alCantidad: (linea: CartLine, cantidad: number) => void; alQuitar: (linea: CartLine) => void; alVer: (linea: CartLine) => void
  alEnviar: (event: FormEvent<HTMLFormElement>) => void; enviando: boolean; error: string; listo: PedidoListo | null
  textos: Record<string, string>; marca: string; clienta: DatosClienta | null; pagos: string[]; enlaceWa: (texto: string) => string; verHistorial?: () => void
}) {
  const cuerpo = useRef<HTMLDivElement>(null)
  const { revisar, escucha, campo, falla } = useRevision({ name: revisarNombre, phone: revisarTelefono, address: (v) => (v.trim().length >= 5 ? '' : 'Escribe la dirección donde lo recibes.'), email: revisarCorreo })
  // Recuerda el último paso para que el contenido no cambie mientras el cajón se cierra.
  const [ultimo, setUltimo] = useState<PasoBolsa>('bolsa')
  useEffect(() => { if (paso) { setUltimo(paso); cuerpo.current?.scrollTo({ top: 0 }) } }, [paso])
  const ver = paso ?? ultimo
  const piezas = lineas.reduce((suma, linea) => suma + linea.quantity, 0)
  const total = lineas.reduce((suma, linea) => suma + linea.price * linea.quantity, 0)
  return <Capa abierta={paso !== null} alCerrar={alCerrar} lado="derecha" nombre={textos.cartTitle || 'Tu bolsa'} sePuedeCerrar={!enviando} className="bolsa">
    <CapaCabeza
      titulo={ver === 'bolsa' ? textos.cartTitle || 'Tu bolsa' : ver === 'datos' ? textos.checkoutTitle || 'Completa tu pedido' : 'Pedido recibido'}
      detalle={ver === 'bolsa' && piezas ? `${piezas} ${piezas === 1 ? 'artículo' : 'artículos'}` : undefined}
      alCerrar={enviando ? undefined : alCerrar} />
    <div className="capa-cuerpo" ref={cuerpo}>
      {ver === 'bolsa' && (lineas.length ? <ul className="lineas">{lineas.map((linea) => {
        const hay = existencia(linea)
        const nombre = linea.optionName ? linea.name.slice(0, -linea.optionName.length - 2) : linea.name
        return <li key={claveDe(linea.productId, linea.optionId)}>
          <button type="button" className="linea-foto" onClick={() => alVer(linea)} tabIndex={-1} aria-hidden="true"><Foto src={linea.image} alt="" sizes="84px" /></button>
          <div>
            <h3><button type="button" onClick={() => alVer(linea)}>{nombre}</button></h3>
            {linea.optionName && <p className="linea-opcion">{linea.optionName}</p>}
            <p className="cifra">{dinero(linea.price)}{linea.quantity > 1 && ' cada uno'}</p>
            <div className="linea-abajo"><Cantidad valor={linea.quantity} max={hay} alCambiar={(n) => alCantidad(linea, n)} nombre={`Cantidad de ${linea.name}`} /><strong className="cifra">{dinero(linea.price * linea.quantity)}</strong></div>
            {linea.quantity >= hay && <small>Son todas las que hay</small>}
          </div>
          <button type="button" className="btn-icono" aria-label={`Quitar ${linea.name} de la bolsa`} onClick={() => alQuitar(linea)}><X size={19} aria-hidden="true" /></button>
        </li>
      })}</ul> : <div className="vacio"><ShoppingBag size={40} strokeWidth={1.3} aria-hidden="true" /><h3>Tu bolsa está vacía</h3><p>Los productos que agregues se guardan aquí, aunque cierres la página.</p><button type="button" className="btn btn-1" onClick={alCerrar}>Ver productos</button></div>)}

      {ver === 'datos' && <form id="pedido" className="formulario" {...escucha} onSubmit={(event) => { event.preventDefault(); if (revisar(event.currentTarget)) alEnviar(event) }}>
        <p className="aviso-suave">{clienta ? 'Usamos tus datos de la última vez. Cámbialos si hace falta.' : 'No se paga aquí. Te escribimos por WhatsApp para coordinar el pago y la entrega.'}</p>
        <label className="campo"><span>Nombre completo</span><input required name="name" autoComplete="name" maxLength={120} defaultValue={clienta?.name} {...campo('name')} />{falla('name')}</label>
        <label className="campo"><span>WhatsApp</span><input required name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={40} placeholder="809 000 0000" defaultValue={clienta?.phone} {...campo('phone')} />{falla('phone')}</label>
        <label className="campo"><span>Dirección de entrega</span><textarea required name="address" rows={3} autoComplete="street-address" maxLength={400} placeholder="Calle, número, sector y una referencia" defaultValue={clienta?.address} {...campo('address')} />{falla('address')}</label>
        <label className="campo"><span>Correo electrónico <small>(opcional)</small></span><input name="email" type="email" inputMode="email" autoComplete="email" spellCheck={false} defaultValue={clienta?.email} {...campo('email')} />{falla('email')}</label>
        <div className="resumen"><h3>Resumen</h3>{lineas.map((linea) => <p key={claveDe(linea.productId, linea.optionId)}><span>{linea.quantity} × {linea.name}</span><b className="cifra">{dinero(linea.quantity * linea.price)}</b></p>)}</div>
        {error && <p className="aviso-error" role="alert"><AlertCircle size={18} aria-hidden="true" />{error}</p>}
      </form>}

      {ver === 'listo' && listo && <div className="listo">
        <h3><Check size={30} strokeWidth={2} aria-hidden="true" />Gracias por confiar en {marca}</h3>
        <Numero valor={listo.orderNumber} />
        <dl><div><dt>Total</dt><dd className="cifra">{dinero(listo.total)}</dd></div></dl>
        <p>Te contactaremos por WhatsApp para coordinar pago y entrega. Si quieres, avísanos tú primero.</p>
      </div>}
    </div>

    {ver === 'bolsa' && lineas.length > 0 && <div className="capa-pie">
      <p className="total"><span>Total</span><strong className="cifra">{dinero(total)}</strong></p>
      <button type="button" className="btn btn-1 btn-ancho" onClick={() => alPaso('datos')}>Continuar con mis datos</button>
      <p className="capa-nota">La entrega se coordina después de confirmar el pedido.{pagos.length > 0 && ` Pagos: ${pagos.join(', ').toLowerCase()}.`}</p>
    </div>}
    {ver === 'datos' && <div className="capa-pie">
      <p className="total"><span>Total</span><strong className="cifra">{dinero(total)}</strong></p>
      <div className="pie-volver">
        <button type="button" className="btn btn-2" onClick={() => alPaso('bolsa')} disabled={enviando} aria-label="Volver a la bolsa"><ArrowLeft size={18} aria-hidden="true" /></button>
        <button form="pedido" className="btn btn-1" disabled={enviando || !lineas.length} data-ocupado={enviando}>{enviando ? <Girando texto="Enviando…" /> : 'Enviar pedido'}</button>
      </div>
    </div>}
    {ver === 'listo' && listo && <div className="capa-pie capa-pie-columna">
      {enlaceWa('') && <a className="btn btn-wa btn-ancho" href={enlaceWa(listo.summary)} target="_blank" rel="noreferrer"><WhatsApp />Avisar por WhatsApp</a>}
      {verHistorial && <button type="button" className="btn btn-2 btn-ancho" onClick={verHistorial}><CalendarHeart size={18} aria-hidden="true" />Ver mis citas y pedidos</button>}
      <button type="button" className="btn btn-ancho" onClick={alCerrar}>Volver a la tienda</button>
    </div>}
  </Capa>
}
