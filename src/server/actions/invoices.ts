"use server";

import { nanoid } from "nanoid";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { uploadImage } from "@/lib/supabase";
import { runOcr } from "@/lib/ocr";
import { parseInvoiceText } from "@/lib/invoice-parser";
import {
  invoiceHeaderSchema,
  invoiceItemSchema,
  type InvoiceHeaderInput,
  type InvoiceItemInput,
} from "@/lib/validations/invoice";

type ActionResult<T = undefined> =
  | { success: true; data: T }
  | { success: false; error: string };

export async function createInvoiceFromPhoto(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();

  const file = formData.get("image");
  if (!(file instanceof File) || file.size === 0) {
    return { success: false, error: "Selecciona una foto de la factura" };
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  let imageUrl: string;
  try {
    const ext = file.name.split(".").pop() ?? "jpg";
    imageUrl = await uploadImage("invoices", `${nanoid(12)}.${ext}`, buffer, file.type);
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Error al subir la imagen",
    };
  }

  let rawText = "";
  try {
    rawText = await runOcr(buffer);
  } catch {
    // El OCR es una ayuda; si falla, seguimos con la factura vacía para
    // que el usuario complete todo a mano.
  }

  const parsed = parseInvoiceText(rawText);

  const invoice = await prisma.invoice.create({
    data: {
      userId: user.id,
      imageUrl,
      ocrRawText: rawText || null,
      supplierName: parsed.supplierName,
      invoiceDate: parsed.invoiceDate ? new Date(parsed.invoiceDate) : null,
      items: {
        create: parsed.items.map((item) => ({
          productName: item.productName,
          quantity: Math.round(item.quantity),
          unitCost: item.unitCost,
          subtotal: Number((item.quantity * item.unitCost).toFixed(2)),
        })),
      },
    },
  });

  revalidatePath("/facturas");
  return { success: true, data: { id: invoice.id } };
}

export async function createManualInvoice(
  input: InvoiceHeaderInput
): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();

  const parsed = invoiceHeaderSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const invoice = await prisma.invoice.create({
    data: {
      userId: user.id,
      imageUrl: null,
      supplierName: parsed.data.supplierName || null,
      invoiceDate: parsed.data.invoiceDate ? new Date(parsed.data.invoiceDate) : null,
    },
  });

  revalidatePath("/facturas");
  return { success: true, data: { id: invoice.id } };
}

async function assertPendingInvoice(invoiceId: string) {
  const invoice = await prisma.invoice.findUnique({ where: { id: invoiceId } });
  if (!invoice) throw new Error("Factura no encontrada");
  if (invoice.status !== "PENDING") {
    throw new Error("La factura ya fue confirmada y no se puede editar");
  }
  return invoice;
}

export async function updateInvoiceHeader(
  invoiceId: string,
  input: InvoiceHeaderInput
): Promise<ActionResult> {
  await requireUser();

  const parsed = invoiceHeaderSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  try {
    await assertPendingInvoice(invoiceId);
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }

  await prisma.invoice.update({
    where: { id: invoiceId },
    data: {
      supplierName: parsed.data.supplierName || null,
      invoiceDate: parsed.data.invoiceDate ? new Date(parsed.data.invoiceDate) : null,
    },
  });

  revalidatePath(`/facturas/${invoiceId}`);
  return { success: true, data: undefined };
}

export async function addInvoiceItem(
  invoiceId: string,
  input: InvoiceItemInput
): Promise<ActionResult> {
  await requireUser();

  const parsed = invoiceItemSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  try {
    await assertPendingInvoice(invoiceId);
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }

  const { productId, productName, quantity, unitCost } = parsed.data;

  await prisma.invoiceItem.create({
    data: {
      invoiceId,
      productId: productId || null,
      productName,
      quantity,
      unitCost,
      subtotal: Number((quantity * unitCost).toFixed(2)),
    },
  });

  revalidatePath(`/facturas/${invoiceId}`);
  return { success: true, data: undefined };
}

export async function updateInvoiceItem(
  itemId: string,
  input: InvoiceItemInput
): Promise<ActionResult> {
  await requireUser();

  const parsed = invoiceItemSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const item = await prisma.invoiceItem.findUnique({ where: { id: itemId } });
  if (!item) return { success: false, error: "Ítem no encontrado" };

  try {
    await assertPendingInvoice(item.invoiceId);
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }

  const { productId, productName, quantity, unitCost } = parsed.data;

  await prisma.invoiceItem.update({
    where: { id: itemId },
    data: {
      productId: productId || null,
      productName,
      quantity,
      unitCost,
      subtotal: Number((quantity * unitCost).toFixed(2)),
    },
  });

  revalidatePath(`/facturas/${item.invoiceId}`);
  return { success: true, data: undefined };
}

export async function removeInvoiceItem(itemId: string): Promise<ActionResult> {
  await requireUser();

  const item = await prisma.invoiceItem.findUnique({ where: { id: itemId } });
  if (!item) return { success: false, error: "Ítem no encontrado" };

  try {
    await assertPendingInvoice(item.invoiceId);
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }

  await prisma.invoiceItem.delete({ where: { id: itemId } });

  revalidatePath(`/facturas/${item.invoiceId}`);
  return { success: true, data: undefined };
}

export async function confirmInvoice(invoiceId: string): Promise<ActionResult> {
  const user = await requireUser();

  try {
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: { items: true },
    });

    if (!invoice) return { success: false, error: "Factura no encontrada" };
    if (invoice.status !== "PENDING") {
      return { success: false, error: "La factura ya fue confirmada" };
    }
    if (invoice.items.length === 0) {
      return { success: false, error: "Agrega al menos un producto antes de confirmar" };
    }

    const total = await prisma.$transaction(async (tx) => {
      let runningTotal = 0;

      for (const item of invoice.items) {
        let productId = item.productId;

        if (!productId) {
          const newProduct = await tx.product.create({
            data: {
              name: item.productName,
              purchasePrice: item.unitCost,
              salePrice: item.unitCost,
              stock: 0,
              minStock: 0,
              unit: "unidad",
              qrCode: nanoid(10),
            },
          });
          productId = newProduct.id;
          await tx.invoiceItem.update({
            where: { id: item.id },
            data: { productId },
          });
        }

        await tx.product.update({
          where: { id: productId },
          data: { stock: { increment: item.quantity } },
        });

        await tx.stockMovement.create({
          data: {
            productId,
            type: "INVOICE",
            quantity: item.quantity,
            note: `Factura ${invoice.supplierName ?? ""}`.trim(),
            userId: user.id,
            invoiceId: invoice.id,
          },
        });

        runningTotal += Number(item.subtotal);
      }

      await tx.invoice.update({
        where: { id: invoiceId },
        data: {
          status: "CONFIRMED",
          confirmedAt: new Date(),
          total: runningTotal,
        },
      });

      return runningTotal;
    });

    void total;
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "No se pudo confirmar la factura",
    };
  }

  revalidatePath("/facturas");
  revalidatePath(`/facturas/${invoiceId}`);
  revalidatePath("/inventario");
  return { success: true, data: undefined };
}
