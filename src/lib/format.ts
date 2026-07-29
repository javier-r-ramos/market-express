export function formatMoney(value: number | string): string {
  const n = typeof value === "string" ? Number(value) : value;
  return n.toLocaleString("es", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
