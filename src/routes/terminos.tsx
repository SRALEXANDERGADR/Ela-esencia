import { createFileRoute } from '@tanstack/react-router'
import { Apartado, Legal } from '@/components/Legal'
import tiendaCss from '../styles/tienda.css?url'

export const Route = createFileRoute('/terminos')({
  // Si alguien instala desde aquí, se instala la tienda (abre en el inicio).
  head: () => ({ links: [{ rel: 'manifest', href: '/site.webmanifest' }, { rel: 'stylesheet', href: tiendaCss }] }),
  component: Terms,
})

function Terms() {
  return <Legal titulo="Términos y condiciones" fecha="31 de agosto de 2026">
    <Apartado titulo="Uso del sitio">Al usar esta web aceptas estos términos. La información de servicios, productos y precios puede actualizarse sin previo aviso, y procuramos que siempre refleje lo que realmente ofrecemos.</Apartado>
    <Apartado titulo="Pedidos y productos">Un pedido enviado desde el carrito no procesa ningún pago en línea: genera un número de pedido y una factura interna, y coordinamos contigo por WhatsApp el pago y la entrega. Los precios se muestran en pesos dominicanos (DOP).</Apartado>
    <Apartado titulo="Citas y servicios">Agendar una cita reserva un horario de forma preliminar; la confirmamos por WhatsApp según disponibilidad real. Te pedimos avisar con al menos 24 horas de anticipación si necesitas cancelar o reprogramar.</Apartado>
    <Apartado titulo="Pagos y abonos">Aceptamos pagos completos o abonos parciales sobre una factura. Cada abono queda registrado con su propio recibo y actualiza el saldo pendiente de la factura correspondiente; ese historial no se modifica retroactivamente.</Apartado>
    <Apartado titulo="Facturación">Cada pedido y cada cita generan automáticamente una factura interna con folio propio. Las facturas emitidas se conservan siempre como registro, incluso si el pedido o la cita que las originó se cancela o se elimina.</Apartado>
    <Apartado titulo="Cancelaciones">Un pedido o cita puede cancelarse antes de completarse. Si la factura relacionada no tiene abonos registrados, se cancela junto con el pedido/cita. Si ya tiene abonos, la factura se conserva activa (no se cancela automáticamente) hasta que se resuelva manualmente, para no perder el historial de pagos.</Apartado>
    <Apartado titulo="Responsabilidades del cliente">Debes brindar datos de contacto correctos (nombre, teléfono y, si aplica, correo y dirección) para poder coordinar tu pedido o cita. Eres responsable de confirmar disponibilidad y detalles finales por WhatsApp antes de la fecha acordada.</Apartado>
    <Apartado titulo="Gestión y conservación de registros">Productos, servicios, clientes, pedidos y citas que se eliminan desde el panel administrativo pasan primero a una papelera durante 30 días, con opción de restaurarse, antes de borrarse de forma definitiva. Las facturas y demás registros financieros (abonos, recibos) nunca se eliminan de esta forma: se archivan o anulan, pero se conservan por tiempo indefinido como comprobante de las operaciones realizadas.</Apartado>
    <Apartado titulo="Cambios y devoluciones">Aceptamos solicitudes dentro de los 7 días posteriores a la entrega para productos sin abrir y en su empaque original. Si recibes un producto dañado, contáctanos con fotografías para evaluar el caso.</Apartado>
    <Apartado titulo="Contacto">Para consultas sobre estos términos, tu factura, tus datos o cualquier otra duda, escríbenos por el botón de WhatsApp de la tienda. Respondemos de lunes a sábado, previa cita.</Apartado>
  </Legal>
}
