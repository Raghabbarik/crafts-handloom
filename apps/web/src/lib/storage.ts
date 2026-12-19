import { createClient } from '@/utils/supabase/client';

export const SUPABASE_STORAGE_S3_ENDPOINT =
  process.env.NEXT_PUBLIC_SUPABASE_STORAGE_S3_URL ||
  'https://wxewundsgnzumtwdtvtj.storage.supabase.co/storage/v1/s3';

export const MEDIA_BUCKET = 'kalasetu-media';

export async function uploadImageToSupabase(
  file: File,
  folder: 'admin' | 'seller' | 'buyer' | 'public-gallery',
  ownerId?: string,
): Promise<string> {
  const safeOwner = (ownerId || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 80);

  // For seller/buyer/public-gallery uploads, always go through /api/gallery first
  // so the uploaded file is strictly scoped AND indexed into that owner's private gallery.
  if (folder === 'seller' || folder === 'buyer' || folder === 'public-gallery') {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', folder);
    if (folder === 'seller' || folder === 'buyer') {
      formData.append('scope', folder);
      if (safeOwner) formData.append('ownerId', safeOwner);
    }

    const res = await fetch('/api/gallery', {
      method: 'POST',
      body: formData,
    });
    const payload = await res.json().catch(() => ({}));
    if (res.ok && payload?.url) {
      return payload.url;
    }
  }

  // Direct Supabase upload path (used for admin or fallback)
  const supabase = createClient();
  const ext = file.name.split('.').pop()?.replace(/[^a-z0-9]/gi, '') || 'jpg';
  const prefix =
    (folder === 'seller' || folder === 'buyer') && safeOwner
      ? `${folder}s/${safeOwner}`
      : folder;
  const safeName = `${prefix}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(safeName, file, {
    cacheControl: '31536000',
    upsert: false,
    contentType: file.type || 'image/jpeg',
  });

  if (!error) {
    const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(safeName);
    if (data?.publicUrl) {
      return data.publicUrl;
    }
  }

  // Fallback via server-side Supabase Storage upload route
  const formData = new FormData();
  formData.append('file', file);
  formData.append('folder', prefix);

  const res = await fetch('/api/upload', {
    method: 'POST',
    body: formData,
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok || !payload?.url) {
    throw new Error(payload?.error || error?.message || 'Image upload failed');
  }

  return payload.url;
}
