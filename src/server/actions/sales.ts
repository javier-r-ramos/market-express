"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser, requireAdmin } from "@/lib/session";

type ActionResult<T = undefined> =
  | { success: true; data: T }
  | { success: false; error: string };

type CartItem = { productId: string; quantity: number };

export async function createSale(
  items: CartItem[]
): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();

  if (!items.length) {
    return { success: false, error: "El carrito está vacío" };
  }
  if (items.some((i) => !Number.isInteger(i.quantity) || i.quantity <= 0)) {
    return { success: false, error: "Cantidades inválidas en el carrito" };
  }

  try {
    const saleId = await prisma.$transaction(async (tx) => {
      let total = 0;
      const saleItemsData: {
        productId: string;
        quantity: number;
        unitPrice: number;
        subtotal: number;
      }[] = [];

      for (const item of items) {
        const product = await tx.product.findUniqueOrThrow({
          where: { id: item.productId },
        });

        if (!product.active) {
          throw new Error(`El producto "${product.name}" ya no está disponible`);
        }
        if (product.stock < item.quantity) {
          throw new Error(
            `Stock insuficiente para "${product.name}" (disponible: ${product.stock})`
          );
        }

        const unitPrice = Number(product.salePrice);
        const subtotal = Number((unitPrice * item.quantity).toFixed(2));
        total += subtotal;

        saleItemsData.push({
          productId: item.productId,
          quantity: item.quantity,
          unitPrice,
          subtotal,
        });

        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { decrement: item.quantity } },
        });
      }

      const sale = await tx.sale.create({
        data: {
          userId: user.id,
          total: Number(total.toFixed(2)),
          items: { create: saleItemsData },
        },
      });

      for (const item of saleItemsData) {
        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            type: "SALE",
            quantity: -item.quantity,
            note: "Venta",
            userId: user.id,
            saleId: sale.id,
          },
        });
      }

      return sale.id;
    });

    revalidatePath("/ventas");
    revalidatePath("/inventario");
    return { success: true, data: { id: saleId } };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "No se pudo registrar la venta",
    };
  }
}

export async function cancelSale(saleId: string): Promise<ActionResult> {
  await requireAdmin();

  try {
    await prisma.$transaction(async (tx) => {
      const sale = await tx.sale.findUnique({
        where: { id: saleId },
        include: { items: true },
      });

      if (!sale) throw new Error("Venta no encontrada");
      if (sale.status === "CANCELLED") {
        throw new Error("La venta ya está anulada");
      }

      for (const item of sale.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { increment: item.quantity } },
        });

        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            type: "SALE",
            quantity: item.quantity,
            note: "Anulación de venta",
            saleId: sale.id,
          },
        });
      }

      await tx.sale.update({
        where: { id: saleId },
        data: { status: "CANCELLED", cancelledAt: new Date() },
      });
    });

    revalidatePath("/ventas");
    revalidatePath("/inventario");
    return { success: true, data: undefined };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "No se pudo anular la venta",
    };
  }
}
