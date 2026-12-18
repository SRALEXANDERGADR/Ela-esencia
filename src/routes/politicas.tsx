import { createFileRoute, Link } from '@tanstack/react-router'
import { Apartado, Legal } from '@/components/Legal'
import tiendaCss from '../styles/tienda.css?url'

export const Route = createFileRoute('/politicas')({
  // Si alguien instala desde aquí, se instala la tienda (abre en el inicio).
  head: () => ({ links: [{ rel: 'manifest', href: '/site.webmanifest' }, { rel: 'stylesheet', href: tiendaCss }] }),
  component: Policies,
})

function Policies() {
  return <Legal titulo="Políticas claras, relaciones tranquilas." fecha="31 de agosto de 2026">
    <Apartado titulo="Privacidad">Usamos tus datos únicamente para gestionar tus pedidos, citas y comunicaciones relacionadas con tu compra o servicio. No vendemos ni compartimos tu información con terceros ajenos a la operación.</Apartado>
    <Apartado titulo="Citas y servicios">Al agendar una cita recibes un número de confirmación. Te contactaremos por WhatsApp para confirmar horario y disponibilidad. Si necesitas reprogramar, avísanos con al menos 24 horas de anticipación.</Apartado>
    <Apartado titulo="Pedidos y pagos">Al enviar el checkout recibes un número de pedido. Nuestro equipo confirma disponibilidad, método de pago y entrega por WhatsApp antes de procesar la compra. Aceptamos abonos parciales cuando aplique.</Apartado>
    <Apartado titulo="Cambios y devoluciones">Aceptamos solicitudes dentro de los 7 días posteriores a la entrega para productos sin abrir y en su empaque original. Si recibes un producto dañado, contáctanos con fotografías.</Apartado>
    <Apartado titulo="Conservación y eliminación de datos">Los datos de catálogo, clientes, pedidos, citas y facturas que eliminamos internamente pasan primero por una papelera temporal de 30 días antes de borrarse en definitiva. Una factura también puede anularse sin borrarse, para conservar su historial de pagos. Si necesitas una copia de una factura o de tu información, puedes solicitarla.</Apartado>
    <Apartado titulo="Contacto">Para consultas sobre privacidad, pedidos, citas o devoluciones, utiliza el botón de WhatsApp de la tienda. Respondemos de lunes a sábado, previa cita. Consulta también nuestros <Link to="/terminos">Términos y condiciones</Link>.</Apartado>
  </Legal>
}
