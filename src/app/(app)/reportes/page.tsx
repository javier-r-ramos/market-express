import { requireAdmin } from "@/lib/session";

export default async function ReportesPage() {
  await requireAdmin();

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Reportes</h1>
      <p className="mt-2 text-muted-foreground">
        Los reportes y gráficos se construirán más adelante.
      </p>
    </div>
  );
}
