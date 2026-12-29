'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  MessageCircle,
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

export function AdminWhatsAppSection({ onToast }: { onToast: (msg: string) => void }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [actionStatus, setActionStatus] = useState<{ ok: boolean; text: string } | null>(null);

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

  // Incoming webhook messages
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
      } else {
        setLoadError(
          cfgData?.error ||
            `Could not load WhatsApp settings (HTTP ${cfgRes.status}). Make sure your Hostinger Docker backend is rebuilt and updated.`,
        );
      }

      const inData = await inRes.json().catch(() => ({ messages: [] }));
      setIncoming(Array.isArray(inData?.messages) ? inData.messages : []);

      // Build unified Buyers + Sellers contact list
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
      // Auto-include phone currently typed in the Add box if user forgot to click + Add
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
          ? `Saved & CONNECTED! Session: ${data.config?.sessionId || data.connection?.readySessionId || 'ready'}`
          : `Saved on server! Gateway status: ${data.connection?.error || 'Waiting for active session'}`;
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
          text: 'Select at least one user/seller with a phone number, or enter a manual phone number.',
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
            text: personalized,
          }),
        });
        const d = await res.json().catch(() => ({}));
        if (res.ok && d.ok) {
          const okMsg = `Message sent to ${r.name} (+${r.phone.length === 10 ? `91${r.phone}` : r.phone})!`;
          setActionStatus({ ok: true, text: okMsg });
          onToast(okMsg);
          setManualPhone('');
        } else {
          const errMsg = `Send failed: ${d.error || `HTTP ${res.status}`}`;
          setActionStatus({ ok: false, text: errMsg });
          onToast(errMsg);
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
        const d = await res.json().catch(() => ({}));
        if (res.ok && d.ok) {
          const okMsg = `Bulk WhatsApp queued for ${d.count} user(s)${d.batchId ? ` (batch: ${d.batchId})` : ''}!`;
          setActionStatus({ ok: true, text: okMsg });
          onToast(okMsg);
          setManualPhone('');
        } else {
          const errMsg = `Bulk send failed: ${d.error || `HTTP ${res.status}`}`;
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
    <div className="space-y-5 text-xs">
      {/* Banner */}
      <div className="bg-gradient-to-br from-[#0F2A1D] via-[#133A27] to-[#1D5E3E] text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
            <MessageCircle className="w-3.5 h-3.5" /> OpenMessage / OpenWA Gateway
          </div>
          <h2 className="text-lg font-bold">WhatsApp Messaging for Buyers, Sellers &amp; Admins</h2>
          <p className="text-[11px] text-emerald-100/90 max-w-2xl">
            View live gateway status, pick any registered Buyer or Seller by name &amp; number, and send personalized WhatsApp messages securely from the server.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-bold text-[11px] ${
              connection.ok
                ? 'bg-emerald-400/25 text-emerald-100 border border-emerald-300/50'
                : 'bg-red-400/25 text-red-100 border border-red-300/50'
            }`}
          >
            {connection.ok ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <XCircle className="w-3.5 h-3.5" />
            )}
            {connection.ok
              ? `CONNECTED · ${activeSessionDisplay || `${connection.sessions.length} session`}`
              : config.hasApiKey
                ? 'OFFLINE / ERROR'
                : 'KEY NOT SET'}
          </span>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 font-semibold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Live Saved Status Summary Strip */}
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
            label: 'Contacts Loaded',
            value: `${contacts.filter((c) => c.phone.length >= 10).length} / ${contacts.length} w/ phone`,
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

      {loadError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 font-semibold">
          {loadError}
        </div>
      )}

      {actionStatus && (
        <div
          className={`p-3 rounded-xl border font-semibold ${
            actionStatus.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {actionStatus.text}
        </div>
      )}

      {/* SELECT USER / SELLER DIRECTORY + COMPOSE & SEND MESSAGE */}
      <div className="grid lg:grid-cols-12 gap-4">
        {/* Left: Registered Buyers & Sellers List */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-zinc-200 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-emerald-700" /> Select Buyers &amp; Sellers ({filteredContacts.length})
              </h3>
              <p className="text-[11px] text-zinc-500">
                Tick one or more users below to send a personalized WhatsApp message.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={selectAllWithPhone}
                className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-[11px]"
              >
                Select All w/ Phone
              </button>
              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="px-2.5 py-1 rounded-lg border border-zinc-300 text-zinc-600 font-semibold text-[11px]"
                >
                  Clear ({selectedIds.length})
                </button>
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

          <div className="max-h-80 overflow-y-auto divide-y divide-zinc-100 border border-zinc-200 rounded-xl">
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
                    className={`flex items-center justify-between gap-3 px-3 py-2.5 cursor-pointer transition ${
                      checked ? 'bg-emerald-50' : 'hover:bg-zinc-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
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

        {/* Right: Compose & Send to Selected Users */}
        <form
          onSubmit={handleSendToSelected}
          className="lg:col-span-5 bg-white rounded-2xl border border-zinc-200 p-4 space-y-3 flex flex-col justify-between"
        >
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-1.5">
              <Send className="w-4 h-4 text-[#9C3D24]" /> Compose &amp; Send Message
            </h3>

            <div className="space-y-1">
              <div className="text-[11px] font-semibold text-zinc-600">
                Selected Recipients ({selectedContacts.filter((c) => c.phone.length >= 10).length})
              </div>
              {selectedContacts.length === 0 ? (
                <div className="p-2 rounded-lg bg-zinc-50 border border-dashed border-zinc-200 text-[11px] text-zinc-500">
                  Tick users on the left, or enter a number below.
                </div>
              ) : (
                <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                  {selectedContacts.map((c) => (
                    <span
                      key={c.id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-900"
                    >
                      {c.name} ({c.phone ? `+${c.phone.length === 10 ? `91${c.phone}` : c.phone}` : 'no phone'})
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
                Or Add Extra Phone Number (Optional)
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
                rows={4}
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
          </div>

          <button
            type="submit"
            disabled={sending}
            className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            {sending
              ? 'Sending...'
              : selectedContacts.length > 1
                ? `Send Bulk WhatsApp (${selectedContacts.filter((c) => c.phone.length >= 10).length})`
                : 'Send WhatsApp Message'}
          </button>
        </form>
      </div>

      {/* Config + Webhook Log */}
      <div className="grid lg:grid-cols-2 gap-4">
        <form onSubmit={saveConfig} className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-2">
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

          <div className="grid sm:grid-cols-2 gap-2.5">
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
              <label className="font-semibold text-zinc-600">Session ID</label>
              <input
                value={config.sessionId}
                onChange={(e) => setConfig({ ...config, sessionId: e.target.value })}
                placeholder={connection.readySessionId || 'trukala2'}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5">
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

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-zinc-900 hover:bg-[#9C3D24] text-white font-bold flex items-center justify-center gap-1.5"
          >
            <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save WhatsApp Gateway Settings'}
          </button>
        </form>

        <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-zinc-900">Incoming Messages Webhook</h3>
              <p className="text-[11px] text-zinc-500">
                Webhook URL:{' '}
                <code className="px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-900 font-mono break-all">
                  {webhookUrl}
                </code>
              </p>
            </div>
            <span className="text-[11px] font-bold text-zinc-500">{incoming.length} event(s)</span>
          </div>
          {incoming.length === 0 ? (
            <div className="text-zinc-500 text-center py-6 border border-dashed border-zinc-200 rounded-xl">
              No incoming WhatsApp webhook events received yet. Click the Play button in OpenMessage to test.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-80 overflow-y-auto">
              {incoming.map((m) => (
                <div key={m.id} className="p-2.5 rounded-lg bg-zinc-50 border border-zinc-200 flex items-start justify-between gap-3">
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
      </div>
    </div>
  );
}
