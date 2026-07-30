"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { toast } from "sonner";
import { Camera, Loader2, Receipt, FileEdit } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { createInvoiceFromPhoto, createManualInvoice } from "@/server/actions/invoices";

function PhotoInvoiceForm() {
  const router = useRouter();
  const [preview, setPreview] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreview(URL.createObjectURL(file));
  }

  async function handleSubmit() {
    const file = fileInputRef.current?.files?.[0];
    if (!file) {
      toast.error("Selecciona una foto de la factura");
      return;
    }

    setIsLoading(true);
    try {
      const formData = new FormData();
      formData.set("image", file);

      const result = await createInvoiceFromPhoto(formData);
      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success("Factura procesada. Revisa los datos antes de confirmar.");
      router.push(`/facturas/${result.data.id}`);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Card>
      <CardContent className="space-y-4 pt-6">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-md border border-dashed bg-muted"
        >
          {preview ? (
            <Image
              src={preview}
              alt="Vista previa de la factura"
              width={400}
              height={300}
              className="h-full w-full object-contain"
              unoptimized
            />
          ) : (
            <div className="flex flex-col items-center gap-2 text-muted-foreground">
              <Receipt className="h-10 w-10" />
              <span className="text-sm">Toca para tomar o subir una foto</span>
            </div>
          )}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFileChange}
        />
        <Button
          className="w-full gap-2"
          onClick={handleSubmit}
          disabled={isLoading || !preview}
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Procesando factura...
            </>
          ) : (
            <>
              <Camera className="h-4 w-4" />
              Procesar factura
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}

function ManualInvoiceForm() {
  const router = useRouter();
  const [supplierName, setSupplierName] = useState("");
  const [invoiceDate, setInvoiceDate] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit() {
    setIsLoading(true);
    try {
      const result = await createManualInvoice({ supplierName, invoiceDate });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Factura creada. Agrega los productos.");
      router.push(`/facturas/${result.data.id}`);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Card>
      <CardContent className="space-y-4 pt-6">
        <div className="flex flex-col items-center gap-2 py-4 text-muted-foreground">
          <FileEdit className="h-10 w-10" />
          <span className="text-sm text-center">
            Registra la factura sin foto e ingresa los productos manualmente.
          </span>
        </div>
        <div>
          <label className="text-sm font-medium">Proveedor (opcional)</label>
          <Input
            value={supplierName}
            onChange={(e) => setSupplierName(e.target.value)}
            placeholder="Nombre del proveedor"
          />
        </div>
        <div>
          <label className="text-sm font-medium">Fecha (opcional)</label>
          <Input
            type="date"
            value={invoiceDate}
            onChange={(e) => setInvoiceDate(e.target.value)}
          />
        </div>
        <Button className="w-full gap-2" onClick={handleSubmit} disabled={isLoading}>
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Creando...
            </>
          ) : (
            <>
              <FileEdit className="h-4 w-4" />
              Crear factura manual
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}

export function NewInvoiceForm() {
  return (
    <Tabs defaultValue="photo">
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="photo">Con foto</TabsTrigger>
        <TabsTrigger value="manual">Manual</TabsTrigger>
      </TabsList>
      <TabsContent value="photo" className="mt-4">
        <PhotoInvoiceForm />
      </TabsContent>
      <TabsContent value="manual" className="mt-4">
        <ManualInvoiceForm />
      </TabsContent>
    </Tabs>
  );
}
