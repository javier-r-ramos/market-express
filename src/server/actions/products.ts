"use server";

import { nanoid } from "nanoid";
import * as XLSX from "xlsx";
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

const HEADER_ALIASES: Record<string, string> = {
  nombre: "name",
  name: "name",
  producto: "name",
  categoria: "category",
  category: "category",
  precio_compra: "purchasePrice",
  preciocompra: "purchasePrice",
  purchaseprice: "purchasePrice",
  costo: "purchasePrice",
  precio_venta: "salePrice",
  precioventa: "salePrice",
  saleprice: "salePrice",
  precio: "salePrice",
  stock: "stock",
  cantidad: "stock",
  unidad: "unit",
  unit: "unit",
  codigo_barras: "barcode",
  codigobarras: "barcode",
  barcode: "barcode",

};

function normalizeHeader(header: string): string {
  return header
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
}

function normalizeRow(row: Record<string, unknown>) {
  const normalized: Record<string, string> = {};
  for (const [key, value] of Object.entries(row)) {
    const canonical = HEADER_ALIASES[normalizeHeader(key)];
    if (!canonical) continue;
    normalized[canonical] = String(value ?? "").trim();
  }
  return normalized;
}

type ImportSummary = {
  created: number;
  updated: number;
  errors: { row: number; reason: string }[];
};

export async function importProductsFromSpreadsheet(
  formData: FormData
): Promise<ActionResult<ImportSummary>> {
  const user = await requireAdmin();

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { success: false, error: "Selecciona un archivo Excel o CSV" };
  }

  let rows: Record<string, unknown>[];
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const firstSheet = workbook.SheetNames[0];
    if (!firstSheet) throw new Error("El archivo no tiene hojas");
    rows = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheet], { defval: "" });
  } catch {
    return { success: false, error: "No se pudo leer el archivo. Verifica que sea .xlsx o .csv" };
  }

  if (rows.length === 0) {
    return { success: false, error: "El archivo no tiene filas de datos" };
  }

  const summary: ImportSummary = { created: 0, updated: 0, errors: [] };
  const categoryCache = new Map<string, string>();

  async function resolveCategoryId(categoryName: string): Promise<string | null> {
    const name = categoryName.trim();
    if (!name) return null;
    const cached = categoryCache.get(name.toLowerCase());
    if (cached) return cached;
    const category = await prisma.category.upsert({
      where: { name },
      update: {},
      create: { name },
    });
    categoryCache.set(name.toLowerCase(), category.id);
    return category.id;
  }

  for (let i = 0; i < rows.length; i++) {
    const rowNumber = i + 2; // +1 por índice base 1, +1 por la fila de encabezados
    const row = normalizeRow(rows[i]);

    const name = row.name?.trim();
    if (!name) {
      summary.errors.push({ row: rowNumber, reason: "Falta el nombre del producto" });
      continue;
    }

    const salePrice = row.salePrice ? Number(row.salePrice) : NaN;
    if (!Number.isFinite(salePrice) || salePrice < 0) {
      summary.errors.push({ row: rowNumber, reason: "Precio de venta inválido" });
      continue;
    }

    const purchasePrice = row.purchasePrice ? Number(row.purchasePrice) : 0;
    if (!Number.isFinite(purchasePrice) || purchasePrice < 0) {
      summary.errors.push({ row: rowNumber, reason: "Precio de compra inválido" });
      continue;
    }

    const stockQty = row.stock ? Math.round(Number(row.stock)) : 0;
    if (!Number.isFinite(stockQty) || stockQty < 0) {
      summary.errors.push({ row: rowNumber, reason: "Stock inválido" });
      continue;
    }

    const unit = row.unit?.trim() || "unidad";
    const barcode = row.barcode?.trim() || null;

    try {
      const categoryId = row.category ? await resolveCategoryId(row.category) : null;

      const existing = barcode
        ? await prisma.product.findUnique({ where: { barcode } })
        : await prisma.product.findFirst({
            where: { name: { equals: name, mode: "insensitive" } },
          });

      if (existing) {
        await prisma.$transaction(async (tx) => {
          await tx.product.update({
            where: { id: existing.id },
            data: {
              purchasePrice,
              salePrice,
              unit,
              categoryId: categoryId ?? existing.categoryId,
              barcode: existing.barcode ?? barcode,
              stock: { increment: stockQty },
            },
          });
          if (stockQty > 0) {
            await tx.stockMovement.create({
              data: {
                productId: existing.id,
                type: "ADJUSTMENT",
                quantity: stockQty,
                note: "Importación desde Excel/CSV",
                userId: user.id,
              },
            });
          }
        });
        summary.updated++;
      } else {
        await prisma.$transaction(async (tx) => {
          const product = await tx.product.create({
            data: {
              name,
              categoryId,
              barcode,
              purchasePrice,
              salePrice,
              stock: stockQty,
              minStock: 0,
              unit,
              qrCode: nanoid(10),
            },
          });
          if (stockQty > 0) {
            await tx.stockMovement.create({
              data: {
                productId: product.id,
                type: "ADJUSTMENT",
                quantity: stockQty,
                note: "Importación desde Excel/CSV",
                userId: user.id,
              },
            });
          }
        });
        summary.created++;
      }
    } catch (err) {
      const reason =
        err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002"
          ? "Ya existe un producto con ese código de barras"
          : "No se pudo guardar esta fila";
      summary.errors.push({ row: rowNumber, reason });
    }
  }

  revalidatePath("/inventario");
  return { success: true, data: summary };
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
