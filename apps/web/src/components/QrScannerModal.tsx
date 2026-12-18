'use client';

import { Camera, QrCode, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

export function QrScannerModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState('');
  const [manualCode, setManualCode] = useState('');

  const handleDecoded = (rawValue: string) => {
    const val = rawValue.trim();
    if (!val) return;
    stopCamera();
    onClose();
    try {
      const url = new URL(val);
      if (url.pathname.includes('/story/')) {
        router.push(url.pathname);
        return;
      }
    } catch {
      // not a full URL, treat as story code
    }
    if (val.includes('/story/')) {
      const code = val.split('/story/').pop()?.split(/[?#]/)[0] || val;
      router.push(`/story/${encodeURIComponent(code)}`);
    } else {
      router.push(`/story/${encodeURIComponent(val)}`);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }

    let cancelled = false;
    let rafId = 0;

    async function start() {
      setError('');
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setError('Camera is not supported in this browser. Enter your Story Code below.');
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }

        const BarcodeDetectorCtor = (window as any).BarcodeDetector;
        if (BarcodeDetectorCtor) {
          const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
          const scanLoop = async () => {
            if (cancelled) return;
            try {
              if (videoRef.current && videoRef.current.readyState >= 2) {
                const barcodes = await detector.detect(videoRef.current);
                if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
                  handleDecoded(barcodes[0].rawValue);
                  return;
                }
              }
            } catch {
              // ignore frame errors
            }
            rafId = requestAnimationFrame(scanLoop);
          };
          rafId = requestAnimationFrame(scanLoop);
        } else {
          setError('Auto QR detection is unavailable in this browser. Point camera or enter Story Code below.');
        }
      } catch {
        setError('Camera permission denied or unavailable. Enter your Story Code below.');
      }
    }

    start();
    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      stopCamera();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-[#E7DCCB] max-w-md w-full p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#F2E8D9] pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[#9C3D24]/10 text-[#9C3D24] flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#241610]">Scan Making Story QR Card</h3>
              <p className="text-[11px] text-[#6F5E53]">
                Point your camera at the QR code inside your KalaSetu parcel
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-1.5 rounded-lg hover:bg-zinc-100 text-zinc-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative h-60 rounded-2xl overflow-hidden bg-zinc-900 border border-[#E7DCCB]">
          <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="w-40 h-40 rounded-2xl border-2 border-amber-400/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
          </div>
        </div>

        {error && (
          <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
            {error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleDecoded(manualCode);
          }}
          className="flex gap-2 text-xs"
        >
          <input
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder="Or enter Story Code (e.g. KS-MS-PASAPALLI-01)"
            className="flex-1 px-3 py-2 rounded-xl bg-[#FAF5EC] border border-[#DFD1BE]"
          />
          <button
            type="submit"
            className="px-3.5 py-2 rounded-xl bg-[#8F3518] text-white font-semibold inline-flex items-center gap-1"
          >
            <QrCode className="w-3.5 h-3.5" /> Open
          </button>
        </form>
      </div>
    </div>
  );
}
