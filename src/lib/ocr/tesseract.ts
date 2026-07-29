import { createWorker } from "tesseract.js";

export async function recognizeWithTesseract(buffer: Buffer): Promise<string> {
  const worker = await createWorker("spa+eng");
  try {
    const {
      data: { text },
    } = await worker.recognize(buffer);
    return text;
  } finally {
    await worker.terminate();
  }
}
