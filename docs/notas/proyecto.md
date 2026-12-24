# Cómo está hecha Alma Esencial

Arquitectura, archivos, decisiones y funciones generales. Lee esto antes de tocar el servidor, la base de datos, pedidos, citas, facturas, fotos o la app del panel.

## Architecture

Alma Esencial (antes la web de una clienta llamada «Ela Esencia») es una aplicación TanStack Start desplegada en Cloudflare Workers, para un negocio de belleza que vende dos cosas distintas bajo un mismo catálogo: **servicios** agendables (diseño de cejas, pestañas) y **productos** artesanales comprables (jabones, mantequillas). Los datos públicos de la tienda y las operaciones de administración usan server functions de TanStack. Los registros estructurados persisten en Postgres en Neon (vía el driver `neon-http` de Drizzle), las imágenes nuevas se guardan en Cloudflare R2 (bucket `ela-esencia-fotos`, binding `FOTOS`) y se sirven desde `/fotos/<nombre>` (`src/lib/fotos.ts`, `src/routes/fotos/$.ts`; si no hubiera R2, vuelve sola a GitHub), la autenticación de admin es una única contraseña compartida (`ADMIN_PASSWORD`) con cookie de sesión firmada, y los nuevos pedidos/citas disparan opcionalmente un correo de aviso vía Resend.

## Key Directories

- `src/routes/`: rutas basadas en archivos para la tienda, políticas, panel admin y la ruta de servidor `/api/upload`.
- `src/components/Storefront.tsx`: tienda pública (estado y acciones); sus piezas están en `src/components/tienda/` (portada, tarjetas, ficha, galería, bolsa, reserva, historial, pie).
- `src/components/AdminPanel.tsx`: panel administrativo (datos, acciones y navegación); cada pantalla está en `src/components/panel/` y las cuentas en `panel/comun.ts`.
- `src/components/ui.tsx`: piezas comunes (marca, fotos, capas, avisos, confirmaciones, cantidad, íconos propios). `src/components/atras.ts`: el botón de atrás cierra primero la ventana abierta.
- `src/styles/`: `base.css` (colores, letras, botones, campos), `tienda.css` y `panel.css`; cada ruta enlaza solo la suya.
- `demo/`: prueba local con datos ficticios (ver «Rediseño» al final). No se publica.
- `src/lib/store.ts`: server functions, contenido semilla y operaciones de base de datos.
- `src/lib/auth.ts`: verificación de `ADMIN_PASSWORD` y helpers de la cookie de sesión firmada.
- `src/lib/github.ts`: sube imágenes a GitHub vía la API de Contents.
- `src/lib/email.ts`: envía el correo de aviso de "nuevo pedido" y "nueva cita" vía Resend.
- `src/lib/invoice.ts`: genera facturas y recibos en PDF (folio, badge de estado, descarga, compartir por WhatsApp) — inspirado en el sistema de facturación de Alexander Perfiles.
- `db/`: schema de Drizzle Postgres y cliente de Neon.
- `db/migrations/`: `0000_init.sql` es la migración inicial; genera nuevas con `pnpm db:generate` tras cambiar `db/schema.ts`, aplica con `pnpm db:migrate` (necesita `DATABASE_URL` en el entorno).
- `wrangler.jsonc`: configuración del Worker de Cloudflare. No requiere bindings — la base de datos y el almacenamiento de imágenes se alcanzan por HTTP usando secretos (`DATABASE_URL`, `GITHUB_TOKEN`, `GITHUB_REPO`, `RESEND_API_KEY`).

## Non-obvious Decisions

- El checkout de productos crea un pedido interno en vez de procesar pagos con tarjeta; el pago y la entrega se coordinan después por WhatsApp. Lo mismo aplica a las citas: se agenda internamente y se confirma horario por WhatsApp.
- Cada pedido y cada cita generan automáticamente una **factura** (`invoices`) con folio propio en el momento de crearse — no hace falta un paso manual del admin para facturar.
- Los **abonos** (`payments`) son parciales: cada uno genera su propio folio de recibo y actualiza `invoices.paid`/`invoices.status` (`Pendiente` → `Abonado` → `Pagada`). El histórico de recibos de una factura nunca se recalcula retroactivamente.
- Los productos y el contenido editable por defecto se insertan de forma perezosa en el primer acceso a los datos (`ensureSeeded`), para que un despliegue nuevo sea usable de inmediato.
- El login de admin es una única contraseña compartida guardada como secreto `ADMIN_PASSWORD` del Worker, verificada en el servidor, respaldada por una cookie de sesión firmada con HMAC (secreto `SESSION_SECRET`). No hay sistema de cuentas por usuario.
- Las imágenes subidas se limitan a tipos MIME de imagen y 8 MB, y se confirman directamente en el repo de GitHub de la app (`GITHUB_UPLOAD_PATH`, por defecto `public/uploads`) en vez de un object store — no hay bucket que aprovisionar.
- Los clientes se pueden crear automáticamente al hacer checkout o agendar una cita (buscando primero por correo y luego por teléfono), o añadirse/editarse manualmente desde el panel admin.
- El correo de aviso de pedido/cita solo se envía si `RESEND_API_KEY` está definido Y hay una dirección de destino guardada en el editor de contenido (`notificationEmail`). La falta de configuración nunca bloquea la creación del pedido o la cita.

## Reglas añadidas (septiembre 2026)

- **Inventario:** cancelar un pedido (o mandarlo a la papelera) devuelve sus unidades; reactivarlo las vuelve a sacar (revisa antes que alcancen). Un pedido restaurado de la papelera vuelve como "Cancelado".
- **Pago y factura sincronizados:** marcar un pedido/cita como "Pagado" registra solo el abono por el saldo que faltaba; cuando los abonos saldan una factura, su pedido/cita pasa a "Pagado". No se aceptan abonos mayores que el saldo ni en facturas anuladas.
- **Validación en el servidor:** cantidades enteras de 1 a 99, solo productos activos, citas desde hoy (hora de RD, UTC-4), textos recortados.
- **La tienda pública no recibe `notificationEmail`** (ver `PRIVATE_CONTENT_KEYS` en `store.ts`).
- El número de WhatsApp se limpia (solo dígitos) antes de armar el enlace `wa.me`, así funciona aunque se escriba "+1 (829) 000-0000".
- El módulo de facturas PDF (`src/lib/invoice.ts`, jsPDF + html2canvas) se carga solo al descargar o compartir, para que el panel abra más rápido.
- La bolsa se guarda en el navegador (`localStorage`, clave `tienda-bolsa`).

## App «Alma Admin» y notificaciones (igual que JB Tech Store)

- **Tienda y panel son 2 apps separadas.** La tienda (`public/site.webmanifest`, id y `start_url` = `/`) siempre abre en el inicio. Está en inicio, políticas, términos y en `/admin` mientras no se haya entrado. «Alma Admin» (`public/admin.webmanifest`, `scope: /admin`) solo se ofrece con la sesión abierta, y se quita al salir del panel. Así una clienta que instale desde el menú de Chrome (⋮ → Instalar / Agregar a la pantalla principal) nunca se lleva el panel.
- Efecto aceptado: desde la app Alma Admin, "Ver la tienda" abre la tienda con la barra de dirección arriba (es otra app).
- Cada cita o pedido nuevo de la tienda manda una notificación push a los aparatos activados (Admin → Ajustes → App y avisos). Al tocarla abre `/admin?tab=citas` o `/admin?tab=pedidos`.
- `src/lib/push.ts`: Web Push hecho a mano con WebCrypto (copiado de JB Tech Store). `public/admin-sw.js`: service worker con alcance `/admin`.
- Tabla `push_subscriptions`: se crea sola con `ensureSchema()` en `store.ts`. Las claves VAPID se crean solas y se guardan en `content` (key `vapidKeys`); nunca van al navegador ni al editor de textos.
- Íconos de la app: `public/admin-192.png`, `admin-512.png` y `badge-96.png` (el ícono chiquito de la notificación).
- Menú del panel agrupado: Día a día (Inicio, Citas, Pedidos, Cobros), Tu tienda (Catálogo, Clientes, Textos de la web), Ajustes (App y avisos, Papelera). En el teléfono, Inicio tiene el menú en cuadritos.

## Tarjetas, papelera de facturas y revisión (septiembre 2026)

- Pedidos, citas y cobros se ven en **tarjetas** con todo a la vista y sus botones: WhatsApp, Ver, Factura, Borrar (y en cobros: Abonar, Descargar, Compartir, Anular). "Ver" abre el pedido/cita **junto con su factura** (abonar, descargar, compartir, recibos).
- **Facturas en papelera** (`invoices.deleted_at`, creada por `ensureSchema()`): 30 días para restaurar; al borrarse definitivamente se borran sus abonos. Mandar un pedido/cita a la papelera se lleva su factura si no tiene abonos; restaurarlo la trae de vuelta (el pedido/cita vuelve como Cancelado/Cancelada).
- Dinero siempre con `formatMoney` de `src/lib/money.ts` ("RD$1,250.00"); `Intl` con es-DO salía "DOP" en Android.
- El PDF de la factura detalla los artículos del pedido y toma WhatsApp/ubicación de "Textos de la web". Se guarda como JPG dentro del PDF (~100 KB).
- Los productos de ejemplo se ponen una sola vez (`content.productsSeeded`); borrar todos los productos ya no los hace volver.
- Correo y notificación de un pedido/cita nuevo se mandan al mismo tiempo (`Promise.allSettled`).

## Bolsa, animaciones e íconos (septiembre 2026)

- **Bolsa como JB:** al agregar NO se abre la bolsa; sale un aviso con "Ver bolsa". La cantidad nunca baja de 1 con "−" (para quitar está la papelera) ni pasa de la existencia; se puede escribir a mano (`QtyInput`).
- **Movimiento (20 de diciembre de 2026, pedido por el dueño):** la portada entra al abrir la web, y las secciones, servicios y productos aparecen cada vez que entran a la pantalla, al bajar y al subir (`tienda/movimiento.ts` pone `data-asoma`; los estilos están al final de `tienda.css`). La idea es una sola: el producto sube desde la repisa dorada. Una pieza se esconde solo cuando ya salió del todo, con 90 px de margen, para que no parpadee en el borde. Con el ratón: la foto se acerca, la repisa se marca, el botón se llena y la portada acompaña. Con el dedo: el producto que va por el centro se realza solo (`data-centro`), lo que se toca se hunde y las fotos se corren un poco al bajar. Al agregar, la foto vuela hasta la bolsa. Si el equipo pide menos movimiento, todo queda quieto.
- **Íconos de la tienda** (`android-chrome-*`, `apple-touch-icon`): fondo crema #f0e4d4 completo con «Alma» centrado (Cormorant Garamond cursiva), sin la mancha recortada; los favicon llevan una «A». En el manifest y en `__root.tsx` llevan `?v=3` para que los teléfonos los actualicen (súbelo si los cambias).

## Varias fotos (solo en los servicios)

- `products.images` (jsonb, creada por `ensureSchema()`): fotos extra además de `image` (la principal). Hasta 11 en total. En el panel se suben varias a la vez, se elige la principal y se quitan; las que ya no se usan van a la papelera de imágenes.
- En la tienda, cada tarjeta de servicio tiene una galería que se desliza (scroll-snap, como JB) con contador "1/4"; al tocar la foto o el nombre se abre una ficha grande con la galería, la descripción y el botón de agregar/agendar.

## Precio a consultar (noviembre 2026)

- Un producto o servicio con precio 0 sale como **«Precio a consultar»** (antes salía «RD$0.00»). En la tienda, en vez de «Agregar» tiene **«Preguntar»**, que abre WhatsApp con «¿Cuál es el precio de …?». No se puede pedir por la web: `addToCart` lo manda a WhatsApp y el servidor rechaza el pedido («… no tiene precio todavía»). Un servicio sin precio se puede agendar igual.
- Al abrir la bolsa se quita el aviso «Agregado a tu bolsa» para que no tape el botón de continuar.
