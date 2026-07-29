"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Download, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getProductQr } from "@/server/actions/products";

export function QrCodeDialog({
  open,
  onOpenChange,
  productId,
  productName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productId: string;
  productName: string;
}) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setDataUrl(null);
      setCode(null);
      return;
    }
    getProductQr(productId).then((result) => {
      if (result.success) {
        setDataUrl(result.data.dataUrl);
        setCode(result.data.code);
      }
    });
  }, [open, productId]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xs">
        <DialogHeader>
          <DialogTitle>Código QR</DialogTitle>
          <DialogDescription>
            {productName}. Imprime y pega esta etiqueta en el estante.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-3">
          {dataUrl ? (
            <>
              <Image
                src={dataUrl}
                alt={`QR de ${productName}`}
                width={240}
                height={240}
                unoptimized
              />
              <p className="font-mono text-xs text-muted-foreground">{code}</p>
              <Button asChild variant="outline" size="sm" className="gap-2">
                <a href={dataUrl} download={`qr-${code}.png`}>
                  <Download className="h-4 w-4" />
                  Descargar
                </a>
              </Button>
            </>
          ) : (
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
