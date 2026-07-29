import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { ProductScanDetail } from "./product-scan-detail";

export default async function ProductScanPage({
  params,
}: {
  params: { qrCode: string };
}) {
  const user = await requireUser();

  const product = await prisma.product.findUnique({
    where: { qrCode: params.qrCode },
    include: { category: true },
  });

  if (!product) notFound();

  return (
    <ProductScanDetail
      role={user.role}
      product={{
        id: product.id,
        name: product.name,
        categoryName: product.category?.name ?? null,
        purchasePrice: Number(product.purchasePrice),
        salePrice: Number(product.salePrice),
        stock: product.stock,
        minStock: product.minStock,
        unit: product.unit,
        imageUrl: product.imageUrl,
        active: product.active,
      }}
    />
  );
}
