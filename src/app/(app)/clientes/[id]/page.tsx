import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { CustomerDetail } from "./customer-detail";

export default async function ClienteDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const user = await requireUser();

  const customer = await prisma.customer.findUnique({
    where: { id: params.id },
  });

  if (!customer) notFound();

  const [sales, payments] = await Promise.all([
    prisma.sale.findMany({
      where: { customerId: customer.id, paymentMethod: "CREDIT" },
      orderBy: { createdAt: "desc" },
      include: { items: { select: { id: true } } },
    }),
    prisma.customerPayment.findMany({
      where: { customerId: customer.id },
      orderBy: { createdAt: "desc" },
      include: { user: { select: { name: true } } },
    }),
  ]);

  return (
    <CustomerDetail
      role={user.role}
      customer={{
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
        email: customer.email,
        address: customer.address,
        notes: customer.notes,
        balance: Number(customer.balance),
        active: customer.active,
      }}
      sales={sales.map((s) => ({
        id: s.id,
        createdAt: s.createdAt.toISOString(),
        total: Number(s.total),
        status: s.status,
        itemCount: s.items.length,
      }))}
      payments={payments.map((p) => ({
        id: p.id,
        createdAt: p.createdAt.toISOString(),
        amount: Number(p.amount),
        note: p.note,
        userName: p.user?.name ?? "—",
      }))}
    />
  );
}
