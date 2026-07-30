"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoney } from "@/lib/format";

type ProductPoint = { name: string; quantity: number; revenue: number };

function downloadCsv(rows: ProductPoint[]) {
  const header = "Producto,Cantidad vendida,Ingresos\n";
  const body = rows
    .map((r) => `"${r.name.replace(/"/g, '""')}",${r.quantity},${r.revenue.toFixed(2)}`)
    .join("\n");
  const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "productos-mas-vendidos.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export function TopProductsTable({ products }: { products: ProductPoint[] }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Detalle de productos vendidos</CardTitle>
        <Button
          variant="outline"
          size="sm"
          className="gap-2"
          disabled={products.length === 0}
          onClick={() => downloadCsv(products)}
        >
          <Download className="h-4 w-4" />
          Exportar CSV
        </Button>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Producto</TableHead>
                <TableHead>Cantidad vendida</TableHead>
                <TableHead>Ingresos</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.length === 0 && (
                <TableRow>
                  <TableCell colSpan={3} className="py-6 text-center text-muted-foreground">
                    Sin ventas en este período.
                  </TableCell>
                </TableRow>
              )}
              {products.map((p) => (
                <TableRow key={p.name}>
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell>{p.quantity}</TableCell>
                  <TableCell>{formatMoney(p.revenue)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
