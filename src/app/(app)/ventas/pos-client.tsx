"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { toast } from "sonner";
import { Search, ScanLine, Plus, Minus, Trash2, Package, ShoppingCart, Banknote, HandCoins } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { QrScannerDialog } from "@/components/qr-scanner-dialog";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/format";
import { findProductByQrCode } from "@/server/actions/products";
import { createSale } from "@/server/actions/sales";

type Product = {
  id: string;
  name: string;
  salePrice: number;
  stock: number;
  unit: string;
  imageUrl: string | null;
  qrCode: string;
};

type Customer = { id: string; name: string };

type CartLine = {
  productId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  maxStock: number;
};

export function PosClient({
  products,
  customers,
}: {
  products: Product[];
  customers: Customer[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [isCharging, setIsCharging] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "CREDIT">("CASH");
  const [customerId, setCustomerId] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.name.toLowerCase().includes(q));
  }, [products, search]);

  function addToCart(product: Product) {
    if (product.stock <= 0) {
      toast.error("Sin stock disponible");
      return;
    }

    setCart((prev) => {
      const existing = prev.find((l) => l.productId === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          toast.error("No hay más stock disponible");
          return prev;
        }
        return prev.map((l) =>
          l.productId === product.id ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          unitPrice: product.salePrice,
          quantity: 1,
          maxStock: product.stock,
        },
      ];
    });
  }

  function changeQuantity(productId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((l) => {
          if (l.productId !== productId) return l;
          const next = l.quantity + delta;
          if (next > l.maxStock) {
            toast.error("No hay más stock disponible");
            return l;
          }
          return { ...l, quantity: next };
        })
        .filter((l) => l.quantity > 0)
    );
  }

  function removeLine(productId: string) {
    setCart((prev) => prev.filter((l) => l.productId !== productId));
  }

  async function handleScan(value: string) {
    const code = value.trim().split("/").filter(Boolean).pop() ?? value;
    const product = await findProductByQrCode(code);
    if (!product) {
      toast.error("Producto no encontrado para ese código");
      return;
    }
    addToCart({
      id: product.id,
      name: product.name,
      salePrice: Number(product.salePrice),
      stock: product.stock,
      unit: product.unit,
      imageUrl: product.imageUrl,
      qrCode: product.qrCode,
    });
    toast.success(`${product.name} agregado`);
  }

  const total = cart.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);

  async function handleCheckout() {
    if (!cart.length) return;
    if (paymentMethod === "CREDIT" && !customerId) {
      toast.error("Selecciona un cliente para vender al fiado");
      return;
    }
    setIsCharging(true);
    try {
      const result = await createSale(
        cart.map((l) => ({ productId: l.productId, quantity: l.quantity })),
        { customerId: customerId || undefined, paymentMethod }
      );
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Venta registrada");
      setCart([]);
      setPaymentMethod("CASH");
      setCustomerId("");
      router.refresh();
    } finally {
      setIsCharging(false);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Ventas</h1>
      <p className="mt-1 text-muted-foreground">
        Busca o escanea un producto para agregarlo a la venta.
      </p>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader className="flex flex-row items-center gap-2 space-y-0">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar producto..."
                className="pl-8"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Button variant="outline" size="icon" onClick={() => setScannerOpen(true)}>
              <ScanLine className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {filtered.map((product) => (
                <button
                  key={product.id}
                  onClick={() => addToCart(product)}
                  disabled={product.stock <= 0}
                  className="flex flex-col items-start gap-1 rounded-md border p-2 text-left transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <div className="flex h-16 w-full items-center justify-center overflow-hidden rounded-md bg-muted">
                    {product.imageUrl ? (
                      <Image
                        src={product.imageUrl}
                        alt={product.name}
                        width={64}
                        height={64}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Package className="h-6 w-6 text-muted-foreground" />
                    )}
                  </div>
                  <p className="line-clamp-2 text-sm font-medium leading-tight">
                    {product.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatMoney(product.salePrice)} · stock {product.stock}
                  </p>
                </button>
              ))}
              {filtered.length === 0 && (
                <p className="col-span-full py-8 text-center text-muted-foreground">
                  No hay productos que coincidan.
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShoppingCart className="h-4 w-4" />
              Carrito
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {cart.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Agrega productos para iniciar una venta.
              </p>
            )}
            {cart.map((line) => (
              <div key={line.productId} className="flex items-center gap-2">
                <div className="flex-1">
                  <p className="text-sm font-medium leading-tight">{line.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatMoney(line.unitPrice)} c/u
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon-sm"
                    onClick={() => changeQuantity(line.productId, -1)}
                  >
                    <Minus className="h-3 w-3" />
                  </Button>
                  <span className="w-6 text-center text-sm">{line.quantity}</span>
                  <Button
                    variant="outline"
                    size="icon-sm"
                    onClick={() => changeQuantity(line.productId, 1)}
                  >
                    <Plus className="h-3 w-3" />
                  </Button>
                </div>
                <p className="w-20 text-right text-sm font-medium">
                  {formatMoney(line.unitPrice * line.quantity)}
                </p>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => removeLine(line.productId)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}

            {cart.length > 0 && (
              <>
                <div className="space-y-2 border-t pt-3">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("CASH")}
                      className={cn(
                        "flex items-center justify-center gap-2 rounded-md border py-2 text-sm font-medium transition-colors",
                        paymentMethod === "CASH"
                          ? "border-primary bg-primary/10 text-primary"
                          : "text-muted-foreground hover:bg-muted"
                      )}
                    >
                      <Banknote className="h-4 w-4" />
                      Efectivo
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("CREDIT")}
                      className={cn(
                        "flex items-center justify-center gap-2 rounded-md border py-2 text-sm font-medium transition-colors",
                        paymentMethod === "CREDIT"
                          ? "border-warning bg-warning/15 text-warning"
                          : "text-muted-foreground hover:bg-muted"
                      )}
                    >
                      <HandCoins className="h-4 w-4" />
                      Fiado
                    </button>
                  </div>
                  {paymentMethod === "CREDIT" && (
                    <Select value={customerId} onValueChange={setCustomerId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecciona un cliente" />
                      </SelectTrigger>
                      <SelectContent>
                        {customers.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                        {customers.length === 0 && (
                          <p className="p-2 text-sm text-muted-foreground">
                            Crea un cliente primero en la sección Clientes.
                          </p>
                        )}
                      </SelectContent>
                    </Select>
                  )}
                </div>
                <div className="flex items-center justify-between border-t pt-3 text-lg font-semibold">
                  <span>Total</span>
                  <span>{formatMoney(total)}</span>
                </div>
                <Button
                  className="w-full"
                  disabled={isCharging}
                  onClick={handleCheckout}
                >
                  {isCharging ? "Registrando..." : "Confirmar venta"}
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <QrScannerDialog open={scannerOpen} onOpenChange={setScannerOpen} onScan={handleScan} />
    </div>
  );
}
