'use client';

import { FolderOpen, Image as ImageIcon, Link2, Upload, X } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { uploadImageToSupabase } from '@/lib/storage';
import { SkeletonImage, isValidLiveImageUrl } from '@/components/SkeletonImage';

interface GalleryItem {
  name: string;
  path: string;
  folder: string;
  url: string;
}

export function ImageUploader({
  value,
  onChange,
  folder,
  ownerId,
  label = 'Upload Image, Choose from Gallery, or Paste URL',
}: {
  value: string;
  onChange: (url: string) => void;
  folder: 'admin' | 'seller' | 'buyer' | 'public-gallery';
  ownerId?: string;
  label?: string;
}) {
  const { user } = useApp();
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState('');
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);
  const [galleryFilter, setGalleryFilter] = useState<string>('all');

  const isPrivateUserScope = folder === 'seller' || folder === 'buyer';
  const effectiveOwnerId = ownerId || (isPrivateUserScope ? user?.id || user?.seller?.id || '' : '');

  const convertToWebpIfImage = async (file: File): Promise<File> => {
    const convertible = ['image/jpeg', 'image/jpg', 'image/png', 'image/bmp', 'image/tiff'];
    if (!convertible.includes(file.type.toLowerCase())) return file;
    try {
      const bitmap = await createImageBitmap(file);
      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return file;
      ctx.drawImage(bitmap, 0, 0, w, h);
      bitmap.close?.();
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/webp', 0.84),
      );
      if (!blob || blob.size >= file.size) return file;
      const baseName = file.name.replace(/\.[^.]+$/, '');
      return new File([blob], `${baseName}.webp`, { type: 'image/webp' });
    } catch {
      return file;
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    setErr('');
    setUploading(true);
    try {
      const file = await convertToWebpIfImage(rawFile);
      const publicUrl = await uploadImageToSupabase(file, folder, effectiveOwnerId);
      onChange(publicUrl);
    } catch (error: any) {
      setErr(error?.message || 'Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const openGallery = async () => {
    setGalleryOpen(true);
    setGalleryLoading(true);
    try {
      let queryUrl = '/api/gallery';
      if (isPrivateUserScope) {
        if (!effectiveOwnerId) {
          setGalleryItems([]);
          setGalleryLoading(false);
          return;
        }
        queryUrl = `/api/gallery?scope=${encodeURIComponent(folder)}&ownerId=${encodeURIComponent(effectiveOwnerId)}`;
      } else if (folder === 'public-gallery') {
        queryUrl = '/api/gallery?folder=public-gallery';
      }
      const res = await fetch(queryUrl, { cache: 'no-store' });
      const data = await res.json();
      setGalleryItems(Array.isArray(data?.items) ? data.items : []);
    } catch {
      setGalleryItems([]);
    } finally {
      setGalleryLoading(false);
    }
  };

  const hasValidUrl = isValidLiveImageUrl(value);
  const filteredItems = isPrivateUserScope || folder === 'public-gallery' || galleryFilter === 'all'
    ? galleryItems
    : galleryItems.filter((i) => i.folder === galleryFilter);

  const galleryTitle = isPrivateUserScope
    ? folder === 'seller'
      ? 'My Seller Gallery'
      : 'My Uploaded Images'
    : folder === 'public-gallery'
      ? 'Public Gallery Images'
      : 'Select from Admin Media Gallery';

  const gallerySubtitle = isPrivateUserScope
    ? 'Private library — only images you uploaded appear here. Admin images are kept separate.'
    : folder === 'public-gallery'
      ? 'Images curated exclusively for the public /gallery page.'
      : 'Pick any previously uploaded admin image, icon, or logo.';

  return (
    <div className="space-y-2">
      {label && <div className="text-[11px] font-semibold text-zinc-700">{label}</div>}
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-10 h-10 rounded-lg border border-zinc-200 overflow-hidden shrink-0 bg-white/60 backdrop-blur-md flex items-center justify-center">
          {hasValidUrl ? (
            <SkeletonImage src={value} alt="Preview" />
          ) : (
            <ImageIcon className="w-4 h-4 text-zinc-400" />
          )}
        </div>

        <label className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#9C3D24] text-white text-[11px] font-semibold cursor-pointer hover:bg-[#7D2E19] shrink-0">
          <Upload className="w-3.5 h-3.5" />
          <span>{uploading ? 'Uploading...' : 'Upload'}</span>
          <input
            type="file"
            accept="image/*"
            onChange={handleFile}
            className="hidden"
            disabled={uploading}
          />
        </label>

        <button
          type="button"
          onClick={openGallery}
          className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-zinc-900 text-white text-[11px] font-semibold hover:bg-zinc-800 shrink-0"
        >
          <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
          <span>{isPrivateUserScope ? 'My Gallery' : 'Gallery'}</span>
        </button>

        <div className="relative flex-1 min-w-[160px]">
          <Link2 className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2.5" />
          <input
            value={hasValidUrl ? value : ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Or paste Image URL (https://...)"
            className="w-full pl-8 pr-2.5 py-2 rounded-lg border border-zinc-300 bg-white text-xs"
          />
        </div>
      </div>
      {err && <div className="text-[11px] text-red-600">{err}</div>}

      {galleryOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-zinc-200 max-w-2xl w-full p-5 space-y-4 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <div>
                <h4 className="text-sm font-bold text-zinc-900">{galleryTitle}</h4>
                <p className="text-[11px] text-zinc-500">{gallerySubtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setGalleryOpen(false)}
                className="p-1.5 rounded-lg hover:bg-zinc-100 text-zinc-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {folder === 'admin' && (
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {[
                  ['all', 'All'],
                  ['admin', 'Images'],
                  ['icons', 'Icons'],
                  ['logos', 'Logos'],
                ].map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setGalleryFilter(k)}
                    className={`px-2.5 py-1 rounded-full font-semibold border ${
                      galleryFilter === k
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-zinc-50 text-zinc-600 border-zinc-200'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}

            <div className="flex-1 overflow-y-auto">
              {galleryLoading ? (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                    <div key={i} className="h-24 rounded-xl bg-zinc-100 animate-pulse" />
                  ))}
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-500">
                  {isPrivateUserScope
                    ? 'You have not uploaded any images yet. Click Upload above to add your own images.'
                    : 'No images in this folder yet. Upload an image above.'}
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                  {filteredItems.map((item) => (
                    <button
                      key={item.path || item.url}
                      type="button"
                      onClick={() => {
                        onChange(item.url);
                        setGalleryOpen(false);
                      }}
                      className="group rounded-xl border border-zinc-200 overflow-hidden bg-zinc-50 hover:border-[#9C3D24] text-left transition"
                    >
                      <div className="h-20 w-full overflow-hidden">
                        <SkeletonImage src={item.url} alt={item.name} />
                      </div>
                      <div className="p-1.5 text-[10px] truncate text-zinc-600 font-medium">
                        {item.name}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
