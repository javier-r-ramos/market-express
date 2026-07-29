import { requireUser } from "@/lib/session";
import { UploadInvoiceForm } from "./upload-invoice-form";

export default async function NuevaFacturaPage() {
  await requireUser();

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Nueva factura</h1>
      <p className="text-muted-foreground">
        Sube o toma una foto de la factura. Extraeremos el texto automáticamente
        para que solo tengas que revisarlo y corregirlo.
      </p>
      <UploadInvoiceForm />
    </div>
  );
}
