import { z } from "zod";

export const productSchema = z.object({
  name: z.string().min(2, "El nombre debe tener al menos 2 caracteres"),
  categoryId: z.string().optional().or(z.literal("")),
  barcode: z.string().optional().or(z.literal("")),
  purchasePrice: z.coerce.number().min(0, "Debe ser mayor o igual a 0"),
  salePrice: z.coerce.number().min(0, "Debe ser mayor o igual a 0"),
  stock: z.coerce.number().int().min(0, "Debe ser mayor o igual a 0"),
  minStock: z.coerce.number().int().min(0, "Debe ser mayor o igual a 0"),
  unit: z.string().min(1, "Requerido"),
});

export type ProductInput = z.infer<typeof productSchema>;

export const categorySchema = z.object({
  name: z.string().min(2, "El nombre debe tener al menos 2 caracteres"),
});

export type CategoryInput = z.infer<typeof categorySchema>;

export const stockAdjustmentSchema = z.object({
  quantity: z.coerce
    .number()
    .int()
    .refine((v) => v !== 0, "La cantidad no puede ser 0"),
  note: z.string().min(1, "Agrega una nota explicando el ajuste"),
});

export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>;
