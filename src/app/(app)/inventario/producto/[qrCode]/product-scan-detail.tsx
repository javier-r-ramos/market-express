"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Package, ArrowLeft } from "lucide-react";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { formatMoney } from "@/lib/format";
import {
  stockAdjustmentSchema,
  type StockAdjustmentInput,
} from "@/lib/validations/product";
import { adjustStock } from "@/server/actions/products";
import type { Role } from "@prisma/client";

type Product = {
  id: string;
  name: string;
  categoryName: string | null;
  purchasePrice: number;
  salePrice: number;
  stock: number;
  minStock: number;
  unit: string;
  imageUrl: string | null;
  active: boolean;
};

export function ProductScanDetail({ product, role }: { product: Product; role: Role }) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const lowStock = product.stock <= product.minStock;

  const form = useForm<z.input<typeof stockAdjustmentSchema>, unknown, StockAdjustmentInput>({
    resolver: zodResolver(stockAdjustmentSchema),
    defaultValues: { quantity: 0, note: "" },
  });

  async function onSubmit(values: StockAdjustmentInput) {
    setIsLoading(true);
    try {
      const result = await adjustStock(product.id, values);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Stock actualizado");
      form.reset({ quantity: 0, note: "" });
      router.refresh();
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-4">
      <Link href="/inventario" className="flex items-center gap-1 text-sm text-muted-foreground">
        <ArrowLeft className="h-4 w-4" />
        Volver a inventario
      </Link>

      <Card>
        <CardHeader className="flex flex-row items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
            {product.imageUrl ? (
              <Image
                src={product.imageUrl}
                alt={product.name}
                width={64}
                height={64}
                className="h-full w-full object-cover"
              />
            ) : (
              <Package className="h-7 w-7 text-muted-foreground" />
            )}
          </div>
          <div>
            <CardTitle>{product.name}</CardTitle>
            <p className="text-sm text-muted-foreground">
              {product.categoryName ?? "Sin categoría"} · {product.unit}
            </p>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-muted-foreground">Precio de venta</p>
              <p className="font-medium">{formatMoney(product.salePrice)}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Precio de compra</p>
              <p className="font-medium">{formatMoney(product.purchasePrice)}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Stock actual</p>
              <p className="flex items-center gap-2 font-medium">
                {product.stock}
                {lowStock && <Badge variant="destructive">Bajo</Badge>}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Stock mínimo</p>
              <p className="font-medium">{product.minStock}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {role === "ADMIN" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ajustar stock</CardTitle>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="quantity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Cantidad (positivo suma, negativo resta)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          placeholder="Ej. -2 o 5"
                          {...field}
                          value={field.value as number}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="note"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Motivo</FormLabel>
                      <FormControl>
                        <Textarea placeholder="Ej. Conteo físico, producto dañado..." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? "Guardando..." : "Confirmar ajuste"}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
