import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { CashRegisterClient } from "./cash-register-client";

export default async function CajaPage() {
  await requireUser();

  const openSession = await prisma.cashSession.findFirst({
    where: { status: "OPEN" },
    include: { openedBy: { select: { name: true } } },
  });

  let currentCashSales = 0;
  if (openSession) {
    const agg = await prisma.sale.aggregate({
      where: {
        cashSessionId: openSession.id,
        paymentMethod: "CASH",
        status: "COMPLETED",
      },
      _sum: { total: true },
    });
    currentCashSales = Number(agg._sum.total ?? 0);
  }

  const history = await prisma.cashSession.findMany({
    where: { status: "CLOSED" },
    orderBy: { closedAt: "desc" },
    take: 20,
    include: {
      openedBy: { select: { name: true } },
      closedBy: { select: { name: true } },
    },
  });

  return (
    <CashRegisterClient
      openSession={
        openSession
          ? {
              id: openSession.id,
              openedByName: openSession.openedBy.name,
              openedAt: openSession.openedAt.toISOString(),
              openingAmount: Number(openSession.openingAmount),
              currentCashSales,
            }
          : null
      }
      history={history.map((s) => ({
        id: s.id,
        openedByName: s.openedBy.name,
        closedByName: s.closedBy?.name ?? "—",
        openedAt: s.openedAt.toISOString(),
        closedAt: s.closedAt ? s.closedAt.toISOString() : null,
        openingAmount: Number(s.openingAmount),
        expectedAmount: s.expectedAmount ? Number(s.expectedAmount) : 0,
        countedAmount: s.countedAmount ? Number(s.countedAmount) : 0,
        difference: s.difference ? Number(s.difference) : 0,
      }))}
    />
  );
}
