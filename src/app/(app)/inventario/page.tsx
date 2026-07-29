import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { InventoryClient } from "./inventory-client";

export default async function InventarioPage() {
  const user = await requireUser();

  const [products, categories] = await Promise.all([
    prisma.product.findMany({
      orderBy: { name: "asc" },
      include: { category: true },
    }),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
  ]);

  const rows = products.map((p) => ({
    id: p.id,
    name: p.name,
    categoryId: p.categoryId,
    barcode: p.barcode,
    categoryName: p.category?.name ?? null,
    purchasePrice: Number(p.purchasePrice),
    salePrice: Number(p.salePrice),
    stock: p.stock,
    minStock: p.minStock,
    unit: p.unit,
    imageUrl: p.imageUrl,
    active: p.active,
  }));

  return (
    <InventoryClient
      products={rows}
      categories={categories.map((c) => ({ id: c.id, name: c.name }))}
      role={user.role}
    />
  );
}
