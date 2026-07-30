"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import {
  openSessionSchema,
  closeSessionSchema,
  type OpenSessionInput,
  type CloseSessionInput,
} from "@/lib/validations/cash-register";

type ActionResult<T = undefined> =
  | { success: true; data: T }
  | { success: false; error: string };

export async function openCashSession(
  input: OpenSessionInput
): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();

  const parsed = openSessionSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const existing = await prisma.cashSession.findFirst({ where: { status: "OPEN" } });
  if (existing) {
    return { success: false, error: "Ya hay una caja abierta" };
  }

  const session = await prisma.cashSession.create({
    data: {
      openedById: user.id,
      openingAmount: parsed.data.openingAmount,
    },
  });

  revalidatePath("/caja");
  return { success: true, data: { id: session.id } };
}

export async function closeCashSession(
  sessionId: string,
  input: CloseSessionInput
): Promise<ActionResult> {
  const user = await requireUser();

  const parsed = closeSessionSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const session = await tx.cashSession.findUniqueOrThrow({ where: { id: sessionId } });
      if (session.status === "CLOSED") {
        throw new Error("Esta caja ya está cerrada");
      }

      const cashSales = await tx.sale.aggregate({
        where: {
          cashSessionId: sessionId,
          paymentMethod: "CASH",
          status: "COMPLETED",
        },
        _sum: { total: true },
      });

      const expectedAmount =
        Number(session.openingAmount) + Number(cashSales._sum.total ?? 0);
      const difference = parsed.data.countedAmount - expectedAmount;

      await tx.cashSession.update({
        where: { id: sessionId },
        data: {
          status: "CLOSED",
          closedById: user.id,
          closedAt: new Date(),
          expectedAmount,
          countedAmount: parsed.data.countedAmount,
          difference,
          notes: parsed.data.notes || null,
        },
      });
    });
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "No se pudo cerrar la caja",
    };
  }

  revalidatePath("/caja");
  return { success: true, data: undefined };
}
