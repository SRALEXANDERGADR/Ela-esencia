// Textos de la web: lo que se lee en la tienda, por temas. Los cambios se ven
// en la tienda solo al guardar.
import { useState } from 'react'
import { ExternalLink, ImagePlus, Save } from 'lucide-react'
import { CLAVES_POR_FUNCION } from '@/lib/plan'
import { useIndiceALaVista } from '../seccion'
import { leerHorario, sinPartir } from '../tienda/util'
import { Foto, Girando } from '../ui'
import { niceTime, telefono, usePanel } from './comun'
import { Cabecera } from './piezas'

type Grupo = [titulo: string, descripcion: string, claves: string[]]
const GRUPOS: Grupo[] = [
  ['Portada', 'Lo primero que se ve al entrar a la tienda.', ['eyebrow', 'heroTitle', 'heroDescription', 'heroCta', 'heroImage']],
  ['Contacto y redes', 'Número de WhatsApp, horario, ubicación y redes sociales.', ['whatsapp', 'schedule', 'paymentMethods', 'location', 'instagram', 'tiktok', 'footerText']],
  ['Servicios y productos', 'Títulos de las secciones del catálogo.', ['servicesTitle', 'servicesDescription', 'catalogTitle', 'catalogDescription']],
  ['Por qué elegirnos', 'Los tres beneficios de la marca.', ['benefitsTitle', 'benefit1Title', 'benefit1Text', 'benefit2Title', 'benefit2Text', 'benefit3Title', 'benefit3Text']],
  ['Nuestra historia', 'El texto de la marca que acompaña a los beneficios.', ['storyTitle', 'storyText']],
  ['Avisos por correo', 'A quién le llega un correo con cada pedido o cita nueva.', ['notificationEmail']],
  ['Marca y menú', 'Nombre, eslogan y las palabras del menú de arriba.', ['brandName', 'brandTagline', 'navServices', 'navCatalog', 'navBenefits', 'navContact']],
  ['Bolsa y formularios', 'Títulos de la bolsa de compras, el pedido y las citas.', ['cartTitle', 'checkoutTitle', 'appointmentTitle']],
  ['Retoque y cambios', 'Sale en la factura cuando un servicio tiene retoque gratis o un producto tiene días para cambio.', ['guaranteeTerms']],
]
const NOMBRES: Record<string, string> = { paymentMethods: 'Métodos de pago', brandName: 'Nombre de la marca', brandTagline: 'Eslogan', navServices: 'Menú: servicios', navCatalog: 'Menú: productos', navBenefits: 'Menú: beneficios', navContact: 'Menú: contacto', eyebrow: 'Texto pequeño de arriba', heroTitle: 'Título principal', heroDescription: 'Descripción', heroCta: 'Texto del botón', heroImage: 'Foto de portada', benefitsTitle: 'Título de los beneficios', benefit1Title: 'Primer beneficio', benefit1Text: 'Su explicación', benefit2Title: 'Segundo beneficio', benefit2Text: 'Su explicación', benefit3Title: 'Tercer beneficio', benefit3Text: 'Su explicación', servicesTitle: 'Título de servicios', servicesDescription: 'Descripción de servicios', catalogTitle: 'Título de productos', catalogDescription: 'Descripción de productos', storyTitle: 'Título de la historia', storyText: 'Historia de la marca', footerText: 'Frase del pie de página', whatsapp: 'Número de WhatsApp', location: 'Ubicación', instagram: 'Instagram', tiktok: 'TikTok', schedule: 'Horario', cartTitle: 'Título de la bolsa', checkoutTitle: 'Título del formulario de pedido', appointmentTitle: 'Título del formulario de citas', notificationEmail: 'Correo para avisos', guaranteeTerms: 'Condiciones del retoque y los cambios' }
const AYUDAS: Record<string, string> = {
  notificationEmail: 'Cada pedido o cita nueva envía un correo con los detalles. Si son varios correos, sepáralos con coma. Este dato no se muestra en la tienda.',
  paymentMethods: 'Se muestran en la tienda. Sepáralos con coma, por ejemplo: Efectivo, Transferencia. Déjalo vacío para no mostrarlos.',
  whatsapp: 'Solo números, con el 1 del país. Por ejemplo: 18095551234',
  instagram: 'Con o sin @. Por ejemplo: @tu.negocio',
  tiktok: 'Con o sin @. Por ejemplo: @tu.negocio',
  schedule: 'De aquí salen los días y las horas del calendario de citas. Por ejemplo: Lunes a sábado, de 9:00 a. m. a 6:00\u00a0p.\u00a0m.',
  storyText: 'Deja una línea en blanco para empezar otro párrafo.',
  brandName: 'La primera palabra sale en letra cursiva en el logo; el resto, debajo.',
}
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
/** Lo que el calendario de citas entendió del horario escrito, para poder comprobarlo. */
function horarioEntendido(texto: string) {
  const { dias, abre, cierra, seguro } = leerHorario(texto)
  const hora = (minutos: number) => niceTime(`${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`)
  const abiertos = DIAS.filter((_, dia) => !dias || dias.includes(dia))
  const cerrados = DIAS.filter((dia) => !abiertos.includes(dia))
  return sinPartir(`${seguro ? 'Con este horario, las clientas agendan' : 'No se entienden las horas, así que las clientas agendan'} de ${hora(abre)} a ${hora(cierra)}, ${cerrados.length ? `menos ${cerrados.map((dia) => `los ${dia}${dia.endsWith('o') ? 's' : ''}`).join(' y ')}` : 'todos los días'}.`)
}
const LARGOS = ['heroDescription', 'storyText', 'catalogDescription', 'servicesDescription', 'guaranteeTerms']

export function Textos({ valores, sucio, alCambiar, alSubirFoto, alGuardar, guardando, subiendo }: { valores: Record<string, string>; sucio: boolean; alCambiar: (valores: Record<string, string>) => void; alSubirFoto: (foto: File) => void; alGuardar: () => void; guardando: boolean; subiendo: boolean }) {
  const { can } = usePanel()
  // Los textos de funciones que el plan no trae (bolsa, citas, correo, métodos de
  // pago) no se muestran. No se borran: al subir de plan vuelven a salir.
  const permitida = (clave: string) => { const funcion = CLAVES_POR_FUNCION[clave]; return !funcion || can(funcion) }
  const grupos = GRUPOS.map(([titulo, descripcion, claves]): Grupo => [titulo, descripcion, claves.filter(permitida)]).filter(([, , claves]) => claves.length > 0)
  const [elegido, setElegido] = useState(grupos[0][0])
  const [titulo, descripcion, claves] = grupos.find(([nombre]) => nombre === elegido) ?? grupos[0]
  const indice = useIndiceALaVista<HTMLElement>(titulo)
  const poner = (clave: string, valor: string) => alCambiar({ ...valores, [clave]: valor })
  return <>
    <Cabecera titulo="Textos" detalle="Cambia lo que se lee en la tienda. Se ve al guardar."><a className="btn btn-2" href="/" target="_blank" rel="noreferrer"><ExternalLink size={18} aria-hidden="true" /><span className="t-largo">Ver la tienda</span><span className="t-corto">Ver tienda</span></a></Cabecera>
    <div className="textos">
      <nav className="textos-temas" aria-label="Temas" ref={indice}>{grupos.map(([nombre]) => <button key={nombre} type="button" aria-current={nombre === titulo || undefined} onClick={() => setElegido(nombre)}>{nombre}</button>)}</nav>
      <section className="hoja formulario" key={titulo}>
        <div><h2>{titulo}</h2><p className="nota">{descripcion}</p></div>
        {claves.map((clave) => clave === 'heroImage'
          ? <div className="campo" key={clave}><span>{NOMBRES[clave]}</span><div className="portada-foto">
            <span>{valores.heroImage ? <Foto src={valores.heroImage} alt="Foto de portada actual" sizes="200px" /> : <ImagePlus size={30} aria-hidden="true" />}</span>
            <div>
              <label className="btn btn-2" data-ocupado={subiendo}>{subiendo ? <Girando texto="Subiendo foto…" /> : <><ImagePlus size={18} aria-hidden="true" />Cambiar foto</>}<input className="solo-lector" type="file" accept="image/*" disabled={subiendo} onChange={(event) => { const foto = event.target.files?.[0]; if (foto) alSubirFoto(foto); event.target.value = '' }} /></label>
              <p className="campo-nota">Queda mejor una foto vertical, con la cara hacia el centro.</p>
              <details className="desplegar"><summary>O pegar el enlace de una foto</summary><input className="entrada" aria-label="Enlace de la foto de portada" inputMode="url" value={valores.heroImage ?? ''} onChange={(event) => poner('heroImage', event.target.value)} /></details>
            </div>
          </div></div>
          : <label className="campo" key={clave}><span>{NOMBRES[clave]}</span>
            {LARGOS.includes(clave)
              ? <textarea rows={clave === 'storyText' || clave === 'guaranteeTerms' ? 6 : 3} value={valores[clave] ?? ''} onChange={(event) => poner(clave, event.target.value)} />
              : <input type="text" inputMode={clave === 'whatsapp' ? 'tel' : undefined} placeholder={clave === 'notificationEmail' ? 'correo@ejemplo.com, otro@ejemplo.com' : undefined} value={valores[clave] ?? ''} onChange={(event) => poner(clave, event.target.value)} />}
            {AYUDAS[clave] && <em>{AYUDAS[clave]}{clave === 'whatsapp' && valores.whatsapp ? `. Ahora mismo: ${telefono(valores.whatsapp)}` : ''}{clave === 'schedule' && can('citas') && valores.schedule ? <b className="entendido">{horarioEntendido(valores.schedule)}</b> : null}</em>}
          </label>)}
      </section>
    </div>
    <div className="guardar-barra" data-visible={sucio} inert={!sucio}><span role="status">{sucio ? 'Tienes cambios sin guardar' : ''}</span><button type="button" className="btn btn-1" disabled={guardando || !sucio} onClick={alGuardar}>{guardando ? <Girando texto="Guardando…" /> : <><Save size={18} aria-hidden="true" />Guardar cambios</>}</button></div>
  </>
}
