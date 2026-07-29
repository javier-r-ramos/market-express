"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { toast } from "sonner";
import { Camera, Loader2, Receipt } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { createInvoiceFromPhoto } from "@/server/actions/invoices";

export function UploadInvoiceForm() {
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
