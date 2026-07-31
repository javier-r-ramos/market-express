"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { toast } from "sonner";
import {
  Package,
  Plus,
  ScanLine,
  Pencil,
  SlidersHorizontal,
  QrCode,
  Search,
  FolderPlus,
  Trash2,
  FileSpreadsheet,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Role } from "@prisma/client";

import { QrScannerDialog } from "@/components/qr-scanner-dialog";
import { formatMoney } from "@/lib/format";
import { ProductFormDialog, type ProductForEdit } from "./product-form-dialog";
import { StockAdjustmentDialog } from "./stock-adjustment-dialog";
import { QrCodeDialog } from "./qr-code-dialog";
import { ImportProductsDialog } from "./import-products-dialog";
import { findProductByQrCode, createCategory, deleteProduct } from "@/server/actions/products";

type ProductRow = ProductForEdit & {
  categoryName: string | null;
  active: boolean;
};

type Category = { id: string; name: string };

export function InventoryClient({
  products,
  categories,
  role,
}: {
  products: ProductRow[];
  categories: Category[];
  role: Role;
}) {
  const router = useRouter();
  const isAdmin = role === "ADMIN";

  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductForEdit | null>(null);
  const [stockProduct, setStockProduct] = useState<ProductRow | null>(null);
  const [qrProduct, setQrProduct] = useState<ProductRow | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [notFoundCode, setNotFoundCode] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductRow | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.categoryName?.toLowerCase().includes(q) ?? false)
    );
  }, [products, search]);

  function openCreate() {
    setEditingProduct(null);
    setFormOpen(true);
  }

  function openEdit(product: ProductRow) {
    setEditingProduct(product);
    setFormOpen(true);
  }

  async function handleScan(value: string) {
    const product = await findProductByQrCode(value);
    if (!product) {
      setNotFoundCode(value.trim().split("/").filter(Boolean).pop() ?? value);
      return;
    }
    toast.success(`Producto encontrado: ${product.name}`);
    openEdit({
      id: product.id,
      name: product.name,
      categoryId: product.categoryId,
      barcode: product.barcode,
      purchasePrice: Number(product.purchasePrice),
      salePrice: Number(product.salePrice),
      stock: product.stock,
      minStock: product.minStock,
      unit: product.unit,
      imageUrl: product.imageUrl,
      categoryName: product.category?.name ?? null,
      active: product.active,
    });
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const result = await deleteProduct(deleteTarget.id);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(
        result.data.deactivated
          ? "El producto tiene historial y se desactivó en lugar de eliminarse"
          : "Producto eliminado"
      );
      setDeleteTarget(null);
      router.refresh();
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleCreateCategory() {
    const result = await createCategory({ name: newCategoryName });
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success("Categoría creada");
    setNewCategoryName("");
    setCategoryDialogOpen(false);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Inventario</h1>
          <p className="mt-1 text-muted-foreground">
            {isAdmin
              ? "Gestiona productos, stock y códigos QR."
              : "Consulta el inventario y escanea productos."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="gap-2" onClick={() => setScannerOpen(true)}>
            <ScanLine className="h-4 w-4" />
            Escanear QR
          </Button>
          {isAdmin && (
            <>
              <Button
                variant="outline"
                className="gap-2"
                onClick={() => setCategoryDialogOpen(true)}
              >
                <FolderPlus className="h-4 w-4" />
                Categoría
              </Button>
              <Button
                variant="outline"
                className="gap-2"
                onClick={() => setImportDialogOpen(true)}
              >
                <FileSpreadsheet className="h-4 w-4" />
                Importar Excel
              </Button>
              <Button className="gap-2" onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Nuevo producto
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar por nombre o categoría..."
          className="pl-8"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Producto</TableHead>
              <TableHead className="hidden sm:table-cell">Categoría</TableHead>
              <TableHead className="hidden sm:table-cell">Precio venta</TableHead>
              <TableHead>Stock</TableHead>
              {isAdmin && <TableHead className="text-right">Acciones</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={isAdmin ? 5 : 4} className="py-8 text-center text-muted-foreground">
                  No hay productos que coincidan con la búsqueda.
                </TableCell>
              </TableRow>
            )}
            {filtered.map((product) => {
              const lowStock = product.stock <= product.minStock;
              return (
                <TableRow key={product.id} className={!product.active ? "opacity-50" : ""}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
                        {product.imageUrl ? (
                          <Image
                            src={product.imageUrl}
                            alt={product.name}
                            width={40}
                            height={40}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Package className="h-5 w-5 text-muted-foreground" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium leading-tight">{product.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {product.unit}
                          {!product.active && " · inactivo"}
                        </p>
                        <p className="text-xs text-muted-foreground sm:hidden">
                          {product.categoryName ?? "Sin categoría"} · {formatMoney(product.salePrice)}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground sm:table-cell">
                    {product.categoryName ?? "—"}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">{formatMoney(product.salePrice)}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span>{product.stock}</span>
                      {lowStock && <Badge variant="warning">Bajo</Badge>}
                    </div>
                  </TableCell>
                  {isAdmin && (
                    <TableCell>
                      <div className="flex justify-end gap-0.5">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          title="Ver código QR"
                          onClick={() => setQrProduct(product)}
                        >
                          <QrCode className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          title="Ajustar stock"
                          onClick={() => setStockProduct(product)}
                        >
                          <SlidersHorizontal className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          title="Editar"
                          onClick={() => openEdit(product)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          title="Eliminar"
                          onClick={() => setDeleteTarget(product)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {isAdmin && (
        <ProductFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          categories={categories}
          product={editingProduct}
        />
      )}

      {isAdmin && stockProduct && (
        <StockAdjustmentDialog
          open={Boolean(stockProduct)}
          onOpenChange={(o) => !o && setStockProduct(null)}
          productId={stockProduct.id}
          productName={stockProduct.name}
          currentStock={stockProduct.stock}
        />
      )}

      {qrProduct && (
        <QrCodeDialog
          open={Boolean(qrProduct)}
          onOpenChange={(o) => !o && setQrProduct(null)}
          productId={qrProduct.id}
          productName={qrProduct.name}
        />
      )}

      <QrScannerDialog open={scannerOpen} onOpenChange={setScannerOpen} onScan={handleScan} />

      <Dialog open={Boolean(notFoundCode)} onOpenChange={(o) => !o && setNotFoundCode(null)}>
        <DialogContent className="sm:max-w-xs">
          <DialogHeader>
            <DialogTitle>Producto no encontrado</DialogTitle>
            <DialogDescription>
              El código <span className="font-mono">{notFoundCode}</span> no corresponde a
              ningún producto registrado.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNotFoundCode(null)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {isAdmin && (
        <ImportProductsDialog open={importDialogOpen} onOpenChange={setImportDialogOpen} />
      )}

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-xs">
          <DialogHeader>
            <DialogTitle>Eliminar producto</DialogTitle>
            <DialogDescription>
              ¿Seguro que quieres eliminar &quot;{deleteTarget?.name}&quot;? Si tiene ventas o
              facturas asociadas, se desactivará en lugar de eliminarse por completo.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancelar
            </Button>
            <Button variant="destructive" disabled={isDeleting} onClick={handleDelete}>
              {isDeleting ? "Eliminando..." : "Sí, eliminar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={categoryDialogOpen} onOpenChange={setCategoryDialogOpen}>
        <DialogContent className="sm:max-w-xs">
          <DialogHeader>
            <DialogTitle>Nueva categoría</DialogTitle>
          </DialogHeader>
          <Input
            placeholder="Nombre de la categoría"
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
          />
          <DialogFooter>
            <Button onClick={handleCreateCategory} disabled={!newCategoryName.trim()}>
              Crear
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
