import { DollarSign, TrendingUp, Receipt, ArrowLeftRight } from "lucide-react";
import { requireAdmin } from "@/lib/session";
import {
  resolveDateRange,
  getSalesSummary,
  getDailySales,
  getTopProducts,
  getGrossProfit,
  getExpenses,
  getStockMovementBalance,
  type ReportPreset,
} from "@/lib/reports";
import { DateRangePicker } from "./date-range-picker";
import { ReportCharts } from "./report-charts";
import { TopProductsTable } from "./top-products-table";
import { Card, CardContent } from "@/components/ui/card";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

function KpiCard({
  icon: Icon,
  color,
  label,
  value,
  hint,
}: {
  icon: React.ComponentType<{ className?: string }>;
  color: "primary" | "chart-2" | "warning" | "chart-4";
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
}) {
  const colorClasses: Record<typeof color, string> = {
    primary: "bg-primary/10 text-primary",
    "chart-2": "bg-[hsl(var(--chart-2))]/10 text-[hsl(var(--chart-2))]",
    warning: "bg-warning/15 text-warning",
    "chart-4": "bg-[hsl(var(--chart-4))]/10 text-[hsl(var(--chart-4))]",
  };

  return (
    <Card>
      <CardContent className="flex items-start gap-3 pt-6">
        <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", colorClasses[color])}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold tracking-tight">{value}</p>
          {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
        </div>
      </CardContent>
    </Card>
  );
}

export default async function ReportesPage({
  searchParams,
}: {
  searchParams: { preset?: string; from?: string; to?: string };
}) {
  await requireAdmin();

  const preset = (searchParams.preset as ReportPreset) ?? "today";
  const range = resolveDateRange(preset, searchParams.from, searchParams.to);

  const [summary, daily, topProducts, grossProfit, expenses, stockBalance] = await Promise.all([
    getSalesSummary(range),
    getDailySales(range),
    getTopProducts(range),
    getGrossProfit(range),
    getExpenses(range),
    getStockMovementBalance(range),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Reportes</h1>
          <p className="mt-1 text-muted-foreground">
            Ventas, ganancias, gastos y movimiento de inventario.
          </p>
        </div>
        <DateRangePicker
          preset={preset}
          from={searchParams.from}
          to={searchParams.to}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          icon={DollarSign}
          color="primary"
          label="Ventas totales"
          value={formatMoney(summary.totalAmount)}
          hint={`${summary.transactionCount} transacciones`}
        />
        <KpiCard
          icon={TrendingUp}
          color="chart-2"
          label="Ganancia bruta"
          value={formatMoney(grossProfit.profit)}
          hint={`Ingresos ${formatMoney(grossProfit.revenue)} · Costo ${formatMoney(grossProfit.cost)}`}
        />
        <KpiCard
          icon={Receipt}
          color="warning"
          label="Gastos (facturas)"
          value={formatMoney(expenses)}
        />
        <KpiCard
          icon={ArrowLeftRight}
          color="chart-4"
          label="Movimiento de inventario"
          value={`+${stockBalance.entradasPorFacturas} / -${stockBalance.salidasPorVentas}`}
          hint="Entradas por facturas / salidas por ventas"
        />
      </div>

      <ReportCharts daily={daily} topProducts={topProducts} />

      <TopProductsTable products={topProducts} />
    </div>
  );
}
