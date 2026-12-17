import { createClient } from '@/utils/supabase/client';

export const SUPABASE_STORAGE_S3_ENDPOINT =
  process.env.NEXT_PUBLIC_SUPABASE_STORAGE_S3_URL ||
  'https://wxewundsgnzumtwdtvtj.storage.supabase.co/storage/v1/s3';

export const MEDIA_BUCKET = 'kalasetu-media';

export async function uploadImageToSupabase(
  file: File,
  folder: 'admin' | 'seller' | 'buyer',
): Promise<string> {
  // 1. Persist locally via /api/upload so images always save and render reliably
  const formData = new FormData();
  formData.append('file', file);
  formData.append('folder', folder);

  const localRes = await fetch('/api/upload', {
    method: 'POST',
    body: formData,
  });

  if (localRes.ok) {
    const data = await localRes.json();
    if (data.url) {
      // Also mirror to Supabase Storage in background if bucket exists
      try {
        const supabase = createClient();
        const ext = file.name.split('.').pop() || 'jpg';
        const safeName = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        await supabase.storage.from(MEDIA_BUCKET).upload(safeName, file, { upsert: true });
      } catch {
        // ignore if bucket not created yet
      }
      return data.url;
    }
  }

  // 2. Fallback to direct Supabase Storage upload
  const supabase = createClient();
  const ext = file.name.split('.').pop() || 'jpg';
  const safeName = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(safeName, file, {
    cacheControl: '3600',
    upsert: true,
  });

  if (error) {
    throw new Error(`Image upload failed: ${error.message}`);
  }

  const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(safeName);
  return data.publicUrl;
}
