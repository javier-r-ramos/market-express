import QRCode from "qrcode";

export function productScanUrl(qrCode: string): string {
  const base = process.env.NEXTAUTH_URL ?? "http://localhost:3000";
  return `${base}/inventario/producto/${qrCode}`;
}

export async function generateQrDataUrl(value: string): Promise<string> {
  return QRCode.toDataURL(value, {
    margin: 1,
    width: 320,
    errorCorrectionLevel: "M",
  });
}
