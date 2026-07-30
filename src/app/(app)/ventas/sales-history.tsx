"use client";

import { useEffect, useState, useTransition } from "react";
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
import { Input } from "@/components/ui/input";
import { formatMoney } from "@/lib/format";
import { cancelSale, getSaleItems, updateSaleItems } from "@/server/actions/sales";
import type { Role } from "@prisma/client";

type Sale = {
  id: string;
  createdAt: string;
  userName: string;
  customerName: string | null;
  paymentMethod: "CASH" | "CREDIT";
  total: number;
  status: "COMPLETED" | "CANCELLED";
  itemCount: number;
};

type EditableItem = {
  id: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  availableStock: number;
};

function EditSaleDialog({
  saleId,
  open,
  onOpenChange,
}: {
  saleId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [items, setItems] = useState<EditableItem[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, startTransition] = useTransition();

  useEffect(() => {
    if (!open || !saleId) {
      setItems(null);
      return;
    }
    setIsLoading(true);
    getSaleItems(saleId)
      .then((sale) => {
        if (!sale) {
          toast.error("Venta no encontrada");
          onOpenChange(false);
          return;
        }
        setItems(
          sale.items.map((i) => ({
            id: i.id,
            productName: i.productName,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            availableStock: i.availableStock,
          }))
        );
      })
      .finally(() => setIsLoading(false));
  }, [open, saleId, onOpenChange]);

  function updateQuantity(itemId: string, quantity: number) {
    setItems((prev) =>
      prev ? prev.map((i) => (i.id === itemId ? { ...i, quantity } : i)) : prev
    );
  }

  function handleSave() {
    if (!items || !saleId) return;
    startTransition(async () => {
      const result = await updateSaleItems(
        saleId,
        items.map((i) => ({ itemId: i.id, quantity: i.quantity }))
      );
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Venta actualizada");
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Editar venta</DialogTitle>
          <DialogDescription>
            Corrige las cantidades si hubo un error al registrar la venta. El stock y el saldo
            del cliente se ajustarán automáticamente.
          </DialogDescription>
        </DialogHeader>

        {isLoading && <p className="text-sm text-muted-foreground">Cargando...</p>}

        {items && (
          <div className="space-y-3">
            {items.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium leading-tight">{item.productName}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatMoney(item.unitPrice)} c/u · disponible: {item.availableStock}
                  </p>
                </div>
                <Input
                  type="number"
                  min="0"
                  className="w-20"
                  value={item.quantity}
                  onChange={(e) => updateQuantity(item.id, Number(e.target.value))}
                />
              </div>
            ))}
            {items.length === 0 && (
              <p className="text-sm text-muted-foreground">Esta venta no tiene productos.</p>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={isSaving || !items} onClick={handleSave}>
            {isSaving ? "Guardando..." : "Guardar cambios"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function SalesHistory({ role, sales }: { role: Role; sales: Sale[] }) {
  const router = useRouter();
  const [target, setTarget] = useState<Sale | null>(null);
  const [editTarget, setEditTarget] = useState<string | null>(null);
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
                  <p className="text-xs text-muted-foreground">
                    {sale.userName}
                    {sale.paymentMethod === "CREDIT" && (
                      <> · Fiado{sale.customerName ? ` (${sale.customerName})` : ""}</>
                    )}
                  </p>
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
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => setEditTarget(sale.id)}>
                          Editar
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setTarget(sale)}>
                          Anular
                        </Button>
                      </div>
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

      <EditSaleDialog
        saleId={editTarget}
        open={Boolean(editTarget)}
        onOpenChange={(o) => !o && setEditTarget(null)}
      />
    </Card>
  );
}
