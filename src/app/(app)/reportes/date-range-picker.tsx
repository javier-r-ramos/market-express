"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const PRESETS: { value: string; label: string }[] = [
  { value: "today", label: "Hoy" },
  { value: "week", label: "Esta semana" },
  { value: "month", label: "Este mes" },
];

export function DateRangePicker({
  preset,
  from,
  to,
}: {
  preset: string;
  from?: string;
  to?: string;
}) {
  const router = useRouter();
  const [customFrom, setCustomFrom] = useState(from ?? "");
  const [customTo, setCustomTo] = useState(to ?? "");
  const [showCustom, setShowCustom] = useState(preset === "custom");

  function applyPreset(value: string) {
    setShowCustom(false);
    router.push(`/reportes?preset=${value}`);
  }

  function applyCustom() {
    if (!customFrom || !customTo) return;
    router.push(`/reportes?preset=custom&from=${customFrom}&to=${customTo}`);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {PRESETS.map((p) => (
        <Button
          key={p.value}
          size="sm"
          variant={preset === p.value ? "default" : "outline"}
          onClick={() => applyPreset(p.value)}
        >
          {p.label}
        </Button>
      ))}
      <Button
        size="sm"
        variant={preset === "custom" ? "default" : "outline"}
        onClick={() => setShowCustom((v) => !v)}
      >
        Personalizado
      </Button>

      {showCustom && (
        <div className={cn("flex items-center gap-2")}>
          <Input
            type="date"
            className="w-36"
            value={customFrom}
            onChange={(e) => setCustomFrom(e.target.value)}
          />
          <span className="text-muted-foreground">–</span>
          <Input
            type="date"
            className="w-36"
            value={customTo}
            onChange={(e) => setCustomTo(e.target.value)}
          />
          <Button size="sm" onClick={applyCustom} disabled={!customFrom || !customTo}>
            Aplicar
          </Button>
        </div>
      )}
    </div>
  );
}
