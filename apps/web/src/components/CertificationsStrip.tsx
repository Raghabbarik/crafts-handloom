'use client';

import { Award, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import { SkeletonImage, isValidLiveImageUrl } from '@/components/SkeletonImage';
import { CertificationConfig } from '@/lib/site-settings';

export function CertificationsStrip({
  certifications,
  title = 'Verified Platform Certifications',
  subtitle = 'Official recognitions and authenticity standards backing KalaSetu artisans & crafts.',
}: {
  certifications: CertificationConfig[];
  title?: string;
  subtitle?: string;
}) {
  const [preview, setPreview] = useState<CertificationConfig | null>(null);

  if (!Array.isArray(certifications) || certifications.length === 0) {
    return null;
  }

  return (
    <section className="max-w-[1320px] mx-auto px-4 sm:px-8 py-4 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#9C3D24]">
            <ShieldCheck className="w-3.5 h-3.5" /> Authenticity &amp; Trust
          </div>
          <h2 className="font-serif-display text-2xl font-bold text-[#241610] mt-0.5">
            {title}
          </h2>
          <p className="text-xs text-[#6F5E53] mt-0.5">{subtitle}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {certifications.map((cert) => (
          <button
            key={cert.id}
            type="button"
            onClick={() => setPreview(cert)}
            className="text-left bg-white rounded-2xl border border-[#E7DCCB] hover:border-[#9C3D24] p-4 shadow-xs transition flex items-start gap-3.5 group"
          >
            <div className="w-16 h-16 rounded-xl border border-[#E7DCCB] bg-[#FDFBF2] overflow-hidden shrink-0 flex items-center justify-center">
              {isValidLiveImageUrl(cert.imageUrl) ? (
                <SkeletonImage
                  src={cert.imageUrl}
                  alt={cert.name}
                  className="w-full h-full object-contain p-1 group-hover:scale-105 transition"
                />
              ) : (
                <Award className="w-7 h-7 text-[#9C3D24]" />
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="font-bold text-sm text-[#241610] leading-snug line-clamp-2">
                {cert.name}
              </div>
              {cert.description && (
                <p className="text-[11px] text-[#6F5E53] leading-relaxed line-clamp-2">
                  {cert.description}
                </p>
              )}
              {(cert.issuer || cert.certificateCode) && (
                <div className="text-[10px] font-semibold text-[#9C3D24] truncate pt-0.5">
                  {cert.issuer}
                  {cert.issuer && cert.certificateCode ? ' · ' : ''}
                  {cert.certificateCode}
                </div>
              )}
            </div>
          </button>
        ))}
      </div>

      {preview && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreview(null)}
        >
          <div
            className="bg-white rounded-3xl border border-[#E7DCCB] max-w-lg w-full p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  <ShieldCheck className="w-3.5 h-3.5" /> Verified Certificate
                </div>
                <h3 className="font-serif-display text-xl font-bold text-[#241610] mt-0.5">
                  {preview.name}
                </h3>
                {preview.issuer && (
                  <div className="text-xs text-[#6F5E53]">Issued by {preview.issuer}</div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="w-8 h-8 rounded-full border border-[#E7DCCB] flex items-center justify-center text-[#6F5E53] hover:text-[#241610]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isValidLiveImageUrl(preview.imageUrl) && (
              <div className="rounded-2xl border border-[#E7DCCB] bg-[#FDFBF2] overflow-hidden max-h-[60vh] flex items-center justify-center">
                <img
                  src={preview.imageUrl}
                  alt={preview.name}
                  className="w-full h-auto max-h-[58vh] object-contain"
                />
              </div>
            )}

            {preview.description && (
              <p className="text-xs text-[#241610] leading-relaxed">{preview.description}</p>
            )}
            {preview.certificateCode && (
              <div className="text-[11px] font-semibold bg-[#F5EFE0] border border-[#E7DCCB] px-3 py-2 rounded-xl text-[#241610]">
                Certificate ID: <code>{preview.certificateCode}</code>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
