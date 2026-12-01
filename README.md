# Market Express

**[Live demo](https://market-express.vercel.app/)**

> **In English:** management system for neighborhood stores, with QR/barcode inventory, point of sale with store credit, supplier invoices read with OCR, a digital cash register, customers and reports. Built with Next.js, TypeScript, Prisma and PostgreSQL (Supabase). Full documentation below, in Spanish.

Sistema de gestión para tiendas de barrio: inventario con códigos QR/barras,
ventas (POS) con fiado, facturas de proveedor con OCR, caja registradora
digital, clientes y reportes.

## Stack

- **Next.js 14** (App Router) + TypeScript
- **PostgreSQL** (Supabase) vía **Prisma**
- **NextAuth v4** (Credentials + JWT) con roles `ADMIN` / `EMPLEADO`
- **Tailwind CSS v3** + **shadcn/ui** (Radix)
- **Supabase Storage** para fotos de productos y facturas
- **Tesseract.js** (o Google Vision, configurable) para OCR de facturas
- **qrcode** + **@zxing/browser** para generar y escanear códigos QR/barras
- **Recharts** para los gráficos de Reportes

## Requisitos

- Node.js 20+
- Un proyecto de [Supabase](https://supabase.com) (Postgres + Storage)

## Desarrollo local

1. Instala dependencias:

   ```bash
   npm install
   ```

2. Copia `.env.example` a `.env` y completa los valores (ver tabla de
   variables de entorno más abajo).

3. Aplica las migraciones a la base de datos:

   ```bash
   npm run db:deploy
   ```

4. (Opcional) Crea categorías y algunos productos de ejemplo:

   ```bash
   npm run db:seed
   ```

5. Levanta el servidor de desarrollo:

   ```bash
   npm run dev
   ```

6. Abre [http://localhost:3000](http://localhost:3000). Si no hay ningún
   usuario todavía, la app te redirige a `/setup` para crear el primer
   administrador; después de eso, el acceso es por `/login`.

## Variables de entorno

| Variable                         | Descripción                                                                                     |
| --------------------------------- | ------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`                    | Connection string de Supabase, pooler de transacciones (puerto `6543`, `pgbouncer=true`). Usada en runtime. |
| `DIRECT_URL`                      | Connection string directa de Supabase (puerto `5432`, sin pooler). Usada solo para migraciones.  |
| `NEXTAUTH_SECRET`                 | Secreto aleatorio para firmar los JWT. Genera uno con `openssl rand -base64 32`.                 |
| `NEXTAUTH_URL`                    | URL pública de la app (`http://localhost:3000` en local, la URL de Vercel en producción).        |
| `NEXT_PUBLIC_SUPABASE_URL`        | URL del proyecto de Supabase (`https://xxxx.supabase.co`).                                        |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`   | Anon/public key de Supabase.                                                                      |
| `SUPABASE_SERVICE_ROLE_KEY`       | Service role key de Supabase. **Solo se usa en servidor** (server actions), nunca se expone al cliente. |
| `SUPABASE_STORAGE_BUCKET`         | Nombre del bucket de Storage (por defecto `market-express`; se crea automáticamente si no existe). |
| `OCR_PROVIDER`                    | `tesseract` (por defecto, gratis, corre en el servidor) o `google-vision`.                        |
| `GOOGLE_VISION_CREDENTIALS_JSON`  | Solo si `OCR_PROVIDER=google-vision`: credenciales de la service account de Google Cloud (JSON en una línea). |

## Despliegue en Vercel

La base de datos de Supabase es la misma en desarrollo y producción (no hay
un paso de "promoción" de datos): una vez que Supabase está configurado y
migrado, Vercel solo necesita las mismas variables de entorno.

1. **Importa el repositorio en Vercel**
   - Ve a [vercel.com/new](https://vercel.com/new) e importa el repo de
     GitHub `market-express`.
   - Framework preset: Next.js (se detecta automáticamente).

2. **Configura las variables de entorno**
   - En la pantalla de configuración del proyecto (o luego en *Settings →
     Environment Variables*), agrega todas las variables de la tabla de
     arriba con los mismos valores que tienes en tu `.env` local.
   - Para `NEXTAUTH_URL`, usa la URL que Vercel te asigna (por ejemplo
     `https://market-express.vercel.app`). Si aún no la conoces, puedes
     desplegar una vez, copiar la URL generada, y actualizar la variable
     (Vercel vuelve a desplegar automáticamente al guardar cambios de env).
   - Por seguridad, genera un `NEXTAUTH_SECRET` distinto al de desarrollo
     (`openssl rand -base64 32`).

3. **Despliega**
   - Click en *Deploy*. Vercel ejecuta `prisma generate && next build`
     (definido en `package.json`) automáticamente.
   - Las migraciones de Prisma **no** se ejecutan como parte del build; se
     aplican manualmente contra Supabase con `npm run db:deploy` (normalmente
     ya están aplicadas si vienes de trabajar en local contra la misma base
     de datos, como es el caso de este proyecto).

4. **Primer acceso**
   - Entra a la URL desplegada. Si la base de datos ya tiene un usuario
     administrador (por ejemplo, el que creaste en local), inicia sesión
     directamente en `/login`. Si la base está vacía, `/setup` te deja crear
     el primer admin.

5. **Redeploys**
   - Cada `git push` a `main` dispara un nuevo deploy automático en Vercel.
   - Si cambias el esquema de Prisma, corre `npm run db:migrate` (local) o
     `npm run db:deploy` (contra producción) para aplicar la migración a
     Supabase antes o después del deploy — Prisma Client se regenera solo en
     el build de Vercel.

## Scripts

| Script             | Descripción                                             |
| ------------------ | -------------------------------------------------------- |
| `npm run dev`       | Servidor de desarrollo                                   |
| `npm run build`     | `prisma generate` + build de producción                  |
| `npm start`         | Sirve el build de producción                              |
| `npm run lint`      | ESLint                                                    |
| `npm run db:migrate`| Crea y aplica una migración en desarrollo                |
| `npm run db:deploy` | Aplica migraciones pendientes (usar en producción)        |
| `npm run db:seed`   | Crea categorías base y productos de ejemplo (idempotente) |
| `npm run db:studio` | Abre Prisma Studio                                        |
