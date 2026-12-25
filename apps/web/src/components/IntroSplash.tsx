'use client';

import { useEffect, useState } from 'react';

export function IntroSplash() {
  const [phase, setPhase] = useState<'init' | 'logo' | 'text' | 'exit' | 'done'>('init');
  const [logoSrc, setLogoSrc] = useState('/icons/icon-192.svg');

  useEffect(() => {
    try {
      const savedLogo = localStorage.getItem('kalasetu_site_logo');
      if (savedLogo && (savedLogo.startsWith('http') || savedLogo.startsWith('/'))) {
        setLogoSrc(savedLogo);
      }
    } catch {
      // ignore
    }
    const t1 = setTimeout(() => setPhase('logo'), 40);
    const t2 = setTimeout(() => setPhase('text'), 520);
    const t3 = setTimeout(() => setPhase('exit'), 1350);
    const t4 = setTimeout(() => setPhase('done'), 1850);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, []);

  if (phase === 'done') return null;

  return (
    <div
      className={`fixed inset-0 z-[999] bg-[#FDFBF2] flex items-center justify-center pointer-events-none transition-opacity duration-500 ease-out ${
        phase === 'exit' ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <div className="flex items-center gap-3.5 px-6">
        <img
          src={logoSrc}
          alt="KalaSetu"
          className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 border-[#9C3D24]/30 object-cover shadow-md transition-all duration-700 ease-out ${
            phase === 'init'
              ? 'translate-x-[30vw] opacity-0 scale-90'
              : 'translate-x-0 opacity-100 scale-100'
          }`}
        />
        <div
          className={`overflow-hidden whitespace-nowrap transition-all duration-700 ease-out ${
            phase === 'text' || phase === 'exit'
              ? 'max-w-[260px] opacity-100'
              : 'max-w-0 opacity-0'
          }`}
        >
          <div className="font-serif-display font-bold text-2xl sm:text-3xl text-[#241610] tracking-tight">
            KalaSetu
          </div>
          <div className="text-[11px] sm:text-xs font-semibold text-[#9C3D24]">
            Know the hands behind it.
          </div>
        </div>
      </div>
    </div>
  );
}
