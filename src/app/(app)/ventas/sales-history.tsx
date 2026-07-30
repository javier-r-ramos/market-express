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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Ventas recientes</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Venta</TableHead>
              <TableHead className="hidden sm:table-cell">Productos</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Estado</TableHead>
              {role === "ADMIN" && <TableHead className="text-right">Acciones</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sales.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={role === "ADMIN" ? 5 : 4}
                  className="py-6 text-center text-muted-foreground"
                >
                  Aún no hay ventas registradas.
                </TableCell>
              </TableRow>
            )}
            {sales.map((sale) => (
              <TableRow key={sale.id} className={sale.status === "CANCELLED" ? "opacity-50" : ""}>
                <TableCell>
                  <p className="text-sm leading-tight">
                    {new Date(sale.createdAt).toLocaleString("es")}
                  </p>
                  <p className="text-xs text-muted-foreground">{sale.userName}</p>
                </TableCell>
                <TableCell className="hidden sm:table-cell">{sale.itemCount}</TableCell>
                <TableCell className="font-medium">{formatMoney(sale.total)}</TableCell>
                <TableCell>
                  <Badge variant={sale.status === "COMPLETED" ? "success" : "destructive"}>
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
      </CardContent>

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
    </Card>
  );
}
