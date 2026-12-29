'use client';

import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  MessageCircle,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react';

export function AdminWhatsAppSection({ onToast }: { onToast: (msg: string) => void }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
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

  // Single message sender
  const [singleTo, setSingleTo] = useState('');
  const [singleText, setSingleText] = useState('Hello from TruKala! Your order update is ready.');

  // Bulk message sender
  const [bulkPhones, setBulkPhones] = useState('');
  const [bulkText, setBulkText] = useState('Namaste {{name}}! Special handmade offer on TruKala today.');
  const [bulkDelay, setBulkDelay] = useState(3500);

  // Incoming webhook messages
  const [incoming, setIncoming] = useState<any[]>([]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [cfgRes, inRes] = await Promise.all([
        fetch('/api/whatsapp', { cache: 'no-store' }),
        fetch('/api/whatsapp-webhook', { cache: 'no-store' }),
      ]);
      const cfgData = await cfgRes.json();
      if (cfgRes.ok && cfgData?.config) {
        setConfig(cfgData.config);
        setConnection(cfgData.connection || { ok: false, readySessionId: '', sessions: [] });
      }
      const inData = await inRes.json().catch(() => ({ messages: [] }));
      setIncoming(Array.isArray(inData?.messages) ? inData.messages : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const saveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save-config',
          ...config,
          apiKey: apiKeyInput.trim() || undefined,
          webhookSecret: webhookSecretInput.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (data?.ok) {
        setConfig(data.config);
        setConnection(data.connection || connection);
        setApiKeyInput('');
        setWebhookSecretInput('');
        onToast('WhatsApp Gateway settings saved securely on the server!');
      } else {
        onToast(data?.error || 'Failed to save WhatsApp settings.');
      }
    } finally {
      setSaving(false);
    }
  };

  const webhookUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/whatsapp-webhook`
      : 'https://odishacraftshandloom.vercel.app/api/whatsapp-webhook';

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
            Send automated order confirmations, seller alerts, support updates, AI error alerts, and safe rate-limited bulk campaigns via your OpenWA server. Your API key stays strictly server-side.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-bold text-[11px] ${
              connection.ok
                ? 'bg-emerald-400/20 text-emerald-200 border border-emerald-400/40'
                : 'bg-red-400/20 text-red-200 border border-red-400/40'
            }`}
          >
            {connection.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
            {connection.ok ? `Connected (${connection.sessions.length} session)` : 'Not Connected'}
          </span>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 font-semibold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Check
          </button>
        </div>
      </div>

      {/* Config + Webhook */}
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
              <label className="font-semibold text-zinc-600">
                Session ID {connection.readySessionId ? `(Detected: ${connection.readySessionId})` : ''}
              </label>
              <input
                value={config.sessionId}
                onChange={(e) => setConfig({ ...config, sessionId: e.target.value })}
                placeholder={connection.readySessionId || 'Auto-detect active session'}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold text-zinc-600">
              Operator X-API-Key {config.hasApiKey ? `(Saved: ${config.apiKeyMasked})` : '(Not set yet)'}
            </label>
            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder={config.hasApiKey ? 'Leave blank to keep saved key' : 'Paste owa_k1_... key'}
              className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300"
            />
          </div>

          <div>
            <label className="font-semibold text-zinc-600">
              Webhook Secret Key {config.hasWebhookSecret ? `(Saved: ${config.webhookSecretMasked})` : '(Optional)'}
            </label>
            <input
              type="password"
              value={webhookSecretInput}
              onChange={(e) => setWebhookSecretInput(e.target.value)}
              placeholder={config.hasWebhookSecret ? 'Leave blank to keep saved secret' : 'Paste OpenMessage webhook secret'}
              className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300"
            />
          </div>

          {/* Admin Alert WhatsApp Numbers */}
          <div className="space-y-1.5">
            <label className="font-semibold text-zinc-600">Admin WhatsApp Phone Numbers (Order, Support &amp; AI Alerts)</label>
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

          {/* Automatic Triggers */}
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
              Gateway status: {connection.error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold flex items-center justify-center gap-1.5"
          >
            <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save WhatsApp Gateway Settings'}
          </button>
        </form>

        {/* Send Single & Bulk Tester */}
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSending(true);
              try {
                const res = await fetch('/api/whatsapp', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ action: 'send-text', to: singleTo, text: singleText }),
                });
                const d = await res.json();
                onToast(d.ok ? `WhatsApp message sent to ${singleTo}!` : `Send failed: ${d.error}`);
              } finally {
                setSending(false);
              }
            }}
            className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-2.5"
          >
            <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-1.5">
              <Send className="w-4 h-4 text-[#9C3D24]" /> Send Single WhatsApp Message
            </h3>
            <input
              value={singleTo}
              onChange={(e) => setSingleTo(e.target.value)}
              placeholder="Recipient phone (e.g. 9876543210 or 919876543210)"
              className="w-full px-3 py-2 rounded-lg border border-zinc-300"
              required
            />
            <textarea
              rows={2}
              value={singleText}
              onChange={(e) => setSingleText(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300"
              required
            />
            <button
              type="submit"
              disabled={sending}
              className="px-4 py-2 rounded-xl bg-zinc-900 text-white font-bold hover:bg-[#9C3D24] disabled:opacity-50"
            >
              {sending ? 'Sending...' : 'Send Message'}
            </button>
          </form>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSending(true);
              try {
                const res = await fetch('/api/whatsapp', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    action: 'send-bulk',
                    phones: bulkPhones,
                    text: bulkText,
                    delayMs: bulkDelay,
                  }),
                });
                const d = await res.json();
                onToast(
                  d.ok
                    ? `Bulk batch queued (${d.count} recipients${d.batchId ? `, batchId: ${d.batchId}` : ''})!`
                    : `Bulk send failed: ${d.error}`,
                );
              } finally {
                setSending(false);
              }
            }}
            className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-2.5"
          >
            <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-emerald-700" /> Safe Bulk WhatsApp Campaign
            </h3>
            <textarea
              rows={2}
              value={bulkPhones}
              onChange={(e) => setBulkPhones(e.target.value)}
              placeholder="Phone numbers separated by commas or new lines (e.g. 919876543210, 919123456789)"
              className="w-full px-3 py-2 rounded-lg border border-zinc-300"
              required
            />
            <textarea
              rows={2}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300"
              required
            />
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-semibold text-zinc-600">
                Delay (ms, min 3000):{' '}
                <input
                  type="number"
                  min={3000}
                  step={500}
                  value={bulkDelay}
                  onChange={(e) => setBulkDelay(Math.max(3000, Number(e.target.value) || 3500))}
                  className="w-20 px-2 py-1 rounded border border-zinc-300 ml-1"
                />
              </label>
              <button
                type="submit"
                disabled={sending}
                className="px-4 py-2 rounded-xl bg-emerald-700 text-white font-bold hover:bg-emerald-600 disabled:opacity-50"
              >
                Queue Bulk Send
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Webhook Info & Incoming Log */}
      <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-zinc-900">Incoming Messages Webhook</h3>
            <p className="text-[11px] text-zinc-500">
              In OpenMessage → Webhooks → Add Webhook, paste:{' '}
              <code className="px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-900 font-mono">{webhookUrl}</code>
            </p>
          </div>
          <span className="text-[11px] font-bold text-zinc-500">{incoming.length} recent event(s)</span>
        </div>
        {incoming.length === 0 ? (
          <div className="text-zinc-500 text-center py-4 border border-dashed border-zinc-200 rounded-xl">
            No incoming WhatsApp webhook events received yet.
          </div>
        ) : (
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {incoming.map((m) => (
              <div key={m.id} className="p-2.5 rounded-lg bg-zinc-50 border border-zinc-200 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-bold text-zinc-900">{m.from} <span className="text-[10px] text-zinc-500">({m.event})</span></div>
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
  );
}
