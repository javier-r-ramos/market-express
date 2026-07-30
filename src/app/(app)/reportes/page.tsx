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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoney } from "@/lib/format";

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
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Ventas totales
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatMoney(summary.totalAmount)}</p>
            <p className="text-xs text-muted-foreground">
              {summary.transactionCount} transacciones
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Ganancia bruta
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatMoney(grossProfit.profit)}</p>
            <p className="text-xs text-muted-foreground">
              Ingresos {formatMoney(grossProfit.revenue)} · Costo {formatMoney(grossProfit.cost)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Gastos (facturas)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatMoney(expenses)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Movimiento de inventario
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">
              Entradas: <span className="font-semibold">{stockBalance.entradasPorFacturas}</span>
            </p>
            <p className="text-sm">
              Salidas: <span className="font-semibold">{stockBalance.salidasPorVentas}</span>
            </p>
          </CardContent>
        </Card>
      </div>

      <ReportCharts daily={daily} topProducts={topProducts} />

      <TopProductsTable products={topProducts} />
    </div>
  );
}
