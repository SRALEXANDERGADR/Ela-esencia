# Planes y funciones de cada plan

Lee esto antes de tocar qué lleva cada plan, la barra de la demo, «Mis citas y pedidos», compartir o el retoque.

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
