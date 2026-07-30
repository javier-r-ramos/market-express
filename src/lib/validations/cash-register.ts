import { z } from "zod";

export const openSessionSchema = z.object({
  openingAmount: z.coerce.number().min(0, "Debe ser mayor o igual a 0"),
});

export type OpenSessionInput = z.infer<typeof openSessionSchema>;

export const closeSessionSchema = z.object({
  countedAmount: z.coerce.number().min(0, "Debe ser mayor o igual a 0"),
  notes: z.string().optional().or(z.literal("")),
});

export type CloseSessionInput = z.infer<typeof closeSessionSchema>;
