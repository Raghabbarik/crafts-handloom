'use client';

import { Link2, Upload } from 'lucide-react';
import { useState } from 'react';
import { uploadImageToSupabase } from '@/lib/storage';

export function ImageUploader({
  value,
  onChange,
  folder,
  label = 'Image URL or Upload',
}: {
  value: string;
  onChange: (url: string) => void;
  folder: 'admin' | 'seller' | 'buyer';
  label?: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState('');

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr('');
    setUploading(true);
    try {
      const publicUrl = await uploadImageToSupabase(file, folder);
      onChange(publicUrl);
    } catch (error: any) {
      setErr(error?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-1.5">
      {label && <div className="text-[11px] font-medium text-zinc-600">{label}</div>}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Link2 className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2.5" />
          <input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Paste image URL or upload →"
            className="w-full pl-8 pr-2.5 py-2 rounded-lg border border-zinc-300 bg-white text-xs"
          />
        </div>
        <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#9C3D24] text-white text-xs font-semibold cursor-pointer hover:bg-[#7D2E19]">
          <Upload className="w-3.5 h-3.5" />
          <span>{uploading ? 'Uploading...' : 'Upload'}</span>
          <input type="file" accept="image/*" onChange={handleFile} className="hidden" disabled={uploading} />
        </label>
      </div>
      {err && <div className="text-[11px] text-red-600">{err}</div>}
    </div>
  );
}
