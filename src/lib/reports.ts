import {
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
} from "date-fns";
import { prisma } from "@/lib/prisma";

export type DateRange = { from: Date; to: Date };
export type ReportPreset = "today" | "week" | "month" | "custom";

export function resolveDateRange(
  preset: ReportPreset,
  fromParam?: string,
  toParam?: string
): DateRange {
  const now = new Date();

  if (preset === "custom" && fromParam && toParam) {
    return { from: startOfDay(new Date(fromParam)), to: endOfDay(new Date(toParam)) };
  }
  if (preset === "week") {
    return { from: startOfWeek(now, { weekStartsOn: 1 }), to: endOfWeek(now, { weekStartsOn: 1 }) };
  }
  if (preset === "month") {
    return { from: startOfMonth(now), to: endOfMonth(now) };
  }
  return { from: startOfDay(now), to: endOfDay(now) };
}

export async function getSalesSummary(range: DateRange) {
  const sales = await prisma.sale.findMany({
    where: { status: "COMPLETED", createdAt: { gte: range.from, lte: range.to } },
    select: { total: true },
  });

  return {
    totalAmount: sales.reduce((sum, s) => sum + Number(s.total), 0),
    transactionCount: sales.length,
  };
}

export async function getDailySales(range: DateRange) {
  const sales = await prisma.sale.findMany({
    where: { status: "COMPLETED", createdAt: { gte: range.from, lte: range.to } },
    select: { total: true, createdAt: true },
  });

  const byDay = new Map<string, number>();
  for (const sale of sales) {
    const key = sale.createdAt.toISOString().slice(0, 10);
    byDay.set(key, (byDay.get(key) ?? 0) + Number(sale.total));
  }

  return Array.from(byDay.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, total]) => ({ date, total }));
}

export async function getTopProducts(range: DateRange, limit = 10) {
  const items = await prisma.saleItem.findMany({
    where: { sale: { status: "COMPLETED", createdAt: { gte: range.from, lte: range.to } } },
    select: {
      quantity: true,
      subtotal: true,
      product: { select: { id: true, name: true } },
    },
  });

  const byProduct = new Map<string, { name: string; quantity: number; revenue: number }>();
  for (const item of items) {
    const entry = byProduct.get(item.product.id) ?? {
      name: item.product.name,
      quantity: 0,
      revenue: 0,
    };
    entry.quantity += item.quantity;
    entry.revenue += Number(item.subtotal);
    byProduct.set(item.product.id, entry);
  }

  return Array.from(byProduct.values())
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, limit);
}

export async function getGrossProfit(range: DateRange) {
  const items = await prisma.saleItem.findMany({
    where: { sale: { status: "COMPLETED", createdAt: { gte: range.from, lte: range.to } } },
    select: { quantity: true, unitPrice: true, product: { select: { purchasePrice: true } } },
  });

  let revenue = 0;
  let cost = 0;
  for (const item of items) {
    revenue += Number(item.unitPrice) * item.quantity;
    cost += Number(item.product.purchasePrice) * item.quantity;
  }

  return { revenue, cost, profit: revenue - cost };
}

export async function getExpenses(range: DateRange) {
  const invoices = await prisma.invoice.findMany({
    where: { status: "CONFIRMED", confirmedAt: { gte: range.from, lte: range.to } },
    select: { total: true },
  });

  return invoices.reduce((sum, invoice) => sum + Number(invoice.total ?? 0), 0);
}

export async function getStockMovementBalance(range: DateRange) {
  const grouped = await prisma.stockMovement.groupBy({
    by: ["type"],
    where: { createdAt: { gte: range.from, lte: range.to } },
    _sum: { quantity: true },
  });

  const byType = Object.fromEntries(grouped.map((g) => [g.type, g._sum.quantity ?? 0]));

  return {
    entradasPorFacturas: byType.INVOICE ?? 0,
    salidasPorVentas: -(byType.SALE ?? 0),
    ajustes: byType.ADJUSTMENT ?? 0,
  };
}
