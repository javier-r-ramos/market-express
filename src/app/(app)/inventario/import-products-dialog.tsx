"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileSpreadsheet, Loader2, Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { importProductsFromSpreadsheet } from "@/server/actions/products";

type ImportSummary = {
  created: number;
  updated: number;
  errors: { row: number; reason: string }[];
};

const TEMPLATE_HEADERS = [
  "nombre",
  "categoria",
  "precio_compra",
  "precio_venta",
  "stock",
  "unidad",
  "codigo_barras",
];

function downloadTemplate() {
  const csv = [
    TEMPLATE_HEADERS.join(","),
    "Arroz 1kg,Abarrotes,3800,5000,20,unidad,",
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "plantilla_inventario.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export function ImportProductsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleImport() {
    const file = fileInputRef.current?.files?.[0];
    if (!file) {
      toast.error("Selecciona un archivo Excel o CSV");
      return;
    }

    setIsLoading(true);
    setSummary(null);
    try {
      const formData = new FormData();
      formData.set("file", file);
      const result = await importProductsFromSpreadsheet(formData);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      setSummary(result.data);
      if (fileInputRef.current) fileInputRef.current.value = "";
      toast.success("Importación completada");
      router.refresh();
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setSummary(null);
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Importar productos desde Excel/CSV</DialogTitle>
          <DialogDescription>
            Columnas esperadas: nombre, categoria, precio_compra, precio_venta, stock,
            unidad, codigo_barras (opcional). Si el nombre o código de barras ya existe,
            se actualiza el precio y se suma el stock en vez de crear un producto nuevo.
          </DialogDescription>
        </DialogHeader>

        <button
          type="button"
          onClick={downloadTemplate}
          className="flex items-center gap-2 text-sm text-primary hover:underline"
        >
          <Download className="h-4 w-4" />
          Descargar plantilla de ejemplo (.csv)
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-sm file:font-medium"
        />

        {summary && (
          <div className="space-y-2 rounded-md border p-3 text-sm">
            <p>
              <span className="font-medium text-success">{summary.created}</span> creados,{" "}
              <span className="font-medium text-primary">{summary.updated}</span> actualizados
              {summary.errors.length > 0 && (
                <>
                  , <span className="font-medium text-destructive">{summary.errors.length}</span>{" "}
                  con error
                </>
              )}
            </p>
            {summary.errors.length > 0 && (
              <ul className="max-h-32 space-y-1 overflow-y-auto text-xs text-muted-foreground">
                {summary.errors.map((e, i) => (
                  <li key={i}>
                    Fila {e.row}: {e.reason}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
          <Button className="gap-2" disabled={isLoading} onClick={handleImport}>
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Importando...
              </>
            ) : (
              <>
                <FileSpreadsheet className="h-4 w-4" />
                Importar
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
