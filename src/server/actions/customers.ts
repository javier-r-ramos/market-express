"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser, requireAdmin } from "@/lib/session";
import {
  customerSchema,
  paymentSchema,
  type CustomerInput,
  type PaymentInput,
} from "@/lib/validations/customer";

type ActionResult<T = undefined> =
  | { success: true; data: T }
  | { success: false; error: string };

export async function createCustomer(
  input: CustomerInput
): Promise<ActionResult<{ id: string }>> {
  await requireUser();

  const parsed = customerSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { name, phone, email, address, notes } = parsed.data;

  const customer = await prisma.customer.create({
    data: {
      name,
      phone: phone || null,
      email: email || null,
      address: address || null,
      notes: notes || null,
    },
  });

  revalidatePath("/clientes");
  return { success: true, data: { id: customer.id } };
}

export async function updateCustomer(
  id: string,
  input: CustomerInput
): Promise<ActionResult> {
  await requireUser();

  const parsed = customerSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { name, phone, email, address, notes } = parsed.data;

  await prisma.customer.update({
    where: { id },
    data: {
      name,
      phone: phone || null,
      email: email || null,
      address: address || null,
      notes: notes || null,
    },
  });

  revalidatePath("/clientes");
  revalidatePath(`/clientes/${id}`);
  return { success: true, data: undefined };
}

export async function setCustomerActive(
  id: string,
  active: boolean
): Promise<ActionResult> {
  await requireUser();

  await prisma.customer.update({ where: { id }, data: { active } });

  revalidatePath("/clientes");
  return { success: true, data: undefined };
}

export async function registerPayment(
  customerId: string,
  input: PaymentInput
): Promise<ActionResult> {
  const user = await requireUser();

  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { amount, note } = parsed.data;

  try {
    await prisma.$transaction(async (tx) => {
      const customer = await tx.customer.findUniqueOrThrow({ where: { id: customerId } });
      const newBalance = Number(customer.balance) - amount;

      await tx.customer.update({
        where: { id: customerId },
        data: { balance: newBalance },
      });

      await tx.customerPayment.create({
        data: {
          customerId,
          amount,
          note: note || null,
          userId: user.id,
        },
      });
    });
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "No se pudo registrar el abono",
    };
  }

  revalidatePath(`/clientes/${customerId}`);
  revalidatePath("/clientes");
  return { success: true, data: undefined };
}

export async function adjustCustomerBalance(
  customerId: string,
  newBalance: number,
  note: string
): Promise<ActionResult> {
  const user = await requireAdmin();

  if (!Number.isFinite(newBalance) || newBalance < 0) {
    return { success: false, error: "El saldo debe ser un número mayor o igual a 0" };
  }
  if (!note.trim()) {
    return { success: false, error: "Escribe un motivo para el ajuste" };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const customer = await tx.customer.findUniqueOrThrow({ where: { id: customerId } });
      const delta = Number(customer.balance) - newBalance;

      await tx.customer.update({ where: { id: customerId }, data: { balance: newBalance } });

      if (delta !== 0) {
        await tx.customerPayment.create({
          data: {
            customerId,
            amount: delta,
            note: `Ajuste manual: ${note}`,
            userId: user.id,
          },
        });
      }
    });
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "No se pudo ajustar el saldo",
    };
  }

  revalidatePath(`/clientes/${customerId}`);
  revalidatePath("/clientes");
  return { success: true, data: undefined };
}
