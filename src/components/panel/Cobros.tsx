// Cobros: facturas, abonos y saldos.
import { useMemo, useState } from 'react'
import { Ban, Download, Eye, ReceiptText, Share2, Trash2, Wallet } from 'lucide-react'
import { conceptoClaro, coincide, cuantos, dinero, saldoDe, shortDate, usePanel, type Invoice } from './comun'
import { BuscarEnLista, Cabecera, Cifras, EstadoFactura, Filtros, Menu, Nada, Orden, Pagado, useDocumento, usePaginas } from './piezas'

function FilaFactura({ invoice }: { invoice: Invoice }) {
  const p = usePanel()
  const { trabajando, hacer } = useDocumento()
  const saldo = saldoDe(invoice)
  const activa = invoice.status !== 'Cancelada'
  return <li className="fila fila-factura" data-cerrada={!activa}>
    <div className="fila-quien">
      <button type="button" className="fila-abrir" onClick={() => p.verFactura(invoice)}>{invoice.customerName}</button>
      <span>{conceptoClaro(invoice.concept)}</span>
      <span className="fila-nota cifra">{invoice.folio}, {shortDate(invoice.createdAt)}</span>
    </div>
    <div className="fila-saldo">
      <Pagado invoice={invoice} />
      <span>{!activa ? `Total ${dinero(invoice.total)}` : saldo === 0 ? `Completa: ${dinero(invoice.total)}` : invoice.paid === 0 ? 'Sin abonos todavía' : `Pagó ${dinero(invoice.paid)} de ${dinero(invoice.total)}`}</span>
    </div>
    <div className="fila-monto">{activa && saldo > 0 ? <><span className="rotulo">Falta</span><strong className="cifra">{dinero(saldo)}</strong></> : <EstadoFactura invoice={invoice} />}</div>
    <div className="fila-hacer">
      {activa && saldo > 0 && <button type="button" className="btn btn-2 btn-ch" onClick={() => p.abonar(invoice)}><Wallet size={17} aria-hidden="true" />Abonar</button>}
      <Menu nombre={`Más acciones de la factura ${invoice.folio}`} acciones={[
        { texto: 'Ver la factura', icono: <Eye size={18} />, alTocar: () => p.verFactura(invoice) },
        { texto: trabajando ? 'Preparando…' : 'Descargar PDF', icono: <Download size={18} />, apagada: !!trabajando, alTocar: () => hacer('pdf', (lib) => lib.downloadInvoicePdf(p.docDe(invoice))) },
        { texto: 'Compartir', icono: <Share2 size={18} />, apagada: !!trabajando, alTocar: () => hacer('compartir', (lib) => lib.shareInvoice(p.docDe(invoice))) },
        activa && { texto: 'Anular factura', icono: <Ban size={18} />, peligro: true, alTocar: () => p.anularFactura(invoice) },
        { texto: p.can('papelera') ? 'Enviar a la papelera' : 'Borrar factura', icono: <Trash2 size={18} />, peligro: true, alTocar: () => p.borrarFactura(invoice) },
      ]} />
    </div>
  </li>
}

const pasa = (invoice: Invoice, filtro: string) => filtro === 'porcobrar' ? invoice.status === 'Pendiente' || invoice.status === 'Abonado' : filtro === 'pagadas' ? invoice.status === 'Pagada' : filtro === 'anuladas' ? invoice.status === 'Cancelada' : true

export function Cobros({ filtroInicial }: { filtroInicial: string }) {
  const p = usePanel()
  const { owing, pendingBalance, collectedMonth } = p.r
  const [filtro, setFiltro] = useState(filtroInicial)
  const [busca, setBusca] = useState('')
  const [orden, setOrden] = useState('nuevas')
  const facturas = useMemo(() => {
    const rows = p.data.invoices.filter((invoice) => pasa(invoice, filtro) && coincide(busca, invoice.folio, invoice.customerName, invoice.concept, invoice.phone))
    const pesa = (invoice: Invoice) => (invoice.status === 'Cancelada' ? -1 : saldoDe(invoice))
    if (orden === 'viejas') return [...rows].reverse()
    if (orden === 'saldo') return [...rows].sort((a, b) => pesa(b) - pesa(a))
    return rows
  }, [p.data, busca, filtro, orden])
  const { trozo, control, tope } = usePaginas(facturas, filtro + busca + orden)
  return <>
    <Cabecera titulo="Cobros" detalle="Cada pedido y cada cita crea su factura sola. Si marcas uno como «Pagado», su factura se salda." />
    <Cifras lista={[
      { titulo: 'Por cobrar', valor: dinero(pendingBalance), nota: cuantos(owing.length, 'factura con saldo', 'facturas con saldo'), alTocar: () => setFiltro('porcobrar') },
      { titulo: 'Cobrado este mes', valor: dinero(collectedMonth), nota: 'Suma de los abonos del mes' },
    ]} />
    <div className="herramientas tope" ref={tope}>
      <Filtros nombre="Filtrar facturas" valor={filtro} alCambiar={setFiltro} opciones={[['', 'Todas', p.data.invoices.length], ['porcobrar', 'Por cobrar', owing.length], ['pagadas', 'Pagadas'], ['anuladas', 'Anuladas']]} />
      <div className="buscar-orden">
        <BuscarEnLista texto="Clienta, folio o concepto" valor={busca} alCambiar={setBusca} />
        <Orden valor={orden} alCambiar={setOrden} opciones={[['nuevas', 'Más nuevas'], ['viejas', 'Más viejas'], ['saldo', 'Mayor saldo']]} />
      </div>
    </div>
    {facturas.length > 0 && <div className="hoja">
      <div className="filas-cabeza fila-factura" aria-hidden="true"><span>Clienta y concepto</span><span>Pagado</span><span>Saldo</span><span /></div>
      <ul className="filas">{trozo.map((invoice) => <FilaFactura key={invoice.id} invoice={invoice} />)}</ul>
    </div>}
    {control}
    {!facturas.length && <Nada icono={<ReceiptText size={38} strokeWidth={1.4} aria-hidden="true" />} titulo={busca ? 'Nada con esa búsqueda' : filtro === 'porcobrar' ? 'Nadie te debe' : 'No hay facturas aquí'} texto={busca ? 'Prueba con otro nombre o folio.' : undefined}>{busca && <button type="button" className="btn btn-2" onClick={() => setBusca('')}>Borrar búsqueda</button>}</Nada>}
  </>
}
