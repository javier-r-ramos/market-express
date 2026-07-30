"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser, requireAdmin } from "@/lib/session";

type ActionResult<T = undefined> =
  | { success: true; data: T }
  | { success: false; error: string };

type CartItem = { productId: string; quantity: number };

export async function createSale(
  items: CartItem[],
  options?: { customerId?: string; paymentMethod?: "CASH" | "CREDIT" }
): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();

  if (!items.length) {
    return { success: false, error: "El carrito está vacío" };
  }
  if (items.some((i) => !Number.isInteger(i.quantity) || i.quantity <= 0)) {
    return { success: false, error: "Cantidades inválidas en el carrito" };
  }

  const paymentMethod = options?.paymentMethod ?? "CASH";
  const customerId = options?.customerId;

  if (paymentMethod === "CREDIT" && !customerId) {
    return { success: false, error: "Selecciona un cliente para vender al fiado" };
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

      const roundedTotal = Number(total.toFixed(2));

      const openSession = await tx.cashSession.findFirst({
        where: { status: "OPEN" },
      });

      const sale = await tx.sale.create({
        data: {
          userId: user.id,
          customerId: customerId || null,
          paymentMethod,
          cashSessionId: openSession?.id ?? null,
          total: roundedTotal,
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

      if (paymentMethod === "CREDIT" && customerId) {
        await tx.customer.update({
          where: { id: customerId },
          data: { balance: { increment: roundedTotal } },
        });
      }

      return sale.id;
    });

    revalidatePath("/ventas");
    revalidatePath("/inventario");
    revalidatePath("/clientes");
    revalidatePath("/caja");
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

      if (sale.paymentMethod === "CREDIT" && sale.customerId) {
        await tx.customer.update({
          where: { id: sale.customerId },
          data: { balance: { decrement: Number(sale.total) } },
        });
      }

      await tx.sale.update({
        where: { id: saleId },
        data: { status: "CANCELLED", cancelledAt: new Date() },
      });
    });

    revalidatePath("/ventas");
    revalidatePath("/inventario");
    revalidatePath("/clientes");
    revalidatePath("/caja");
    return { success: true, data: undefined };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "No se pudo anular la venta",
    };
  }
}

export async function getSaleItems(saleId: string) {
  await requireUser();

  const sale = await prisma.sale.findUnique({
    where: { id: saleId },
    include: { items: { include: { product: { select: { name: true, stock: true } } } } },
  });

  if (!sale) return null;

  return {
    id: sale.id,
    status: sale.status,
    paymentMethod: sale.paymentMethod,
    items: sale.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      productName: item.product.name,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
      subtotal: Number(item.subtotal),
      availableStock: item.product.stock,
    })),
  };
}

export async function updateSaleItems(
  saleId: string,
  updates: { itemId: string; quantity: number }[]
): Promise<ActionResult> {
  await requireAdmin();

  try {
    await prisma.$transaction(async (tx) => {
      const sale = await tx.sale.findUniqueOrThrow({
        where: { id: saleId },
        include: { items: true },
      });

      if (sale.status !== "COMPLETED") {
        throw new Error("Solo se pueden editar ventas completadas");
      }

      let newTotal = 0;
      const touchedIds = new Set(updates.map((u) => u.itemId));

      for (const update of updates) {
        const original = sale.items.find((i) => i.id === update.itemId);
        if (!original) continue;

        const delta = update.quantity - original.quantity;

        if (delta !== 0) {
          const product = await tx.product.findUniqueOrThrow({
            where: { id: original.productId },
          });
          if (delta > 0 && product.stock < delta) {
            throw new Error(`Stock insuficiente para "${product.name}"`);
          }

          await tx.product.update({
            where: { id: original.productId },
            data: { stock: { decrement: delta } },
          });

          await tx.stockMovement.create({
            data: {
              productId: original.productId,
              type: "SALE",
              quantity: -delta,
              note: "Corrección de venta",
              saleId: sale.id,
            },
          });
        }

        if (update.quantity <= 0) {
          await tx.saleItem.delete({ where: { id: update.itemId } });
        } else {
          const newSubtotal = Number(original.unitPrice) * update.quantity;
          await tx.saleItem.update({
            where: { id: update.itemId },
            data: { quantity: update.quantity, subtotal: newSubtotal },
          });
          newTotal += newSubtotal;
        }
      }

      const untouchedItems = sale.items.filter((i) => !touchedIds.has(i.id));
      for (const item of untouchedItems) {
        newTotal += Number(item.subtotal);
      }

      const remainingCount =
        untouchedItems.length + updates.filter((u) => u.quantity > 0).length;
      const oldTotal = Number(sale.total);

      if (remainingCount === 0) {
        await tx.sale.update({
          where: { id: saleId },
          data: { status: "CANCELLED", cancelledAt: new Date(), total: 0 },
        });
      } else {
        await tx.sale.update({ where: { id: saleId }, data: { total: newTotal } });
      }

      if (sale.paymentMethod === "CREDIT" && sale.customerId) {
        const finalTotal = remainingCount === 0 ? 0 : newTotal;
        const totalDelta = finalTotal - oldTotal;
        if (totalDelta !== 0) {
          await tx.customer.update({
            where: { id: sale.customerId },
            data: { balance: { increment: totalDelta } },
          });
        }
      }
    });
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "No se pudo editar la venta",
    };
  }

  revalidatePath("/ventas");
  revalidatePath("/inventario");
  revalidatePath("/clientes");
  return { success: true, data: undefined };
}
