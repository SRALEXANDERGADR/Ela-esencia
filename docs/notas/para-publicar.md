# Qué pasaría a producción: Alma Esencial (repositorio Ela-esencia)

Lista preparada el 24 de diciembre de 2026 comparando la web publicada con la de prueba. **Nada de esto está publicado ni autorizado.** Cada paso necesita el permiso del dueño.

Los productos, los textos del panel, las fotos subidas y el contacto viven en la base de datos: unir la rama con `main` **no** los cambia. Los datos de `demo/` nunca pasan a producción.

## 1. Pasa solo al publicar el código
- El diseño nuevo de la tienda y del panel, con sus letras e íconos.
- Buscador, filtros, fichas y preguntas frecuentes. Las preguntas son fijas en el código (`src/components/tienda/Pie.tsx`): 24 horas para cambiar la cita, 7 días para devoluciones y pago coordinado por WhatsApp.
- Las mismas fotos del catálogo, en versión más liviana.
- **Cambia la base de datos sola**, al abrir la tienda: agrega `products.options` y `purchases.option_id`. No borra nada, pero antes va un respaldo de Neon.

## 2. Se queda como está publicado
- Los 4 servicios: cejas RD$500, pestañas por grupito RD$900, lifting RD$1,500 y limpieza facial RD$1,800.
- Los 7 productos: karité RD$550, rosa mosqueta RD$275, avena y miel RD$250, coco y oliva RD$250, exfoliante de café RD$450 (antes RD$500), aceite de almendras RD$600 y bálsamo labial RD$200.
- WhatsApp, Instagram, ubicación, formas de pago, políticas y términos.

## 3. Propuestas: se cargan a mano desde el panel, si el dueño las aprueba
| Texto | Publicado | Propuesto |
|---|---|---|
| Título de portada | Belleza que nace de ti. | Cejas, pestañas y faciales en Santo Domingo |
| Texto de portada | Cejas, pestañas y faciales hechos con calma… | Escoge el día y la hora en la web y te confirmamos por WhatsApp… |
| Botón de portada | Ver servicios y productos | Ver servicios y agendar |
| Menú y sección | Por qué elegirnos | Cómo trabajamos |
| Tres ventajas | Hecho a mano · Atención con calma · Belleza natural | Solo con cita · Retoque incluido · Hecho a mano |
| Servicios | Servicios de belleza | Servicios y precios |
| Productos | Hecho a mano | Productos hechos a mano |
| Historia | Belleza que nace de ti. | Sobre Alma Esencial |
| Pie | Belleza, cuidado y bienestar en Santo Domingo… | Cejas, pestañas, faciales y productos para la piel en Santo Domingo. |
| Horario | Lunes a sábado · con cita previa | Lunes a sábado, de 9:00 a. m. a 6:00 p. m., con cita previa |

Los textos completos están en `demo/datos-ficticios.mjs`, objeto `textos`.

**Opciones por producto:** el aceite de almendras en tres tamaños (30, 100 y 200 ml). El precio publicado es RD$600; los otros dos son inventados.

## 4. No debe pasar
- Lo inventado: Set «Domingo en casa», Jabón de carbón activado, Vela de masaje, Laminado de cejas y Jabón de lavanda; clientas, citas, facturas y abonos.
- El contacto ficticio (WhatsApp 18095550100 y `@almaesencial.prueba`).
- Las dos fotos subidas a mano en el aceite de almendras de la prueba.
- Nada de la antigua clienta «Ela Esencia».

## 5. Falta que decida el dueño
- El visto bueno a las opciones por producto y a los textos.
- Si el horario de 9 a 6 es el verdadero.
- **Antes de publicar conviene corregir** que dos clientas puedan pedir la misma hora: la web propuesta dice «Cada hora es para una sola clienta» y hoy eso no se controla.
- Probarla en un teléfono real.
