"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatMoney } from "@/lib/format";
import { cancelSale } from "@/server/actions/sales";
import type { Role } from "@prisma/client";

type Sale = {
  id: string;
  createdAt: string;
  userName: string;
  total: number;
  status: "COMPLETED" | "CANCELLED";
  itemCount: number;
};

export function SalesHistory({ role, sales }: { role: Role; sales: Sale[] }) {
  const router = useRouter();
  const [target, setTarget] = useState<Sale | null>(null);
  const [isPending, startTransition] = useTransition();

  function confirmCancel() {
    if (!target) return;
    startTransition(async () => {
      const result = await cancelSale(target.id);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Venta anulada");
      setTarget(null);
      router.refresh();
    });
  }

  return (
    <div>
      <h2 className="text-lg font-semibold">Ventas recientes</h2>
      <div className="mt-2 overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Vendedor</TableHead>
              <TableHead>Productos</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Estado</TableHead>
              {role === "ADMIN" && <TableHead className="text-right">Acciones</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sales.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={role === "ADMIN" ? 6 : 5}
                  className="py-6 text-center text-muted-foreground"
                >
                  Aún no hay ventas registradas.
                </TableCell>
              </TableRow>
            )}
            {sales.map((sale) => (
              <TableRow key={sale.id} className={sale.status === "CANCELLED" ? "opacity-50" : ""}>
                <TableCell className="text-muted-foreground">
                  {new Date(sale.createdAt).toLocaleString("es")}
                </TableCell>
                <TableCell>{sale.userName}</TableCell>
                <TableCell>{sale.itemCount}</TableCell>
                <TableCell>{formatMoney(sale.total)}</TableCell>
                <TableCell>
                  <Badge variant={sale.status === "COMPLETED" ? "outline" : "destructive"}>
                    {sale.status === "COMPLETED" ? "Completada" : "Anulada"}
                  </Badge>
                </TableCell>
                {role === "ADMIN" && (
                  <TableCell className="text-right">
                    {sale.status === "COMPLETED" && (
                      <Button variant="ghost" size="sm" onClick={() => setTarget(sale)}>
                        Anular
                      </Button>
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={Boolean(target)} onOpenChange={(o) => !o && setTarget(null)}>
        <DialogContent className="sm:max-w-xs">
          <DialogHeader>
            <DialogTitle>Anular venta</DialogTitle>
            <DialogDescription>
              Esto revertirá el stock de los productos vendidos. Esta acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTarget(null)}>
              Cancelar
            </Button>
            <Button variant="destructive" disabled={isPending} onClick={confirmCancel}>
              {isPending ? "Anulando..." : "Sí, anular"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
