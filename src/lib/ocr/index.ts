import { recognizeWithTesseract } from "./tesseract";
import { recognizeWithGoogleVision } from "./google-vision";

export async function runOcr(buffer: Buffer): Promise<string> {
  const provider = process.env.OCR_PROVIDER ?? "tesseract";

  if (provider === "google-vision") {
    return recognizeWithGoogleVision(buffer);
  }

  return recognizeWithTesseract(buffer);
}
