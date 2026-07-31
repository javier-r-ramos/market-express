"use client";

import { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader } from "@zxing/browser";
import type { IScannerControls } from "@zxing/browser";
import { ScanLine } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const CAMERA_TIMEOUT_MS = 8000;

function cameraErrorMessage(err: unknown): string {
  if (typeof window !== "undefined" && !navigator.mediaDevices?.getUserMedia) {
    return "Este navegador no soporta acceso a la cámara. Usa el campo de abajo para escribir el código.";
  }
  if (err instanceof DOMException) {
    if (err.name === "NotAllowedError" || err.name === "SecurityError") {
      return "Permiso de cámara denegado. Revisa los permisos del sitio en tu navegador y vuelve a intentar.";
    }
    if (err.name === "NotFoundError") {
      return "No se encontró ninguna cámara en este dispositivo.";
    }
    if (err.name === "NotReadableError") {
      return "La cámara está siendo usada por otra aplicación.";
    }
    if (err.name === "OverconstrainedError") {
      return "No se pudo configurar la cámara trasera. Intenta de nuevo.";
    }
  }
  if (err instanceof Error && err.message === "timeout") {
    return "La cámara tardó demasiado en responder. Si estás en el navegador de WhatsApp/Instagram, ábrelo en Chrome o Safari directamente.";
  }
  return "No se pudo acceder a la cámara. Usa el campo de abajo para escribir el código.";
}

export function QrScannerDialog({
  open,
  onOpenChange,
  onScan,
  title = "Escanear código",
  description = "Apunta la cámara al código QR o de barras del producto.",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onScan: (value: string) => void;
  title?: string;
  description?: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState("");

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    setError(null);
    setManualCode("");

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError(cameraErrorMessage(null));
        return;
      }

      try {
        const stream = await Promise.race([
          navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: "environment" } },
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("timeout")), CAMERA_TIMEOUT_MS)
          ),
        ]);

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        const reader = new BrowserMultiFormatReader();
        const controls = await reader.decodeFromStream(
          stream,
          videoRef.current ?? undefined,
          (result, err) => {
            if (cancelled) return;
            if (result) {
              onScan(result.getText());
              onOpenChange(false);
            }
            // NotFoundException fires continuously while no code is in frame; ignore it.
            void err;
          }
        );

        if (cancelled) {
          controls.stop();
        } else {
          controlsRef.current = controls;
        }
      } catch (err) {
        if (cancelled) return;
        setError(cameraErrorMessage(err));
      }
    }

    start();

    return () => {
      cancelled = true;
      controlsRef.current?.stop();
      controlsRef.current = null;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [open, onOpenChange, onScan]);

  function submitManualCode() {
    const value = manualCode.trim();
    if (!value) return;
    onScan(value);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ScanLine className="h-5 w-5" />
            {title}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        {error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : (
          <div className="overflow-hidden rounded-md bg-black">
            {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
            <video ref={videoRef} className="aspect-square w-full object-cover" muted playsInline />
          </div>
        )}

        <div className="space-y-2 border-t pt-3">
          <p className="text-sm text-muted-foreground">
            ¿No funciona la cámara? Escribe el código manualmente:
          </p>
          <div className="flex gap-2">
            <Input
              placeholder="Código de barras o QR"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submitManualCode()}
            />
            <Button onClick={submitManualCode} disabled={!manualCode.trim()}>
              Buscar
            </Button>
          </div>
        </div>

        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Cancelar
        </Button>
      </DialogContent>
    </Dialog>
  );
}
