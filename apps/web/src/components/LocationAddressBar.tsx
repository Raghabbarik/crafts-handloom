'use client';

import { LocateFixed, Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  fetchCurrentLocationAddress,
  GeoLocationResult,
  getDistrictsForState,
  INDIA_STATES,
  lookupPincode,
  PinLookupResult,
} from '@/lib/india-locations';

export function UseCurrentLocationButton({
  onLocate,
  className = '',
  label = 'Use Current Location',
}: {
  onLocate: (res: GeoLocationResult) => void;
  className?: string;
  label?: string;
}) {
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const handleClick = async () => {
    setLoading(true);
    setStatusMsg('');
    const res = await fetchCurrentLocationAddress();
    setLoading(false);
    if (!res.ok) {
      setStatusMsg(res.error || 'Could not detect location');
      return;
    }
    setStatusMsg(
      [res.city, res.district, res.state, res.pincode].filter(Boolean).join(', ') || 'Location detected',
    );
    onLocate(res);
  };

  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={handleClick}
        disabled={loading}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#9C3D24]/30 bg-[#FDFBF2] text-[#9C3D24] font-semibold text-xs hover:bg-[#9C3D24]/10 transition disabled:opacity-60 ${className}`}
      >
        {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LocateFixed className="w-3.5 h-3.5" />}
        {loading ? 'Detecting location...' : label}
      </button>
      {statusMsg && (
        <p className="text-[11px] text-[#6F5E53]">{statusMsg}</p>
      )}
    </div>
  );
}

export function PincodeAutoInput({
  value,
  onChange,
  onResolved,
  required = true,
  placeholder = '6-Digit PIN Code *',
  className = 'w-full px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]',
}: {
  value: string;
  onChange: (pin: string) => void;
  onResolved: (res: PinLookupResult) => void;
  required?: boolean;
  placeholder?: string;
  className?: string;
}) {
  const [status, setStatus] = useState<'idle' | 'loading' | 'found' | 'error'>('idle');
  const [hint, setHint] = useState('');
  const lastLookedUp = useRef('');

  useEffect(() => {
    const clean = (value || '').replace(/\D/g, '').slice(0, 6);
    if (clean.length !== 6) {
      setStatus('idle');
      setHint('');
      lastLookedUp.current = '';
      return;
    }
    if (lastLookedUp.current === clean) return;
    lastLookedUp.current = clean;

    let cancelled = false;
    setStatus('loading');
    setHint('Fetching district & state...');
    lookupPincode(clean).then((res) => {
      if (cancelled) return;
      if (res.ok) {
        setStatus('found');
        setHint(`${res.district}, ${res.state}`);
        onResolved(res);
      } else {
        setStatus('error');
        setHint(res.error || 'PIN not found');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [value, onResolved]);

  return (
    <div>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
        placeholder={placeholder}
        maxLength={6}
        inputMode="numeric"
        className={className}
        required={required}
      />
      {hint && (
        <p
          className={`mt-1 text-[10px] ${
            status === 'found' ? 'text-emerald-700' : status === 'error' ? 'text-red-600' : 'text-[#6F5E53]'
          }`}
        >
          {hint}
        </p>
      )}
    </div>
  );
}

export function StateSelect({
  value,
  onChange,
  required = true,
  className = 'w-full px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]',
}: {
  value: string;
  onChange: (state: string) => void;
  required?: boolean;
  className?: string;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={className}
      required={required}
    >
      <option value="">Select your State</option>
      {INDIA_STATES.map((st) => (
        <option key={st} value={st}>
          {st}
        </option>
      ))}
    </select>
  );
}

export function DistrictSelect({
  state,
  value,
  onChange,
  required = true,
  className = 'w-full px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]',
}: {
  state: string;
  value: string;
  onChange: (district: string) => void;
  required?: boolean;
  className?: string;
}) {
  const districts = getDistrictsForState(state, value);
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={className}
      required={required}
      disabled={!state}
    >
      <option value="">{state ? 'Select your District' : 'Select State first'}</option>
      {districts.map((d) => (
        <option key={d} value={d}>
          {d}
        </option>
      ))}
    </select>
  );
}
