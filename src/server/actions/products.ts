"use server";

import { nanoid } from "nanoid";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin, requireUser } from "@/lib/session";
import { uploadImage } from "@/lib/supabase";
import { generateQrDataUrl, productScanUrl } from "@/lib/qr";
import {
  productSchema,
  categorySchema,
  stockAdjustmentSchema,
  type ProductInput,
  type CategoryInput,
  type StockAdjustmentInput,
} from "@/lib/validations/product";

type ActionResult<T = undefined> =
  | { success: true; data: T }
  | { success: false; error: string };

function parseProductFormData(formData: FormData) {
  return productSchema.safeParse({
    name: formData.get("name"),
    categoryId: formData.get("categoryId") ?? "",
    barcode: formData.get("barcode") ?? "",
    purchasePrice: formData.get("purchasePrice"),
    salePrice: formData.get("salePrice"),
    stock: formData.get("stock"),
    minStock: formData.get("minStock"),
    unit: formData.get("unit"),
  });
}

async function handleImageUpload(formData: FormData): Promise<string | undefined> {
  const file = formData.get("image");
  if (!(file instanceof File) || file.size === 0) return undefined;

  const buffer = Buffer.from(await file.arrayBuffer());
  const ext = file.name.split(".").pop() ?? "jpg";
  return uploadImage("products", `${nanoid(12)}.${ext}`, buffer, file.type);
}

export async function createProduct(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  await requireAdmin();

  const parsed = parseProductFormData(formData);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const data: ProductInput = parsed.data;

  let imageUrl: string | undefined;
  try {
    imageUrl = await handleImageUpload(formData);
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Error al subir la imagen",
    };
  }

  let product;
  try {
    product = await prisma.product.create({
      data: {
        name: data.name,
        categoryId: data.categoryId || null,
        barcode: data.barcode || null,
        purchasePrice: data.purchasePrice,
        salePrice: data.salePrice,
        stock: data.stock,
        minStock: data.minStock,
        unit: data.unit,
        qrCode: nanoid(10),
        imageUrl,
      },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { success: false, error: "Ya existe un producto con ese código de barras" };
    }
    throw err;
  }

  if (data.stock > 0) {
    await prisma.stockMovement.create({
      data: {
        productId: product.id,
        type: "ADJUSTMENT",
        quantity: data.stock,
        note: "Stock inicial",
      },
    });
  }

  revalidatePath("/inventario");
  return { success: true, data: { id: product.id } };
}

export async function updateProduct(
  id: string,
  formData: FormData
): Promise<ActionResult> {
  await requireAdmin();

  const parsed = parseProductFormData(formData);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const data: ProductInput = parsed.data;

  let imageUrl: string | undefined;
  try {
    imageUrl = await handleImageUpload(formData);
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Error al subir la imagen",
    };
  }

  try {
    await prisma.product.update({
      where: { id },
      data: {
        name: data.name,
        categoryId: data.categoryId || null,
        barcode: data.barcode || null,
        purchasePrice: data.purchasePrice,
        salePrice: data.salePrice,
        minStock: data.minStock,
        unit: data.unit,
        ...(imageUrl ? { imageUrl } : {}),
      },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { success: false, error: "Ya existe un producto con ese código de barras" };
    }
    throw err;
  }

  revalidatePath("/inventario");
  return { success: true, data: undefined };
}

export async function setProductActive(
  id: string,
  active: boolean
): Promise<ActionResult> {
  await requireAdmin();

  await prisma.product.update({ where: { id }, data: { active } });

  revalidatePath("/inventario");
  return { success: true, data: undefined };
}

export async function adjustStock(
  productId: string,
  input: StockAdjustmentInput
): Promise<ActionResult> {
  const user = await requireAdmin();

  const parsed = stockAdjustmentSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { quantity, note } = parsed.data;

  try {
    await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUniqueOrThrow({ where: { id: productId } });
      const newStock = product.stock + quantity;
      if (newStock < 0) {
        throw new Error("Stock insuficiente para este ajuste");
      }

      await tx.product.update({ where: { id: productId }, data: { stock: newStock } });
      await tx.stockMovement.create({
        data: {
          productId,
          type: "ADJUSTMENT",
          quantity,
          note,
          userId: user.id,
        },
      });
    });
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "No se pudo ajustar el stock",
    };
  }

  revalidatePath("/inventario");
  return { success: true, data: undefined };
}

export async function findProductByQrCode(scannedValue: string) {
  await requireUser();

  // El QR puede contener la URL completa (escaneada con la cámara del
  // celular fuera de la app) o solo el código; nos quedamos con lo último.
  // También soporta códigos de barras de fábrica (EAN/UPC), que no llevan "/".
  const code = scannedValue.trim().split("/").filter(Boolean).pop() ?? scannedValue;

  return prisma.product.findFirst({
    where: { OR: [{ qrCode: code }, { barcode: code }] },
    include: { category: true },
  });
}

export async function getProductQr(
  productId: string
): Promise<ActionResult<{ code: string; dataUrl: string }>> {
  await requireUser();

  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { qrCode: true },
  });

  if (!product) {
    return { success: false, error: "Producto no encontrado" };
  }

  const dataUrl = await generateQrDataUrl(productScanUrl(product.qrCode));
  return { success: true, data: { code: product.qrCode, dataUrl } };
}

export async function createCategory(
  input: CategoryInput
): Promise<ActionResult<{ id: string; name: string }>> {
  await requireAdmin();

  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const existing = await prisma.category.findUnique({
    where: { name: parsed.data.name },
  });
  if (existing) {
    return { success: false, error: "Ya existe una categoría con ese nombre" };
  }

  const category = await prisma.category.create({ data: { name: parsed.data.name } });

  revalidatePath("/inventario");
  return { success: true, data: category };
}

export async function deleteProduct(
  id: string
): Promise<ActionResult<{ deactivated: boolean }>> {
  await requireAdmin();

  try {
    await prisma.product.delete({ where: { id } });
    revalidatePath("/inventario");
    return { success: true, data: { deactivated: false } };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
      await prisma.product.update({ where: { id }, data: { active: false } });
      revalidatePath("/inventario");
      return { success: true, data: { deactivated: true } };
    }
    return { success: false, error: "No se pudo eliminar el producto" };
  }
}
