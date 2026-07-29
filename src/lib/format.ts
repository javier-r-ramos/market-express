export function formatMoney(value: number | string): string {
  const n = typeof value === "string" ? Number(value) : value;
  return n.toLocaleString("es", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// Las fechas "solo calendario" (sin hora) se guardan a medianoche UTC.
// Usamos los componentes UTC al formatear para que no se corran un día
// en zonas horarias detrás de UTC (ej. America/Bogota).
export function formatDateOnly(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("es", { timeZone: "UTC" }).format(date);
}
