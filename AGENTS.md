# Project Guide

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

## Conventions

- TypeScript y componentes funcionales de React.
- Los precios se guardan siempre como centavos enteros, tanto en base de datos como en el estado de la app.
- Todo el texto de cara al usuario va en español.
- Neon Postgres para registros consultables, Cloudflare R2 para las fotos subidas (GitHub solo como respaldo).
- Cada mutación administrativa del servidor está protegida con `requireAdmin()` / `verifySession()`.
- Genera una migración después de cada cambio de schema con `pnpm db:generate`.
- Conserva la dirección visual crema, dorado y serif elegante salvo que el dueño del producto pida un rediseño.
- Un `product` tiene un campo `kind`: `'servicio'` (se agenda, usa `durationMinutes`, ignora `stock`) o `'producto'` (se compra, usa `stock`, ignora `durationMinutes`).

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

## Inventario por lotes (FIFO) y Finanzas (igual que JB Tech Store)

- **Compras por lotes** (tabla `purchases`, creada por `ensureSchema()`): cada «Reponer» crea un lote con su costo y con qué dinero se pagó (`fund`: 'capital' o 'reinversion'). Al vender (pedido de la tienda, venta por fuera o reactivar un pedido) sale primero del lote más viejo con unidades (`takeStock`/`consumeFifoCost`). Cancelar o borrar un pedido devuelve las unidades a sus lotes (`returnStock`). Cada línea del pedido guarda `cost` (por unidad) y, si aplica, `reinvCost`/`reinvQty`.
- `products.cost` = costo del próximo lote que se vende (lo pone el sistema). `products.original_price` = precio de antes (tachado en la tienda). **La tienda pública nunca recibe `cost`.**
- Un producto nuevo empieza en 0 y al guardarlo se abre «Reponer». Las existencias viejas sin lote salen como "Sin costo registrado" (su costo cuenta como 0).
- **Venta por fuera** (`recordManualSale`): crea un pedido `VTA-…` (Entregado) con su factura, y el abono si ya pagaron.
- **Gastos** (tabla `expenses`): 'negocio' o 'personal'.
- **Finanzas** (en `AdminPanel.tsx`): cuentan pedidos y citas "Pagado" no cancelados (las citas no tienen costo). Mismas fórmulas que JB: Dinero del negocio = capital inicial − compras con dinero del negocio + (costo de lo vendido − recuperado de reinversión) − gastos del negocio; Dinero para reinvertir = % de la ganancia del negocio − compras con ese dinero + lo recuperado; Puedes retirar = el resto de la ganancia + ganancia propia de la reinversión − gastos personales. `capitalInicial` y `reinvestPercent` están en `content` (privados).
- El crédito "GADR Net" del pie usa el mismo estilo oficial que JB (letra recta, "Net" en #9FAD90, punto #B2603C).

## Bolsa, animaciones e íconos (septiembre 2026)

- **Bolsa como JB:** al agregar NO se abre la bolsa; sale un aviso con "Ver bolsa". La cantidad nunca baja de 1 con "−" (para quitar está la papelera) ni pasa de la existencia; se puede escribir a mano (`QtyInput`).
- **Movimiento (20 de diciembre de 2026, pedido por el dueño):** la portada entra al abrir la web, y las secciones, servicios y productos aparecen cada vez que entran a la pantalla, al bajar y al subir (`tienda/movimiento.ts` pone `data-asoma`; los estilos están al final de `tienda.css`). La idea es una sola: el producto sube desde la repisa dorada. Una pieza se esconde solo cuando ya salió del todo, con 90 px de margen, para que no parpadee en el borde. Con el ratón: la foto se acerca, la repisa se marca, el botón se llena y la portada acompaña. Con el dedo: el producto que va por el centro se realza solo (`data-centro`), lo que se toca se hunde y las fotos se corren un poco al bajar. Al agregar, la foto vuela hasta la bolsa. Si el equipo pide menos movimiento, todo queda quieto.
- **Íconos de la tienda** (`android-chrome-*`, `apple-touch-icon`): fondo crema #f0e4d4 completo con «Alma» centrado (Cormorant Garamond cursiva), sin la mancha recortada; los favicon llevan una «A». En el manifest y en `__root.tsx` llevan `?v=3` para que los teléfonos los actualicen (súbelo si los cambias).

## Opciones de un producto (diciembre de 2026, pedido por el dueño)

Un producto puede tener de 2 a 12 opciones en la misma tarjeta, cada una con su nombre, precio, unidades y foto opcional: el set completo o solo el jabón; 100 ml o 200 ml. Función `opciones`, desde el plan Profesional. Los servicios no llevan opciones.

- **Datos**: columnas `products.options` (jsonb) y `purchases.option_id` (0 = sin opciones), que crea sola `ensureSchema()`, y `orders.items[].optionId`. Con opciones, `products.price` y `products.cost` son los de la primera y `products.stock` la suma: no escribirlos por separado.
- **Código compartido**: `src/lib/opciones.ts`. La bolsa, los pedidos y las compras usan la clave del producto o de su opción (`claveDe`: «6» o «6-14»). En pedidos, facturas y WhatsApp el nombre queda «Producto: opción».
- **Unidades y lotes**: cada opción lleva su cuenta, sus compras y su costo. Vender el set no descuenta los sueltos. Las unidades se cambian con `changeStock`, que toca solo esa opción en la misma consulta. Al agregar opciones a un producto que ya existía, la primera se queda con sus unidades y sus compras; una opción con unidades compradas sin vender no se puede quitar.
- **Una sola foto principal por producto, como JB Tech Store**: las demás van en las opciones. La foto manda: tocar una miniatura, deslizar o usar la flecha escoge esa opción y cambian solos el nombre, el precio, las unidades y el botón. La opción sin foto usa la principal. Las fotos que un producto tuviera de antes no salen en la tienda y el panel las conserva hasta que se borren a propósito.
- **Tienda**: la tarjeta dice «Desde RD$…» y «Elegir»; si las opciones se distinguen por su foto (`opcionesConFoto`), se escoge tocándola ahí mismo y el botón pasa a «Agregar». **Panel**: «Agregar opciones con otro precio» en el producto; «Reponer» y «Registrar venta» preguntan cuál (`r.vendibles`).
- **Plan Básico**: se ve y se edita solo la primera opción. Las demás no se borran y vuelven al subir de plan.

## Varias fotos (solo en los servicios)

- `products.images` (jsonb, creada por `ensureSchema()`): fotos extra además de `image` (la principal). Hasta 11 en total. En el panel se suben varias a la vez, se elige la principal y se quitan; las que ya no se usan van a la papelera de imágenes.
- En la tienda, cada tarjeta de servicio tiene una galería que se desliza (scroll-snap, como JB) con contador "1/4"; al tocar la foto o el nombre se abre una ficha grande con la galería, la descripción y el botón de agregar/agendar.

## Planes (octubre 2026)

La web se vende en 3 planes con **el mismo código**; el plan lo decide una variable. Todo se pregunta en un solo archivo: `src/lib/plan.ts` (`PLANES`, `FUNCIONES`, `puede(plan, funcion)`). No hay `if plan === …` regados: para mover una función de plan, se cambia su línea en `FUNCIONES`.

**Variable `PLAN` en `wrangler.jsonc` (`vars`):**
- `"demo"` (así está hoy): web de muestra. El plan se escoge con `?plan=basico|profesional|completo` en cualquier dirección y se guarda 30 días en la cookie `gadr_plan`. Sin `?plan` ni cookie = completo. El servidor lee el plan (dirección o cookie) para que la página salga bien desde el principio. Arriba sale la barra de la demo de GADR (`src/components/GadrDemo.tsx` + `src/gadr-demo.css`, el mismo archivo en todas las webs de GADR): los 3 planes con su precio (tocar uno abre la web en ese plan) y «Planes», que abre los precios, lo que trae cada plan y una tabla para comparar, con «Probar» y «Lo quiero» (lleva a gadrnet.com con el plan escogido). Lee los precios de `public/gadr-planes.json`. Solo en demo. Los encabezados fijos usan `top: var(--gd-h, 0px)` para quedar debajo de la barra.
- `"basico"`, `"profesional"` o `"completo"`: web ya vendida a una clienta. El plan queda fijo (ni `?plan` ni la cookie lo cambian) y la barrita no sale.
- Sin `PLAN` (o con otro valor) = completo, así nada de lo que ya funcionaba se rompe.
- El servidor lo lee en `src/lib/plan-server.ts` (`currentPlan()`, `requirePlan()`).

**Qué lleva cada plan (RD$500 / RD$750 / RD$1,000 al mes; entrada = el doble: RD$1,000 / RD$1,500 / RD$2,000):**
- **Básico:** catálogo de productos y servicios con fotos, precios, categorías y buscador; botón «Pedir por WhatsApp» en cada producto y «Agendar por WhatsApp» en cada servicio; compartir. Panel: Inicio, Catálogo (productos, servicios, fotos) y Textos de la web. Sin bolsa, sin citas en la web, sin pedidos guardados, sin existencias, sin números.
- **Profesional:** todo lo del Básico + bolsa y pedidos en la web (`carrito`), citas en la web (`citas`), pedidos y citas en el panel con su estado (`pedidos`), existencia de cada producto (`existencia`), métodos de pago (`metodosPago`), Cobros: facturas en PDF y abonos (`cobros`) y Clientes (`clientes`). **Sin lotes:** las unidades se ponen directo al crear/editar el producto y al vender siguen bajando solas (sale del costo actual del producto, como las existencias viejas sin compra).
- **Completo:** todo + «Mis citas y pedidos» (`historial`), «Enviar a una amiga» (`enviarAmiga`), retoque gratis y días para cambio (`retoque`), inventario por lotes «Reponer»/Compras (`lotes`), venta por fuera (`ventaFuera`), gastos (`gastos`), Finanzas (`finanzas`), app «Alma Admin» con notificaciones (`app`), avisos por correo (`correo`) y papelera (`papelera`).

**Qué pasa con lo que el plan no incluye:**
- Tienda pública: no sale (sin botones muertos). Ej.: en Básico, en vez de «Agregar» sale «Pedir por WhatsApp».
- Panel, web de cliente: no sale (pestañas, botones, textos del editor).
- Panel, demo: sale con candado y «Disponible en el plan Profesional/Completo» (`LockedCard`, `LockedPill`).
- Servidor: cada función rechaza con «Esta función no está incluida en tu plan» (`requirePlan('funcion')` en `store.ts`). `getAdminData` no manda los datos de lo que el plan no trae. Las notificaciones y el correo simplemente no se envían.
- **Cambiar de plan nunca borra datos.** Al bajar de plan lo que sobra se esconde; al subir vuelve a salir tal cual. Detalles: en Básico los productos nuevos quedan con 0 unidades (al subir a Profesional hay que poner sus unidades); sin papelera, «Borrar» manda el elemento a la papelera oculta (se limpia solo a los 30 días, como siempre); en Completo después de haber estado en Profesional, las unidades que se pusieron a mano salen como «Sin costo registrado» hasta que se registre una compra.

**Para los demás:** `public/gadr-planes.json` lo leen gadrnet.com y la barra de la demo (con `public/_headers` para permitir leerlo desde otro sitio). Las listas `incluye` van completas (cada plan repite lo del anterior con la misma frase); así se calcula solo «Todo lo del plan X, y además» y la tabla para comparar. Si cambia lo que lleva un plan, hay que cambiar también ese archivo y `FUNCIONES` en `plan.ts`.

**Cómo probar:** abrir `/?plan=basico`, `/?plan=profesional` y `/?plan=completo` (y `/admin` en cada uno) en tamaño de teléfono. En completo todo debe funcionar igual que antes.

## Plan Completo: funciones que vienen de JB Tech Store (con otro nombre y otro diseño)

- **«Mis citas y pedidos»** (`historial`): cada cita y cada pedido nuevo guarda una clave secreta (`appointments.access_token`, `orders.access_token`; se crean siempre, también en otros planes). El teléfono de la clienta guarda número + clave (`localStorage` `tienda-mis-citas-pedidos`) y sus datos para la próxima vez (`tienda-clienta`). El botón sale arriba (ícono de calendario con corazón) y en el menú cuando ya hay algo guardado; el cajón tiene pestañas Citas / Pedidos. Cada cita sale con su fecha en un cuadrito, sus pasos (Solicitada → Confirmada → Realizada) y el retoque. Mientras la cita esté «Pendiente» la clienta puede **cambiar la fecha** (`moveMyAppointment`: actualiza la cita y el concepto de su factura, deja nota y avisa a la app) y, si no tiene abonos, **cancelarla** (`cancelMyAppointment`). Un pedido «Pendiente» sin abonos se puede **cambiar** (se cancela y lo que tenía vuelve a la bolsa) o **cancelar** (`cancelMyOrder`: devuelve las unidades y anula la factura sin abonos). Lectura: `getMyHistory`. A la clienta nunca se le manda el costo.
- **«Enviar a una amiga»** (`enviarAmiga`): en cada servicio, producto y ficha. Comparte `/catalogo/<id>` (`src/routes/catalogo.$id.tsx`), que abre la tienda con esa ficha y trae las etiquetas `og:` con su foto, su nombre y su precio. El tamaño de la portada (`og:image:width/height`) está en `index.tsx`, no en `__root.tsx`.
- **Retoque y cambios** (`retoque`): `products.guarantee_days` (0 = no tiene). En un servicio son días de **retoque gratis** después de la cita (botones: Sin retoque, 7, 15, 21, 30 días); en un producto, días para **cambio** después de recibirlo (Sin cambio, 3, 7, 15, 30). Se copia a la cita (`appointments.guarantee_days`) y a la línea del pedido (`items[].guaranteeDays`). Sale en la tienda, en «Mis citas y pedidos», en las tarjetas del panel y en la factura («Retoque gratis hasta el 5 de noviembre»), con las condiciones de Textos de la web → «Retoque y cambios» (`guaranteeTerms`).

## Precio a consultar (noviembre 2026)

- Un producto o servicio con precio 0 sale como **«Precio a consultar»** (antes salía «RD$0.00»). En la tienda, en vez de «Agregar» tiene **«Preguntar»**, que abre WhatsApp con «¿Cuál es el precio de …?». No se puede pedir por la web: `addToCart` lo manda a WhatsApp y el servidor rechaza el pedido («… no tiene precio todavía»). Un servicio sin precio se puede agendar igual.
- Al abrir la bolsa se quita el aviso «Agregado a tu bolsa» para que no tape el botón de continuar.

## Alma Esencial (noviembre 2026): la web ya no es de Ela

Era la web de una clienta («Ela Esencia»). El dueño (GADR Net) la vende ahora como demo con otra marca: **Alma Esencial**, lema «Belleza que nace de ti.». No volver a poner nada de la clienta: ni su nombre, ni su número, ni sus redes, ni su ciudad, ni sus fotos o logo.
- **La marca sale de un solo lugar:** `src/lib/brand.ts` (`BRAND`: nombre, lema, descripción y dirección de la web). Lo usan las etiquetas para compartir, el panel, las facturas, los correos y las pantallas de error. En la tienda, el logo sale del texto «Nombre de la marca» del panel (`content.brandName`): la primera palabra en cursiva (Mrs Saint Delafield) y el resto en versalitas debajo (`splitBrand`). Al vender la web: cambia `brand.ts`, los dos manifest de `public/`, los íconos y los textos del panel.
- **Íconos y portada** (`og-cover.jpg`, que también sale en el catálogo de gadrnet.com): se dibujaron con Playwright con las letras de la web (Cormorant Garamond, Mrs Saint Delafield y DM Mono). La portada lleva la foto del facial en un arco.
- **Artículos de ejemplo:** 4 servicios (cejas, pestañas por grupito, lifting de pestañas, limpieza facial) y 7 productos (3 jabones, exfoliante de café, mantequilla de karité, aceite de almendras, bálsamo labial). Fotos de **Pexels** (gratis, también para vender) en `public/catalogo/`; como no empiezan con `/fotos/`, la papelera de imágenes nunca las borra. Fotos (número de Pexels): portada 3985329, cejas 5177994, pestañas 8554941, lifting 5128220, facial 5069494, jabón de avena 6683036, de rosa mosqueta 6958981, de coco 6690197, exfoliante 6621308, mantequilla 7795687, aceite 7797734, bálsamo 374769.
- Las fotos que había subido la clienta se mandaron a la papelera de imágenes (se borran solas de R2 a los 30 días).
- **Contacto de la demo:** WhatsApp del dueño (+1 849 720 6071), Instagram @gadr_net, Santo Domingo. En una web nueva (`defaultContent`) el contacto empieza vacío: lo pone cada dueña.
- **Dirección:** el Worker se llama `almaesencial` → https://almaesencial.gadrnet.workers.dev (el dueño le cambió el nombre en Cloudflare; la dirección vieja `elaesencia.gadrnet.workers.dev` ya no abre). `BRAND.site` y `name` en `wrangler.jsonc` ya tienen el nombre nuevo (Cloudflare publica igual con el nombre del Worker conectado).
- **Falta:** el dominio propio (al tenerlo, cambiar `BRAND.site`), el bucket R2 (`ela-esencia-fotos`; no se ve en la web: las fotos salen por `/fotos/<nombre>`) y el nombre del repo (`Ela-esencia`). Si se quiere, un repo nuevo con el historial limpio (como RD Tour).
- Base de datos: Neon «Ela esencia» `proud-haze-45972229`. Antes del cambio se guardó la rama `respaldo-antes-de-alma-esencial`.

## Rediseño de la tienda y del panel (diciembre 2026, rama local `rediseno/alma-esencial`)

Segunda mejora el 19 de diciembre de 2026 con las guías de JB Tech Store (sin commit). Solo cambió la interfaz: `src/lib/`, `db/`, `wrangler.jsonc` y `package.json` están igual que en `main`. **Sin publicar** hasta que el dueño lo autorice.

- **Idea (mejorada el 19 de diciembre de 2026):** la marca se reconoce por la firma manuscrita, la repisa dorada y la carta de servicios. El arco queda en un solo sitio, la foto de la marca: portada de la tienda, su vista previa en Textos y la entrada del panel. Todo lo demás es recto; no repartirlo otra vez por días, tarjetas, botones o íconos, porque repetido parecía una plantilla y se confundía con Ritual Cobre.
- **Portada:** fondo caoba, dice qué se hace y dónde, desde cuánto, el horario y la ubicación, con «Ver servicios y agendar» y «Preguntar» (WhatsApp). El precio sale del servicio visible más barato; el horario y la ubicación, de Textos.
- **Servicios como carta de salón:** foto, nombre, duración, puntitos y precio, en un renglón cada uno. **Productos** sobre la repisa.
- **Filtros** (`tienda/Filtros.tsx`, estado `Filtros` en `tienda/util.ts`): categoría, búsqueda, tramo de precio, disponibles, rebajados y orden. Cada uno dice cuántos hay, los puestos se quitan con un toque y quedan en la dirección (`?categoria=…&precio=…`), así se puede recargar o compartir.
- **Cita** (`tienda/Calendario.tsx`): un solo calendario y una lista de horas. Los días y las horas salen del texto «Horario» del panel (`leerHorario`); si no se entiende, se ofrece de 8 a 7 todos los días. En Textos, debajo del campo, se lee lo que el calendario entendió. No esconde las horas ya ocupadas: eso cambia el funcionamiento y está propuesto aparte.
- **Formularios** (`tienda/Campos.tsx`): el error sale escrito debajo de cada dato y el cursor va al primero que falta.
- **Panel:** en «Registrar venta» y «Registrar compra» el producto se escoge con su foto, precio y existencias (`ElegirProducto` en `panel/Formularios.tsx`). `BotonTitulo` pone nombre corto en el teléfono. Un pago «Pendiente» se lee «Sin pagar» (`nombrePago`; lo guardado no cambia). «Nueva cita» propone la primera hora libre del próximo día abierto. El dinero va sin «.00» cuando no hay centavos.
- **Textos:** los de la prueba local (`demo/datos-ficticios.mjs`) informan y no llevan frases de ambiente. Los de fábrica de `store.ts` no se tocaron: al publicar, se cambian en el panel.
- **Colores** (variables de `base.css`): marfil `#f6efe2` (fondo), caoba también de fondo en la portada y en la entrada del panel, nata `#fffcf6` (hojas y campos), arena `#ece1cf` (rellenos), rubor `#f1ddcd` (servicios, selección), cacao `#2b241c` (texto, barra del panel), caoba `#85532f` (botón principal, enlaces), dorado `#c9a26a` (filos y contadores, nunca texto sobre claro), y estados: bien `#35623f`, espera `#7d500b`, en curso `#3a596c`, peligro `#a1331f`, oferta `#93394a`, WhatsApp `#1b7a47`. Los textos pasan el contraste AA.
- **Letras** (en `public/fonts`, licencia OFL): Cormorant Garamond en títulos y cifras grandes, Jost en todo lo demás, Mrs Saint Delafield solo en la marca. Ya no se usa DM Mono ni etiquetas en mayúsculas.
- **Fotos:** las del catálogo tienen copias en `public/catalogo/w480` y `w900` (webp) y `Foto` escoge la del tamaño justo. Si una foto no carga sale `public/sin-foto.svg`.
- **Tienda:** en el teléfono hay una barra abajo (Servicios, Productos, WhatsApp, Mis citas, Bolsa), buscador de todo, filtros y orden, y la ficha con fotos que se amplían.
- **Panel:** buscador de todo (Ctrl K o `/`), botón «Crear», agenda por días, listas en filas con orden y páginas (en el teléfono se vuelven fichas), gráfico de lo cobrado, interruptor para mostrar u ocultar un artículo, confirmaciones propias y lo delicado en rojo dentro del menú de tres puntos. Las filas se acomodan al ancho de su hoja (container queries), no al de la pantalla.
- **Los textos de la web** guardan solo lo que cambió y avisan si sales sin guardar.

**Prueba local** (base de datos, fotos y WhatsApp simulados; no toca nada real): doble clic en `demo/abrir-prueba.cmd` o `node demo/iniciar.mjs`. Tienda en http://ela.localhost:5101 y panel en http://ela.localhost:5101/admin. La clave ficticia del panel sale en esa misma ventana (se crea sola en `demo/wrangler.jsonc`, que no va al repositorio). `--reiniciar` deja los datos como al principio. Con la prueba encendida: `node demo/pruebas/tienda.mjs 390 844`, `node demo/pruebas/panel.mjs 390 844` (hacen todo el recorrido y guardan datos de prueba) y `node demo/pruebas/medidas.mjs` (desbordes, botones chicos, fotos y accesibilidad en 8 anchos).
