# Prompt para Claude Code — Market Express

> Copia y pega todo el contenido de este archivo como primer mensaje a Claude Code dentro de la carpeta vacía donde quieres crear el proyecto.

---

Quiero que construyas desde cero **Market Express**, un sistema de gestión web para una tienda de barrio (inventario, ventas, facturas y reportes), con autenticación de usuarios, listo para desplegar en internet.

## 1. Stack tecnológico (estable, producción)

- **Framework full-stack:** Next.js 14+ (App Router) con TypeScript.
- **Base de datos:** PostgreSQL.
- **ORM:** Prisma.
- **Autenticación:** Auth.js (NextAuth) con estrategia de credenciales (email/usuario + contraseña, hash con bcrypt) y sesiones JWT. Debe soportar dos roles: `ADMIN` y `EMPLEADO`.
- **Estilos/UI:** Tailwind CSS + componentes shadcn/ui.
- **Almacenamiento de imágenes** (fotos de facturas y fotos de productos): Vercel Blob o Supabase Storage.
- **OCR de facturas:** integración con Tesseract.js (o, si está disponible una API key, Google Cloud Vision / AWS Textract como alternativa configurable) para extraer texto de la foto de la factura.
- **Códigos QR:** librería `qrcode` para generar QR por producto y `html5-qrcode` (o `@zxing/browser`) para escanear con la cámara del celular/tablet.
- **Gráficos de reportes:** Recharts.
- **Validación:** Zod + react-hook-form.
- **Despliegue objetivo:** Vercel (frontend + API routes) + base de datos Postgres administrada en Neon o Supabase. Incluye instrucciones de variables de entorno y despliegue en el README.

Usa siempre paquetes estables (versiones LTS/estables, evita librerías experimentales).

## 2. Autenticación y roles

- Registro inicial de un usuario `ADMIN` (seed o primer usuario registrado se convierte en admin).
- Login con email/usuario y contraseña.
- El `ADMIN` puede crear cuentas de `EMPLEADO`.
- El `EMPLEADO` solo accede a: registrar ventas, ver inventario, subir fotos de facturas.
- El `ADMIN` accede a todo: inventario completo, reportes, gestión de usuarios, configuración.
- Rutas protegidas por middleware según rol. Redirigir a `/login` si no hay sesión.

## 3. Módulo de Inventario

- CRUD de productos: nombre, categoría, precio de compra, precio de venta, stock actual, stock mínimo (alerta), unidad de medida, código QR/código de barras, foto opcional.
- **Registro de productos de dos formas:**
  1. **Manual:** formulario con todos los campos.
  2. **Con QR:** generar automáticamente un código QR único al crear el producto (para imprimir y pegar en el estante), y permitir **escanear** ese QR con la cámara para buscar/actualizar el producto rápidamente (por ejemplo al hacer una venta o un ajuste de stock).
- Alertas visuales cuando el stock esté por debajo del mínimo.
- Historial de movimientos de stock (entradas, salidas, ajustes) por producto.

## 4. Módulo de Facturas (compras a proveedores)

- Subir una **foto de la factura** (desde celular o archivo).
- Procesar la imagen con OCR para extraer: proveedor, fecha, productos, cantidades y montos (el usuario podrá corregir manualmente el resultado del OCR antes de confirmar, ya que el OCR no es 100% preciso).
- Al confirmar la factura, el sistema debe **sumar automáticamente el stock** de los productos comprados (si el producto no existe, permitir crearlo desde ahí) y registrar el gasto.
- Guardar la imagen original de la factura asociada al registro para consulta posterior.

## 5. Módulo de Ventas (punto de venta simple)

- Pantalla de venta rápida: buscar producto por nombre o escanear su QR, agregar al carrito, ajustar cantidad, calcular total automáticamente.
- Al confirmar la venta, el sistema debe **restar automáticamente el stock** de cada producto vendido.
- Registrar cada venta con fecha, hora, usuario que la realizó, productos, cantidades, subtotales y total.
- Permitir anular/cancelar una venta (revierte el stock).

## 6. Módulo de Reportes

- Reporte **diario, semanal y mensual** de:
  - Total de ventas (monto y número de transacciones).
  - Productos más vendidos.
  - Ganancia bruta (precio venta - precio compra) por período.
  - Gastos registrados vía facturas.
  - Movimiento de inventario (entradas por facturas vs. salidas por ventas) — el balance de "sumas y restas de productos con la factura".
- Visualización con gráficos (barras/líneas) y tablas exportables (CSV como mínimo).
- Filtro por rango de fechas personalizado además de los presets diario/semanal/mensual.

## 7. Modelo de datos (Prisma) — referencia mínima

Diseña el schema de Prisma incluyendo al menos estas entidades y sus relaciones: `User` (con rol), `Product`, `Category`, `Sale`, `SaleItem`, `Invoice` (factura), `InvoiceItem`, `StockMovement` (tipo: venta, factura, ajuste manual), `Session`/`Account` si Auth.js los requiere según el adapter elegido.

## 8. Requisitos no funcionales

- **Responsive / mobile-first:** la tienda probablemente use un celular o tablet en el mostrador, así que el POS y el escaneo QR deben funcionar bien en pantallas pequeñas.
- Manejo de errores y estados de carga en toda la UI.
- Variables de entorno para: `DATABASE_URL`, secretos de Auth.js, credenciales de almacenamiento de imágenes, y (si aplica) API key del servicio OCR.
- Migraciones de Prisma versionadas.
- Seed inicial con un usuario admin de prueba y algunos productos de ejemplo.
- README con instrucciones claras de instalación local y despliegue en Vercel + Neon/Supabase.

## 9. Estructura de trabajo sugerida

1. Inicializar el proyecto Next.js + TypeScript + Tailwind.
2. Configurar Prisma + PostgreSQL y definir el schema completo.
3. Implementar autenticación con Auth.js y roles.
4. Construir el módulo de Inventario (CRUD + QR).
5. Construir el módulo de Facturas (subida de foto + OCR + ajuste de stock).
6. Construir el módulo de Ventas (POS + ajuste de stock).
7. Construir el módulo de Reportes (agregaciones + gráficos).
8. Pulir UI responsive y manejo de errores.
9. Preparar seed, README y guía de despliegue.

Empieza por el punto 1 y ve avanzando paso a paso, mostrándome el progreso y preguntando si algo no está claro antes de asumir decisiones importantes de arquitectura.
