import { z } from "zod";

export const customerSchema = z.object({
  name: z.string().min(2, "El nombre debe tener al menos 2 caracteres"),
  phone: z.string().optional().or(z.literal("")),
  email: z.string().email("Email inválido").optional().or(z.literal("")),
  address: z.string().optional().or(z.literal("")),
  notes: z.string().optional().or(z.literal("")),
});

export type CustomerInput = z.infer<typeof customerSchema>;

export const paymentSchema = z.object({
  amount: z.coerce.number().positive("Debe ser mayor a 0"),
  note: z.string().optional().or(z.literal("")),
});

export type PaymentInput = z.infer<typeof paymentSchema>;

export const adjustBalanceSchema = z.object({
  newBalance: z.coerce.number().min(0, "El saldo debe ser mayor o igual a 0"),
  note: z.string().min(1, "Escribe un motivo para el ajuste"),
});

export type AdjustBalanceInput = z.infer<typeof adjustBalanceSchema>;
