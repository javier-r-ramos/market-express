import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export const STORAGE_BUCKET = process.env.SUPABASE_STORAGE_BUCKET ?? "market-express";

// Cliente con permisos de administrador. Solo se usa en el servidor
// (server actions / route handlers), nunca se expone al navegador.
export const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false },
});

let bucketReady: Promise<void> | null = null;

export function ensureStorageBucket() {
  if (!bucketReady) {
    bucketReady = (async () => {
      const { data: buckets } = await supabaseAdmin.storage.listBuckets();
      const exists = buckets?.some((b) => b.name === STORAGE_BUCKET);
      if (!exists) {
        await supabaseAdmin.storage.createBucket(STORAGE_BUCKET, {
          public: true,
          fileSizeLimit: "5MB",
        });
      }
    })();
  }
  return bucketReady;
}

export async function uploadImage(
  folder: "products" | "invoices",
  fileName: string,
  file: Buffer,
  contentType: string
): Promise<string> {
  await ensureStorageBucket();

  const path = `${folder}/${fileName}`;
  const { error } = await supabaseAdmin.storage
    .from(STORAGE_BUCKET)
    .upload(path, file, { contentType, upsert: true });

  if (error) {
    throw new Error(`Error al subir la imagen: ${error.message}`);
  }

  const { data } = supabaseAdmin.storage.from(STORAGE_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}
