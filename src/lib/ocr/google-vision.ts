import { ImageAnnotatorClient } from "@google-cloud/vision";

let client: ImageAnnotatorClient | null = null;

function getClient(): ImageAnnotatorClient {
  if (client) return client;

  const raw = process.env.GOOGLE_VISION_CREDENTIALS_JSON;
  if (!raw) {
    throw new Error(
      "GOOGLE_VISION_CREDENTIALS_JSON no está configurado. Define esta variable o usa OCR_PROVIDER=tesseract."
    );
  }

  const credentials = JSON.parse(raw);
  client = new ImageAnnotatorClient({ credentials });
  return client;
}

export async function recognizeWithGoogleVision(buffer: Buffer): Promise<string> {
  const [result] = await getClient().textDetection({ image: { content: buffer } });
  return result.fullTextAnnotation?.text ?? "";
}
