import { z } from "zod";

export const invoiceHeaderSchema = z.object({
  supplierName: z.string().optional().or(z.literal("")),
  invoiceDate: z.string().optional().or(z.literal("")),
});

export type InvoiceHeaderInput = z.infer<typeof invoiceHeaderSchema>;

export const invoiceItemSchema = z.object({
  productId: z.string().optional().or(z.literal("")),
  productName: z.string().min(1, "Requerido"),
  quantity: z.coerce.number().positive("Debe ser mayor a 0"),
  unitCost: z.coerce.number().min(0, "Debe ser mayor o igual a 0"),
});

export type InvoiceItemInput = z.infer<typeof invoiceItemSchema>;
