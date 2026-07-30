import Link from "next/link";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMoney, formatDateOnly } from "@/lib/format";
import { Plus } from "lucide-react";

export default async function FacturasPage() {
  await requireUser();

  const invoices = await prisma.invoice.findMany({
    orderBy: { createdAt: "desc" },
    include: { user: { select: { name: true } } },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Facturas</h1>
          <p className="mt-1 text-muted-foreground">
            Sube la foto de una factura de proveedor para registrar la compra.
          </p>
        </div>
        <Button asChild className="gap-2">
          <Link href="/facturas/nueva">
            <Plus className="h-4 w-4" />
            Nueva factura
          </Link>
        </Button>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Factura</TableHead>
              <TableHead className="hidden sm:table-cell">Registrada por</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invoices.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                  Aún no hay facturas registradas.
                </TableCell>
              </TableRow>
            )}
            {invoices.map((invoice) => (
              <TableRow key={invoice.id} className="cursor-pointer">
                <TableCell>
                  <Link href={`/facturas/${invoice.id}`} className="block">
                    <p className="font-medium leading-tight">
                      {invoice.supplierName || "Sin proveedor"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {invoice.invoiceDate ? formatDateOnly(invoice.invoiceDate) : "Sin fecha"}
                      <span className="sm:hidden"> · {invoice.user.name}</span>
                    </p>
                  </Link>
                </TableCell>
                <TableCell className="hidden text-muted-foreground sm:table-cell">
                  {invoice.user.name}
                </TableCell>
                <TableCell className="font-medium">
                  {invoice.total ? formatMoney(Number(invoice.total)) : "—"}
                </TableCell>
                <TableCell>
                  <Badge variant={invoice.status === "CONFIRMED" ? "success" : "warning"}>
                    {invoice.status === "CONFIRMED" ? "Confirmada" : "Pendiente"}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
