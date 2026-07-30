import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PosClient } from "./pos-client";
import { SalesHistory } from "./sales-history";

export default async function VentasPage() {
  const user = await requireUser();

  const [products, sales, customers] = await Promise.all([
    prisma.product.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        salePrice: true,
        stock: true,
        unit: true,
        imageUrl: true,
        qrCode: true,
      },
    }),
    prisma.sale.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
      include: {
        user: { select: { name: true } },
        customer: { select: { name: true } },
        items: { select: { id: true } },
      },
    }),
    prisma.customer.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <div className="space-y-8">
      <PosClient
        products={products.map((p) => ({
          id: p.id,
          name: p.name,
          salePrice: Number(p.salePrice),
          stock: p.stock,
          unit: p.unit,
          imageUrl: p.imageUrl,
          qrCode: p.qrCode,
        }))}
        customers={customers}
      />

      <SalesHistory
        role={user.role}
        sales={sales.map((s) => ({
          id: s.id,
          createdAt: s.createdAt.toISOString(),
          userName: s.user.name,
          customerName: s.customer?.name ?? null,
          paymentMethod: s.paymentMethod,
          total: Number(s.total),
          status: s.status,
          itemCount: s.items.length,
        }))}
      />
    </div>
  );
}
