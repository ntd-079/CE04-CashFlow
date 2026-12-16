import { createClient, type SupabaseClient } from "@supabase/supabase-js";

function normalizeSupabaseUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    return new URL(trimmed).origin;
  } catch {
    return trimmed.replace(/\/rest\/v1\/?$/, "").replace(/\/+$/, "");
  }
}

const supabaseUrl = normalizeSupabaseUrl(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
);
const supabaseAnonKey = (
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ""
).trim();

export const supabasePublicUrl = supabaseUrl;
export const supabasePublicKey = supabaseAnonKey;
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

const SLIP_BUCKET = "slips";

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(",");
  const mimeMatch = header.match(/data:(.*?);base64/);
  const mimeType = mimeMatch ? mimeMatch[1] : "image/jpeg";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export async function uploadSlipToStorage(
  slipDataUrl: string,
  txId: string
): Promise<string> {
  if (!supabase || !slipDataUrl.startsWith("data:")) {
    return slipDataUrl;
  }

  const blob = dataUrlToBlob(slipDataUrl);
  const ext = blob.type.includes("png")
    ? "png"
    : blob.type.includes("webp")
      ? "webp"
      : "jpg";
  const filePath = `${txId}-${Date.now()}.${ext}`;

  const { error } = await supabase.storage
    .from(SLIP_BUCKET)
    .upload(filePath, blob, {
      contentType: blob.type,
      upsert: true,
    });

  if (error) {
    throw error;
  }

  const { data } = supabase.storage.from(SLIP_BUCKET).getPublicUrl(filePath);
  return data.publicUrl;
}

export async function deleteSlipFromStorage(publicUrl?: string): Promise<void> {
  if (!supabase || !publicUrl) return;
  const marker = `/storage/v1/object/public/${SLIP_BUCKET}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return;

  const filePath = decodeURIComponent(publicUrl.slice(idx + marker.length));
  if (!filePath) return;

  await supabase.storage.from(SLIP_BUCKET).remove([filePath]);
}
