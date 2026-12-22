import { DEFAULT_INVOICE_CONFIG, InvoiceConfig } from '@/lib/site-settings';

export function openOrderInvoicePrint(order: any, invoiceCfg?: Partial<InvoiceConfig>) {
  if (typeof window === 'undefined' || !order) return;
  const origin = window.location.origin;
  const inv: InvoiceConfig = { ...DEFAULT_INVOICE_CONFIG, ...(invoiceCfg || {}) };
  const esc = (v: any) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const items: Array<{ name: string; qty: number; price: number }> = [];
  if (Array.isArray(order.sellerOrders)) {
    for (const so of order.sellerOrders) {
      for (const it of so.items || []) {
        items.push({
          name: it.productName || it.product?.name || 'Handcrafted Item',
          qty: it.quantity || 1,
          price: it.unitPriceInr || it.priceInr || it.price || 0,
        });
      }
    }
  } else if (Array.isArray(order.items)) {
    for (const it of order.items) {
      items.push({
        name: it.productName || it.product?.name || 'Handcrafted Item',
        qty: it.quantity || 1,
        price: it.unitPriceInr || it.priceInr || it.price || 0,
      });
    }
  }

  const recipient = order.recipientName || order.order?.buyer?.name || order.buyer?.name || 'Valued Buyer';
  const phone = order.recipientMobile || order.order?.buyer?.mobile || order.buyer?.mobile || '—';
  const addrObj = order.deliveryAddress || order.order?.deliveryAddress || order;
  const addressLine = [addrObj.addressLine, addrObj.city, addrObj.state, addrObj.pincode]
    .filter(Boolean)
    .join(', ');
  const orderNo = order.orderNumber || order.subOrderNumber || order.id;
  const invoiceNo = `${inv.invoicePrefix || 'KS-INV'}-${String(orderNo).replace(/[^A-Z0-9-]/gi, '').slice(-10)}`;
  const totalInr = Number(order.totalInr ?? order.amountInr ?? 0);
  const subtotalInr = Number(order.subtotalInr ?? totalInr);
  const deliveryInr = Number(order.deliveryInr ?? Math.max(0, totalInr - subtotalInr));
  const gstRate = Number(inv.gstPercent || 0);
  const taxableValue = gstRate > 0 ? Math.round((subtotalInr / (1 + gstRate / 100)) * 100) / 100 : subtotalInr;
  const gstAmount = gstRate > 0 ? Math.round((subtotalInr - taxableValue) * 100) / 100 : 0;
  const sellerName = order.seller?.shopName || order.sellerOrders?.[0]?.seller?.shopName || 'Verified KalaSetu Artisan';
  const awb = order.trackingNumber || order.sellerOrders?.[0]?.trackingNumber || '';

  const html = `
    <html><head><meta charset="utf-8"><title>Invoice - ${esc(invoiceNo)}</title>
    <style>
      body { font-family: Arial, sans-serif; padding: 28px; color: #241610; max-width: 820px; margin: 0 auto; }
      .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #9C3D24; padding-bottom: 14px; margin-bottom: 18px; gap: 16px; }
      .brand { display: flex; align-items: center; gap: 12px; }
      .brand img { width: 52px; height: 52px; border-radius: 50%; border: 1px solid #E7DCCB; }
      .brand h1 { margin: 0; font-size: 22px; color: #9C3D24; }
      .brand p { margin: 2px 0 0; font-size: 11px; color: #6F5E53; }
      .meta { text-align: right; font-size: 12px; line-height: 1.5; }
      .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; background: #FDFBF2; border: 1px solid #E7DCCB; border-radius: 12px; padding: 14px; margin-bottom: 18px; font-size: 12px; line-height: 1.55; }
      table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 16px; }
      th, td { border: 1px solid #E7DCCB; padding: 9px 10px; text-align: left; }
      th { background: #241610; color: #FDFBF2; }
      .bottom { display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; margin-top: 10px; }
      .sign { font-size: 11px; color: #6F5E53; }
      .sign-box { border-top: 1px solid #241610; padding-top: 6px; margin-top: 32px; font-weight: bold; color: #241610; }
      .totals { text-align: right; font-size: 13px; line-height: 1.75; min-width: 260px; }
      .grand { font-size: 16px; font-weight: bold; color: #9C3D24; border-top: 1px solid #E7DCCB; padding-top: 4px; margin-top: 4px; }
      .footer { margin-top: 24px; border-top: 1px dashed #DFD1BE; padding-top: 12px; font-size: 11px; color: #6F5E53; text-align: center; }
    </style></head><body>
      <div class="header">
        <div class="brand">
          <img src="${origin}/icons/icon-192.svg" alt="${esc(inv.companyName)} Logo" />
          <div>
            <h1>${esc(inv.companyName)}</h1>
            <p>${esc(inv.tagline)}</p>
            <p>${esc(inv.registeredAddress)} · State: ${esc(inv.stateName)} (${esc(inv.stateCode)})</p>
            <p>GSTIN: <strong>${esc(inv.gstin || 'N/A')}</strong>${inv.pan ? ` · PAN: ${esc(inv.pan)}` : ''} · ${esc(inv.supportPhone)} · ${esc(inv.supportEmail)}</p>
          </div>
        </div>
        <div class="meta">
          <div><strong>${inv.gstin && inv.gstin !== 'Pending GSTIN' ? 'TAX INVOICE' : 'ORDER INVOICE'}</strong></div>
          <div>Invoice #: <strong>${esc(invoiceNo)}</strong></div>
          <div>Order #: <strong>${esc(orderNo)}</strong></div>
          <div>Date: ${new Date(order.createdAt || Date.now()).toLocaleDateString('en-IN')}</div>
          ${awb ? `<div>AWB Tracking: <strong>${esc(awb)}</strong></div>` : ''}
        </div>
      </div>
      <div class="grid">
        <div>
          <div style="font-size:10px;text-transform:uppercase;color:#6F5E53;font-weight:bold;">Bill &amp; Ship To</div>
          <div style="font-weight:bold;margin-top:4px;">${esc(recipient)}</div>
          <div>Phone: ${esc(phone)}</div>
          <div>${esc(addressLine || 'Odisha, India')}</div>
        </div>
        <div>
          <div style="font-size:10px;text-transform:uppercase;color:#6F5E53;font-weight:bold;">Artisan Seller &amp; Payment</div>
          <div style="margin-top:4px;">Artisan / Seller: <strong>${esc(sellerName)}</strong></div>
          <div>Payment Status: <strong>${esc(order.paymentStatus || order.order?.paymentStatus || 'PAID')}</strong></div>
          <div>Method: ${esc((order.paymentMethod || order.order?.paymentMethod || 'ONLINE').replaceAll('_', ' '))}</div>
        </div>
      </div>
      <table>
        <thead><tr><th>Craft / Product</th><th>HSN</th><th>Qty</th><th>Unit Price</th><th>Total</th></tr></thead>
        <tbody>
          ${items.map((i) => `<tr><td>${esc(i.name)}</td><td>${esc(inv.defaultHsn)}</td><td>${i.qty}</td><td>₹${i.price.toLocaleString('en-IN')}</td><td>₹${(i.price * i.qty).toLocaleString('en-IN')}</td></tr>`).join('')}
        </tbody>
      </table>
      <div class="bottom">
        <div class="sign">
          <div>This is a computer-generated invoice.</div>
          <div class="sign-box">${esc(inv.signatoryName)}</div>
        </div>
        <div class="totals">
          <div>Taxable Value: ₹${taxableValue.toLocaleString('en-IN')}</div>
          ${gstRate > 0 ? `<div>Included GST (${gstRate}%): ₹${gstAmount.toLocaleString('en-IN')}</div>` : ''}
          <div>Delivery Charges: ₹${deliveryInr.toLocaleString('en-IN')}</div>
          <div class="grand">Grand Total: ₹${totalInr.toLocaleString('en-IN')}</div>
        </div>
      </div>
      <div class="footer">${esc(inv.footerNote)}</div>
      <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 350); };</script>
    </body></html>
  `;
  const w = window.open('', '_blank', 'width=880,height=760');
  if (w) {
    w.document.open();
    w.document.write(html);
    w.document.close();
  }
}

export function openStoryCardPrint(params: {
  productName: string;
  productImage?: string;
  makerName: string;
  makerImage?: string;
  village?: string;
  district?: string;
  materials?: string;
  daysTaken?: number;
  storyText?: string;
  storyCode?: string;
}) {
  if (typeof window === 'undefined') return;
  const origin = window.location.origin;
  const code = params.storyCode || 'KS-MS-PASAPALLI-01';
  const storyUrl = `${origin}/story/${encodeURIComponent(code)}`;
  const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(storyUrl)}`;
  const esc = (v: any) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const html = `
    <html><head><meta charset="utf-8"><title>Making Story Card - ${esc(code)}</title>
    <style>
      body { font-family: Georgia, serif; background: #FDFBF2; padding: 24px; color: #241610; display: flex; justify-content: center; }
      .card { width: 540px; background: #fff; border: 2px solid #9C3D24; border-radius: 20px; padding: 24px; box-shadow: 0 10px 30px rgba(0,0,0,0.08); }
      .top { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #E7DCCB; padding-bottom: 12px; margin-bottom: 14px; }
      .brand { display: flex; align-items: center; gap: 10px; font-family: Arial, sans-serif; }
      .brand img { width: 38px; height: 38px; border-radius: 50%; }
      .title { font-size: 18px; font-weight: bold; color: #9C3D24; margin: 0; }
      .sub { font-size: 11px; color: #6F5E53; margin: 0; }
      .body { display: grid; grid-template-columns: 1fr 160px; gap: 16px; align-items: start; }
      .prod-img { width: 100%; height: 140px; object-fit: cover; border-radius: 12px; border: 1px solid #E7DCCB; margin-bottom: 10px; }
      .maker { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; font-family: Arial, sans-serif; }
      .maker img { width: 42px; height: 42px; border-radius: 50%; object-fit: cover; border: 1px solid #E7DCCB; }
      .pill { display: inline-block; background: #FAF5EC; border: 1px solid #DFD1BE; padding: 4px 10px; border-radius: 99px; font-size: 11px; font-family: Arial, sans-serif; margin-bottom: 8px; }
      .qr { text-align: center; background: #FAF5EC; border: 1px solid #E7DCCB; border-radius: 14px; padding: 10px; font-family: Arial, sans-serif; }
      .qr img { width: 135px; height: 135px; }
      .note { font-size: 12px; line-height: 1.5; color: #4A382E; margin-top: 8px; font-family: Arial, sans-serif; }
    </style></head><body>
      <div class="card">
        <div class="top">
          <div class="brand">
            <img src="${origin}/icons/icon-192.svg" alt="KalaSetu" />
            <div>
              <div class="title">KalaSetu Making Story Card</div>
              <div class="sub">Know the hands behind it. · ${esc(code)}</div>
            </div>
          </div>
        </div>
        <div class="body">
          <div>
            ${params.productImage ? `<img src="${esc(params.productImage)}" class="prod-img" alt="${esc(params.productName)}" />` : ''}
            <div style="font-size:16px;font-weight:bold;margin-bottom:8px;">${esc(params.productName)}</div>
            <div class="maker">
              ${params.makerImage ? `<img src="${esc(params.makerImage)}" alt="${esc(params.makerName)}" />` : ''}
              <div>
                <div style="font-size:13px;font-weight:bold;">Maker: ${esc(params.makerName)}</div>
                <div style="font-size:11px;color:#6F5E53;">${esc(params.village || 'Odisha')}${params.district ? `, ${esc(params.district)}` : ''}</div>
              </div>
            </div>
            ${params.daysTaken ? `<div class="pill">Handcrafted in ${params.daysTaken} days</div>` : ''}
            <div class="note"><strong>Materials / Ingredients:</strong> ${esc(params.materials || 'Traditional natural handloom yarn & natural dyes')}</div>
            ${params.storyText ? `<div class="note"><strong>Making Story:</strong> ${esc(params.storyText)}</div>` : ''}
          </div>
          <div class="qr">
            <img src="${qrImgUrl}" alt="QR Code" />
            <div style="font-size:10px;font-weight:bold;margin-top:6px;color:#9C3D24;">Scan to view full Maker Story</div>
            <div style="font-size:9px;color:#6F5E53;margin-top:2px;">${esc(code)}</div>
          </div>
        </div>
      </div>
      <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 400); };</script>
    </body></html>
  `;
  const w = window.open('', '_blank', 'width=640,height=600');
  if (w) {
    w.document.open();
    w.document.write(html);
    w.document.close();
  }
}
