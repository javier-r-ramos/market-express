"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { toast } from "sonner";
import { CheckCircle2, ChevronDown, Receipt, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMoney } from "@/lib/format";
import {
  updateInvoiceHeader,
  addInvoiceItem,
  updateInvoiceItem,
  removeInvoiceItem,
  confirmInvoice,
} from "@/server/actions/invoices";

type Item = {
  id: string;
  productId: string | null;
  productName: string;
  quantity: number;
  unitCost: number;
  subtotal: number;
};

type Invoice = {
  id: string;
  supplierName: string | null;
  invoiceDate: string | null;
  imageUrl: string | null;
  ocrRawText: string | null;
  status: "PENDING" | "CONFIRMED";
  total: number | null;
  registeredBy: string;
  items: Item[];
};

type Product = { id: string; name: string };

function ItemRow({
  item,
  products,
  readOnly,
}: {
  item: Item;
  products: Product[];
  readOnly: boolean;
}) {
  const router = useRouter();
  const [productName, setProductName] = useState(item.productName);
  const [productId, setProductId] = useState(item.productId ?? "");
  const [quantity, setQuantity] = useState(item.quantity);
  const [unitCost, setUnitCost] = useState(item.unitCost);
  const [isPending, startTransition] = useTransition();

  function save(overrides?: { productId?: string }) {
    startTransition(async () => {
      const result = await updateInvoiceItem(item.id, {
        productId: overrides?.productId ?? productId,
        productName,
        quantity,
        unitCost,
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      router.refresh();
    });
  }

  function remove() {
    startTransition(async () => {
      const result = await removeInvoiceItem(item.id);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      router.refresh();
    });
  }

  if (readOnly) {
    return (
      <TableRow>
        <TableCell>
          {item.productName}
          <p className="text-xs text-muted-foreground sm:hidden">
            {item.quantity} × {formatMoney(item.unitCost)}
          </p>
        </TableCell>
        <TableCell className="hidden sm:table-cell">{item.quantity}</TableCell>
        <TableCell className="hidden sm:table-cell">{formatMoney(item.unitCost)}</TableCell>
        <TableCell className="font-medium">{formatMoney(item.subtotal)}</TableCell>
      </TableRow>
    );
  }

  return (
    <TableRow>
      <TableCell className="min-w-40">
        <Input
          value={productName}
          onChange={(e) => setProductName(e.target.value)}
          onBlur={() => save()}
        />
        <Select
          value={productId || "new"}
          onValueChange={(v) => {
            const next = v === "new" ? "" : v;
            setProductId(next);
            save({ productId: next });
          }}
        >
          <SelectTrigger className="mt-1 h-7 text-xs">
            <SelectValue placeholder="Producto nuevo" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="new">Producto nuevo</SelectItem>
            {products.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell className="w-24">
        <Input
          type="number"
          min="0"
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
          onBlur={() => save()}
        />
      </TableCell>
      <TableCell className="w-28">
        <Input
          type="number"
          min="0"
          step="0.01"
          value={unitCost}
          onChange={(e) => setUnitCost(Number(e.target.value))}
          onBlur={() => save()}
        />
      </TableCell>
      <TableCell className="w-28">{formatMoney(quantity * unitCost)}</TableCell>
      <TableCell>
        <Button variant="ghost" size="icon" disabled={isPending} onClick={remove}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </TableCell>
    </TableRow>
  );
}

function AddItemRow({ invoiceId, products }: { invoiceId: string; products: Product[] }) {
  const router = useRouter();
  const [productName, setProductName] = useState("");
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [unitCost, setUnitCost] = useState(0);
  const [isPending, startTransition] = useTransition();

  function add() {
    if (!productName.trim()) {
      toast.error("Escribe el nombre del producto");
      return;
    }
    startTransition(async () => {
      const result = await addInvoiceItem(invoiceId, {
        productId,
        productName,
        quantity,
        unitCost,
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      setProductName("");
      setProductId("");
      setQuantity(1);
      setUnitCost(0);
      router.refresh();
    });
  }

  return (
    <TableRow>
      <TableCell className="min-w-40">
        <Input
          placeholder="Nombre del producto"
          value={productName}
          onChange={(e) => setProductName(e.target.value)}
        />
        <Select value={productId || "new"} onValueChange={(v) => setProductId(v === "new" ? "" : v)}>
          <SelectTrigger className="mt-1 h-7 text-xs">
            <SelectValue placeholder="Producto nuevo" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="new">Producto nuevo</SelectItem>
            {products.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell className="w-24">
        <Input
          type="number"
          min="0"
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
        />
      </TableCell>
      <TableCell className="w-28">
        <Input
          type="number"
          min="0"
          step="0.01"
          value={unitCost}
          onChange={(e) => setUnitCost(Number(e.target.value))}
        />
      </TableCell>
      <TableCell className="w-28">{formatMoney(quantity * unitCost)}</TableCell>
      <TableCell>
        <Button size="sm" disabled={isPending} onClick={add}>
          Agregar
        </Button>
      </TableCell>
    </TableRow>
  );
}

export function InvoiceDetail({ invoice, products }: { invoice: Invoice; products: Product[] }) {
  const router = useRouter();
  const [supplierName, setSupplierName] = useState(invoice.supplierName ?? "");
  const [invoiceDate, setInvoiceDate] = useState(invoice.invoiceDate ?? "");
  const [showOcrText, setShowOcrText] = useState(false);
  const [isSavingHeader, startHeaderTransition] = useTransition();
  const [isConfirming, startConfirmTransition] = useTransition();

  const readOnly = invoice.status === "CONFIRMED";
  const computedTotal = invoice.items.reduce((sum, i) => sum + i.quantity * i.unitCost, 0);

  function saveHeader() {
    startHeaderTransition(async () => {
      const result = await updateInvoiceHeader(invoice.id, { supplierName, invoiceDate });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      router.refresh();
    });
  }

  function handleConfirm() {
    startConfirmTransition(async () => {
      const result = await confirmInvoice(invoice.id);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Factura confirmada. Stock actualizado.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Factura</h1>
        <Badge variant={readOnly ? "success" : "warning"}>
          {readOnly ? "Confirmada" : "Pendiente de revisión"}
        </Badge>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Foto de la factura</CardTitle>
          </CardHeader>
          <CardContent>
            {invoice.imageUrl ? (
              <Image
                src={invoice.imageUrl}
                alt="Factura"
                width={500}
                height={600}
                className="w-full rounded-md object-contain"
              />
            ) : (
              <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed bg-muted text-muted-foreground">
                <Receipt className="h-10 w-10" />
                <span className="text-sm">Factura registrada manualmente, sin foto.</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Datos generales</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium">Proveedor</label>
              <Input
                value={supplierName}
                disabled={readOnly}
                onChange={(e) => setSupplierName(e.target.value)}
                onBlur={saveHeader}
                placeholder="Nombre del proveedor"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Fecha</label>
              <Input
                type="date"
                value={invoiceDate}
                disabled={readOnly}
                onChange={(e) => setInvoiceDate(e.target.value)}
                onBlur={saveHeader}
              />
            </div>
            <p className="text-sm text-muted-foreground">
              Registrada por {invoice.registeredBy}
            </p>
            {isSavingHeader && (
              <p className="text-xs text-muted-foreground">Guardando...</p>
            )}

            {invoice.ocrRawText && (
              <div>
                <button
                  type="button"
                  className="flex items-center gap-1 text-sm text-muted-foreground"
                  onClick={() => setShowOcrText((v) => !v)}
                >
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${showOcrText ? "rotate-180" : ""}`}
                  />
                  Ver texto detectado por OCR
                </button>
                {showOcrText && (
                  <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-2 text-xs">
                    {invoice.ocrRawText}
                  </pre>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Productos</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Producto</TableHead>
                  <TableHead className={readOnly ? "hidden sm:table-cell" : ""}>
                    Cantidad
                  </TableHead>
                  <TableHead className={readOnly ? "hidden sm:table-cell" : ""}>
                    Costo unitario
                  </TableHead>
                  <TableHead>Subtotal</TableHead>
                  {!readOnly && <TableHead />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoice.items.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={readOnly ? 4 : 5}
                      className="py-6 text-center text-muted-foreground"
                    >
                      No se detectaron productos. Agrégalos manualmente abajo.
                    </TableCell>
                  </TableRow>
                )}
                {invoice.items.map((item) => (
                  <ItemRow key={item.id} item={item} products={products} readOnly={readOnly} />
                ))}
                {!readOnly && <AddItemRow invoiceId={invoice.id} products={products} />}
              </TableBody>
            </Table>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <p className="font-medium">
              Total: {formatMoney(readOnly ? (invoice.total ?? 0) : computedTotal)}
            </p>
            {!readOnly && (
              <Button
                className="gap-2"
                disabled={isConfirming}
                onClick={handleConfirm}
              >
                <CheckCircle2 className="h-4 w-4" />
                {isConfirming ? "Confirmando..." : "Confirmar factura"}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
