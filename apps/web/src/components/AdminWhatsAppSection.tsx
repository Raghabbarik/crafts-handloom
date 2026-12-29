'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  History,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react';

interface ContactRecipient {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: 'BUYER' | 'SELLER';
  subtitle: string;
}

type WaSlide = 'account' | 'users' | 'send' | 'history';

const SLIDE_ORDER: WaSlide[] = ['account', 'users', 'send', 'history'];

export function AdminWhatsAppSection({ onToast }: { onToast: (msg: string) => void }) {
  const [slide, setSlide] = useState<WaSlide>('users');
  const [historyTab, setHistoryTab] = useState<'sent' | 'received'>('sent');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [actionStatus, setActionStatus] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!actionStatus) return;
    const t = setTimeout(() => setActionStatus(null), 3000);
    return () => clearTimeout(t);
  }, [actionStatus]);

  const [config, setConfig] = useState({
    enabled: true,
    apiUrl: 'https://whatsapp-zeta-one.vercel.app',
    sessionId: '',
    hasApiKey: false,
    apiKeyMasked: '',
    hasWebhookSecret: false,
    webhookSecretMasked: '',
    adminPhones: [] as string[],
    autoOrderBuyer: true,
    autoOrderSeller: true,
    autoOrderAdmin: true,
    autoSupport: true,
    autoAiAlerts: true,
  });
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [webhookSecretInput, setWebhookSecretInput] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [connection, setConnection] = useState<{
    ok: boolean;
    readySessionId: string;
    sessions: any[];
    error?: string;
  }>({ ok: false, readySessionId: '', sessions: [] });

  // Users & Sellers Directory
  const [contacts, setContacts] = useState<ContactRecipient[]>([]);
  const [contactRoleFilter, setContactRoleFilter] = useState<'ALL' | 'BUYER' | 'SELLER'>('ALL');
  const [contactSearch, setContactSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Composer
  const [messageText, setMessageText] = useState(
    'Namaste {{name}}! This is an update from TruKala.',
  );
  const [manualPhone, setManualPhone] = useState('');
  const [bulkDelay, setBulkDelay] = useState(3500);

  // History
  const [sentMessages, setSentMessages] = useState<any[]>([]);
  const [incoming, setIncoming] = useState<any[]>([]);

  const loadData = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [cfgRes, inRes, buyersRes, sellersRes] = await Promise.all([
        fetch('/api/whatsapp', { cache: 'no-store' }),
        fetch('/api/whatsapp-webhook', { cache: 'no-store' }),
        fetch('/api/admin-buyers', { cache: 'no-store' }).catch(() => null),
        fetch('/api/sellers-store', { cache: 'no-store' }).catch(() => null),
      ]);

      const cfgData = await cfgRes.json().catch(() => null);
      if (cfgRes.ok && cfgData?.config) {
        setConfig({
          ...cfgData.config,
          adminPhones: Array.isArray(cfgData.config.adminPhones) ? cfgData.config.adminPhones : [],
        });
        setConnection(
          cfgData.connection || { ok: false, readySessionId: '', sessions: [] },
        );
        setSentMessages(Array.isArray(cfgData.sentMessages) ? cfgData.sentMessages : []);
      } else {
        setLoadError(
          cfgData?.error ||
            `Could not load WhatsApp settings (HTTP ${cfgRes.status}). Make sure your Hostinger Docker backend is rebuilt.`,
        );
      }

      const inData = await inRes.json().catch(() => ({ messages: [] }));
      setIncoming(Array.isArray(inData?.messages) ? inData.messages : []);

      const merged: ContactRecipient[] = [];
      if (buyersRes && buyersRes.ok) {
        const bJson = await buyersRes.json().catch(() => ({ buyers: [] }));
        for (const b of bJson?.buyers || []) {
          const phone = String(b.mobile || b.phone || '').replace(/\D/g, '');
          merged.push({
            id: `buyer:${b.id || b.email}`,
            name: String(b.name || b.email?.split('@')[0] || 'Buyer'),
            phone,
            email: String(b.email || ''),
            role: 'BUYER',
            subtitle: [b.city, b.state].filter(Boolean).join(', ') || b.email || 'Registered Buyer',
          });
        }
      }
      if (sellersRes && sellersRes.ok) {
        const sJson = await sellersRes.json().catch(() => ({ sellers: [] }));
        for (const s of sJson?.sellers || []) {
          const phone = String(s.phone || s.mobile || '').replace(/\D/g, '');
          merged.push({
            id: `seller:${s.id || s.email}`,
            name: String(s.makerName || s.shopName || s.email?.split('@')[0] || 'Seller'),
            phone,
            email: String(s.email || ''),
            role: 'SELLER',
            subtitle: [s.shopName, s.district, s.status].filter(Boolean).join(' · ') || 'Artisan Seller',
          });
        }
      }
      setContacts(merged);
    } catch (err: any) {
      setLoadError(err?.message || 'Failed to load WhatsApp Gateway data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredContacts = useMemo(() => {
    const q = contactSearch.trim().toLowerCase();
    return contacts.filter((c) => {
      if (contactRoleFilter !== 'ALL' && c.role !== contactRoleFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q.replace(/\D/g, '') || '___') ||
        c.email.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q)
      );
    });
  }, [contacts, contactRoleFilter, contactSearch]);

  const selectedContacts = useMemo(
    () => contacts.filter((c) => selectedIds.includes(c.id)),
    [contacts, selectedIds],
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const selectAllWithPhone = () => {
    const ids = filteredContacts.filter((c) => c.phone.length >= 10).map((c) => c.id);
    setSelectedIds(Array.from(new Set([...selectedIds, ...ids])));
  };

  const saveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setActionStatus(null);
    try {
      const pendingDigits = newPhone.replace(/\D/g, '');
      const nextAdminPhones = [...config.adminPhones];
      if (pendingDigits.length >= 10) {
        const normalized = pendingDigits.length === 10 ? `91${pendingDigits}` : pendingDigits;
        if (!nextAdminPhones.includes(normalized)) nextAdminPhones.push(normalized);
        setNewPhone('');
      }

      const res = await fetch('/api/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save-config',
          ...config,
          adminPhones: nextAdminPhones,
          apiKey: apiKeyInput.trim() || undefined,
          webhookSecret: webhookSecretInput.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.ok) {
        setConfig({
          ...data.config,
          adminPhones: Array.isArray(data.config?.adminPhones)
            ? data.config.adminPhones
            : nextAdminPhones,
        });
        if (data.connection) setConnection(data.connection);
        setApiKeyInput('');
        setWebhookSecretInput('');
        const statusMsg = data.connection?.ok
          ? `Saved & connected (${data.config?.sessionId || data.connection?.readySessionId || 'ready'})`
          : `Saved. Gateway status: ${data.connection?.error || 'Waiting for session'}`;
        setActionStatus({ ok: true, text: statusMsg });
        onToast(statusMsg);
      } else {
        const errText = data?.error || `Save failed (HTTP ${res.status})`;
        setActionStatus({ ok: false, text: errText });
        onToast(errText);
      }
    } catch (err: any) {
      const errText = err?.message || 'Failed to reach /api/whatsapp.';
      setActionStatus({ ok: false, text: errText });
      onToast(errText);
    } finally {
      setSaving(false);
    }
  };

  const handleSendToSelected = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setActionStatus(null);
    try {
      const withPhone = selectedContacts.filter((c) => c.phone.length >= 10);
      const extraPhone = manualPhone.replace(/\D/g, '');
      const recipients: Array<{ phone: string; name: string }> = withPhone.map((c) => ({
        phone: c.phone,
        name: c.name,
      }));
      if (extraPhone.length >= 10) {
        recipients.push({ phone: extraPhone, name: 'Friend' });
      }

      if (recipients.length === 0) {
        setActionStatus({
          ok: false,
          text: 'Select a user with a phone number or enter one manually.',
        });
        return;
      }

      if (!messageText.trim()) {
        setActionStatus({ ok: false, text: 'Please type a message to send.' });
        return;
      }

      if (recipients.length === 1) {
        const r = recipients[0];
        const personalized = messageText.replace(/\{\{\s*name\s*\}\}/gi, r.name);
        const res = await fetch('/api/whatsapp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'send-text',
            to: r.phone,
            recipientName: r.name,
            text: personalized,
          }),
        });
        const raw = await res.text().catch(() => '');
        let d: any = {};
        try {
          d = raw ? JSON.parse(raw) : {};
        } catch {
          d = {};
        }
        if (res.ok && d.ok) {
          const okMsg = `Sent to ${r.name} (+${r.phone.length === 10 ? `91${r.phone}` : r.phone})!`;
          setActionStatus({ ok: true, text: okMsg });
          onToast(okMsg);
          setManualPhone('');
          loadData();
        } else {
          const snippet = raw ? raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140) : '';
          const errMsg = `Send failed: ${d.error || snippet || `HTTP ${res.status}`}`;
          setActionStatus({ ok: false, text: errMsg });
          onToast(errMsg);
          loadData();
        }
      } else {
        const res = await fetch('/api/whatsapp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'send-bulk',
            recipients,
            text: messageText,
            delayMs: bulkDelay,
          }),
        });
        const raw = await res.text().catch(() => '');
        let d: any = {};
        try {
          d = raw ? JSON.parse(raw) : {};
        } catch {
          d = {};
        }
        if (res.ok && d.ok) {
          const okMsg = `Bulk queued for ${d.count} user(s)!`;
          setActionStatus({ ok: true, text: okMsg });
          onToast(okMsg);
          setManualPhone('');
        } else {
          const snippet = raw ? raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140) : '';
          const errMsg = `Bulk send failed: ${d.error || snippet || `HTTP ${res.status}`}`;
          setActionStatus({ ok: false, text: errMsg });
          onToast(errMsg);
        }
      }
    } finally {
      setSending(false);
    }
  };

  const webhookUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/whatsapp-webhook`
      : 'https://odishacraftshandloom.vercel.app/api/whatsapp-webhook';

  const activeSessionDisplay = config.sessionId || connection.readySessionId || '';

  return (
    <div className="space-y-4 text-xs">
      {/* Compact Slide Bar (Replaces big dark green banner) */}
      <div className="bg-white rounded-2xl border border-zinc-200 p-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: 'account' as WaSlide, label: 'Account Details', icon: ShieldCheck },
            { key: 'users' as WaSlide, label: `Users (${contacts.length})`, icon: Users },
            {
              key: 'send' as WaSlide,
              label: `Send Message${selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}`,
              icon: Send,
            },
            {
              key: 'history' as WaSlide,
              label: `Previous Messages (${sentMessages.length + incoming.length})`,
              icon: History,
            },
          ].map((item) => {
            const Icon = item.icon;
            const active = slide === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setSlide(item.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-bold transition ${
                  active
                    ? 'bg-[#18181B] text-amber-300 border-[#18181B]'
                    : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
              connection.ok
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-red-50 text-red-700 border-red-200'
            }`}
          >
            {connection.ok ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
            {connection.ok ? `ONLINE${activeSessionDisplay ? ` · ${activeSessionDisplay}` : ''}` : 'OFFLINE'}
          </span>
          <button
            type="button"
            onClick={() => {
              const i = SLIDE_ORDER.indexOf(slide);
              setSlide(SLIDE_ORDER[(i - 1 + SLIDE_ORDER.length) % SLIDE_ORDER.length]);
            }}
            className="p-1.5 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-100"
            title="Previous slide"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              const i = SLIDE_ORDER.indexOf(slide);
              setSlide(SLIDE_ORDER[(i + 1) % SLIDE_ORDER.length]);
            }}
            className="p-1.5 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-100"
            title="Next slide"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 font-semibold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {loadError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 font-semibold">
          {loadError}
        </div>
      )}

      {actionStatus && (
        <div
          className={`p-3 rounded-xl border font-semibold flex items-center justify-between gap-2 ${
            actionStatus.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <span>{actionStatus.text}</span>
          <button type="button" onClick={() => setActionStatus(null)} className="font-bold opacity-70 hover:opacity-100">
            ×
          </button>
        </div>
      )}

      {/* SLIDE 1: ACCOUNT DETAILS & GATEWAY CONFIG */}
      {slide === 'account' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {[
              {
                label: 'Gateway Status',
                value: connection.ok ? 'ONLINE' : 'NOT CONNECTED',
                tone: connection.ok ? 'text-emerald-700' : 'text-red-700',
              },
              {
                label: 'Session ID',
                value: activeSessionDisplay || 'Auto-detect',
                tone: 'text-zinc-900',
              },
              {
                label: 'Operator Key',
                value: config.hasApiKey ? `Saved (${config.apiKeyMasked})` : 'Not Set',
                tone: config.hasApiKey ? 'text-emerald-700' : 'text-amber-700',
              },
              {
                label: 'Webhook Secret',
                value: config.hasWebhookSecret ? 'Saved' : 'Not Set',
                tone: config.hasWebhookSecret ? 'text-emerald-700' : 'text-zinc-500',
              },
              {
                label: 'Contacts w/ Phone',
                value: `${contacts.filter((c) => c.phone.length >= 10).length} / ${contacts.length}`,
                tone: 'text-zinc-900',
              },
            ].map((item) => (
              <div key={item.label} className="bg-white rounded-xl border border-zinc-200 p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                  {item.label}
                </div>
                <div className={`font-bold text-xs mt-1 truncate ${item.tone}`}>{item.value}</div>
              </div>
            ))}
          </div>

          <form onSubmit={saveConfig} className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-3.5 max-w-3xl">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-2.5">
              <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-700" /> Server-Side Gateway Config
              </h3>
              <label className="flex items-center gap-1.5 font-semibold text-zinc-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.enabled}
                  onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
                />
                Enabled
              </label>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-zinc-600">OpenWA API URL</label>
                <input
                  value={config.apiUrl}
                  onChange={(e) => setConfig({ ...config, apiUrl: e.target.value })}
                  placeholder="https://whatsapp-zeta-one.vercel.app"
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300"
                />
              </div>
              <div>
                <label className="font-semibold text-zinc-600">Session ID (e.g. trukala2)</label>
                <input
                  value={config.sessionId}
                  onChange={(e) => setConfig({ ...config, sessionId: e.target.value })}
                  placeholder={connection.readySessionId || 'trukala2'}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-zinc-600">
                  Operator X-API-Key {config.hasApiKey ? `(${config.apiKeyMasked})` : '(Missing)'}
                </label>
                <input
                  type="password"
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder={config.hasApiKey ? 'Leave blank to keep saved' : 'Paste owa_k1_...'}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300"
                />
              </div>
              <div>
                <label className="font-semibold text-zinc-600">
                  Webhook Secret {config.hasWebhookSecret ? `(${config.webhookSecretMasked})` : '(Optional)'}
                </label>
                <input
                  type="password"
                  value={webhookSecretInput}
                  onChange={(e) => setWebhookSecretInput(e.target.value)}
                  placeholder={config.hasWebhookSecret ? 'Leave blank to keep saved' : 'Paste webhook secret'}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold text-zinc-600">Admin Alert WhatsApp Numbers</label>
              <div className="flex gap-1.5">
                <input
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="e.g. 919876543210"
                  className="flex-1 px-3 py-1.5 rounded-lg border border-zinc-300"
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = newPhone.replace(/\D/g, '');
                    if (clean.length < 10) return;
                    const normalized = clean.length === 10 ? `91${clean}` : clean;
                    if (!config.adminPhones.includes(normalized)) {
                      setConfig({ ...config, adminPhones: [...config.adminPhones, normalized] });
                    }
                    setNewPhone('');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-zinc-900 text-white font-bold"
                >
                  + Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {config.adminPhones.map((p) => (
                  <span key={p} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 font-semibold text-emerald-900">
                    +{p}
                    <button
                      type="button"
                      onClick={() => setConfig({ ...config, adminPhones: config.adminPhones.filter((x) => x !== p) })}
                      className="text-red-600 font-bold"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
              {[
                { k: 'autoOrderBuyer', l: 'Order → Buyer' },
                { k: 'autoOrderSeller', l: 'Order → Seller' },
                { k: 'autoOrderAdmin', l: 'Order → Admin' },
                { k: 'autoSupport', l: 'Support Tickets' },
                { k: 'autoAiAlerts', l: 'AI Error Alerts' },
              ].map((item) => (
                <label key={item.k} className="flex items-center gap-1.5 font-semibold text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean((config as any)[item.k])}
                    onChange={(e) => setConfig({ ...config, [item.k]: e.target.checked })}
                  />
                  {item.l}
                </label>
              ))}
            </div>

            {connection.error && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[11px]">
                Gateway status error: {connection.error}
              </div>
            )}

            {Array.isArray(connection.sessions) && connection.sessions.length > 0 && (
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">
                  Live Sessions Reported by OpenMessage ({connection.sessions.length})
                </div>
                <div className="space-y-1.5">
                  {connection.sessions.map((s: any, idx: number) => {
                    const sid = String(s?.id || s?.sessionId || '').trim();
                    const sname = String(s?.name || '').trim();
                    const st = String(s?.status || s?.state || 'unknown').toUpperCase();
                    return (
                      <div
                        key={sid || sname || idx}
                        className="flex flex-wrap items-center justify-between gap-2 bg-white border border-zinc-200 rounded-lg px-2.5 py-2 text-[11px]"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-zinc-900">{sname || sid || 'Unnamed'}</span>
                          {sid && sname && sid !== sname && (
                            <span className="ml-2 text-zinc-500 font-mono">{sid}</span>
                          )}
                          <span className="ml-2 inline-block px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                            {st}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {sid && (
                            <button
                              type="button"
                              onClick={() => setConfig({ ...config, sessionId: sid })}
                              className="px-2 py-1 rounded bg-zinc-900 text-white font-semibold text-[10px]"
                            >
                              Use ID
                            </button>
                          )}
                          {sname && sname !== sid && (
                            <button
                              type="button"
                              onClick={() => setConfig({ ...config, sessionId: sname })}
                              className="px-2 py-1 rounded bg-emerald-700 text-white font-semibold text-[10px]"
                            >
                              Use Name
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-[#9C3D24] text-white font-bold inline-flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Account Details'}
            </button>
          </form>
        </div>
      )}

      {/* SLIDE 2: USERS & SELLERS DIRECTORY */}
      {slide === 'users' && (
        <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-zinc-900">Select Buyers &amp; Sellers ({filteredContacts.length})</h3>
              <p className="text-[11px] text-zinc-500">
                Tick one or more users below, then click <strong>Go to Send Message</strong>.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={selectAllWithPhone}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-[11px]"
              >
                Select All w/ Phone
              </button>
              {selectedIds.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="px-2.5 py-1.5 rounded-lg border border-zinc-300 text-zinc-600 font-semibold text-[11px]"
                  >
                    Clear ({selectedIds.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlide('send')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold text-[11px] hover:bg-emerald-600"
                  >
                    Go to Send Message ({selectedIds.length}) →
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2.5" />
              <input
                value={contactSearch}
                onChange={(e) => setContactSearch(e.target.value)}
                placeholder="Search name, phone, email, shop..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-zinc-300 bg-zinc-50"
              />
            </div>
            {(['ALL', 'BUYER', 'SELLER'] as const).map((rf) => (
              <button
                key={rf}
                type="button"
                onClick={() => setContactRoleFilter(rf)}
                className={`px-3 py-1.5 rounded-lg border font-bold text-[11px] ${
                  contactRoleFilter === rf
                    ? 'bg-[#18181B] text-white border-[#18181B]'
                    : 'bg-zinc-50 text-zinc-700 border-zinc-200'
                }`}
              >
                {rf}
              </button>
            ))}
          </div>

          <div className="max-h-[420px] overflow-y-auto divide-y divide-zinc-100 border border-zinc-200 rounded-xl">
            {loading ? (
              <div className="p-6 text-center text-zinc-500">Loading users &amp; sellers...</div>
            ) : filteredContacts.length === 0 ? (
              <div className="p-6 text-center text-zinc-500">No matching buyers or sellers found.</div>
            ) : (
              filteredContacts.map((c) => {
                const checked = selectedIds.includes(c.id);
                const hasPhone = c.phone.length >= 10;
                return (
                  <label
                    key={c.id}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 cursor-pointer transition ${
                      checked ? 'bg-emerald-50' : 'hover:bg-zinc-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!hasPhone}
                        onChange={() => toggleSelect(c.id)}
                        className="accent-emerald-700"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-zinc-900 truncate">{c.name}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                              c.role === 'SELLER'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {c.role}
                          </span>
                        </div>
                        <div className="text-[11px] text-zinc-500 truncate">{c.subtitle}</div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      {hasPhone ? (
                        <span className="font-mono font-bold text-emerald-700">
                          +{c.phone.length === 10 ? `91${c.phone}` : c.phone}
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-red-500">No phone</span>
                      )}
                    </div>
                  </label>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* SLIDE 3: SEND MESSAGE */}
      {slide === 'send' && (
        <form
          onSubmit={handleSendToSelected}
          className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-4 max-w-2xl"
        >
          <div className="flex items-center justify-between border-b border-zinc-100 pb-2.5">
            <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-1.5">
              <Send className="w-4 h-4 text-emerald-700" /> Send WhatsApp Message
            </h3>
            <button
              type="button"
              onClick={() => setSlide('users')}
              className="text-[11px] font-bold text-[#9C3D24] hover:underline"
            >
              + Pick Users ({selectedContacts.length})
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-zinc-600">
              Selected Recipients ({selectedContacts.filter((c) => c.phone.length >= 10).length})
            </div>
            {selectedContacts.length === 0 ? (
              <div className="p-2.5 rounded-lg bg-zinc-50 border border-dashed border-zinc-200 text-[11px] text-zinc-500">
                No users selected yet — click <strong>Pick Users</strong> above or type a phone number below.
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {selectedContacts.map((c) => (
                  <span
                    key={c.id}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-900"
                  >
                    {c.name} (+{c.phone.length === 10 ? `91${c.phone}` : c.phone})
                    <button
                      type="button"
                      onClick={() => toggleSelect(c.id)}
                      className="text-red-600 font-bold"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="font-semibold text-zinc-600 text-[11px]">
              Or Add Manual Phone Number (Optional)
            </label>
            <input
              value={manualPhone}
              onChange={(e) => setManualPhone(e.target.value)}
              placeholder="e.g. 9876543210 or 919876543210"
              className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300"
            />
          </div>

          <div>
            <label className="font-semibold text-zinc-600 text-[11px]">
              Message Text (use <code>{'{{name}}'}</code> for user&rsquo;s name)
            </label>
            <textarea
              rows={5}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300"
              required
            />
          </div>

          {selectedContacts.length > 1 && (
            <label className="flex items-center justify-between text-[11px] font-semibold text-zinc-600">
              <span>Safe Bulk Delay (ms, min 3000)</span>
              <input
                type="number"
                min={3000}
                step={500}
                value={bulkDelay}
                onChange={(e) => setBulkDelay(Math.max(3000, Number(e.target.value) || 3500))}
                className="w-24 px-2 py-1 rounded border border-zinc-300"
              />
            </label>
          )}

          <button
            type="submit"
            disabled={sending}
            className="px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            {sending
              ? 'Sending...'
              : selectedContacts.length > 1
                ? `Send Bulk WhatsApp (${selectedContacts.filter((c) => c.phone.length >= 10).length})`
                : 'Send WhatsApp Message'}
          </button>
        </form>
      )}

      {/* SLIDE 4: PREVIOUS MESSAGES (SENT + INCOMING) */}
      {slide === 'history' && (
        <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-2.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setHistoryTab('sent')}
                className={`px-3 py-1.5 rounded-lg border font-bold text-[11px] ${
                  historyTab === 'sent'
                    ? 'bg-[#18181B] text-white border-[#18181B]'
                    : 'bg-zinc-50 text-zinc-700 border-zinc-200'
                }`}
              >
                Sent Messages ({sentMessages.length})
              </button>
              <button
                type="button"
                onClick={() => setHistoryTab('received')}
                className={`px-3 py-1.5 rounded-lg border font-bold text-[11px] ${
                  historyTab === 'received'
                    ? 'bg-[#18181B] text-white border-[#18181B]'
                    : 'bg-zinc-50 text-zinc-700 border-zinc-200'
                }`}
              >
                Incoming Replies ({incoming.length})
              </button>
            </div>
            <div className="text-[11px] text-zinc-500">
              Webhook: <code className="px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-800">{webhookUrl}</code>
            </div>
          </div>

          {historyTab === 'sent' ? (
            sentMessages.length === 0 ? (
              <div className="py-8 text-center text-zinc-500 border border-dashed border-zinc-200 rounded-xl">
                No sent messages logged yet.
              </div>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto">
                {sentMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-3 rounded-xl border space-y-1 ${
                      m.ok ? 'bg-emerald-50/40 border-emerald-200' : 'bg-red-50/40 border-red-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            m.ok ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {m.ok ? 'SENT' : 'FAILED'}
                        </span>
                        <span className="font-bold text-zinc-900">
                          {m.recipientName ? `${m.recipientName} · ` : ''}
                          {m.to}
                        </span>
                        {m.sessionId && (
                          <span className="text-[10px] text-zinc-500">session: {m.sessionId}</span>
                        )}
                      </div>
                      <span className="text-[10px] text-zinc-400">
                        {new Date(m.sentAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-zinc-800 whitespace-pre-wrap">{m.text}</div>
                    {m.error && <div className="text-[11px] font-semibold text-red-700">{m.error}</div>}
                  </div>
                ))}
              </div>
            )
          ) : incoming.length === 0 ? (
            <div className="py-8 text-center text-zinc-500 border border-dashed border-zinc-200 rounded-xl">
              No incoming WhatsApp webhook events received yet.
            </div>
          ) : (
            <div className="space-y-2 max-h-[420px] overflow-y-auto">
              {incoming.map((m) => (
                <div key={m.id} className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-bold text-zinc-900">
                      {m.from} <span className="text-[10px] text-zinc-500">({m.event})</span>
                    </div>
                    <div className="text-zinc-700 break-words">{m.text || '(non-text event)'}</div>
                  </div>
                  <span className="text-[10px] text-zinc-400 shrink-0">
                    {new Date(m.receivedAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
