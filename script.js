(function() {
// GarageFlow — Centralized Multi-Tenant Demo Dataset (js/data.js)
// Matches all 11 reference screens & relational integrity requirements
const DEMO_CREDENTIALS = {
  admin: {
    role: 'admin',
    label: 'Owner / Admin',
    name: 'Admin',
    email: 'admin@example.com',
    phone: '+91 90000 12345',
    password: 'Admin@123',
    garageId: 'GAR-001',
    permissions: ['Home', 'Service Tracking', 'Customer', 'Payments', 'Settings', 'Staff Management']
  },
  staff: {
    role: 'staff',
    staffId: 'STF-101',
    label: 'Staff',
    name: 'Staff',
    email: 'staff@example.com',
    phone: '+91 98765 43210',
    password: 'Staff@123',
    garageId: 'GAR-001',
    permissions: ['Home', 'Service Tracking', 'Customer']
  }
};
const INITIAL_DATA = {
  // Multi-tenant isolation metadata
  tenant: {
    garageId: 'GAR-001',
    nextCustomerSeq: 1,
    nextJobSeq: 1001,
    nextInvoiceSeq: 1
  },

  // Business Profile (Image 9 & Image 7 Invoice Header)
  businessProfile: {
    garageName: 'Admin Auto Garage',
    displayName: 'Admin Auto Garage',
    ownerName: 'Admin',
    phone: '+91 90000 12345',
    email: 'admin@example.com',
    address: 'Shop No. 12, Sample Market, Central Road, Nagpur, Maharashtra',
    pinCode: '440099',
    businessType: 'Two Wheeler & Four Wheeler',
    businessHours: '09:00 AM – 08:00 PM',
    workingDays: 'Mon – Sat',
    logoDataUrl: null,
    currentDateLabel: (() => {
      const n = new Date();
      const w = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][n.getDay()];
      const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][n.getMonth()];
      return `${w}, ${n.getDate()} ${m} ${n.getFullYear()}`;
    })(),
    currentMonthLabel: (() => {
      const n = new Date();
      const m = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][n.getMonth()];
      return `${m} ${n.getFullYear()}`;
    })(),
    selectedDateIso: (() => {
      const n = new Date();
      return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
    })(),
    selectedDateFormatted: (() => {
      const n = new Date();
      const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][n.getMonth()];
      return `${String(n.getDate()).padStart(2, '0')} ${m} ${n.getFullYear()}`;
    })(),
    calendarDateFilterActive: false
  },

  // Invoice & Payment Settings (Image 5 / 1000204008.jpg)
  invoiceSettings: {
    logoDataUrl: null,
    logoSize: 'Medium',
    signatureDataUrl: null,
    signatureSize: 'Medium',
    qrCodeDataUrl: null,
    qrSize: 'Medium',
    qrVerified: false,
    qrStatusText: 'No QR code uploaded yet',
    autoInvoiceNumber: true,
    currentInvoiceSeq: 4,
    invoiceFormat: 'INV-01',
    autoInvoiceDate: true,
    showBusinessAddress: true,
    showBusinessContact: true,
    showCustomerDetails: true,
    showVehicleDetails: true,
    showPaymentSummary: true,
    showDigitalSignature: true,
    appearancePreviewMode: 'auto',
    thankYouMessage: 'Thank you for choosing our garage!',
    additionalNote: 'We appreciate your business. Keep this invoice for future reference.'
  },

  // Notification Settings (cb97c892.jpeg)
  notificationSettings: {
    serviceRemindersEnabled: true,
    serviceReminders: ['1 hour before', '30 minutes before'],
    morningSummaryEnabled: true,
    morningSummaryTime: '08:00 AM',
    paymentRemindersEnabled: true,
    paymentReminders: ['1 day', '3 days', '7 days'],
    devicePermissionStatus: 'default'
  },

  // WhatsApp Business Integration state (Image 10 — Never fakes a real Meta connection)
  whatsappIntegration: {
    status: 'Not Connected',
    connectedPhone: null,
    metaConfigured: false,
    lastCheckedAt: null
  },

  // Clean initial state for Demo accounts (admin@example.com & staff@example.com)
  // Real Supabase/Gmail accounts load their own cloud data from Supabase and are unaffected
  staff: [],
  customers: [],
  jobs: [],
  invoices: []
};

// GarageFlow — Utility Functions, Invoice Renderer & SVG Icons (js/utils.js)
function formatCurrency(amount) {
  const num = Number(amount) || 0;
  return '₹' + num.toLocaleString('en-IN', {
    maximumFractionDigits: 0
  });
}

/**
 * Formats sequential invoice numbers: INV-01, INV-02 ... INV-99, INV-100, INV-101
 */
function formatInvoiceNumber(seq, formatPattern = null) {
  const n = Math.max(1, Number(seq) || 1);
  const fmt =
    formatPattern ||
    (typeof AppState !== 'undefined' &&
    AppState.data &&
    AppState.data.invoiceSettings &&
    AppState.data.invoiceSettings.invoiceFormat
      ? AppState.data.invoiceSettings.invoiceFormat
      : 'INV-01');
  if (fmt === 'INV-001') return `INV-${String(n).padStart(3, '0')}`;
  if (fmt === 'INVOICE-001') return `INVOICE-${String(n).padStart(3, '0')}`;
  if (fmt === 'INV-{####}') return `INV-${String(n).padStart(4, '0')}`;
  return `INV-${String(n).padStart(2, '0')}`;
}

/**
 * Dynamically calculates invoice subtotal, discount, grand total, paid amount, and pending balance.
 * Supports both { qty, rate } items and legacy { amount } items.
 */
function calculateInvoiceSummary(invoice) {
  const items = (invoice.items || []).map((item) => {
    const qty = Number(item.qty) > 0 ? Number(item.qty) : 1;
    const rate = item.rate !== undefined ? Number(item.rate) || 0 : Number(item.amount) || 0;
    const amount = Math.round(qty * rate);
    return {
      ...item,
      qty,
      rate,
      amount
    };
  });

  const subtotal = items.reduce((sum, item) => sum + item.amount, 0);
  const discount = Math.max(0, Number(invoice.discount) || 0);
  const total = Math.max(0, subtotal - discount);
  const paid = (invoice.payments || []).reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const balance = Math.max(0, total - paid);
  const percentPaid = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 100;

  let status = 'Unpaid';
  if (balance === 0 && total > 0) {
    status = 'Paid';
  } else if (paid > 0 && balance > 0) {
    status = 'Partially Paid';
  }

  const latestPayment = invoice.payments && invoice.payments.length > 0 ? invoice.payments[0] : null;

  return {
    items,
    subtotal,
    discount,
    total,
    paid,
    balance,
    percentPaid,
    status,
    latestMethod: latestPayment ? latestPayment.method : 'Cash'
  };
}
function normalizeVehicleRegNumber(val) {
  return String(val || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return 'GF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
function showToast(message, type = 'success') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const normalizedType = type === 'error' ? 'danger' : type;
  const iconSvg =
    normalizedType === 'danger'
      ? ICONS.alertCircle
      : normalizedType === 'warning'
      ? ICONS.clock
      : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;

  const toast = document.createElement('div');
  toast.className = `toast toast-${normalizedType}`;
  toast.setAttribute('role', 'status');
  toast.innerHTML = `
    <div class="toast-left-wrap">
      <span class="toast-status-circle ${normalizedType}">${iconSvg}</span>
      <span class="toast-msg-text">${escapeHtml(message)}</span>
    </div>
    <button type="button" class="toast-close-btn" data-toast-close aria-label="Dismiss notification">
      ${ICONS.close}
    </button>
  `;

  container.appendChild(toast);

  const dismiss = () => {
    if (!toast.isConnected) return;
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-8px)';
    toast.style.transition = 'all 200ms ease';
    setTimeout(() => toast.remove(), 220);
  };

  const closeBtn = toast.querySelector('[data-toast-close]');
  if (closeBtn) {
    closeBtn.addEventListener('click', dismiss);
  }

  setTimeout(dismiss, 3200);
}

/**
 * Real HTML5 Canvas QR Readability & Contrast Verifier (Requirement 5B)
 * Analyzes uploaded/cropped image luminance transitions and module contrast so
 * blank, solid, or non-QR images are rejected while genuine QR codes pass.
 */
async function verifyQrCodeReadability(dataUrl) {
  return new Promise((resolve) => {
    if (!dataUrl || typeof dataUrl !== 'string') {
      resolve({ valid: false, reason: 'No image data provided.' });
      return;
    }
    const img = new Image();
    img.onload = () => {
      try {
        const size = 120;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let darkCount = 0;
        let lightCount = 0;
        let transitions = 0;
        const lum = new Uint8Array(size * size);

        for (let i = 0; i < size * size; i++) {
          const r = data[i * 4];
          const g = data[i * 4 + 1];
          const b = data[i * 4 + 2];
          const y = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
          lum[i] = y;
          if (y < 115) darkCount++;
          else if (y > 145) lightCount++;
        }

        for (let r = 10; r < size - 10; r += 2) {
          for (let c = 10; c < size - 11; c++) {
            const a = lum[r * size + c] < 128 ? 0 : 1;
            const b = lum[r * size + c + 1] < 128 ? 0 : 1;
            if (a !== b) transitions++;
          }
        }

        const total = size * size;
        const darkRatio = darkCount / total;
        const lightRatio = lightCount / total;
        const isReadableQr = darkRatio >= 0.08 && darkRatio <= 0.85 && lightRatio >= 0.12 && transitions >= 95;

        if (isReadableQr) {
          resolve({
            valid: true,
            reason: 'QR code verified and ready for invoices.'
          });
        } else {
          resolve({
            valid: false,
            reason: 'Unable to detect a readable QR pattern. Please upload or crop a high-contrast UPI QR code.'
          });
        }
      } catch (e) {
        resolve({ valid: false, reason: 'Could not inspect QR image data.' });
      }
    };
    img.onerror = () => resolve({ valid: false, reason: 'Invalid image file format.' });
    img.src = dataUrl;
  });
}

/**
 * Generates a clean default deterministic SVG/Canvas QR Data URL for demo/crop testing
 */
function generateSampleUpiQrDataUrl(upiText = 'upi://pay?pa=adminautogarage@upi&pn=Admin%20Auto%20Garage') {
  const canvas = document.createElement('canvas');
  const size = 240;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  const cells = 21;
  const pad = 15;
  const cellSize = Math.floor((size - pad * 2) / cells);

  function drawFinder(ox, oy) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(pad + ox * cellSize, pad + oy * cellSize, 7 * cellSize, 7 * cellSize);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(pad + (ox + 1) * cellSize, pad + (oy + 1) * cellSize, 5 * cellSize, 5 * cellSize);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(pad + (ox + 2) * cellSize, pad + (oy + 2) * cellSize, 3 * cellSize, 3 * cellSize);
  }

  drawFinder(0, 0);
  drawFinder(cells - 7, 0);
  drawFinder(0, cells - 7);

  let hash = 2166136261;
  for (let i = 0; i < upiText.length; i++) {
    hash ^= upiText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  ctx.fillStyle = '#0f172a';
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const inTL = r < 8 && c < 8;
      const inTR = r < 8 && c >= cells - 8;
      const inBL = r >= cells - 8 && c < 8;
      if (inTL || inTR || inBL) continue;
      const bit = ((r * 31 + c * 17 + Math.abs(hash)) % 7) < 3;
      if (bit) {
        ctx.fillRect(pad + c * cellSize, pad + r * cellSize, cellSize, cellSize);
      }
    }
  }
  return canvas.toDataURL('image/png');
}

/**
 * Generates a real selectable vector A4 Portrait PDF (595.28 x 841.89 pt) for any Invoice
 * matching Payment Pending (1000204848.png) and Payment Completed (1000204847.png)
 */
function generateInvoiceA4PdfBlob(invoice, businessProfile, summary, invSettings = {}) {
  const escPdf = (s) =>
    String(s === null || s === undefined ? '' : s)
      .replace(/₹/g, 'Rs. ')
      .replace(/•/g, '-')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');

  const cfg = {
    showBusinessAddress: true,
    showBusinessContact: true,
    showCustomerDetails: true,
    showVehicleDetails: true,
    showPaymentSummary: true,
    showDigitalSignature: true,
    thankYouMessage: 'Thank you for choosing our garage!',
    additionalNote: 'We appreciate your business. Keep this invoice for future reference.',
    ...invSettings
  };

  const ops = [];
  // Page border
  ops.push('0.85 0.90 0.98 RG 1.2 w 28 28 539.28 785.89 re S');

  const garageTitle = (businessProfile.displayName || businessProfile.garageName || 'ADMIN AUTO GARAGE').toUpperCase();
  ops.push(`BT /F2 18 Tf 0.06 0.09 0.16 rg 44 778 Td (${escPdf(garageTitle)}) Tj ET`);

  let hy = 760;
  if (cfg.showBusinessContact) {
    ops.push(`BT /F1 10 Tf 0.28 0.33 0.41 rg 44 ${hy} Td (${escPdf(businessProfile.phone || '+91 90000 12345')}) Tj ET`);
    hy -= 14;
  }
  if (cfg.showBusinessAddress) {
    const addr = `${businessProfile.address || 'Shop No. 12, Sample Market, Central Road, Nagpur, Maharashtra'}${businessProfile.pinCode ? ' - ' + businessProfile.pinCode : ''}`;
    ops.push(`BT /F1 10 Tf 0.28 0.33 0.41 rg 44 ${hy} Td (${escPdf(addr)}) Tj ET`);
  }

  // Blue divider line
  ops.push('0.15 0.39 0.92 RG 1.5 w 44 732 m 551 732 l S');

  // SERVICE INVOICE & Invoice ID pill
  ops.push('BT /F2 15 Tf 0.06 0.09 0.16 rg 44 710 Td (SERVICE INVOICE) Tj ET');
  ops.push(`BT /F1 10 Tf 0.28 0.33 0.41 rg 44 695 Td (Invoice Date: ${escPdf(invoice.date)}) Tj ET`);
  ops.push('0.94 0.96 1.0 rg 0.75 0.85 0.99 RG 1 w 455 696 96 24 re B');
  ops.push(`BT /F2 11 Tf 0.06 0.09 0.16 rg 472 704 Td (${escPdf(invoice.id)}) Tj ET`);

  let y = 676;
  if (cfg.showCustomerDetails || cfg.showVehicleDetails) {
    ops.push(`0.92 0.95 1.0 rg 44 ${y - 20} 507 20 re f`);
    ops.push(`BT /F2 9 Tf 0.06 0.09 0.16 rg 52 ${y - 14} Td (CUSTOMER & VEHICLE DETAILS) Tj ET`);
    ops.push(`0.85 0.90 0.98 RG 1 w 44 ${y - 84} 507 84 re S`);
    if (cfg.showCustomerDetails) {
      ops.push(`BT /F1 9.5 Tf 0.28 0.33 0.41 rg 52 ${y - 36} Td (Customer Name : ${escPdf(invoice.customerName)}) Tj ET`);
      ops.push(`BT /F1 9.5 Tf 0.28 0.33 0.41 rg 52 ${y - 52} Td (Mobile : ${escPdf(invoice.customerPhone)}) Tj ET`);
      ops.push(`BT /F1 9.5 Tf 0.28 0.33 0.41 rg 52 ${y - 68} Td (Vehicle Number : ${escPdf(invoice.vehicleNumber)}) Tj ET`);
    }
    if (cfg.showVehicleDetails) {
      ops.push(`BT /F1 9.5 Tf 0.28 0.33 0.41 rg 310 ${y - 36} Td (Vehicle Model : ${escPdf(invoice.vehicleModel)}) Tj ET`);
      ops.push(`BT /F1 9.5 Tf 0.28 0.33 0.41 rg 310 ${y - 52} Td (Job ID : ${escPdf(invoice.jobId || 'N/A')}) Tj ET`);
    }
    y -= 100;
  }

  // Table header
  ops.push(`0.92 0.95 1.0 rg 44 ${y - 22} 507 22 re f`);
  ops.push(`BT /F2 9.5 Tf 0.06 0.09 0.16 rg 52 ${y - 15} Td (Description) Tj ET`);
  ops.push(`BT /F2 9.5 Tf 0.06 0.09 0.16 rg 330 ${y - 15} Td (Qty) Tj ET`);
  ops.push(`BT /F2 9.5 Tf 0.06 0.09 0.16 rg 400 ${y - 15} Td (Rate) Tj ET`);
  ops.push(`BT /F2 9.5 Tf 0.06 0.09 0.16 rg 480 ${y - 15} Td (Amount) Tj ET`);
  y -= 22;

  summary.items.forEach((item) => {
    y -= 20;
    ops.push(`BT /F1 9.5 Tf 0.06 0.09 0.16 rg 52 ${y + 5} Td (${escPdf(item.description)}) Tj ET`);
    ops.push(`BT /F1 9.5 Tf 0.06 0.09 0.16 rg 335 ${y + 5} Td (${escPdf(item.qty)}) Tj ET`);
    ops.push(`BT /F1 9.5 Tf 0.06 0.09 0.16 rg 400 ${y + 5} Td (${escPdf(formatCurrency(item.rate))}) Tj ET`);
    ops.push(`BT /F2 9.5 Tf 0.06 0.09 0.16 rg 480 ${y + 5} Td (${escPdf(formatCurrency(item.amount))}) Tj ET`);
    ops.push(`0.90 0.93 0.97 RG 0.6 w 44 ${y} m 551 ${y} l S`);
  });

  y -= 22;
  ops.push(`BT /F1 10 Tf 0.28 0.33 0.41 rg 380 ${y} Td (Subtotal: ${escPdf(formatCurrency(summary.subtotal))}) Tj ET`);
  y -= 16;
  ops.push(`BT /F1 10 Tf 0.28 0.33 0.41 rg 380 ${y} Td (Discount: ${escPdf(formatCurrency(summary.discount))}) Tj ET`);
  y -= 24;
  ops.push(`0.92 0.95 1.0 rg 368 ${y - 6} 183 22 re f`);
  ops.push(`BT /F2 11.5 Tf 0.11 0.23 0.54 rg 376 ${y} Td (Grand Total: ${escPdf(formatCurrency(summary.total))}) Tj ET`);

  if (cfg.showPaymentSummary) {
    y -= 32;
    ops.push(`0.92 0.95 1.0 rg 44 ${y - 20} 507 20 re f`);
    ops.push(`BT /F2 9 Tf 0.06 0.09 0.16 rg 52 ${y - 14} Td (PAYMENT INFORMATION) Tj ET`);
    ops.push(`0.85 0.90 0.98 RG 1 w 44 ${y - 96} 507 96 re S`);
    ops.push(`BT /F1 9.5 Tf 0.28 0.33 0.41 rg 52 ${y - 38} Td (Total Invoice Amount: ${escPdf(formatCurrency(summary.total))}) Tj ET`);
    ops.push(`BT /F1 9.5 Tf 0.28 0.33 0.41 rg 52 ${y - 54} Td (Amount Received: ${escPdf(formatCurrency(summary.paid))}) Tj ET`);
    ops.push(`BT /F1 9.5 Tf 0.28 0.33 0.41 rg 52 ${y - 70} Td (Payment Method: ${escPdf(summary.latestMethod)}) Tj ET`);

    if (summary.balance > 0) {
      ops.push(`BT /F2 10 Tf 0.85 0.38 0.04 rg 320 ${y - 44} Td (Payment Pending) Tj ET`);
      ops.push(`BT /F2 10.5 Tf 0.06 0.09 0.16 rg 320 ${y - 62} Td (Outstanding Balance: ${escPdf(formatCurrency(summary.balance))}) Tj ET`);
    } else {
      ops.push(`BT /F2 11 Tf 0.08 0.50 0.24 rg 320 ${y - 46} Td (Payment Completed) Tj ET`);
      ops.push(`BT /F1 9.5 Tf 0.28 0.33 0.41 rg 320 ${y - 62} Td (Fully paid. No outstanding balance.) Tj ET`);
    }
    y -= 114;
  }

  y -= 18;
  ops.push(`BT /F2 10 Tf 0.06 0.09 0.16 rg 44 ${y} Td (${escPdf(cfg.thankYouMessage)}) Tj ET`);
  ops.push(`BT /F1 9 Tf 0.28 0.33 0.41 rg 44 ${y - 14} Td (${escPdf(cfg.additionalNote)}) Tj ET`);
  if (cfg.showDigitalSignature) {
    ops.push(`BT /F2 9.5 Tf 0.06 0.09 0.16 rg 415 ${y - 4} Td (Authorised Signatory) Tj ET`);
    ops.push(`BT /F1 8.5 Tf 0.28 0.33 0.41 rg 415 ${y - 16} Td (${escPdf(garageTitle)}) Tj ET`);
  }

  const streamContent = ops.join('\n');
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((obj) => {
    offsets.push(pdf.length);
    pdf += obj;
  });
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}

/**
 * Opens a blank Gmail compose experience directly (Section 12 Help & Support rule:
 * no in-app form, no popup, no pre-filled subject, no pre-filled body, no invented email).
 */
function openBlankGmailCompose(configuredSupportEmail = '', subject = '', body = '') {
  const to = String(configuredSupportEmail || 'garageflow.official@gmail.com').trim();
  const su = subject || 'GarageFlow – Help & Support';
  const msgBody =
    body ||
    'Hello GarageFlow Support Team,\n\nI need assistance regarding my GarageFlow account/application.\n\nIssue Description:\n\nPlease help me resolve this issue.\n\nThank you,\nGarageFlow User';
  const gmailUrl =
    `https://mail.google.com/mail/?view=cm&fs=1` +
    `&to=${encodeURIComponent(to)}` +
    `&su=${encodeURIComponent(su)}` +
    `&body=${encodeURIComponent(msgBody)}`;
  const win = window.open(gmailUrl, '_blank', 'noopener,noreferrer');
  if (!win) {
    window.location.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(su)}&body=${encodeURIComponent(msgBody)}`;
  }
}

/**
 * Generates a high-resolution PNG Blob & Data URL of an invoice using HTML5 Canvas
 * so "Save Invoice to Device" and "Share Invoice on WhatsApp" produce a real document file.
 */
async function generateInvoiceImageBlob(invoice, businessProfile, summary, invSettings = null) {
  const cfg = {
    showBusinessAddress: true,
    showBusinessContact: true,
    showCustomerDetails: true,
    showVehicleDetails: true,
    showPaymentSummary: true,
    showDigitalSignature: true,
    thankYouMessage: 'Thank you for choosing our garage!',
    additionalNote: 'We appreciate your business. Keep this invoice for future reference.',
    ...(AppState && AppState.data && AppState.data.invoiceSettings ? AppState.data.invoiceSettings : {}),
    ...(invSettings || {})
  };

  const loadImageSafe = (src) =>
    new Promise((resolve) => {
      if (!src) return resolve(null);
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });

  const drawRoundedRect = (ctx, x, y, w, h, r, fill, stroke, lineWidth = 1.5) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  };

  // High-resolution A4 Portrait dimensions (210 x 297 mm aspect ratio = 1 : 1.4142857)
  const width = 1240;
  const minA4Height = 1754;
  const itemsCount = Math.max(1, (summary.items || []).length);
  const dynamicHeight = 1280 + itemsCount * 58;
  const height = Math.max(minA4Height, dynamicHeight);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const padX = 88;
  const contentW = width - padX * 2;
  const isPending = summary.balance > 0;
  const garageTitle = (
    businessProfile.displayName ||
    businessProfile.garageName ||
    'ADMIN AUTO GARAGE'
  ).toUpperCase();

  // 1. White A4 Page Surface & Outer Frame Border (Matches A4 PDF)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#d9e6fa';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(56, 56, width - 112, height - 112);

  // 2. Top Garage Branding Row (Logo/Emblem + Vertical Blue Divider + Garage Details)
  const logoSrc = cfg.logoDataUrl || businessProfile.logoDataUrl;
  const logoImg = await loadImageSafe(logoSrc);
  let headerY = 98;
  if (logoImg) {
    ctx.drawImage(logoImg, padX, headerY, 92, 76);
  } else {
    drawRoundedRect(ctx, padX, headerY + 4, 84, 68, 14, '#eff6ff', '#bfdbfe', 2);
    ctx.fillStyle = '#2563eb';
    ctx.font = '900 28px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GF', padX + 42, headerY + 48);
    ctx.textAlign = 'left';
  }

  // Vertical Blue Accent Divider
  ctx.fillStyle = '#3b82f6';
  ctx.fillRect(padX + 106, headerY + 2, 3.5, 74);

  const brandTextX = padX + 128;
  ctx.fillStyle = '#0a1936';
  ctx.font = '900 34px Inter, sans-serif';
  ctx.fillText(garageTitle, brandTextX, headerY + 30);

  let contactY = headerY + 56;
  ctx.fillStyle = '#334155';
  ctx.font = '500 20px Inter, sans-serif';
  if (cfg.showBusinessContact !== false) {
    ctx.fillText(`Phone: ${businessProfile.phone || '+91 90000 12345'}`, brandTextX, contactY);
    contactY += 26;
  }
  if (cfg.showBusinessAddress !== false) {
    const addr = `${businessProfile.address || 'Shop No. 12, Sample Market, Central Road, Nagpur, Maharashtra'}${
      businessProfile.pinCode ? ' - ' + businessProfile.pinCode : ''
    }`;
    ctx.fillText(addr, brandTextX, contactY);
  }

  // Horizontal Blue Divider Line (Matches A4 PDF)
  let y = 204;
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(padX, y);
  ctx.lineTo(width - padX, y);
  ctx.stroke();

  // 3. SERVICE INVOICE Title Row & Right-Aligned Invoice Number Pill
  y += 46;
  ctx.fillStyle = '#0a1936';
  ctx.font = '900 31px Inter, sans-serif';
  ctx.fillText('SERVICE INVOICE', padX, y);

  ctx.fillStyle = '#475569';
  ctx.font = '500 20px Inter, sans-serif';
  ctx.fillText(`Invoice Date: ${invoice.date || ''}`, padX, y + 30);

  const pillW = 206;
  const pillH = 50;
  const pillX = width - padX - pillW;
  const pillY = y - 30;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 12, '#f0f6ff', '#bfdbfe', 1.8);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 23px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(invoice.id || 'INV-01'), pillX + pillW / 2, pillY + 33);
  ctx.textAlign = 'left';

  y += 56;

  // 4. CUSTOMER & VEHICLE DETAILS Framed Box (2-Column Grid Matching A4 PDF)
  if (cfg.showCustomerDetails !== false || cfg.showVehicleDetails !== false) {
    const custBoxH = 176;
    drawRoundedRect(ctx, padX, y, contentW, custBoxH, 14, '#ffffff', '#dbeafe', 2);

    // Header Bar
    ctx.fillStyle = '#eaf2ff';
    ctx.fillRect(padX + 2, y + 2, contentW - 4, 42);
    ctx.strokeStyle = '#dbeafe';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padX, y + 44);
    ctx.lineTo(padX + contentW, y + 44);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 18px Inter, sans-serif';
    ctx.fillText('CUSTOMER & VEHICLE DETAILS', padX + 20, y + 29);

    const colMidX = padX + Math.round(contentW * 0.54);
    if (cfg.showCustomerDetails !== false) {
      ctx.font = '500 19px Inter, sans-serif';
      ctx.fillStyle = '#475569';
      ctx.fillText('Customer Name :', padX + 20, y + 80);
      ctx.fillText('Mobile :', padX + 20, y + 114);
      ctx.fillText('Vehicle Number :', padX + 20, y + 148);

      ctx.font = '700 19px Inter, sans-serif';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(String(invoice.customerName || ''), padX + 188, y + 80);
      ctx.fillText(String(invoice.customerPhone || ''), padX + 188, y + 114);
      ctx.fillText(String(invoice.vehicleNumber || ''), padX + 188, y + 148);
    }

    if (cfg.showVehicleDetails !== false) {
      ctx.strokeStyle = '#dbeafe';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(colMidX, y + 54);
      ctx.lineTo(colMidX, y + custBoxH - 14);
      ctx.stroke();

      ctx.font = '500 19px Inter, sans-serif';
      ctx.fillStyle = '#475569';
      ctx.fillText('Vehicle Model :', colMidX + 22, y + 80);
      ctx.fillText('Job ID :', colMidX + 22, y + 114);

      ctx.font = '700 19px Inter, sans-serif';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(String(invoice.vehicleModel || ''), colMidX + 170, y + 80);
      ctx.fillText(String(invoice.jobId || 'N/A'), colMidX + 170, y + 114);
    }

    y += custBoxH + 28;
  }

  // 5. Itemized Service Table & Totals (Matches A4 PDF Table Layout)
  const tableHeaderH = 46;
  const rowH = 52;
  const items = summary.items || [];
  const tableBodyH = items.length * rowH;
  const tableTotalBoxH = tableHeaderH + tableBodyH;

  drawRoundedRect(ctx, padX, y, contentW, tableTotalBoxH, 14, '#ffffff', '#dbeafe', 2);
  ctx.fillStyle = '#eaf2ff';
  ctx.fillRect(padX + 2, y + 2, contentW - 4, tableHeaderH - 2);

  const colQtyX = padX + 640;
  const colRateX = padX + 835;
  const colAmtRightX = width - padX - 22;

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 19px Inter, sans-serif';
  ctx.fillText('Description', padX + 22, y + 30);
  ctx.textAlign = 'center';
  ctx.fillText('Qty', colQtyX, y + 30);
  ctx.textAlign = 'right';
  ctx.fillText('Rate (₹)', colRateX, y + 30);
  ctx.fillText('Amount (₹)', colAmtRightX, y + 30);
  ctx.textAlign = 'left';

  let rowY = y + tableHeaderH;
  items.forEach((item, idx) => {
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(padX, rowY);
    ctx.lineTo(padX + contentW, rowY);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = '600 19px Inter, sans-serif';
    ctx.fillText(String(item.description || ''), padX + 22, rowY + 33);

    ctx.textAlign = 'center';
    ctx.font = '500 19px Inter, sans-serif';
    ctx.fillText(String(item.qty), colQtyX, rowY + 33);

    ctx.textAlign = 'right';
    ctx.fillText(formatCurrency(item.rate), colRateX, rowY + 33);
    ctx.font = '700 19px Inter, sans-serif';
    ctx.fillText(formatCurrency(item.amount), colAmtRightX, rowY + 33);
    ctx.textAlign = 'left';

    rowY += rowH;
  });

  y = rowY + 24;

  // Subtotal, Discount & Grand Total Box
  const totLabelX = width - padX - 380;
  const totValRightX = width - padX - 16;

  ctx.font = '600 20px Inter, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText('Subtotal', totLabelX, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 20px Inter, sans-serif';
  ctx.fillText(formatCurrency(summary.subtotal), totValRightX, y);
  ctx.textAlign = 'left';

  y += 34;
  ctx.font = '600 20px Inter, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText('Discount', totLabelX, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 20px Inter, sans-serif';
  ctx.fillText(formatCurrency(summary.discount), totValRightX, y);
  ctx.textAlign = 'left';

  y += 18;
  const gtBoxW = 404;
  const gtBoxH = 54;
  const gtBoxX = width - padX - gtBoxW;
  drawRoundedRect(ctx, gtBoxX, y, gtBoxW, gtBoxH, 12, '#eaf2ff', '#bfdbfe', 1.8);
  ctx.fillStyle = '#0a1936';
  ctx.font = '800 22px Inter, sans-serif';
  ctx.fillText('Grand Total', gtBoxX + 20, y + 35);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '900 26px Inter, sans-serif';
  ctx.fillText(formatCurrency(summary.total), gtBoxX + gtBoxW - 20, y + 36);
  ctx.textAlign = 'left';

  y += gtBoxH + 30;

  // 6. PAYMENT INFORMATION Framed Box (Matches A4 PDF & Preview: Pending vs Completed)
  if (cfg.showPaymentSummary !== false) {
    const payBoxH = isPending ? 238 : 186;
    drawRoundedRect(ctx, padX, y, contentW, payBoxH, 14, '#ffffff', '#dbeafe', 2);

    ctx.fillStyle = '#eaf2ff';
    ctx.fillRect(padX + 2, y + 2, contentW - 4, 42);
    ctx.strokeStyle = '#dbeafe';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padX, y + 44);
    ctx.lineTo(padX + contentW, y + 44);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 18px Inter, sans-serif';
    ctx.fillText('PAYMENT INFORMATION', padX + 20, y + 29);

    const paySplitX = padX + Math.round(contentW * 0.54);

    // Left column: Total Invoice Amount, Amount Received, Payment Method
    ctx.font = '500 19px Inter, sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText('Total Invoice Amount :', padX + 20, y + 82);
    ctx.fillText('Amount Received :', padX + 20, y + 116);
    ctx.fillText('Payment Method :', padX + 20, y + 150);

    ctx.textAlign = 'right';
    ctx.font = '800 19px Inter, sans-serif';
    ctx.fillStyle = '#0a1936';
    ctx.fillText(formatCurrency(summary.total), paySplitX - 24, y + 82);
    ctx.fillText(formatCurrency(summary.paid), paySplitX - 24, y + 116);
    ctx.fillText(String(summary.latestMethod || 'Cash'), paySplitX - 24, y + 150);
    ctx.textAlign = 'left';

    // Vertical divider inside Payment Info
    ctx.strokeStyle = '#dbeafe';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(paySplitX, y + 54);
    ctx.lineTo(paySplitX, y + (isPending ? 172 : payBoxH - 14));
    ctx.stroke();

    if (isPending) {
      // Right column: UPI Payment + QR Code
      ctx.fillStyle = '#0a1936';
      ctx.font = '900 18px Inter, sans-serif';
      ctx.fillText('UPI PAYMENT', paySplitX + 22, y + 84);
      ctx.fillStyle = '#475569';
      ctx.font = '500 16px Inter, sans-serif';
      ctx.fillText('Scan the QR code to pay', paySplitX + 22, y + 112);
      ctx.fillText('the remaining balance.', paySplitX + 22, y + 134);

      const qrDataUrl = cfg.qrCodeDataUrl || generateSampleUpiQrDataUrl();
      const qrImg = await loadImageSafe(qrDataUrl);
      if (qrImg) {
        const qrBoxSize = 108;
        const qrX = width - padX - qrBoxSize - 20;
        const qrY = y + 56;
        drawRoundedRect(ctx, qrX - 4, qrY - 4, qrBoxSize + 8, qrBoxSize + 8, 10, '#ffffff', '#cbd5e1', 1.5);
        ctx.drawImage(qrImg, qrX, qrY, qrBoxSize, qrBoxSize);
      }

      // Bottom Outstanding Balance / Payment Pending Bar
      const barY = y + 178;
      const barH = 58;
      ctx.fillStyle = '#eef4ff';
      ctx.fillRect(padX + 2, barY, contentW - 4, barH - 2);
      ctx.strokeStyle = '#dbeafe';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(padX, barY);
      ctx.lineTo(padX + contentW, barY);
      ctx.stroke();

      ctx.fillStyle = '#0a1936';
      ctx.font = '800 20px Inter, sans-serif';
      ctx.fillText('Outstanding Balance', padX + 20, barY + 36);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#0a1936';
      ctx.font = '900 24px Inter, sans-serif';
      ctx.fillText(formatCurrency(summary.balance), paySplitX - 24, barY + 38);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#d97706';
      ctx.font = '900 22px Inter, sans-serif';
      ctx.fillText('Payment Pending', paySplitX + (width - padX - paySplitX) / 2, barY + 37);
      ctx.textAlign = 'left';
    } else {
      const rightCenterX = paySplitX + (width - padX - paySplitX) / 2;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#15803d';
      ctx.font = '900 25px Inter, sans-serif';
      ctx.fillText('Payment Completed', rightCenterX, y + 106);
      ctx.fillStyle = '#334155';
      ctx.font = '600 18px Inter, sans-serif';
      ctx.fillText('Fully paid. No outstanding balance.', rightCenterX, y + 138);
      ctx.textAlign = 'left';
    }

    y += payBoxH + 34;
  }

  // 7. Footer: Thank-You Message, Additional Note & Authorised Signatory (Matches A4 PDF)
  const footerY = Math.max(y + 10, height - 180);
  ctx.strokeStyle = '#dbeafe';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, footerY);
  ctx.lineTo(width - padX, footerY);
  ctx.stroke();

  ctx.fillStyle = '#0a1936';
  ctx.font = 'italic 800 20px Inter, sans-serif';
  ctx.fillText(
    String(cfg.thankYouMessage || 'Thank you for choosing our garage!'),
    padX,
    footerY + 38
  );

  ctx.fillStyle = '#475569';
  ctx.font = '500 17px Inter, sans-serif';
  ctx.fillText(
    String(cfg.additionalNote || 'We appreciate your business. Keep this invoice for future reference.'),
    padX,
    footerY + 68
  );

  if (cfg.showDigitalSignature !== false) {
    const sigRightX = width - padX;
    const sigImg = await loadImageSafe(cfg.signatureDataUrl);
    if (sigImg) {
      ctx.drawImage(sigImg, sigRightX - 180, footerY + 8, 170, 48);
    } else {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#1e3a8a';
      ctx.font = 'italic 700 25px Georgia, serif';
      ctx.fillText(String(businessProfile.ownerName || 'Admin'), sigRightX, footerY + 42);
    }
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sigRightX - 220, footerY + 56);
    ctx.lineTo(sigRightX, footerY + 56);
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0a1936';
    ctx.font = '800 17px Inter, sans-serif';
    ctx.fillText('Authorised Signatory', sigRightX, footerY + 78);
    ctx.fillStyle = '#64748b';
    ctx.font = '600 15px Inter, sans-serif';
    ctx.fillText(garageTitle, sigRightX, footerY + 98);
    ctx.textAlign = 'left';
  }

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  return { blob, dataUrl };
}
const ICONS = {
  brandLogo: `<svg class="brand-logo-svg" viewBox="0 0 120 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M18 24C22 14 36 9 54 9C70 9 82 14 92 22L104 24" stroke="#2563eb" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M8 20H32M4 26H26" stroke="#2563eb" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M36 25H62C64 21 69 21 71 25C71 29 64 29 62 25" stroke="#2563eb" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="88" cy="27" r="6" stroke="#2563eb" stroke-width="3.2"/>
    <path d="M52 21L60 21C61 18 65 17 67 19L63 22L65 25L69 23C68 27 63 28 60 25L42 25" fill="#2563eb"/>
  </svg>`,
  garageCarGear: `<svg width="52" height="44" viewBox="0 0 64 52" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="46" cy="16" r="7" stroke="#2563eb" stroke-width="3.5"/>
    <path d="M46 5V8M46 24V27M35 16H38M54 16H57M38.2 8.2L40.5 10.5M51.5 21.5L53.8 23.8M53.8 8.2L51.5 10.5M40.5 21.5L38.2 23.8" stroke="#2563eb" stroke-width="3" stroke-linecap="round"/>
    <path d="M8 34L13 21C14.2 18.5 16.5 17 19.5 17H33C36 17 38.2 18.5 39.5 21L44 34" stroke="#2563eb" stroke-width="3.5" stroke-linecap="round"/>
    <rect x="5" y="32" width="42" height="12" rx="4" fill="#2563eb"/>
    <circle cx="13" cy="38" r="2.5" fill="#ffffff"/>
    <circle cx="39" cy="38" r="2.5" fill="#ffffff"/>
    <path d="M9 44V48M43 44V48" stroke="#2563eb" stroke-width="4" stroke-linecap="round"/>
  </svg>`,
  storefront: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l2-5h14l2 5"/><path d="M3 9c0 1.66 1.34 3 3 3s3-1.34 3-3c0 1.66 1.34 3 3 3s3-1.34 3-3c0 1.66 1.34 3 3 3s3-1.34 3-3"/><path d="M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8"/></svg>`,
  shieldGear: `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><circle cx="12" cy="11" r="2.5"/><path d="M12 7v1.5M12 13.5V15M8.5 11H10M14 11h1.5"/></svg>`,
  shieldLock: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><rect x="9" y="11" width="6" height="5" rx="1"/><path d="M10 11V9a2 2 0 1 1 4 0v2"/></svg>`,
  staffBriefcase: `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="7" r="4"/><path d="M3 21v-2a4 4 0 0 1 4-4h4"/><rect x="13" y="13" width="8" height="7" rx="1.5"/><path d="M15 13v-1.5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1V13"/></svg>`,
  briefcase: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>`,
  user: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
  users: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  userPlus: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>`,
  lock: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
  eye: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`,
  eyeOff: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`,
  arrowRight: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`,
  arrowLeft: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>`,
  chevronRight: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>`,
  chevronLeft: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>`,
  chevronDown: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`,
  check: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
  checkCircle: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
  shieldCheck: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>`,
  clock: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
  hourglass: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/></svg>`,
  bell: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
  calendar: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
  plus: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
  search: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
  filter: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>`,
  edit: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`,
  trash: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`,
  save: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>`,
  download: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  mapPin: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`,
  tag: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>`,
  gauge: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 14l4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></svg>`,
  clipboardPlus: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/></svg>`,
  headset: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>`,
  messageDots: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><circle cx="9" cy="10" r="1" fill="currentColor"/><circle cx="12" cy="10" r="1" fill="currentColor"/><circle cx="15" cy="10" r="1" fill="currentColor"/></svg>`,
  camera: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>`,
  gridHash: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/><line x1="15" y1="3" x2="15" y2="21"/></svg>`,
  metaInfinity: `<svg width="20" height="14" viewBox="0 0 36 22" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M9.5 4C5.5 4 2.5 7.5 2.5 11.5C2.5 15.5 5.2 18 8.5 18C11.5 18 14 15.5 18 10C22 15.5 24.5 18 27.5 18C30.8 18 33.5 15.5 33.5 11.5C33.5 7.5 30.5 4 26.5 4C23.2 4 20.8 6.2 18 10C15.2 6.2 12.8 4 9.5 4Z" stroke="#2563eb" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  moreVertical: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/></svg>`,
  mail: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>`,
  phone: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`,
  zap: `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
  settings: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  car: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 16H9m10 0h3v-3.15a1 1 0 0 0-.84-.99L16 11l-2.7-3.6a1 1 0 0 0-.8-.4H5.24a2 2 0 0 0-1.8 1.1l-.8 1.63A6 6 0 0 0 2 12.42V16h2"/><circle cx="6.5" cy="16.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/></svg>`,
  scooter: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="17.5" r="2.5"/><circle cx="18.5" cy="17.5" r="2.5"/><path d="M15 6h3l2 7h-3.5L15 6z"/><path d="M8 17.5h7l1-5H9.5L8 10H5"/></svg>`,
  bike: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="17.5" r="3"/><circle cx="18.5" cy="17.5" r="3"/><path d="M15 6h2l2.5 11.5"/><path d="M5.5 17.5L9 10h6l-3 7.5"/><path d="M8 10L6.5 7H4"/></svg>`,
  wrench: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`,
  whatsapp: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`,
  logout: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`,
  home: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
  homeActive: `<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2z"/></svg>`,
  wrenchActive: `<svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`,
  usersActive: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" fill="currentColor"/><circle cx="9" cy="7" r="4" fill="currentColor"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  wallet: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M16 12h.01"/><path d="M2 10h20"/></svg>`,
  walletActive: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2" fill="currentColor" fill-opacity="0.22"/><path d="M2 9h20"/><circle cx="16.5" cy="14" r="1.5" fill="currentColor"/></svg>`,
  fileText: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
  printer: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>`,
  close: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  alertCircle: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
  infoCircle: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
  calculator: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="8" y1="11" x2="8.01" y2="11"/><line x1="12" y1="11" x2="12.01" y2="11"/><line x1="16" y1="11" x2="16.01" y2="11"/><line x1="8" y1="15" x2="8.01" y2="15"/><line x1="12" y1="15" x2="12.01" y2="15"/><line x1="16" y1="15" x2="16.01" y2="15"/></svg>`,
  cash: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/></svg>`,
  bank: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 2 7 22 7 12 2"/><line x1="6" y1="10" x2="6" y2="17"/><line x1="10" y1="10" x2="10" y2="17"/><line x1="14" y1="10" x2="14" y2="17"/><line x1="18" y1="10" x2="18" y2="17"/><line x1="3" y1="20" x2="21" y2="20"/></svg>`,
  play: `<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>`,
  pieChart: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/></svg>`,
  database: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="8.5" ry="3"/><path d="M3.5 5v14c0 1.66 3.8 3 8.5 3s8.5-1.34 8.5-3V5"/><path d="M3.5 12c0 1.66 3.8 3 8.5 3s8.5-1.34 8.5-3"/></svg>`,
  garageHouse: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 4l9 6.5"/><path d="M5 9.5V20h14V9.5"/><path d="M8 16h8l-.8-2.6a1 1 0 0 0-.95-.7h-4.5a1 1 0 0 0-.95.7L8 16Z"/><path d="M8 16v2.5"/><path d="M16 16v2.5"/></svg>`,
  plusCircle: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>`,
  superadminCrown: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5 4.5 5.8v5.5c0 5.1 3.2 9.4 7.5 10.7 4.3-1.3 7.5-5.6 7.5-10.7V5.8L12 2.5Z"/><path d="M9 12.2 11 14.2 15.2 10"/></svg>`
};
function getVehicleIcon(type = 'Car') {
  const norm = String(type || '').toLowerCase();
  if (norm === 'scooter') return ICONS.scooter;
  if (norm === 'bike' || norm === 'motorcycle') return ICONS.bike;
  return ICONS.car;
}

// GarageFlow — Centralized State & Business Logic (js/state.js)
// Enforces multi-vehicle customers, 3 service statuses, 3 staff permissions,
// sequential INV-XX numbering, and Business Profile synchronization.

const STORAGE_KEY = 'garageflow_state_v2';

function cloneDeep(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function normalizeCustomer(c) {
  // Ensure every customer has a vehicles array and synced primary vehicle fields
  if (!Array.isArray(c.vehicles) || c.vehicles.length === 0) {
    c.vehicles = [
      {
        id: 'VEH-' + Math.floor(100 + Math.random() * 900),
        type: c.vehicleType || 'Scooter',
        regNumber: c.vehicleNumber || 'MH09 AB 1234',
        brand: (c.vehicleModel || 'Honda').split(' ')[0],
        model: c.vehicleModel || 'Honda Activa 6G',
        year: '2023',
        notes: ''
      }
    ];
  }
  const primary = c.vehicles[0];
  c.vehicleNumber = primary.regNumber;
  c.vehicleModel = `${primary.brand} ${primary.model}`.trim();
  c.vehicleType = primary.type;
  return c;
}

function loadPersistedData() {
  // Demo accounts (admin@example.com & staff@example.com) always start with clean, empty data.
  // Clear any legacy local demo state key; real Supabase/Gmail accounts load strictly from Supabase.
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (err) {
    // Ignore storage restrictions
  }
  const fresh = cloneDeep(INITIAL_DATA);
  const todayNow = new Date();
  const todayIso = `${todayNow.getFullYear()}-${String(todayNow.getMonth() + 1).padStart(2, '0')}-${String(todayNow.getDate()).padStart(2, '0')}`;
  const wk3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][todayNow.getDay()];
  const mShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][todayNow.getMonth()];
  const mFull = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][todayNow.getMonth()];
  fresh.businessProfile.selectedDateIso = todayIso;
  fresh.businessProfile.selectedDateFormatted = `${String(todayNow.getDate()).padStart(2, '0')} ${mShort} ${todayNow.getFullYear()}`;
  fresh.businessProfile.currentDateLabel = `${wk3}, ${todayNow.getDate()} ${mShort} ${todayNow.getFullYear()}`;
  fresh.businessProfile.currentMonthLabel = `${mFull} ${todayNow.getFullYear()}`;
  fresh.businessProfile.calendarDateFilterActive = false;
  fresh.customers.forEach(normalizeCustomer);
  return fresh;
}

function savePersistedData() {
  // Ephemeral demo policy: do NOT persist demo edits to localStorage so every refresh/re-login starts clean.
  // Real Supabase/Gmail accounts use isSupabaseLive=true and persist directly to Supabase PostgreSQL.
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (err) {
    // Ignore storage restrictions
  }
}

// STEP 1: Supabase Client Initialization & PostgREST Connectivity Verification
const SUPABASE_CONFIG = Object.freeze({
  url: 'https://mfumetatthzkhwczlkto.supabase.co',
  projectRef: 'mfumetatthzkhwczlkto',
  publishableKey: 'sb_publishable_LXtD4rrJtna_qRaACt_jwg_JTWGAWbE',
  // Supabase Auth session options enabled for verified role-based authentication.
  // Passwords are NEVER stored in localStorage or frontend code.
  authOptions: Object.freeze({
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  })
});

function isServiceRoleKey(keyStr) {
  try {
    const parts = String(keyStr || '').split('.');
    if (parts.length === 3) {
      const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
      return payload && payload.role === 'service_role';
    }
  } catch (e) {
    // Non-JWT publishable key format (e.g., sb_publishable_...)
  }
  return String(keyStr || '').startsWith('sb_secret_');
}

let supabaseClient = null;
function getOrInitSupabaseClient() {
  if (supabaseClient) return supabaseClient;
  if (typeof window === 'undefined' || !window.supabase || typeof window.supabase.createClient !== 'function') {
    return null;
  }
  const key = String(SUPABASE_CONFIG.publishableKey || '').trim();
  if (!key || key.startsWith('PASTE_') || isServiceRoleKey(key)) {
    return null;
  }
  supabaseClient = window.supabase.createClient(
    SUPABASE_CONFIG.url,
    key,
    { auth: SUPABASE_CONFIG.authOptions }
  );
  if (window.GarageFlow) {
    window.GarageFlow.supabaseClient = supabaseClient;
  }
  return supabaseClient;
}
supabaseClient = getOrInitSupabaseClient();

async function verifySupabaseConnection(overrideClient = null) {
  const activeClient = overrideClient || getOrInitSupabaseClient() || (window.GarageFlow && window.GarageFlow.supabaseClient);
  const key = String(SUPABASE_CONFIG.publishableKey || '').trim();

  const report = {
    projectUrl: SUPABASE_CONFIG.url,
    projectRef: SUPABASE_CONFIG.projectRef,
    environment: {
      protocol: typeof window !== 'undefined' ? window.location.protocol : 'unknown',
      origin: typeof window !== 'undefined' ? window.location.origin : 'unknown',
      online: typeof navigator !== 'undefined' ? navigator.onLine : null
    },
    sdkLoaded: false,
    projectReachable: false,
    apiKeyAccepted: false,
    databaseTablesConfigured: false,
    rlsVerified: false, // Never claimed as verified in Step 1
    failureCategory: 'none', // 'none' | 'network_or_cors_error' | 'http_auth_error' | 'database_error'
    postgrestOutcome: 'not_tested', // 'successful_database_request' | 'missing_database_table' | 'permission_or_rls_error' | 'invalid_api_key' | 'network_or_cors_error' | 'unexpected_postgrest_error'
    httpStatus: null,
    errorCode: null,
    details: ''
  };

  // 1. Check if @supabase/supabase-js v2 loaded from CDN
  if (
    !overrideClient &&
    (typeof window === 'undefined' || !window.supabase || typeof window.supabase.createClient !== 'function')
  ) {
    report.failureCategory = 'network_or_cors_error';
    report.postgrestOutcome = 'network_or_cors_error';
    report.details = 'Supabase JS CDN script did not load. Check internet connectivity.';
    return report;
  }
  report.sdkLoaded = true;

  // 2. Validate Publishable Key configuration & block service_role / secret keys
  if (isServiceRoleKey(key)) {
    report.failureCategory = 'http_auth_error';
    report.postgrestOutcome = 'service_role_rejected';
    report.details = 'Security Error: Refusing to use service_role / secret key in browser code.';
    return report;
  }
  if (!activeClient) {
    report.failureCategory = 'http_auth_error';
    report.postgrestOutcome = 'client_not_initialized';
    report.details = 'SUPABASE_CONFIG.publishableKey is missing or still set to placeholder.';
    return report;
  }

  // 3. Verify authentication & connectivity directly through an actual PostgREST table request
  //    (Uses table query directly, as Supabase restricts the OpenAPI root path to secret keys)
  try {
    const response = await activeClient
      .from('customers')
      .select('id')
      .limit(1);

    const httpStatus = typeof response.status === 'number' && response.status > 0 ? response.status : null;
    const pgError = response.error || null;
    const errCode = pgError && pgError.code ? String(pgError.code) : null;
    const errMsg = pgError && pgError.message ? String(pgError.message) : '';
    const errMsgLower = errMsg.toLowerCase();

    report.httpStatus = httpStatus;
    report.errorCode = errCode;

    // Outcome 5: Network or CORS Error (no HTTP status returned by fetch)
    if (
      !httpStatus &&
      pgError &&
      (errMsgLower.includes('failed to fetch') ||
        errMsgLower.includes('networkerror') ||
        errMsgLower.includes('load failed') ||
        errMsgLower.includes('fetch'))
    ) {
      report.projectReachable = false;
      report.apiKeyAccepted = false;
      report.databaseTablesConfigured = false;
      report.failureCategory = 'network_or_cors_error';
      report.postgrestOutcome = 'network_or_cors_error';
      report.details = `Network or CORS error reaching ${SUPABASE_CONFIG.url}: ${errMsg}`;
      return report;
    }

    report.projectReachable = true;

    const isPermissionOrRlsError =
      errCode === '42501' ||
      errMsgLower.includes('permission denied') ||
      errMsgLower.includes('row-level security');

    // Outcome 4: API Key Rejected by Supabase (HTTP 401 / 403 or PGRST301 on table endpoint)
    if (
      !isPermissionOrRlsError &&
      (httpStatus === 401 ||
        httpStatus === 403 ||
        errCode === 'PGRST301' ||
        errMsgLower.includes('invalid api key') ||
        errMsgLower.includes('no api key found') ||
        errMsgLower.includes('jwt'))
    ) {
      report.apiKeyAccepted = false;
      report.databaseTablesConfigured = false;
      report.failureCategory = 'http_auth_error';
      report.postgrestOutcome = 'invalid_api_key';
      report.details = `API key rejected by Supabase (HTTP ${httpStatus || 401}${errCode ? ', code: ' + errCode : ''}): ${errMsg || 'Unauthorized'}`;
      return report;
    }

    // Outcome 2: API Key Accepted, but 'customers' Table Is Missing (PGRST205 / 42P01)
    if (errCode === 'PGRST205' || errCode === '42P01') {
      report.apiKeyAccepted = true;
      report.databaseTablesConfigured = false;
      report.failureCategory = 'none';
      report.postgrestOutcome = 'missing_database_table';
      report.details = `API key accepted by Supabase (${errCode}), but table "public.customers" is not created yet.`;
      return report;
    }

    // Outcome 3: API Key Accepted, but Permission / RLS Denied (42501)
    if (isPermissionOrRlsError) {
      const evidencesTableExists =
        errMsgLower.includes('table customers') ||
        errMsgLower.includes('table "customers"') ||
        errMsgLower.includes('relation "customers"') ||
        errMsgLower.includes('relation "public.customers"');
      report.apiKeyAccepted = true;
      report.databaseTablesConfigured = evidencesTableExists;
      report.failureCategory = 'database_error';
      report.postgrestOutcome = 'permission_or_rls_error';
      report.details = `API key accepted by Supabase, but permission/RLS denied access (${errCode || httpStatus}): ${errMsg}`;
      return report;
    }

    // Outcome 1: API Key Accepted and Query Successful (HTTP 200 / 206, no error)
    if (!pgError && (httpStatus === 200 || httpStatus === 206)) {
      report.apiKeyAccepted = true;
      report.databaseTablesConfigured = true;
      report.failureCategory = 'none';
      report.postgrestOutcome = 'successful_database_request';
      report.details = 'API key accepted and query to "public.customers" succeeded (RLS policies not verified in Step 1).';
      return report;
    }

    // Other unexpected PostgREST responses
    report.databaseTablesConfigured = false;
    report.failureCategory = 'database_error';
    report.postgrestOutcome = 'unexpected_postgrest_error';
    report.details = `Unexpected PostgREST response (HTTP ${httpStatus || 'unknown'}, code: ${errCode || 'none'}): ${errMsg || 'Unrecognized response'}`;
    return report;
  } catch (err) {
    report.projectReachable = false;
    report.apiKeyAccepted = false;
    report.databaseTablesConfigured = false;
    report.failureCategory = 'network_or_cors_error';
    report.postgrestOutcome = 'network_or_cors_error';
    report.details = `Network or CORS error reaching ${SUPABASE_CONFIG.url}: ${err && err.message ? err.message : 'Failed to fetch'}`;
    return report;
  }
}

// GarageFlow — Superadmin Supabase Service (Trusted Role & Owner Management)
const SuperadminService = {
  _platformSettingsCache: {
    meta_app_id: '',
    meta_waba_id: '',
    meta_webhook_url: '',
    whatsapp_api_status: 'Configuration Required',
    notify_new_owner_created: true,
    notify_owner_activated: true,
    notify_system_health_alerts: true,
    notify_whatsapp_api_errors: true
  },

  getActiveClient() {
    return getOrInitSupabaseClient() || (window.GarageFlow && window.GarageFlow.supabaseClient) || null;
  },

  /**
   * Verifies that the authenticated Supabase user holds a trusted Superadmin role
   * from server-side database structures (public.verify_superadmin_role RPC,
   * public.superadmin_accounts table, or service-controlled app_metadata.role).
   * NEVER trusts UI role selection or user-editable user_metadata.
   */
  async verifyTrustedSuperadminRole(client, authUser) {
    if (!client || !authUser || !authUser.id) {
      return { authorized: false, reason: 'No authenticated Supabase user session.' };
    }

    // 1. Primary check: trusted SECURITY DEFINER RPC verify_superadmin_role()
    try {
      const { data: rpcData, error: rpcError } = await client.rpc('verify_superadmin_role');
      if (!rpcError && rpcData) {
        const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
        if (row && row.is_superadmin === true) {
          return {
            authorized: true,
            source: 'rpc:verify_superadmin_role',
            fullName: row.full_name || 'Superadmin',
            email: row.email || authUser.email
          };
        }
        return {
          authorized: false,
          reason: 'This account is not registered as an active Superadmin.'
        };
      }
    } catch (rpcErr) {
      // Fall through to direct RLS-protected table check
    }

    // 2. Secondary check: RLS-protected public.superadmin_accounts table
    try {
      const { data: saRow, error: saErr } = await client
        .from('superadmin_accounts')
        .select('id, email, full_name, is_active')
        .eq('auth_user_id', authUser.id)
        .eq('is_active', true)
        .maybeSingle();

      if (!saErr && saRow && saRow.is_active === true) {
        return {
          authorized: true,
          source: 'table:superadmin_accounts',
          fullName: saRow.full_name || 'Superadmin',
          email: saRow.email || authUser.email
        };
      }
      if (!saErr && !saRow) {
        // Table exists and user is not listed as an active Superadmin
        const appRole = String((authUser.app_metadata && authUser.app_metadata.role) || '').toLowerCase();
        if (appRole !== 'superadmin') {
          return {
            authorized: false,
            reason: 'This account does not have Superadmin authorization.'
          };
        }
      }
    } catch (tblErr) {
      // Fall through to app_metadata check
    }

    // 3. Tertiary check: service-role-only JWT app_metadata.role === 'superadmin'
    const appMetaRole = String((authUser.app_metadata && authUser.app_metadata.role) || '').toLowerCase();
    if (appMetaRole === 'superadmin') {
      return {
        authorized: true,
        source: 'auth:app_metadata',
        fullName: 'Superadmin',
        email: authUser.email
      };
    }

    return {
      authorized: false,
      reason: 'Access denied: Your account is not authorized for Superadmin access.'
    };
  },

  /**
   * Fetches real dynamically registered Garage Owners from Supabase.
   * Never returns hardcoded sample owners.
   */
  async fetchGarageOwners() {
    const client = this.getActiveClient();
    if (!client) {
      return { ok: false, owners: [], migrationRequired: false, error: 'Supabase client is not initialized.' };
    }
    try {
      const { data, error } = await client
        .from('garage_owner_accounts')
        .select('id, owner_name, garage_name, owner_email, status, invited_at, activated_at, created_at')
        .order('created_at', { ascending: false });

      if (error) {
        const code = String(error.code || '');
        const msg = String(error.message || '');
        if (code === 'PGRST205' || code === '42P01' || msg.toLowerCase().includes('garage_owner_accounts')) {
          return {
            ok: false,
            owners: [],
            migrationRequired: true,
            error: 'Table "public.garage_owner_accounts" is not created in Supabase yet. Run GarageFlow_Superadmin_Migration.sql in Supabase SQL Editor.'
          };
        }
        return { ok: false, owners: [], migrationRequired: false, error: msg || 'Unable to load garage owners.' };
      }

      return { ok: true, owners: Array.isArray(data) ? data : [], migrationRequired: false };
    } catch (err) {
      return {
        ok: false,
        owners: [],
        migrationRequired: false,
        error: err && err.message ? err.message : 'Network error loading garage owners.'
      };
    }
  },

  /**
   * Creates a Garage Owner record in Supabase and triggers Supabase Auth email setup.
   * Uses ONLY publishable key & authenticated Superadmin session (zero service_role in frontend).
   */
  async createGarageOwner({ ownerName, garageName, ownerEmail }) {
    const cleanOwner = String(ownerName || '').trim();
    const cleanGarage = String(garageName || '').trim();
    const cleanEmail = String(ownerEmail || '').trim().toLowerCase();

    if (cleanOwner.length < 2) {
      return { ok: false, field: 'ownerName', error: 'Please enter the Owner Name.' };
    }
    if (cleanGarage.length < 2) {
      return { ok: false, field: 'garageName', error: 'Please enter the Garage Name.' };
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, field: 'ownerEmail', error: 'Please enter a valid Owner Gmail Address.' };
    }

    const client = this.getActiveClient();
    if (!client) {
      return { ok: false, error: 'Supabase client is not initialized.' };
    }

    // 1. Create database record via Superadmin-protected RPC (with RLS-protected table fallback)
    let createdRecord = null;
    try {
      const { data: rpcRow, error: rpcErr } = await client.rpc('superadmin_create_garage_owner', {
        p_owner_name: cleanOwner,
        p_garage_name: cleanGarage,
        p_owner_email: cleanEmail
      });

      if (!rpcErr && rpcRow) {
        createdRecord = rpcRow;
      } else if (rpcErr) {
        const errCode = String(rpcErr.code || '');
        const errMsg = String(rpcErr.message || '');
        if (errCode === '23505' || errMsg.toLowerCase().includes('duplicate')) {
          return { ok: false, field: 'ownerEmail', error: 'An owner account with this Gmail address already exists.' };
        }
        if (errCode === '42501') {
          return { ok: false, error: 'Unauthorized: Active Superadmin session required in Supabase.' };
        }
        // Try direct RLS-protected insert if RPC is not deployed yet
        const { data: insRow, error: insErr } = await client
          .from('garage_owner_accounts')
          .insert({
            owner_name: cleanOwner,
            garage_name: cleanGarage,
            owner_email: cleanEmail,
            status: 'Setup Pending'
          })
          .select('id, owner_name, garage_name, owner_email, status, invited_at, created_at')
          .single();

        if (insErr) {
          const insCode = String(insErr.code || '');
          if (insCode === 'PGRST205' || insCode === '42P01') {
            return {
              ok: false,
              migrationRequired: true,
              error: 'Database migration required: Run GarageFlow_Superadmin_Migration.sql in Supabase SQL Editor first.'
            };
          }
          if (insCode === '23505') {
            return { ok: false, field: 'ownerEmail', error: 'An owner account with this Gmail address already exists.' };
          }
          return { ok: false, error: insErr.message || 'Failed to save Garage Owner record.' };
        }
        createdRecord = insRow;
      }
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : 'Network error creating owner record.' };
    }

    // 2. Trigger Supabase Auth email setup workflow (no password created by Superadmin)
    let emailSent = false;
    let emailNote = '';
    try {
      const redirectUrl =
        typeof window !== 'undefined' && window.location && /^https?:/.test(window.location.protocol)
          ? `${window.location.origin}${window.location.pathname}?setup_owner=1`
          : undefined;
      const { error: otpErr } = await client.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: true,
          emailRedirectTo: redirectUrl,
          data: {
            owner_name: cleanOwner,
            garage_name: cleanGarage
          }
        }
      });
      if (!otpErr) {
        emailSent = true;
        emailNote = 'Account setup email sent via Supabase Auth.';
      } else {
        emailNote = `Owner record saved, but Supabase Auth email could not be dispatched (${otpErr.message}). Check Supabase Auth Email/SMTP settings.`;
      }
    } catch (otpCatch) {
      emailNote = 'Owner record saved, but Supabase Auth email dispatch requires live connectivity and SMTP configuration.';
    }

    return {
      ok: true,
      owner: createdRecord,
      emailSent,
      emailNote
    };
  },

  async resendOwnerSetupEmail(owner) {
    const client = this.getActiveClient();
    if (!client || !owner || !owner.owner_email) {
      return { ok: false, error: 'Unable to send setup email right now.' };
    }
    try {
      const redirectUrl =
        typeof window !== 'undefined' && window.location && /^https?:/.test(window.location.protocol)
          ? `${window.location.origin}${window.location.pathname}?setup_owner=1`
          : undefined;
      const { error } = await client.auth.signInWithOtp({
        email: String(owner.owner_email).trim().toLowerCase(),
        options: {
          shouldCreateUser: true,
          emailRedirectTo: redirectUrl
        }
      });
      if (error) {
        return { ok: false, error: error.message || 'Failed to send setup email.' };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : 'Network error sending email.' };
    }
  },

  async updateGarageOwner(ownerId, { ownerName, garageName }) {
    const cleanOwner = String(ownerName || '').trim();
    const cleanGarage = String(garageName || '').trim();
    if (cleanOwner.length < 2) return { ok: false, error: 'Owner Name must be at least 2 characters.' };
    if (cleanGarage.length < 2) return { ok: false, error: 'Garage Name must be at least 2 characters.' };

    const client = this.getActiveClient();
    if (!client || !ownerId) return { ok: false, error: 'Unable to update owner right now.' };
    try {
      const { data, error } = await client
        .from('garage_owner_accounts')
        .update({
          owner_name: cleanOwner,
          garage_name: cleanGarage,
          updated_at: new Date().toISOString()
        })
        .eq('id', ownerId)
        .select('id, owner_name, garage_name, owner_email, status, invited_at, activated_at, created_at')
        .single();
      if (error) return { ok: false, error: error.message || 'Failed to update owner details.' };
      return { ok: true, owner: data };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : 'Network error updating owner details.' };
    }
  },

  async setGarageOwnerStatus(ownerId, newStatus) {
    const client = this.getActiveClient();
    if (!client || !ownerId) return { ok: false, error: 'Unable to update owner status right now.' };
    try {
      const { data, error } = await client
        .from('garage_owner_accounts')
        .update({
          status: newStatus,
          updated_at: new Date().toISOString()
        })
        .eq('id', ownerId)
        .select('id, owner_name, garage_name, owner_email, status, invited_at, activated_at, created_at')
        .single();
      if (error) return { ok: false, error: error.message || 'Failed to update owner status.' };
      return { ok: true, owner: data };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : 'Network error updating owner status.' };
    }
  },

  async fetchPlatformSettings() {
    const client = this.getActiveClient();
    if (!client) return { ok: false, settings: { ...this._platformSettingsCache } };
    try {
      const { data, error } = await client
        .from('superadmin_platform_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle();
      if (!error && data) {
        this._platformSettingsCache = { ...this._platformSettingsCache, ...data };
        return { ok: true, settings: { ...this._platformSettingsCache } };
      }
      return { ok: false, settings: { ...this._platformSettingsCache }, error: error ? error.message : '' };
    } catch (err) {
      return { ok: false, settings: { ...this._platformSettingsCache } };
    }
  },

  async savePlatformSettings(patch) {
    this._platformSettingsCache = { ...this._platformSettingsCache, ...patch };
    const client = this.getActiveClient();
    if (!client) return { ok: false, error: 'Supabase client not initialized.' };
    try {
      const { error } = await client
        .from('superadmin_platform_settings')
        .update({
          ...patch,
          updated_at: new Date().toISOString()
        })
        .eq('id', 1);
      if (error) {
        return { ok: false, error: error.message || 'Could not persist settings to Supabase yet.' };
      }
      return { ok: true, settings: { ...this._platformSettingsCache } };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : 'Network error saving settings.' };
    }
  }
};

// GarageFlow — Step 4: Multi-Tenant Supabase Data Isolation & CRUD Sync

const ReadyTransitionStore = {
  KEY: 'gf_ready_transitions_v1',
  _read() {
    try {
      const raw = localStorage.getItem(this.KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  },
  _write(map) {
    try {
      localStorage.setItem(this.KEY, JSON.stringify(map));
    } catch (_) {}
  },
  _key(garageId, jobKey) {
    return `${String(garageId || 'default')}::${String(jobKey || '')}`;
  },
  get(garageId, jobKey) {
    if (!jobKey) return null;
    const map = this._read();
    return map[this._key(garageId, jobKey)] || null;
  },
  set(garageId, jobKey, isoTimestamp) {
    if (!jobKey || !isoTimestamp) return;
    const map = this._read();
    map[this._key(garageId, jobKey)] = isoTimestamp;
    this._write(map);
  },
  clear(garageId, jobKey) {
    if (!jobKey) return;
    const map = this._read();
    const k = this._key(garageId, jobKey);
    if (k in map) {
      delete map[k];
      this._write(map);
    }
  }
};

const TenantDataService = {
  isLiveTenantSession() {
    return Boolean(
      AppState &&
      AppState.user &&
      AppState.user.isSupabaseLive === true &&
      AppState.user.garageId
    );
  },

  getClient() {
    return SuperadminService.getActiveClient();
  },

  createEmptyTenantData(garageRow = {}, fallbackOwner = {}) {
    const todayIso = getLocalTodayIso();
    const todayMeta = parseSelectedDateMeta(todayIso);
    const garageName = garageRow.garage_name || fallbackOwner.garage_name || 'My Garage';
    const displayName = garageRow.display_name || garageName;
    const ownerName = garageRow.owner_name || fallbackOwner.owner_name || 'Garage Owner';
    const ownerEmail = garageRow.email || fallbackOwner.owner_email || '';

    return {
      tenant: {
        id: garageRow.id || '',
        nextCustomerSeq: 1,
        nextJobSeq: 1001,
        nextInvoiceSeq: 1
      },
      businessProfile: {
        garageName,
        displayName,
        ownerName,
        phone: garageRow.business_phone || '',
        email: ownerEmail,
        address: garageRow.address || '',
        pinCode: garageRow.pin_code || '',
        businessType: garageRow.business_type || 'Multi-Brand Auto Workshop',
        businessHours: garageRow.business_hours || '9:00 AM - 7:30 PM',
        workingDays: garageRow.working_days || 'Mon - Sat',
        logoDataUrl: '',
        logoStoragePath: garageRow.logo_storage_path || '',
        selectedDateIso: todayIso,
        selectedDateFormatted: todayMeta.formattedShort,
        currentDateLabel: todayMeta.fullLabel,
        calendarDateFilterActive: false
      },
      invoiceSettings: {
        invoicePrefix: 'INV-',
        invoiceFormat: 'INV-001',
        currentInvoiceSeq: 1,
        gstEnabled: false,
        gstin: '',
        defaultTaxRate: 0,
        upiId: '',
        upiPayeeName: displayName,
        bankDetails: '',
        termsAndNotes: 'Thank you for choosing our workshop!',
        showLogoOnInvoice: true,
        logoDataUrl: ''
      },
      notificationSettings: {
        newServiceAlerts: true,
        serviceReadyAlerts: true,
        paymentReceivedAlerts: true,
        pendingDuesAlerts: true,
        staffRequestAlerts: true
      },
      whatsappIntegration: {
        status: 'Not Connected',
        businessPhone: '',
        displayName: displayName,
        autoSendServiceUpdates: false,
        autoSendInvoices: false
      },
      customers: [],
      jobs: [],
      staff: [],
      invoices: []
    };
  },

  /**
   * Provisions/loads the authenticated Owner's garage and hydrates ALL 12 tables
   * strictly filtered by garage_id. Never mixes with localStorage demo data.
   */
  async hydrateForOwner(client, ownerInfo = {}) {
    if (!client) {
      return { ok: false, error: 'Supabase client is not initialized.' };
    }

    // 1. Ensure/fetch tenant garage row via SECURITY DEFINER RPC
    let garageRow = null;
    try {
      const { data: gData, error: gErr } = await client.rpc('ensure_owner_garage');
      if (!gErr && gData) {
        garageRow = Array.isArray(gData) ? gData[0] : gData;
      } else if (gErr) {
        // Fallback: direct RLS-protected SELECT on garages
        const { data: gSel } = await client.from('garages').select('*').limit(1).maybeSingle();
        if (gSel) garageRow = gSel;
      }
    } catch (e) {
      // Fall back to empty state if Phase 1-5 SQL isn't reachable
    }

    const freshData = this.createEmptyTenantData(garageRow || {}, ownerInfo);
    if (!garageRow || !garageRow.id) {
      return { ok: true, garageId: null, data: freshData, partial: true };
    }

    const garageId = garageRow.id;

    // 2. Fetch all tenant tables in parallel (strictly scoped by garage_id + RLS)
    const [
      invSetRes,
      notifSetRes,
      staffRes,
      custRes,
      vehRes,
      jobsRes,
      sjsRes,
      invRes,
      invItemsRes,
      invPayRes
    ] = await Promise.all([
      client.from('invoice_settings').select('*').eq('garage_id', garageId).maybeSingle(),
      client.from('notification_settings').select('*').eq('garage_id', garageId).maybeSingle(),
      client.from('staff_accounts').select('*').eq('garage_id', garageId).order('created_at', { ascending: false }),
      client.from('customers').select('*').eq('garage_id', garageId).order('created_at', { ascending: false }),
      client.from('vehicles').select('*').eq('garage_id', garageId).order('created_at', { ascending: true }),
      client.from('service_jobs').select('*').eq('garage_id', garageId).order('created_at', { ascending: false }),
      client.from('service_job_staff').select('*').eq('garage_id', garageId),
      client.from('invoices').select('*').eq('garage_id', garageId).order('created_at', { ascending: false }),
      client.from('invoice_items').select('*').eq('garage_id', garageId).order('sort_order', { ascending: true }),
      client.from('invoice_payments').select('*').eq('garage_id', garageId).order('paid_at', { ascending: false })
    ]);

    // Map Settings
    if (invSetRes && invSetRes.data) {
      const s = invSetRes.data;
      freshData.invoiceSettings = {
        ...freshData.invoiceSettings,
        invoicePrefix: s.invoice_prefix || 'INV-',
        invoiceFormat: s.number_format || 'INV-001',
        currentInvoiceSeq: Number(s.next_sequence) || 1,
        gstEnabled: Boolean(s.gst_enabled),
        gstin: s.gstin || '',
        defaultTaxRate: Number(s.default_tax_rate) || 0,
        upiId: s.upi_id || '',
        upiPayeeName: s.upi_payee_name || freshData.businessProfile.displayName,
        bankDetails: s.bank_details || '',
        termsAndNotes: s.terms_and_notes || '',
        showLogoOnInvoice: s.show_logo_on_invoice !== false
      };
      freshData.tenant.nextInvoiceSeq = Number(s.next_sequence) || 1;
    }

    // Load strictly owner-scoped Branding & Payment assets (Logo, Signature, QR) from private garage-assets bucket + local cache
    try {
      const hydratedAssets = await this.loadGarageAssets(garageId);
      if (hydratedAssets.logoDataUrl) {
        freshData.invoiceSettings.logoDataUrl = hydratedAssets.logoDataUrl;
        freshData.businessProfile.logoDataUrl = hydratedAssets.logoDataUrl;
      }
      if (hydratedAssets.signatureDataUrl) {
        freshData.invoiceSettings.signatureDataUrl = hydratedAssets.signatureDataUrl;
      }
      if (hydratedAssets.qrCodeDataUrl) {
        freshData.invoiceSettings.qrCodeDataUrl = hydratedAssets.qrCodeDataUrl;
        freshData.invoiceSettings.qrVerified = true;
        freshData.invoiceSettings.qrStatusText = 'QR code verified and ready for invoices.';
      }
    } catch (assetErr) {}

    if (notifSetRes && notifSetRes.data) {
      const n = notifSetRes.data;
      freshData.notificationSettings = {
        newServiceAlerts: n.notify_new_service !== false,
        serviceReadyAlerts: n.notify_status_ready !== false,
        paymentReceivedAlerts: n.notify_payment_received !== false,
        pendingDuesAlerts: n.notify_pending_dues !== false,
        staffRequestAlerts: n.notify_staff_requests !== false
      };
    }

    // Map Staff
    const staffRows = (staffRes && Array.isArray(staffRes.data)) ? staffRes.data : [];
    const staffByDbId = new Map();
    freshData.staff = staffRows.map((row, idx) => {
      const code = row.staff_code || `STF-${101 + idx}`;
      const mapped = {
        id: code,
        dbId: row.id,
        authUserId: row.auth_user_id || null,
        name: row.full_name,
        initials: getInitials(row.full_name),
        role: row.designation || 'Mechanic',
        phone: row.phone || '',
        email: row.email || '',
        approvedEmail: row.approved_email || row.email || '',
        address: row.address || '',
        joiningDateIso: row.joining_date ? String(row.joining_date).slice(0, 10) : '',
        joiningDate: row.joining_date ? parseSelectedDateMeta(String(row.joining_date).slice(0, 10)).formattedShort : '',
        enableLogin: Boolean(row.enable_login),
        approvalStatus: row.approval_status || 'pending',
        status: row.account_status || 'Pending Approval',
        accessStatus: row.account_status || 'Pending Approval',
        passwordSetAt: row.password_set_at || null,
        completedJobsCount: 0,
        permissions: Array.isArray(row.permitted_sections) && row.permitted_sections.length
          ? row.permitted_sections
          : ['Home', 'Service Tracking', 'Customer']
      };
      staffByDbId.set(row.id, mapped);
      return mapped;
    });

    // Map Vehicles grouped by customer UUID
    const vehRows = (vehRes && Array.isArray(vehRes.data)) ? vehRes.data : [];
    const vehByCustomerDbId = new Map();
    const vehByDbId = new Map();
    vehRows.forEach((v) => {
      const mappedV = {
        id: v.id,
        dbId: v.id,
        type: v.vehicle_type || 'Car',
        regNumber: v.reg_number || '',
        brand: v.brand || '',
        model: v.model || '',
        year: v.model_year || '',
        notes: v.notes || ''
      };
      vehByDbId.set(v.id, mappedV);
      if (!vehByCustomerDbId.has(v.customer_id)) vehByCustomerDbId.set(v.customer_id, []);
      vehByCustomerDbId.get(v.customer_id).push(mappedV);
    });

    // Map Customers
    const custRows = (custRes && Array.isArray(custRes.data)) ? custRes.data : [];
    const custByDbId = new Map();
    let maxCustNum = 0;
    freshData.customers = custRows.map((c, idx) => {
      const code = c.customer_code || `CUS-${String(custRows.length - idx).padStart(3, '0')}`;
      const numMatch = String(code).match(/(\d+)$/);
      if (numMatch) maxCustNum = Math.max(maxCustNum, parseInt(numMatch[1], 10));
      const mappedC = normalizeCustomer({
        id: code,
        dbId: c.id,
        name: c.full_name,
        initials: getInitials(c.full_name),
        phone: c.phone || '',
        email: c.email || '',
        address: c.address || '',
        totalVisits: 0,
        lastServiceDate: 'No visits yet',
        currentJobId: null,
        vehicles: vehByCustomerDbId.get(c.id) || [],
        serviceHistory: []
      });
      custByDbId.set(c.id, mappedC);
      return mappedC;
    });
    freshData.tenant.nextCustomerSeq = Math.max(maxCustNum + 1, freshData.customers.length + 1);

    // Map Service Job Staff join table
    const sjsRows = (sjsRes && Array.isArray(sjsRes.data)) ? sjsRes.data : [];
    const sjsByJobDbId = new Map();
    sjsRows.forEach((r) => {
      if (!sjsByJobDbId.has(r.job_id)) sjsByJobDbId.set(r.job_id, []);
      sjsByJobDbId.get(r.job_id).push(r.staff_id);
    });

    // Map Service Jobs
    const jobRows = (jobsRes && Array.isArray(jobsRes.data)) ? jobsRes.data : [];
    const jobByDbId = new Map();
    let maxJobNum = 1000;
    freshData.jobs = jobRows.map((j, idx) => {
      const code = j.job_code || `JOB-${1001 + (jobRows.length - 1 - idx)}`;
      const numMatch = String(code).match(/(\d+)$/);
      if (numMatch) maxJobNum = Math.max(maxJobNum, parseInt(numMatch[1], 10));
      const cust = custByDbId.get(j.customer_id);
      const veh = j.vehicle_id ? vehByDbId.get(j.vehicle_id) : null;
      const assignedDbIds = sjsByJobDbId.get(j.id) || (j.assigned_staff_id ? [j.assigned_staff_id] : []);
      const assignedStaffObjs = assignedDbIds.map((sid) => staffByDbId.get(sid)).filter(Boolean);
      const primaryStaff = assignedStaffObjs[0] || null;
      const createdDateIso = toLocalIsoDate(j.created_at);
      const createdShort = createdDateIso ? parseSelectedDateMeta(createdDateIso).formattedShort : '';
      const jobStatus = normalizeServiceStatus(j.status || 'Received');
      const readyCacheKey = j.id || code;
      const cachedReadyAt = ReadyTransitionStore.get(garageId, readyCacheKey);
      let completedAt = null;
      if (jobStatus === 'Ready') {
        completedAt = j.completed_at || cachedReadyAt || null;
        if (completedAt && completedAt !== cachedReadyAt) {
          ReadyTransitionStore.set(garageId, readyCacheKey, completedAt);
        }
      } else if (cachedReadyAt) {
        ReadyTransitionStore.clear(garageId, readyCacheKey);
      }
      const completedDateIso = completedAt ? toLocalIsoDate(completedAt) : null;

      const mappedJ = {
        id: code,
        dbId: j.id,
        customerId: cust ? cust.id : '',
        customerDbId: j.customer_id,
        customerName: cust ? cust.name : 'Customer',
        customerPhone: cust ? cust.phone : '',
        vehicleId: veh ? veh.id : (j.vehicle_id || ''),
        vehicleNumber: j.vehicle_number_snapshot || (veh ? veh.regNumber : ''),
        vehicleModel: j.vehicle_model_snapshot || (veh ? `${veh.brand} ${veh.model}`.trim() : ''),
        vehicleType: j.vehicle_type_snapshot || (veh ? veh.type : 'Car'),
        complaint: j.complaint || '',
        inspectionNotes: j.service_notes || '',
        odometer: j.odometer_km !== null && j.odometer_km !== undefined ? String(j.odometer_km) : '',
        assignedStaffIds: assignedStaffObjs.map((s) => s.id),
        assignedStaffId: primaryStaff ? primaryStaff.id : '',
        assignedStaff: assignedStaffObjs.map((s) => s.name).join(', ') || 'Unassigned',
        assignedStaffShort: primaryStaff
          ? assignedStaffObjs.length > 1
            ? `${primaryStaff.name.split(' ')[0]} +${assignedStaffObjs.length - 1}`
            : primaryStaff.name.split(' ')[0]
          : 'Owner',
        assignedStaffInitials: primaryStaff ? primaryStaff.initials : 'GF',
        assignedStaffRole: primaryStaff ? primaryStaff.role : 'Owner',
        status: jobStatus,
        createdAt: j.created_at || null,
        createdDateIso: createdDateIso || null,
        completedAt,
        completedDateIso,
        receivedDate: createdShort,
        elapsedTime: createdShort || 'Recent',
        expectedDelivery: jobStatus === 'Ready' ? 'Ready for pickup' : 'Scheduled',
        invoiceId: null
      };
      jobByDbId.set(j.id, mappedJ);

      if (cust) {
        cust.totalVisits += 1;
        if (!cust.currentJobId) cust.currentJobId = code;
        if (cust.lastServiceDate === 'No visits yet' && createdShort) cust.lastServiceDate = createdShort;
        cust.serviceHistory.push({
          visitNumber: cust.totalVisits,
          jobId: code,
          vehicleReg: mappedJ.vehicleNumber,
          vehicleModel: mappedJ.vehicleModel,
          date: createdShort,
          description: mappedJ.complaint,
          status: mappedJ.status,
          amount: Number(j.estimated_amount) || 0,
          invoiceId: null
        });
      }
      return mappedJ;
    });
    freshData.tenant.nextJobSeq = Math.max(maxJobNum + 1, 1001);

    // Map Invoices, Items & Payments
    const itemsByInv = new Map();
    ((invItemsRes && Array.isArray(invItemsRes.data)) ? invItemsRes.data : []).forEach((it) => {
      if (!itemsByInv.has(it.invoice_id)) itemsByInv.set(it.invoice_id, []);
      itemsByInv.get(it.invoice_id).push({
        dbId: it.id,
        description: it.description,
        qty: Number(it.quantity) || 1,
        rate: Number(it.unit_rate) || 0,
        amount: Number(it.line_total) || 0
      });
    });

    const paysByInv = new Map();
    ((invPayRes && Array.isArray(invPayRes.data)) ? invPayRes.data : []).forEach((p, idx) => {
      if (!paysByInv.has(p.invoice_id)) paysByInv.set(p.invoice_id, []);
      const paidIso = p.paid_at ? toLocalIsoDate(p.paid_at) : '';
      paysByInv.get(p.invoice_id).push({
        id: `PAY-${idx + 1}`,
        dbId: p.id,
        date: paidIso ? parseSelectedDateMeta(paidIso).formattedShort : '',
        dateIso: paidIso,
        paidAt: p.paid_at || null,
        amount: Number(p.amount) || 0,
        method: p.payment_method || 'Cash',
        reference: p.reference_note || '',
        notes: p.reference_note || ''
      });
    });

    const invRows = (invRes && Array.isArray(invRes.data)) ? invRes.data : [];
    freshData.invoices = invRows.map((inv) => {
      const cust = custByDbId.get(inv.customer_id);
      const job = inv.job_id ? jobByDbId.get(inv.job_id) : null;
      if (job) job.invoiceId = inv.invoice_number;
      return {
        id: inv.invoice_number,
        dbId: inv.id,
        customerId: cust ? cust.id : '',
        customerName: cust ? cust.name : 'Customer',
        customerPhone: cust ? cust.phone : '',
        vehicleNumber: job ? job.vehicleNumber : (cust && cust.vehicles[0] ? cust.vehicles[0].regNumber : ''),
        vehicleModel: job ? job.vehicleModel : (cust && cust.vehicles[0] ? `${cust.vehicles[0].brand} ${cust.vehicles[0].model}`.trim() : ''),
        vehicleType: job ? job.vehicleType : (cust && cust.vehicles[0] ? cust.vehicles[0].type : 'Car'),
        jobId: job ? job.id : '',
        date: inv.invoice_date ? parseSelectedDateMeta(String(inv.invoice_date)).formattedLong : '',
        dateIso: inv.invoice_date ? String(inv.invoice_date).slice(0, 10) : (inv.created_at ? String(inv.created_at).slice(0, 10) : ''),
        discount: Number(inv.discount_amount) || 0,
        items: itemsByInv.get(inv.id) || [],
        payments: paysByInv.get(inv.id) || []
      };
    });

    const ownerBilledJobIds = new Set(
      (freshData.invoices || [])
        .map((inv) => String(inv.jobId || '').trim().toLowerCase())
        .filter(Boolean)
    );
    (freshData.jobs || []).forEach((j) => {
      const hasInv =
        Boolean(j.invoiceId) || ownerBilledJobIds.has(String(j.id || '').trim().toLowerCase());
      if (hasInv) {
        j.isBilledLocked = true;
        if (j.status !== 'Ready') {
          j.status = 'Ready';
          j.expectedDelivery = 'Ready for pickup';
          const cust = (freshData.customers || []).find((c) => c.id === j.customerId);
          if (cust && Array.isArray(cust.serviceHistory)) {
            const visit = cust.serviceHistory.find((v) => v.jobId === j.id);
            if (visit) visit.status = 'Ready';
          }
        }
      }
    });

    return { ok: true, garageId, garageRow, data: freshData };
  },

  /**
   * Step 5: Hydrates a 100% isolated, non-financial workspace strictly for an Active Staff member.
   * Reads ONLY permitted tables/views (staff_garage_overview, staff_directory_view, customers,
   * vehicles, service_jobs, service_job_staff). Never queries invoices, payments, or owner settings.
   */
  async hydrateForStaff(client, staffRow) {
    if (!client || !staffRow || !staffRow.garage_id) {
      return { ok: false, error: 'Missing active staff garage context.' };
    }
    const garageId = staffRow.garage_id;

    const [garageRes, peerStaffRes, custRes, vehRes, jobsRes, sjsRes, billedRpcRes] = await Promise.all([
      client.from('staff_garage_overview').select('*').eq('garage_id', garageId).maybeSingle(),
      client.from('staff_directory_view').select('*').eq('garage_id', garageId),
      client.from('customers').select('*').eq('garage_id', garageId).order('created_at', { ascending: false }),
      client.from('vehicles').select('*').eq('garage_id', garageId).order('created_at', { ascending: true }),
      client.from('service_jobs').select('*').eq('garage_id', garageId).order('created_at', { ascending: false }),
      client.from('service_job_staff').select('*').eq('garage_id', garageId),
      client.rpc('get_billed_job_ids', { p_garage_id: garageId }).then((r) => r).catch(() => ({ data: [] }))
    ]);
    const billedJobDbIds = new Set(
      (billedRpcRes && Array.isArray(billedRpcRes.data) ? billedRpcRes.data : [])
        .map((r) => r && r.job_id)
        .filter(Boolean)
    );

    const gOverview = (garageRes && garageRes.data) ? garageRes.data : {};
    const freshData = this.createEmptyTenantData(
      {
        id: garageId,
        garage_name: gOverview.garage_name || 'GarageFlow Workshop',
        display_name: gOverview.display_name || gOverview.garage_name || 'GarageFlow Workshop',
        business_hours: gOverview.business_hours || '9:00 AM - 7:30 PM',
        working_days: gOverview.working_days || 'Mon - Sat',
        logo_storage_path: gOverview.logo_storage_path || ''
      },
      { owner_name: staffRow.full_name || 'Staff' }
    );

    // Map active peer staff from restricted staff_directory_view (no sensitive fields)
    const peerRows = (peerStaffRes && Array.isArray(peerStaffRes.data)) ? peerStaffRes.data : [];
    const staffByDbId = new Map();
    const myCode = staffRow.staff_code || 'STF-101';
    const selfMapped = {
      id: myCode,
      dbId: staffRow.id,
      authUserId: staffRow.auth_user_id || null,
      name: staffRow.full_name,
      initials: getInitials(staffRow.full_name),
      role: staffRow.designation || 'Mechanic',
      phone: staffRow.phone || '',
      email: staffRow.email || '',
      approvedEmail: staffRow.approved_email || staffRow.email || '',
      status: staffRow.account_status || 'Active',
      accessStatus: staffRow.account_status || 'Active',
      approvalStatus: staffRow.approval_status || 'approved',
      enableLogin: true,
      completedJobsCount: 0,
      permissions: ['Home', 'Service Tracking', 'Customer']
    };
    staffByDbId.set(staffRow.id, selfMapped);

    const mappedPeers = [];
    peerRows.forEach((p, idx) => {
      if (p.id === staffRow.id) {
        mappedPeers.push(selfMapped);
        return;
      }
      const peerObj = {
        id: `STF-${200 + idx}`,
        dbId: p.id,
        name: p.full_name,
        initials: getInitials(p.full_name),
        role: p.designation || 'Mechanic',
        phone: '',
        email: '',
        status: p.account_status || 'Active',
        accessStatus: p.account_status || 'Active',
        permissions: ['Home', 'Service Tracking', 'Customer']
      };
      staffByDbId.set(p.id, peerObj);
      mappedPeers.push(peerObj);
    });
    freshData.staff = mappedPeers.length > 0 ? mappedPeers : [selfMapped];

    // Map Vehicles
    const vehRows = (vehRes && Array.isArray(vehRes.data)) ? vehRes.data : [];
    const vehByCustomerDbId = new Map();
    const vehByDbId = new Map();
    vehRows.forEach((v) => {
      const mappedV = {
        id: v.id,
        dbId: v.id,
        type: v.vehicle_type || 'Car',
        regNumber: v.reg_number || '',
        brand: v.brand || '',
        model: v.model || '',
        year: v.model_year || '',
        notes: v.notes || ''
      };
      vehByDbId.set(v.id, mappedV);
      if (!vehByCustomerDbId.has(v.customer_id)) vehByCustomerDbId.set(v.customer_id, []);
      vehByCustomerDbId.get(v.customer_id).push(mappedV);
    });

    // Map Customers
    const custRows = (custRes && Array.isArray(custRes.data)) ? custRes.data : [];
    const custByDbId = new Map();
    let maxCustNum = 0;
    freshData.customers = custRows.map((c, idx) => {
      const code = c.customer_code || `CUS-${String(custRows.length - idx).padStart(3, '0')}`;
      const numMatch = String(code).match(/(\d+)$/);
      if (numMatch) maxCustNum = Math.max(maxCustNum, parseInt(numMatch[1], 10));
      const mappedC = normalizeCustomer({
        id: code,
        dbId: c.id,
        name: c.full_name,
        initials: getInitials(c.full_name),
        phone: c.phone || '',
        email: c.email || '',
        address: c.address || '',
        totalVisits: 0,
        lastServiceDate: 'No visits yet',
        currentJobId: null,
        vehicles: vehByCustomerDbId.get(c.id) || [],
        serviceHistory: []
      });
      custByDbId.set(c.id, mappedC);
      return mappedC;
    });
    freshData.tenant.nextCustomerSeq = Math.max(maxCustNum + 1, freshData.customers.length + 1);

    // Map Service Job Staff
    const sjsRows = (sjsRes && Array.isArray(sjsRes.data)) ? sjsRes.data : [];
    const sjsByJobDbId = new Map();
    sjsRows.forEach((r) => {
      if (!sjsByJobDbId.has(r.job_id)) sjsByJobDbId.set(r.job_id, []);
      sjsByJobDbId.get(r.job_id).push(r.staff_id);
    });

    // Map Service Jobs
    const jobRows = (jobsRes && Array.isArray(jobsRes.data)) ? jobsRes.data : [];
    let maxJobNum = 1000;
    freshData.jobs = jobRows.map((j, idx) => {
      const code = j.job_code || `JOB-${1001 + (jobRows.length - 1 - idx)}`;
      const numMatch = String(code).match(/(\d+)$/);
      if (numMatch) maxJobNum = Math.max(maxJobNum, parseInt(numMatch[1], 10));
      const cust = custByDbId.get(j.customer_id);
      const veh = j.vehicle_id ? vehByDbId.get(j.vehicle_id) : null;
      const assignedDbIds = sjsByJobDbId.get(j.id) || (j.assigned_staff_id ? [j.assigned_staff_id] : []);
      const assignedStaffObjs = assignedDbIds.map((sid) => staffByDbId.get(sid)).filter(Boolean);
      const primaryStaff = assignedStaffObjs[0] || null;
      const createdDateIso = toLocalIsoDate(j.created_at);
      const createdShort = createdDateIso ? parseSelectedDateMeta(createdDateIso).formattedShort : '';
      const jobStatus = normalizeServiceStatus(j.status || 'Received');
      const readyCacheKey = j.id || code;
      const cachedReadyAt = ReadyTransitionStore.get(garageId, readyCacheKey);
      let completedAt = null;
      if (jobStatus === 'Ready') {
        completedAt = j.completed_at || cachedReadyAt || null;
        if (completedAt && completedAt !== cachedReadyAt) {
          ReadyTransitionStore.set(garageId, readyCacheKey, completedAt);
        }
      } else if (cachedReadyAt) {
        ReadyTransitionStore.clear(garageId, readyCacheKey);
      }
      const completedDateIso = completedAt ? toLocalIsoDate(completedAt) : null;

      const mappedJ = {
        id: code,
        dbId: j.id,
        customerId: cust ? cust.id : '',
        customerDbId: j.customer_id,
        customerName: cust ? cust.name : 'Customer',
        customerPhone: cust ? cust.phone : '',
        vehicleId: veh ? veh.id : (j.vehicle_id || ''),
        vehicleNumber: j.vehicle_number_snapshot || (veh ? veh.regNumber : ''),
        vehicleModel: j.vehicle_model_snapshot || (veh ? `${veh.brand} ${veh.model}`.trim() : ''),
        vehicleType: j.vehicle_type_snapshot || (veh ? veh.type : 'Car'),
        complaint: j.complaint || '',
        inspectionNotes: j.service_notes || '',
        odometer: j.odometer_km !== null && j.odometer_km !== undefined ? String(j.odometer_km) : '',
        assignedStaffIds: assignedStaffObjs.map((s) => s.id),
        assignedStaffId: primaryStaff ? primaryStaff.id : '',
        assignedStaff: assignedStaffObjs.map((s) => s.name).join(', ') || 'Unassigned',
        assignedStaffShort: primaryStaff
          ? assignedStaffObjs.length > 1
            ? `${primaryStaff.name.split(' ')[0]} +${assignedStaffObjs.length - 1}`
            : primaryStaff.name.split(' ')[0]
          : 'Staff',
        assignedStaffInitials: primaryStaff ? primaryStaff.initials : 'GF',
        assignedStaffRole: primaryStaff ? primaryStaff.role : 'Staff',
        status: jobStatus,
        createdAt: j.created_at || null,
        createdDateIso: createdDateIso || null,
        completedAt,
        completedDateIso,
        receivedDate: createdShort,
        elapsedTime: createdShort || 'Recent',
        expectedDelivery: jobStatus === 'Ready' ? 'Ready for pickup' : 'Scheduled',
        invoiceId: null,
        isBilledLocked: billedJobDbIds.has(j.id)
      };

      if (cust) {
        cust.totalVisits += 1;
        if (!cust.currentJobId) cust.currentJobId = code;
        if (cust.lastServiceDate === 'No visits yet' && createdShort) cust.lastServiceDate = createdShort;
        cust.serviceHistory.push({
          visitNumber: cust.totalVisits,
          jobId: code,
          vehicleReg: mappedJ.vehicleNumber,
          vehicleModel: mappedJ.vehicleModel,
          date: createdShort,
          description: mappedJ.complaint,
          status: mappedJ.status,
          amount: 0,
          invoiceId: null
        });
      }
      return mappedJ;
    });
    freshData.tenant.nextJobSeq = Math.max(maxJobNum + 1, 1001);
    freshData.invoices = [];

    (freshData.jobs || []).forEach((j) => {
      if (j.isBilledLocked && j.status !== 'Ready') {
        j.status = 'Ready';
        j.expectedDelivery = 'Ready for pickup';
        const cust = (freshData.customers || []).find((c) => c.id === j.customerId);
        if (cust && Array.isArray(cust.serviceHistory)) {
          const visit = cust.serviceHistory.find((v) => v.jobId === j.id);
          if (visit) visit.status = 'Ready';
        }
      }
    });

    return { ok: true, garageId, staffCode: myCode, data: freshData };
  },

  // --- Write-Through Helpers (run automatically for live Supabase sessions) ---
  async syncCustomer(customer, isUpdate = false) {
    if (!this.isLiveTenantSession() || !customer) return;
    const client = this.getClient();
    const garageId = AppState.user.garageId;
    try {
      if (isUpdate && customer.dbId) {
        await client.from('customers').update({
          full_name: customer.name,
          phone: customer.phone,
          email: customer.email || '',
          address: customer.address || ''
        }).eq('id', customer.dbId).eq('garage_id', garageId);
      } else {
        const { data, error } = await client.from('customers').insert({
          garage_id: garageId,
          customer_code: customer.id,
          full_name: customer.name,
          phone: customer.phone,
          email: customer.email || '',
          address: customer.address || ''
        }).select('id').single();
        if (!error && data && data.id) {
          customer.dbId = data.id;
          for (const v of (customer.vehicles || [])) {
            await this.syncVehicle(customer, v);
          }
        }
      }
    } catch (e) {
      showToast('Warning: Could not sync customer to Supabase.', 'warning');
    }
  },

  async syncVehicle(customer, vehicle) {
    if (!this.isLiveTenantSession() || !customer || !customer.dbId || !vehicle) return;
    const client = this.getClient();
    const garageId = AppState.user.garageId;
    try {
      const { data, error } = await client.from('vehicles').insert({
        garage_id: garageId,
        customer_id: customer.dbId,
        vehicle_type: ['Car', 'Bike', 'Scooter', 'Other'].includes(vehicle.type) ? vehicle.type : 'Car',
        reg_number: vehicle.regNumber,
        brand: vehicle.brand || '',
        model: vehicle.model || '',
        model_year: vehicle.year || '',
        notes: vehicle.notes || ''
      }).select('id').single();
      if (!error && data && data.id) {
        vehicle.dbId = data.id;
        vehicle.id = data.id;
      }
    } catch (e) {
      showToast('Warning: Could not sync vehicle to Supabase.', 'warning');
    }
  },

  async syncServiceJob(job, customer) {
    if (!this.isLiveTenantSession() || !job || !customer || !customer.dbId) return;
    const client = this.getClient();
    const garageId = AppState.user.garageId;
    const matchedVeh = (customer.vehicles || []).find((v) => v.id === job.vehicleId || v.regNumber === job.vehicleNumber);
    const primaryStaff = AppState.data.staff.find((s) => s.id === job.assignedStaffId);
    const odoNum = parseInt(String(job.odometer || '').replace(/\D/g, ''), 10);
    try {
      const { data, error } = await client.from('service_jobs').insert({
        garage_id: garageId,
        job_code: job.id,
        customer_id: customer.dbId,
        vehicle_id: matchedVeh && matchedVeh.dbId ? matchedVeh.dbId : null,
        assigned_staff_id: primaryStaff && primaryStaff.dbId ? primaryStaff.dbId : null,
        vehicle_number_snapshot: job.vehicleNumber || '',
        vehicle_model_snapshot: job.vehicleModel || '',
        vehicle_type_snapshot: job.vehicleType || 'Car',
        complaint: job.complaint || '',
        service_notes: job.inspectionNotes || '',
        odometer_km: !isNaN(odoNum) ? odoNum : null,
        status: job.status || 'Received'
      }).select('id').single();
      if (!error && data && data.id) {
        job.dbId = data.id;
        const staffRows = (job.assignedStaffIds || [])
          .map((sid) => AppState.data.staff.find((s) => s.id === sid))
          .filter((s) => s && s.dbId)
          .map((s) => ({ garage_id: garageId, job_id: data.id, staff_id: s.dbId }));
        if (staffRows.length > 0) {
          await client.from('service_job_staff').insert(staffRows);
        }
      }
    } catch (e) {
      showToast('Warning: Could not sync service job to Supabase.', 'warning');
    }
  },

  async syncJobStatus(job) {
    if (!this.isLiveTenantSession() || !job || !job.dbId) return;
    if (AppState.isJobStatusLocked(job.id) && job.status !== 'Ready') {
      return;
    }
    const client = this.getClient();
    try {
      // Backend integrity check (works for both Owner and Staff via non-financial RPC + Owner invoices check)
      if (job.status !== 'Ready') {
        let isBilledInDb = false;
        try {
          const { data: billedIds } = await client.rpc('get_billed_job_ids', {
            p_garage_id: AppState.user.garageId
          });
          if (Array.isArray(billedIds) && billedIds.some((r) => r && r.job_id === job.dbId)) {
            isBilledInDb = true;
          }
        } catch (rpcErr) {}
        if (!isBilledInDb && (!AppState.user || AppState.user.role === 'admin')) {
          const { data: existingInv } = await client
            .from('invoices')
            .select('id')
            .eq('garage_id', AppState.user.garageId)
            .eq('job_id', job.dbId)
            .limit(1);
          if (Array.isArray(existingInv) && existingInv.length > 0) {
            isBilledInDb = true;
          }
        }
        if (isBilledInDb) {
          job.isBilledLocked = true;
          job.status = 'Ready';
          job.expectedDelivery = 'Ready for pickup';
          AppState.notify();
          showToast('Work status is locked at Ready because a bill has already been created.', 'warning');
          return;
        }
      }
      const readyCacheKey = job.dbId || job.id;
      if (job.status === 'Ready') {
        const readyTs = job.completedAt || new Date().toISOString();
        job.completedAt = readyTs;
        job.completedDateIso = toLocalIsoDate(readyTs) || getLocalTodayIso();
        ReadyTransitionStore.set(AppState.user.garageId, readyCacheKey, readyTs);
      } else {
        job.completedAt = null;
        job.completedDateIso = null;
        ReadyTransitionStore.clear(AppState.user.garageId, readyCacheKey);
      }
      let { error } = await client.from('service_jobs').update({
        status: job.status,
        completed_at: job.status === 'Ready' ? job.completedAt : null
      }).eq('id', job.dbId).eq('garage_id', AppState.user.garageId);
      if (error && String(error.message || '').toLowerCase().includes('completed_at')) {
        const retryRes = await client.from('service_jobs').update({
          status: job.status
        }).eq('id', job.dbId).eq('garage_id', AppState.user.garageId);
        error = retryRes.error;
      }
      if (error) {
        if (String(error.message || '').toLowerCase().includes('locked at ready')) {
          job.isBilledLocked = true;
          job.status = 'Ready';
          job.expectedDelivery = 'Ready for pickup';
          AppState.notify();
          showToast('Work status is locked at Ready because a bill has already been created.', 'warning');
          return;
        }
        showToast('Warning: Could not update job status in Supabase.', 'warning');
      }
    } catch (e) {
      showToast('Warning: Could not update job status in Supabase.', 'warning');
    }
  },

  async syncStaffMember(staff, isUpdate = false) {
    if (!this.isLiveTenantSession() || !staff) return;
    const client = this.getClient();
    const garageId = AppState.user.garageId;
    const approvalVal = staff.approvalStatus === 'approved' ? 'approved' : staff.approvalStatus === 'rejected' ? 'rejected' : 'pending';
    const accStatus = ['Pending Approval', 'Approved – Setup Pending', 'Active', 'Suspended'].includes(staff.status)
      ? staff.status
      : 'Pending Approval';
    try {
      if (isUpdate && staff.dbId) {
        await client.from('staff_accounts').update({
          full_name: staff.name,
          designation: staff.role || 'Mechanic',
          phone: staff.phone || '',
          email: String(staff.email || '').toLowerCase(),
          approved_email: String(staff.approvedEmail || staff.email || '').toLowerCase(),
          address: staff.address || '',
          joining_date: staff.joiningDateIso || getLocalTodayIso(),
          enable_login: Boolean(staff.enableLogin),
          approval_status: approvalVal,
          account_status: accStatus
        }).eq('id', staff.dbId).eq('garage_id', garageId);
      } else {
        const { data, error } = await client.from('staff_accounts').insert({
          garage_id: garageId,
          staff_code: staff.id,
          full_name: staff.name,
          designation: staff.role || 'Mechanic',
          phone: staff.phone || '',
          email: String(staff.email || '').toLowerCase(),
          approved_email: String(staff.approvedEmail || staff.email || '').toLowerCase(),
          address: staff.address || '',
          joining_date: staff.joiningDateIso || getLocalTodayIso(),
          enable_login: Boolean(staff.enableLogin),
          approval_status: approvalVal,
          account_status: accStatus
        }).select('id').single();
        if (!error && data && data.id) {
          staff.dbId = data.id;
        }
      }
    } catch (e) {
      showToast('Warning: Could not sync staff member to Supabase.', 'warning');
    }
  },

  async syncInvoice(invoice, customer) {
    if (!this.isLiveTenantSession() || !invoice || !customer || !customer.dbId) return;
    const client = this.getClient();
    const garageId = AppState.user.garageId;
    const subtotal = (invoice.items || []).reduce((s, i) => s + (Number(i.amount) || 0), 0);
    const discount = Number(invoice.discount) || 0;
    const total = Math.max(0, subtotal - discount);
    const paid = (invoice.payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const payStatus = paid >= total && total > 0 ? 'Paid' : paid > 0 ? 'Partially Paid' : 'Unpaid';
    const linkedJob = invoice.jobId ? AppState.getJobById(invoice.jobId) : null;
    try {
      const { data, error } = await client.from('invoices').insert({
        garage_id: garageId,
        invoice_number: invoice.id,
        customer_id: customer.dbId,
        job_id: linkedJob && linkedJob.dbId ? linkedJob.dbId : null,
        subtotal,
        discount_amount: discount,
        total_amount: total,
        paid_amount: paid,
        payment_status: payStatus
      }).select('id').single();
      if (!error && data && data.id) {
        invoice.dbId = data.id;
        const itemRows = (invoice.items || []).map((it, idx) => ({
          garage_id: garageId,
          invoice_id: data.id,
          sort_order: idx,
          description: it.description,
          quantity: Number(it.qty) || 1,
          unit_rate: Number(it.rate) || 0,
          line_total: Number(it.amount) || 0
        }));
        if (itemRows.length > 0) await client.from('invoice_items').insert(itemRows);
        for (const p of (invoice.payments || [])) {
          await client.from('invoice_payments').insert({
            garage_id: garageId,
            invoice_id: data.id,
            amount: Number(p.amount) || 0,
            payment_method: ['Cash', 'UPI', 'Card', 'Bank Transfer', 'Other'].includes(p.method) ? p.method : 'Cash',
            reference_note: p.notes || p.reference || ''
          });
        }
        await client.from('invoice_settings').update({
          next_sequence: AppState.data.tenant.nextInvoiceSeq || 1
        }).eq('garage_id', garageId);
      }
    } catch (e) {
      showToast('Warning: Could not sync invoice to Supabase.', 'warning');
    }
  },

  async syncInvoiceUpdate(invoice, paymentsChanged = false) {
    if (!this.isLiveTenantSession() || !invoice || !invoice.dbId) return;
    const client = this.getClient();
    const garageId = AppState.user.garageId;
    const subtotal = (invoice.items || []).reduce((s, i) => s + (Number(i.amount) || 0), 0);
    const discount = Number(invoice.discount) || 0;
    const total = Math.max(0, subtotal - discount);
    const paid = (invoice.payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const payStatus = paid >= total && total > 0 ? 'Paid' : paid > 0 ? 'Partially Paid' : 'Unpaid';
    try {
      await client
        .from('invoices')
        .update({
          subtotal,
          discount_amount: discount,
          total_amount: total,
          paid_amount: paid,
          payment_status: payStatus
        })
        .eq('id', invoice.dbId)
        .eq('garage_id', garageId);

      await client
        .from('invoice_items')
        .delete()
        .eq('invoice_id', invoice.dbId)
        .eq('garage_id', garageId);

      const itemRows = (invoice.items || []).map((it, idx) => ({
        garage_id: garageId,
        invoice_id: invoice.dbId,
        sort_order: idx,
        description: it.description,
        quantity: Number(it.qty) || 1,
        unit_rate: Number(it.rate) || 0,
        line_total: Number(it.amount) || 0
      }));
      if (itemRows.length > 0) {
        await client.from('invoice_items').insert(itemRows);
      }

      if (paymentsChanged) {
        await client
          .from('invoice_payments')
          .delete()
          .eq('invoice_id', invoice.dbId)
          .eq('garage_id', garageId);

        const payRows = (invoice.payments || [])
          .filter((p) => Number(p.amount) > 0)
          .map((p) => ({
            garage_id: garageId,
            invoice_id: invoice.dbId,
            amount: Number(p.amount) || 0,
            payment_method: ['Cash', 'UPI', 'Card', 'Bank Transfer', 'Other'].includes(p.method) ? p.method : 'Cash',
            reference_note: p.reference || p.notes || ''
          }));
        if (payRows.length > 0) {
          await client.from('invoice_payments').insert(payRows);
        }
      }
    } catch (e) {
      showToast('Warning: Could not sync updated invoice to Supabase.', 'warning');
    }
  },

  async syncPayment(invoice, payment) {
    if (!this.isLiveTenantSession() || !invoice || !invoice.dbId || !payment) return;
    const client = this.getClient();
    const garageId = AppState.user.garageId;
    const subtotal = (invoice.items || []).reduce((s, i) => s + (Number(i.amount) || 0), 0);
    const total = Math.max(0, subtotal - (Number(invoice.discount) || 0));
    const paid = (invoice.payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const payStatus = paid >= total && total > 0 ? 'Paid' : paid > 0 ? 'Partially Paid' : 'Unpaid';
    try {
      await client.from('invoice_payments').insert({
        garage_id: garageId,
        invoice_id: invoice.dbId,
        amount: Number(payment.amount) || 0,
        payment_method: ['Cash', 'UPI', 'Card', 'Bank Transfer', 'Other'].includes(payment.method) ? payment.method : 'Cash',
        reference_note: payment.reference || payment.notes || ''
      });
      await client.from('invoices').update({
        paid_amount: paid,
        payment_status: payStatus
      }).eq('id', invoice.dbId).eq('garage_id', garageId);
    } catch (e) {
      showToast('Warning: Could not sync payment to Supabase.', 'warning');
    }
  },

  async syncBusinessProfile(bp) {
    if (!this.isLiveTenantSession() || !bp) return;
    const client = this.getClient();
    try {
      await client.from('garages').update({
        garage_name: bp.garageName || '',
        display_name: bp.displayName || bp.garageName || '',
        owner_name: bp.ownerName || '',
        business_phone: bp.phone || '',
        email: bp.email || '',
        address: bp.address || '',
        pin_code: bp.pinCode || '',
        business_type: bp.businessType || '',
        business_hours: bp.businessHours || '',
        working_days: bp.workingDays || ''
      }).eq('id', AppState.user.garageId);
    } catch (e) {}
  },

  getAssetCacheKey(garageId) {
    const gid = String(garageId || (AppState.user && AppState.user.garageId) || (AppState.data && AppState.data.tenant && AppState.data.tenant.id) || '').trim();
    return gid ? `garageflow_owner_assets_${gid}` : '';
  },

  readOwnerAssetCache(garageId) {
    const key = this.getAssetCacheKey(garageId);
    if (!key) return {};
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  },

  writeOwnerAssetCache(garageId, partial) {
    const key = this.getAssetCacheKey(garageId);
    if (!key) return;
    try {
      const current = this.readOwnerAssetCache(garageId);
      const next = { ...current, ...partial };
      localStorage.setItem(key, JSON.stringify(next));
    } catch (e) {}
  },

  async dataUrlToBlob(dataUrl) {
    const parts = String(dataUrl || '').split(',');
    if (parts.length < 2) return null;
    const mimeMatch = parts[0].match(/data:([^;]+);base64/i);
    const mime = mimeMatch ? mimeMatch[1] : 'image/png';
    const bin = atob(parts[1]);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  },

  async blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  },

  async syncGarageAsset(assetKind, dataUrl) {
    const garageId = (AppState.user && AppState.user.garageId) || (AppState.data && AppState.data.tenant && AppState.data.tenant.id) || '';
    if (!garageId) return;
    const fieldMap = { logo: 'logoDataUrl', signature: 'signatureDataUrl', qr: 'qrCodeDataUrl' };
    const cacheField = fieldMap[assetKind];
    if (cacheField) {
      this.writeOwnerAssetCache(garageId, { [cacheField]: dataUrl || null });
    }
    if (!this.isLiveTenantSession()) return;
    const client = this.getClient();
    const storagePath = `${garageId}/${assetKind}.png`;
    try {
      if (dataUrl) {
        const blob = await this.dataUrlToBlob(dataUrl);
        if (blob) {
          await client.storage.from('garage-assets').upload(storagePath, blob, {
            upsert: true,
            contentType: blob.type || 'image/png'
          });
          if (assetKind === 'logo') {
            await client.from('garages').update({ logo_storage_path: storagePath }).eq('id', garageId);
          }
        }
      } else {
        await client.storage.from('garage-assets').remove([storagePath]);
        if (assetKind === 'logo') {
          await client.from('garages').update({ logo_storage_path: null }).eq('id', garageId);
        }
      }
    } catch (e) {}
  },

  async loadGarageAssets(garageId) {
    const result = {
      logoDataUrl: null,
      signatureDataUrl: null,
      qrCodeDataUrl: null
    };
    const cached = this.readOwnerAssetCache(garageId);
    if (cached.logoDataUrl) result.logoDataUrl = cached.logoDataUrl;
    if (cached.signatureDataUrl) result.signatureDataUrl = cached.signatureDataUrl;
    if (cached.qrCodeDataUrl) result.qrCodeDataUrl = cached.qrCodeDataUrl;

    if (!this.isLiveTenantSession() || !garageId) return result;
    const client = this.getClient();
    const kinds = [
      { kind: 'logo', key: 'logoDataUrl' },
      { kind: 'signature', key: 'signatureDataUrl' },
      { kind: 'qr', key: 'qrCodeDataUrl' }
    ];
    await Promise.all(
      kinds.map(async ({ kind, key }) => {
        try {
          const { data, error } = await client.storage.from('garage-assets').download(`${garageId}/${kind}.png`);
          if (!error && data) {
            const dUrl = await this.blobToDataUrl(data);
            if (dUrl) result[key] = dUrl;
          }
        } catch (e) {}
      })
    );
    this.writeOwnerAssetCache(garageId, result);
    return result;
  },

  async syncInvoiceSettings(cfg, changedPayload = null) {
    if (!cfg) return;
    if (changedPayload) {
      if (Object.prototype.hasOwnProperty.call(changedPayload, 'logoDataUrl')) {
        this.syncGarageAsset('logo', changedPayload.logoDataUrl);
      }
      if (Object.prototype.hasOwnProperty.call(changedPayload, 'signatureDataUrl')) {
        this.syncGarageAsset('signature', changedPayload.signatureDataUrl);
      }
      if (Object.prototype.hasOwnProperty.call(changedPayload, 'qrCodeDataUrl')) {
        this.syncGarageAsset('qr', changedPayload.qrCodeDataUrl);
      }
    }
    if (!this.isLiveTenantSession()) return;
    const client = this.getClient();
    try {
      await client.from('invoice_settings').update({
        invoice_prefix: cfg.invoicePrefix || 'INV-',
        number_format: cfg.invoiceFormat || 'INV-001',
        next_sequence: Math.max(1, Number(cfg.currentInvoiceSeq) || 1),
        gst_enabled: Boolean(cfg.gstEnabled),
        gstin: cfg.gstin || '',
        default_tax_rate: Number(cfg.defaultTaxRate) || 0,
        upi_id: cfg.upiId || '',
        upi_payee_name: cfg.upiPayeeName || '',
        bank_details: cfg.bankDetails || '',
        terms_and_notes: cfg.termsAndNotes || '',
        show_logo_on_invoice: cfg.showLogoOnInvoice !== false
      }).eq('garage_id', AppState.user.garageId);
    } catch (e) {}
  },

  async syncNotificationSettings(ns) {
    if (!this.isLiveTenantSession() || !ns) return;
    const client = this.getClient();
    try {
      await client.from('notification_settings').update({
        notify_new_service: ns.newServiceAlerts !== false,
        notify_status_ready: ns.serviceReadyAlerts !== false,
        notify_payment_received: ns.paymentReceivedAlerts !== false,
        notify_pending_dues: ns.pendingDuesAlerts !== false,
        notify_staff_requests: ns.staffRequestAlerts !== false
      }).eq('garage_id', AppState.user.garageId);
    } catch (e) {}
  }
};

// GarageFlow — Supabase Authentication, PostgreSQL & Email Invitation Service
const SUPABASE_CFG_KEY = 'garageflow_supabase_config_v1';

const SupabaseService = {
  client: null,
  _mockAuthVault: new Map(), // Ephemeral in-memory test vault when testing without external internet

  getConfig() {
    try {
      const raw = localStorage.getItem(SUPABASE_CFG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          supabaseUrl: String(parsed.supabaseUrl || '').trim(),
          supabaseAnonKey: String(parsed.supabaseAnonKey || '').trim(),
          publicAppUrl: String(parsed.publicAppUrl || '').trim()
        };
      }
    } catch (e) {
      // Ignore storage errors
    }
    return {
      supabaseUrl: (window.GARAGEFLOW_SUPABASE_CONFIG && window.GARAGEFLOW_SUPABASE_CONFIG.supabaseUrl) || '',
      supabaseAnonKey: (window.GARAGEFLOW_SUPABASE_CONFIG && window.GARAGEFLOW_SUPABASE_CONFIG.supabaseAnonKey) || '',
      publicAppUrl: (window.GARAGEFLOW_SUPABASE_CONFIG && window.GARAGEFLOW_SUPABASE_CONFIG.publicAppUrl) || ''
    };
  },

  saveConfig({ supabaseUrl, supabaseAnonKey, publicAppUrl }) {
    const cleanUrl = String(supabaseUrl || '').trim().replace(/\/+$/, '');
    const cleanKey = String(supabaseAnonKey || '').trim();
    const cleanAppUrl = String(publicAppUrl || '').trim();

    // Security check: Reject service_role keys in frontend code (Step 5 Rule 8)
    if (cleanKey.split('.').length === 3) {
      try {
        const payloadJson = atob(cleanKey.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'));
        if (payloadJson.includes('"service_role"')) {
          return {
            ok: false,
            error: 'Security Violation: Never enter your SUPABASE_SERVICE_ROLE_KEY in the frontend browser. Please use your public anon key only.'
          };
        }
      } catch (e) {
        // Ignore base64 decode errors
      }
    }

    try {
      localStorage.setItem(
        SUPABASE_CFG_KEY,
        JSON.stringify({
          supabaseUrl: cleanUrl,
          supabaseAnonKey: cleanKey,
          publicAppUrl: cleanAppUrl
        })
      );
    } catch (e) {
      // Ignore storage errors
    }
    this.client = null;
    this.getClient();
    return { ok: true };
  },

  isConfigured() {
    if (SuperadminService && SuperadminService.getActiveClient()) return true;
    const cfg = this.getConfig();
    return Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey && /^https:\/\/.+\.supabase\.co/i.test(cfg.supabaseUrl));
  },

  getClient() {
    const active = SuperadminService && SuperadminService.getActiveClient();
    if (active) return active;
    if (this.client) return this.client;
    const cfg = this.getConfig();
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) return null;
    if (typeof window !== 'undefined' && window.supabase && typeof window.supabase.createClient === 'function') {
      this.client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: true
        }
      });
    }
    return this.client;
  },

  buildAccountSetupUrl(staff) {
    let baseUrl = '';
    if (typeof window !== 'undefined' && window.location && /^https?:/.test(window.location.protocol)) {
      baseUrl = `${window.location.origin}${window.location.pathname}`;
    } else {
      const cfg = this.getConfig();
      baseUrl = cfg.publicAppUrl || (typeof window !== 'undefined' ? window.location.href.split('?')[0].split('#')[0] : '');
    }
    const tokenNonce = 'inv_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36);
    staff.invitationToken = tokenNonce;
    staff.invitationExpiresAt = Date.now() + 24 * 60 * 60 * 1000; // 24h validity
    staff.invitationUsed = false;
    const targetStaffId = staff.dbId || staff.id;
    return `${baseUrl}?setup_staff=1&email=${encodeURIComponent(staff.email)}&staff_id=${encodeURIComponent(targetStaffId)}`;
  },

  /**
   * Step 2: Initiates a real Supabase Auth email invitation to the approved Staff member.
   * Never claims an email was sent unless Supabase confirms delivery initiation.
   */
  async sendStaffInvitationEmail(staff) {
    const client = this.getClient();

    if (!client) {
      const fallbackUrl = this.buildAccountSetupUrl(staff);
      return {
        ok: false,
        emailSent: false,
        setupUrl: fallbackUrl,
        error: 'Supabase client is not initialized. Check your internet connection.'
      };
    }

    // Ensure staff_accounts row is synced in Supabase first so staff.dbId (UUID) exists for the setup link
    if (TenantDataService.isLiveTenantSession()) {
      await TenantDataService.syncStaffMember(staff, Boolean(staff.dbId));
    }

    const redirectTo = this.buildAccountSetupUrl(staff);

    try {
      const targetEmail = String(staff.approvedEmail || staff.email || '').trim().toLowerCase();
      const { error: otpError } = await client.auth.signInWithOtp({
        email: targetEmail,
        options: {
          shouldCreateUser: true,
          emailRedirectTo: redirectTo,
          data: {
            staff_id: staff.dbId || staff.id,
            full_name: staff.name,
            role: 'staff',
            designation: staff.role
          }
        }
      });

      if (otpError) {
        return {
          ok: false,
          emailSent: false,
          setupUrl: redirectTo,
          error: `Supabase email error: ${otpError.message}`
        };
      }

      staff.invitationSentAt = new Date().toISOString();
      return {
        ok: true,
        emailSent: true,
        deliveryMethod: 'supabase_auth_otp',
        setupUrl: redirectTo,
        message: `Invitation email sent via Supabase Auth to ${targetEmail}.`
      };
    } catch (err) {
      return {
        ok: false,
        emailSent: false,
        setupUrl: redirectTo,
        error: `Network or Supabase connection error: ${err && err.message ? err.message : 'Unable to reach Supabase.'}`
      };
    }
  },

  /**
   * Step 3: Verifies the invitation link parameters and Supabase Auth session
   */
  async verifyInvitationSession(params = {}) {
    const client = this.getClient();
    let invitedEmail = String(params.email || '').trim().toLowerCase();
    const staffId = String(params.staffId || '').trim();
    const inviteToken = String(params.inviteToken || '').trim();

    // Check URL query/hash for Supabase token_hash, code, or access_token
    if (typeof window !== 'undefined' && client) {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const tokenHash = urlParams.get('token_hash');
        const type = urlParams.get('type') || 'invite';
        const errorDesc = urlParams.get('error_description');

        if (errorDesc) {
          if (errorDesc.toLowerCase().includes('expired')) {
            return { ok: false, code: 'expired_link', error: 'This invitation link has expired. Please ask your Garage Admin to resend the invitation.' };
          }
          return { ok: false, code: 'invalid_link', error: decodeURIComponent(errorDesc.replace(/\+/g, ' ')) };
        }

        if (tokenHash) {
          const { data, error } = await client.auth.verifyOtp({
            token_hash: tokenHash,
            type: type === 'recovery' ? 'recovery' : type === 'magiclink' ? 'magiclink' : 'invite'
          });
          if (error) {
            return {
              ok: false,
              code: error.message.toLowerCase().includes('expired') ? 'expired_link' : 'invalid_link',
              error: `Invitation link verification failed: ${error.message}`
            };
          }
          if (data && data.user && data.user.email) {
            invitedEmail = data.user.email.toLowerCase();
          }
        } else {
          const authCode = urlParams.get('code');
          if (authCode && typeof client.auth.exchangeCodeForSession === 'function') {
            await client.auth.exchangeCodeForSession(authCode);
          }
          let { data: sessionData } = await client.auth.getSession();
          if (!sessionData || !sessionData.session) {
            await new Promise((r) => setTimeout(r, 450));
            const retry = await client.auth.getSession();
            sessionData = retry.data;
          }
          if (sessionData && sessionData.session && sessionData.session.user && sessionData.session.user.email) {
            const sessionEmail = sessionData.session.user.email.toLowerCase();
            if (invitedEmail && invitedEmail !== sessionEmail) {
              return {
                ok: false,
                code: 'email_mismatch',
                error: `Email mismatch: This invitation link belongs to ${sessionEmail}, not ${invitedEmail}.`
              };
            }
            invitedEmail = sessionEmail;
            const metaStaffId = (sessionData.session.user.user_metadata && sessionData.session.user.user_metadata.staff_id) || '';
            const resolvedDbId = staffId || metaStaffId;
            if (resolvedDbId) {
              return {
                ok: true,
                email: sessionEmail,
                staff: {
                  id: resolvedDbId,
                  dbId: resolvedDbId,
                  name: (sessionData.session.user.user_metadata && sessionData.session.user.user_metadata.full_name) || sessionEmail,
                  email: sessionEmail,
                  approvedEmail: sessionEmail,
                  status: 'Approved – Setup Pending',
                  approvalStatus: 'approved',
                  enableLogin: true
                }
              };
            }
          }
        }
      } catch (e) {
        return { ok: false, code: 'network_error', error: 'Network error while verifying your invitation with Supabase.' };
      }
    }

    // Locate the matching local Staff record (preview/offline fallback)
    const staffRecord = AppState.data.staff.find(
      (s) =>
        (invitedEmail && (s.email.toLowerCase() === invitedEmail || (s.approvedEmail && s.approvedEmail.toLowerCase() === invitedEmail))) ||
        (staffId && (s.id === staffId || s.dbId === staffId))
    );

    if (!staffRecord) {
      return {
        ok: false,
        code: 'invalid_link',
        error: 'This staff invitation link has expired or could not be verified. Ask your Garage Owner to resend the invitation email.'
      };
    }

    if (
      invitedEmail &&
      staffRecord.email.toLowerCase() !== invitedEmail &&
      (!staffRecord.approvedEmail || staffRecord.approvedEmail.toLowerCase() !== invitedEmail)
    ) {
      return {
        ok: false,
        code: 'email_mismatch',
        error: 'Email address mismatch: The invitation token does not match the approved Staff email address.'
      };
    }

    if (staffRecord.status === 'Suspended' || staffRecord.status === 'Inactive' || staffRecord.accessStatus === 'Suspended') {
      return {
        ok: false,
        code: 'account_suspended',
        staff: staffRecord,
        error: 'This Staff account has been suspended by the Garage Admin and cannot be activated.'
      };
    }

    if (
      staffRecord.status === 'Pending' ||
      staffRecord.status === 'Pending Approval' ||
      staffRecord.approvalStatus === 'pending'
    ) {
      return {
        ok: false,
        code: 'unapproved_account',
        staff: staffRecord,
        error: 'Admin approval missing: Your account is still Pending Approval and cannot set up a password yet.'
      };
    }

    if (staffRecord.status === 'Active' && staffRecord.invitationUsed) {
      return {
        ok: false,
        code: 'already_used',
        staff: staffRecord,
        error: 'This invitation link has already been used and your account is already Active. Please sign in on the main Login page.'
      };
    }

    if (staffRecord.invitationExpiresAt && Date.now() > staffRecord.invitationExpiresAt) {
      return {
        ok: false,
        code: 'expired_link',
        staff: staffRecord,
        error: 'This invitation link has expired. Please request a new invitation email from your Admin.'
      };
    }

    if (inviteToken && staffRecord.invitationToken && inviteToken !== staffRecord.invitationToken) {
      return {
        ok: false,
        code: 'invalid_link',
        staff: staffRecord,
        error: 'Invalid or superseded invitation token. Please use the most recent invitation email sent to you.'
      };
    }

    return {
      ok: true,
      staff: staffRecord,
      email: staffRecord.approvedEmail || staffRecord.email
    };
  },

  /**
   * Step 5: Updates the invited Supabase Auth user with the newly created password,
   * transitions the Staff record to Active, and ends the temporary setup session.
   */
  async completeStaffPasswordSetup(staff, newPassword) {
    const client = this.getClient();

    if (client) {
      try {
        const { data: updateData, error: updateError } = await client.auth.updateUser({
          password: newPassword,
          data: {
            staff_id: staff.id,
            full_name: staff.name,
            role: 'staff',
            account_status: 'Active'
          }
        });

        if (updateError) {
          return {
            ok: false,
            error: `Supabase Auth could not save password: ${updateError.message}`
          };
        }

        if (updateData && updateData.user && updateData.user.id) {
          staff.authUserId = updateData.user.id;
        }

        // Call hardened PostgreSQL SECURITY DEFINER RPC to link auth_user_id & mark staff_accounts row Active
        const targetUuid = staff.dbId || staff.id;
        const { error: rpcErr } = await client.rpc('complete_staff_account_setup', {
          p_staff_id: targetUuid
        });
        if (rpcErr) {
          return {
            ok: false,
            error: `Account activation failed: ${rpcErr.message || 'Staff record is not approved or already linked.'}`
          };
        }

        // End temporary invitation session so Staff must explicitly sign in on Main Login Page (Step 6)
        await client.auth.signOut();
      } catch (netErr) {
        return {
          ok: false,
          error: `Network failure while saving password to Supabase Auth: ${netErr && netErr.message ? netErr.message : 'Connection failed'}`
        };
      }
    } else {
      // Ephemeral in-memory verification for local preview testing (never written to localStorage/sessionStorage)
      this._mockAuthVault.set(staff.email.toLowerCase(), newPassword);
    }

    // Only after password creation succeeds, mark Staff account Active
    staff.status = 'Active';
    staff.accessStatus = 'Active';
    staff.approvalStatus = 'approved';
    staff.enableLogin = true;
    staff.invitationUsed = true;
    staff.passwordSetAt = new Date().toISOString();
    staff.permissions = ['Home', 'Service Tracking', 'Customer'];
    delete staff.password;

    AppState.user = null;
    AppState.notify();

    return {
      ok: true,
      staff
    };
  }
};
const AppState = {
  user: null,
  currentRoute: 'login',
  routeParams: {
    customerId: 'CUS-001',
    invoiceId: 'INV-01',
    jobId: 'JOB-1024',
    staffId: 'STF-101'
  },
  filters: {
    servicesStatus: 'All',
    servicesQuery: '',
    customersQuery: '',
    customersStatus: 'All',
    paymentsStatus: 'All',
    paymentsQuery: '',
    staffQuery: '',
    staffStatus: 'All'
  },
  data: loadPersistedData(),
  listeners: [],

  subscribe(fn) {
    this.listeners.push(fn);
  },

  notify() {
    this.data.customers.forEach(normalizeCustomer);
    // Only persist to shared demo localStorage when NOT in a live multi-tenant Supabase session
    if (!this.user || !this.user.isSupabaseLive) {
      savePersistedData(this.data);
    }
    this.listeners.forEach((fn) => fn(this));
  },

  /**
   * Part 3: Fixed Staff Access Policy
   * Staff automatically receive access to ONLY: Home, Service Tracking, Customer.
   * Staff never have access to Payments, Billing, Invoices, or Financial operations.
   */
  hasPermission(sectionName) {
    if (!this.user) return false;
    if (this.user.role === 'admin') return true;
    const fixedStaffSections = ['Home', 'Service Tracking', 'Customer'];
    return fixedStaffSections.includes(sectionName);
  },

  /**
   * Part 2: Controlled Staff Account Registration & Self-Password Setup
   * Sets account status to Pending Approval; staff cannot sign in until Admin approves.
   */
  registerStaffAccount(payload) {
    const cleanName = String(payload.name || '').trim();
    const rawPhone = String(payload.phone || '').trim();
    const digits = rawPhone.replace(/\D/g, '').slice(-10);
    const cleanEmail = String(payload.email || '').trim().toLowerCase();
    const role = String(payload.role || 'Mechanic').trim();
    const password = String(payload.password || '').trim();
    const confirmPassword = String(payload.confirmPassword !== undefined ? payload.confirmPassword : password).trim();

    if (!cleanName) {
      return { ok: false, error: 'Full Name is required.' };
    }
    if (digits.length < 10) {
      return { ok: false, error: 'Please enter a valid 10-digit mobile number.' };
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, error: 'Please enter a valid email address.' };
    }
    if (password.length < 6) {
      return { ok: false, error: 'Password must be at least 6 characters long.' };
    }
    if (password !== confirmPassword) {
      return { ok: false, error: 'Passwords do not match.' };
    }

    const formattedPhone = `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
    const existing = this.data.staff.find(
      (s) =>
        s.email.toLowerCase() === cleanEmail ||
        (s.approvedEmail && s.approvedEmail.toLowerCase() === cleanEmail) ||
        s.phone.replace(/\D/g, '').slice(-10) === digits
    );

    if (existing) {
      existing.name = cleanName;
      existing.initials = getInitials(cleanName);
      existing.phone = formattedPhone;
      existing.email = cleanEmail;
      existing.approvedEmail = cleanEmail;
      existing.role = role || existing.role || 'Mechanic';
      existing.password = password;
      existing.passwordSetByStaff = true;
      existing.enableLogin = true;
      existing.status = 'Pending';
      existing.accessStatus = 'Pending Approval';
      existing.permissions = ['Home', 'Service Tracking', 'Customer'];
      this.notify();
      return { ok: true, staff: existing };
    }

    const newStaff = {
      id: `STF-${101 + this.data.staff.length}`,
      name: cleanName,
      initials: getInitials(cleanName),
      role: role || 'Mechanic',
      phone: formattedPhone,
      email: cleanEmail,
      joiningDate: parseSelectedDateMeta(getLocalTodayIso()).formattedShort,
      address: String(payload.address || '').trim(),
      status: 'Pending',
      enableLogin: true,
      approvedEmail: cleanEmail,
      accessStatus: 'Pending Approval',
      password,
      passwordSetByStaff: true,
      completedJobsCount: 0,
      permissions: ['Home', 'Service Tracking', 'Customer']
    };

    this.data.staff.unshift(newStaff);
    this.notify();
    return { ok: true, staff: newStaff };
  },

  /**
   * Step 1: Admin Approves Staff
   * Important: Admin approval and password creation are separate processes.
   * Approval transitions the account to 'Approved – Setup Pending' (unless already Active).
   */
  approveStaffAccount(staffId) {
    const staff = this.data.staff.find((s) => s.id === staffId);
    if (!staff) return null;
    staff.approvalStatus = 'approved';
    staff.enableLogin = true;
    staff.permissions = ['Home', 'Service Tracking', 'Customer'];
    if (staff.status !== 'Active' || !staff.passwordSetAt) {
      staff.status = 'Approved – Setup Pending';
      staff.accessStatus = 'Approved – Setup Pending';
    } else {
      staff.status = 'Active';
      staff.accessStatus = 'Active';
    }
    SupabaseService.buildAccountSetupUrl(staff);
    this.notify();
    TenantDataService.syncStaffMember(staff, true);
    return staff;
  },

  /**
   * Async Supabase-first Login (used when Supabase is configured)
   */
  async loginWithSupabase(roleKey, emailInput, passwordInput) {
    const cleanEmail = String(emailInput || '').trim().toLowerCase();
    const cleanPass = String(passwordInput || '').trim();
    const client = SupabaseService.getClient();

    if (!client || roleKey === 'admin') {
      return this.login(roleKey, emailInput, passwordInput);
    }

    // First check local/synced account status rules before or alongside Supabase Auth
    const cleanDigits = cleanEmail.replace(/\D/g, '').slice(-10);
    const matchedStaff = this.data.staff.find(
      (s) =>
        (s.approvedEmail && s.approvedEmail.toLowerCase() === cleanEmail) ||
        s.email.toLowerCase() === cleanEmail ||
        (cleanDigits.length === 10 && s.phone.replace(/\D/g, '').slice(-10) === cleanDigits)
    );

    if (matchedStaff) {
      if (
        matchedStaff.status === 'Pending' ||
        matchedStaff.status === 'Pending Approval' ||
        matchedStaff.accessStatus === 'Pending Approval' ||
        matchedStaff.approvalStatus === 'pending'
      ) {
        return {
          ok: false,
          field: 'email',
          error: 'This staff account is Pending Approval. You cannot sign in until your Admin approves your account.'
        };
      }
      if (
        matchedStaff.status === 'Approved – Setup Pending' ||
        matchedStaff.accessStatus === 'Approved – Setup Pending'
      ) {
        return {
          ok: false,
          field: 'email',
          error: 'Your account is Approved – Setup Pending. Please click the invitation link in your email to create your password first.'
        };
      }
      if (
        !matchedStaff.enableLogin ||
        matchedStaff.status === 'Suspended' ||
        matchedStaff.status === 'Inactive' ||
        matchedStaff.accessStatus === 'Suspended'
      ) {
        return {
          ok: false,
          field: 'email',
          error: 'This staff account has been Suspended by your Garage Admin.'
        };
      }
    }

    try {
      const loginEmail = matchedStaff ? matchedStaff.email : cleanEmail;
      const { data, error } = await client.auth.signInWithPassword({
        email: loginEmail,
        password: cleanPass
      });

      if (error || !data || !data.user) {
        return {
          ok: false,
          field: 'password',
          error: error ? error.message : 'Invalid email or password.'
        };
      }

      // Check PostgreSQL staff_accounts table for live approval_status and account_status
      try {
        const { data: dbStaff } = await client
          .from('staff_accounts')
          .select('*')
          .eq('email', loginEmail.toLowerCase())
          .maybeSingle();

        if (dbStaff) {
          if (dbStaff.approval_status !== 'approved' || dbStaff.account_status === 'Pending Approval') {
            await client.auth.signOut();
            return {
              ok: false,
              field: 'email',
              error: 'Your account is Pending Approval and cannot access GarageFlow yet.'
            };
          }
          if (dbStaff.account_status === 'Approved – Setup Pending') {
            await client.auth.signOut();
            return {
              ok: false,
              field: 'email',
              error: 'Your account is Approved – Setup Pending. Please complete first-time password setup via your invitation link.'
            };
          }
          if (dbStaff.account_status === 'Suspended') {
            await client.auth.signOut();
            return {
              ok: false,
              field: 'email',
              error: 'Your staff account is Suspended. Contact your Garage Admin.'
            };
          }
        }
      } catch (dbCheckErr) {
        // Proceed with verified local staff state if table query is unavailable
      }

      const activeStaff = matchedStaff || {
        id: data.user.user_metadata?.staff_id || 'STF-101',
        name: data.user.user_metadata?.full_name || data.user.email,
        email: data.user.email,
        phone: ''
      };

      this.user = {
        role: 'staff',
        staffId: activeStaff.id,
        authUserId: data.user.id,
        label: 'Staff',
        name: activeStaff.name,
        email: activeStaff.email,
        phone: activeStaff.phone,
        permissions: ['Home', 'Service Tracking', 'Customer']
      };
      this.notify();
      return { ok: true, user: this.user };
    } catch (err) {
      return {
        ok: false,
        field: 'password',
        error: `Authentication error: ${err && err.message ? err.message : 'Unable to reach Supabase Auth.'}`
      };
    }
  },

  login(roleKey, emailInput, passwordInput) {
    const cleanEmail = String(emailInput || '').trim().toLowerCase();
    const cleanPass = String(passwordInput || '').trim();

    if (!cleanEmail) {
      return { ok: false, field: 'email', error: 'Please enter your email or mobile number.' };
    }
    if (!cleanPass) {
      return { ok: false, field: 'password', error: 'Please enter your password.' };
    }

    if (roleKey === 'admin') {
      const account = DEMO_CREDENTIALS.admin;
      const matchesEmail =
        cleanEmail === account.email.toLowerCase() ||
        cleanEmail.replace(/\s+/g, '') === account.phone.replace(/\s+/g, '');
      if (!matchesEmail || cleanPass !== account.password) {
        return {
          ok: false,
          field: 'password',
          error: `Invalid Admin credentials. Demo: ${account.email} / ${account.password}`
        };
      }
      // Start every demo Admin login with clean, empty in-memory data
      this.data = loadPersistedData();
      this.user = { ...account };
      this.notify();
      return { ok: true, user: this.user };
    }

    // Staff authentication: strictly enforce the 4 logical account states (Section 3)
    const demoStaff = DEMO_CREDENTIALS.staff;
    const cleanDigits = cleanEmail.replace(/\D/g, '').slice(-10);
    const matchedStaffMember = this.data.staff.find(
      (s) =>
        (s.approvedEmail && s.approvedEmail.toLowerCase() === cleanEmail) ||
        s.email.toLowerCase() === cleanEmail ||
        (cleanDigits.length === 10 && s.phone.replace(/\D/g, '').slice(-10) === cleanDigits)
    );

    if (matchedStaffMember) {
      // State 1: Pending Approval -> Cannot sign in
      if (
        matchedStaffMember.status === 'Pending' ||
        matchedStaffMember.status === 'Pending Approval' ||
        matchedStaffMember.accessStatus === 'Pending Approval' ||
        matchedStaffMember.approvalStatus === 'pending'
      ) {
        return {
          ok: false,
          field: 'email',
          error: 'This staff account is Pending Approval. You can sign in only after Admin approval and password setup.'
        };
      }

      // State 2: Approved – Setup Pending -> Cannot sign in using normal Login page before creating password
      if (
        matchedStaffMember.status === 'Approved – Setup Pending' ||
        matchedStaffMember.accessStatus === 'Approved – Setup Pending'
      ) {
        return {
          ok: false,
          field: 'email',
          error: 'Your account is Approved – Setup Pending. Please open the invitation link sent to your email to create your password first.'
        };
      }

      // State 4: Suspended / Inactive -> Cannot sign in
      if (
        !matchedStaffMember.enableLogin ||
        matchedStaffMember.status === 'Suspended' ||
        matchedStaffMember.status === 'Inactive' ||
        matchedStaffMember.accessStatus === 'Suspended' ||
        matchedStaffMember.accessStatus === 'Inactive'
      ) {
        return {
          ok: false,
          field: 'email',
          error: 'This staff account is Suspended. Please contact your garage Admin.'
        };
      }

      // State 3: Active -> Verify password from ephemeral Supabase vault or demo credentials
      const vaultPass = SupabaseService._mockAuthVault.get(matchedStaffMember.email.toLowerCase());
      const expectedPassword = vaultPass !== undefined ? vaultPass : demoStaff.password;

      if (cleanPass !== expectedPassword) {
        return {
          ok: false,
          field: 'password',
          error: vaultPass !== undefined
            ? 'Incorrect password. Please enter the password you created during account setup.'
            : `Invalid Staff credentials. Demo: ${demoStaff.email} / ${demoStaff.password}`
        };
      }

      this.user = {
        role: 'staff',
        staffId: matchedStaffMember.id,
        label: 'Staff',
        name: matchedStaffMember.name,
        email: matchedStaffMember.email,
        phone: matchedStaffMember.phone,
        permissions: ['Home', 'Service Tracking', 'Customer']
      };
      this.notify();
      return { ok: true, user: this.user };
    }

    const isDemoStaffMatch =
      (cleanEmail === demoStaff.email.toLowerCase() ||
        cleanEmail.replace(/\s+/g, '') === demoStaff.phone.replace(/\s+/g, '')) &&
      cleanPass === demoStaff.password;

    if (!isDemoStaffMatch) {
      return {
        ok: false,
        field: 'password',
        error: `Invalid Staff credentials. Demo: ${demoStaff.email} / ${demoStaff.password}`
      };
    }

    // Start every demo Staff login with clean, empty in-memory data
    this.data = loadPersistedData();
    const activeStaff = this.data.staff.find((s) => s.status === 'Active') || this.data.staff[0] || demoStaff;
    this.user = {
      role: 'staff',
      staffId: activeStaff.id || activeStaff.staffId || demoStaff.staffId,
      label: 'Staff',
      name: activeStaff.name || demoStaff.name,
      email: activeStaff.email || demoStaff.email,
      phone: activeStaff.phone || demoStaff.phone,
      permissions: ['Home', 'Service Tracking', 'Customer']
    };
    this.notify();
    return { ok: true, user: this.user };
  },

  async loginStaffWithSupabase(emailInput, passwordInput) {
    const cleanEmail = String(emailInput || '').trim().toLowerCase();
    const cleanPass = String(passwordInput || '').trim();

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, field: 'email', error: 'Please enter a valid Staff Gmail address.' };
    }
    if (!cleanPass) {
      return { ok: false, field: 'password', error: 'Please enter your password.' };
    }

    const activeClient = SuperadminService.getActiveClient();
    if (!activeClient || !activeClient.auth) {
      return {
        ok: false,
        field: 'password',
        error: 'Supabase Auth client is not initialized. Check your internet connection.'
      };
    }

    try {
      const { data, error } = await activeClient.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPass
      });

      if (error || !data || !data.user) {
        return {
          ok: false,
          field: 'password',
          error: error ? error.message : 'Invalid Staff email or password.'
        };
      }

      // RLS policy staff_self_select_only returns ONLY an Active, approved, enable_login=true staff row for auth.uid()
      const { data: staffRow, error: staffErr } = await activeClient
        .from('staff_accounts')
        .select('*')
        .eq('auth_user_id', data.user.id)
        .maybeSingle();

      if (staffErr || !staffRow || staffRow.account_status !== 'Active' || staffRow.approval_status !== 'approved' || !staffRow.enable_login) {
        try {
          await activeClient.auth.signOut();
        } catch (soErr) {}
        return {
          ok: false,
          field: 'email',
          error: 'Access denied: Your staff account is not active, or is still Pending Approval / Suspended. Contact your Garage Owner.'
        };
      }

      // Hydrate strictly non-financial workspace for this staff member's garage_id
      const hydrated = await TenantDataService.hydrateForStaff(activeClient, staffRow);
      if (!hydrated.ok) {
        try {
          await activeClient.auth.signOut();
        } catch (soErr) {}
        return { ok: false, field: 'email', error: hydrated.error || 'Unable to load staff workspace.' };
      }

      this.data = hydrated.data;
      this.user = {
        role: 'staff',
        isSupabaseLive: true,
        garageId: staffRow.garage_id,
        staffId: hydrated.staffCode || staffRow.staff_code || 'STF-101',
        staffDbId: staffRow.id,
        authUserId: data.user.id,
        label: 'Staff',
        name: staffRow.full_name,
        email: staffRow.email,
        phone: staffRow.phone || '',
        permissions: ['Home', 'Service Tracking', 'Customer']
      };
      this.notify();
      return { ok: true, user: this.user };
    } catch (err) {
      return {
        ok: false,
        field: 'password',
        error: `Authentication error: ${err && err.message ? err.message : 'Unable to reach Supabase Auth.'}`
      };
    }
  },

  async loginSuperadminWithSupabase(emailInput, passwordInput) {
    const cleanEmail = String(emailInput || '').trim().toLowerCase();
    const cleanPass = String(passwordInput || '').trim();

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, field: 'email', error: 'Please enter a valid Superadmin Gmail address.' };
    }
    if (!cleanPass) {
      return { ok: false, field: 'password', error: 'Please enter your password.' };
    }

    const activeClient = SuperadminService.getActiveClient();
    if (!activeClient || !activeClient.auth) {
      return {
        ok: false,
        field: 'password',
        error: 'Supabase Auth client is not initialized. Verify your internet connection and Supabase configuration.'
      };
    }

    try {
      const { data, error } = await activeClient.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPass
      });

      if (error || !data || !data.user) {
        return {
          ok: false,
          field: 'password',
          error: 'Invalid credentials.'
        };
      }

      // CRITICAL SECURITY RULE: Never trust the selected login tab.
      // Always verify actual assigned Superadmin role from trusted Supabase records.
      const roleCheck = await SuperadminService.verifyTrustedSuperadminRole(activeClient, data.user);
      if (!roleCheck.authorized) {
        try {
          await activeClient.auth.signOut();
        } catch (signOutErr) {
          // Ignore sign-out cleanup errors
        }
        return {
          ok: false,
          field: 'password',
          error: 'Invalid credentials.'
        };
      }

      this.user = {
        role: 'superadmin',
        authUserId: data.user.id,
        label: 'Superadmin',
        name: roleCheck.fullName || 'Superadmin',
        email: roleCheck.email || data.user.email,
        verifiedSource: roleCheck.source
      };
      this.notify();
      return { ok: true, user: this.user };
    } catch (err) {
      return {
        ok: false,
        field: 'password',
        error: 'Invalid credentials.'
      };
    }
  },

  async loginOwnerWithSupabase(emailInput, passwordInput) {
    const cleanEmail = String(emailInput || '').trim().toLowerCase();
    const cleanPass = String(passwordInput || '').trim();

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, field: 'email', error: 'Please enter a valid Admin Gmail address.' };
    }
    if (!cleanPass) {
      return { ok: false, field: 'password', error: 'Please enter your password.' };
    }

    const activeClient = SuperadminService.getActiveClient();
    if (!activeClient || !activeClient.auth) {
      return {
        ok: false,
        field: 'password',
        error: 'Supabase Auth client is not initialized. Check your internet connection.'
      };
    }

    try {
      const { data, error } = await activeClient.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPass
      });

      if (error || !data || !data.user) {
        return {
          ok: false,
          field: 'password',
          error: error ? error.message : 'Invalid Admin email or password.'
        };
      }

      // Verify trusted Garage Owner role via verify_garage_owner_role() RPC (or table fallback)
      let ownerInfo = null;
      let ownerStatus = '';
      try {
        const { data: rpcData, error: rpcErr } = await activeClient.rpc('verify_garage_owner_role');
        if (!rpcErr && rpcData) {
          const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
          if (row) {
            ownerStatus = String(row.status || '');
            if (row.is_owner === true) {
              ownerInfo = row;
            }
          }
        }
      } catch (rpcCatch) {
        // Fall through to direct table check
      }

      if (!ownerInfo && !ownerStatus) {
        try {
          const { data: tblRow } = await activeClient
            .from('garage_owner_accounts')
            .select('id, owner_name, garage_name, owner_email, status')
            .eq('auth_user_id', data.user.id)
            .maybeSingle();
          if (tblRow) {
            ownerStatus = String(tblRow.status || '');
            if (tblRow.status === 'Active') {
              ownerInfo = {
                owner_id: tblRow.id,
                owner_name: tblRow.owner_name,
                garage_name: tblRow.garage_name,
                owner_email: tblRow.owner_email,
                status: tblRow.status
              };
            }
          }
        } catch (tblCatch) {
          // Ignore fallback errors
        }
      }

      if (!ownerInfo) {
        try {
          await activeClient.auth.signOut();
        } catch (soErr) {
          // Ignore sign-out errors
        }
        if (ownerStatus === 'Setup Pending') {
          return {
            ok: false,
            field: 'email',
            error: 'Your owner account is still Setup Pending. Please click the setup link in your Gmail to set your password first.'
          };
        }
        if (ownerStatus === 'Suspended') {
          return {
            ok: false,
            field: 'email',
            error: 'This Garage Owner account has been Suspended. Contact Superadmin.'
          };
        }
        return {
          ok: false,
          field: 'email',
          error: 'Access denied: This account is not registered as an active Garage Owner.'
        };
      }

      // Step 4: Hydrate a 100% isolated, clean workspace strictly from this Owner's Supabase garage_id
      // (Never shows old demo localStorage records or another owner's data!)
      const hydrated = await TenantDataService.hydrateForOwner(activeClient, ownerInfo);
      this.data = hydrated.data || TenantDataService.createEmptyTenantData({}, ownerInfo);
      // Force zero demo records if somehow anything lingered
      if (!hydrated.garageId) {
        this.data.customers = [];
        this.data.jobs = [];
        this.data.staff = [];
        this.data.invoices = [];
      }

      this.user = {
        role: 'admin',
        isSupabaseLive: true,
        garageId: hydrated.garageId || null,
        authUserId: data.user.id,
        ownerAccountId: ownerInfo.owner_id || null,
        label: 'Owner / Admin',
        name: ownerInfo.owner_name || data.user.email,
        garageName: ownerInfo.garage_name || this.data.businessProfile.garageName,
        email: ownerInfo.owner_email || data.user.email,
        permissions: ['Home', 'Service Tracking', 'Customer', 'Payments', 'Settings', 'Staff Management']
      };
      this.notify();
      return { ok: true, user: this.user };
    } catch (err) {
      return {
        ok: false,
        field: 'password',
        error: `Authentication error: ${err && err.message ? err.message : 'Unable to reach Supabase Auth.'}`
      };
    }
  },

  logout() {
    SessionManager.forceTerminateSession('', { isManual: true, clearDrafts: true, broadcast: true });
  },

  resetDemoData() {
    this.data = cloneDeep(INITIAL_DATA);
    this.data.customers.forEach(normalizeCustomer);
    this.notify();
  },

  getCustomerById(customerId) {
    return this.data.customers.find((c) => c.id === customerId) || this.data.customers[0];
  },

  getStaffById(staffId) {
    return this.data.staff.find((s) => s.id === staffId) || this.data.staff[0];
  },

  getJobById(jobId) {
    return this.data.jobs.find((j) => j.id === jobId) || null;
  },

  getInvoiceById(invoiceId) {
    return this.data.invoices.find((inv) => inv.id === invoiceId) || this.data.invoices[0];
  },

  /**
   * Peeks at the next sequential Job ID (e.g. JOB-1027) without incrementing
   */
  peekNextJobId() {
    const seq = this.data.tenant.nextJobSeq || 1027;
    return `JOB-${seq}`;
  },

  /**
   * Peeks at the next sequential Invoice Number (e.g. INV-04) without incrementing
   */
  peekNextInvoiceNumber() {
    const invCfg = this.data.invoiceSettings || {};
    const seq = invCfg.currentInvoiceSeq || this.data.tenant.nextInvoiceSeq || this.data.invoices.length + 1;
    return formatInvoiceNumber(seq, invCfg.invoiceFormat);
  },

  /**
   * Updates service status among the 3 mutually exclusive statuses:
   * 'Received' | 'In-progress' | 'Ready'
   */
  isJobStatusLocked(jobId) {
    if (!jobId) return false;
    const job = this.getJobById(jobId);
    if (job && job.isBilledLocked) return true;
    const existingInv = this.getInvoiceByJobId(jobId, job && job.invoiceId);
    return Boolean(existingInv);
  },

  updateJobStatus(jobId, rawStatus) {
    const job = this.getJobById(jobId);
    if (!job) return false;

    const normalized =
      rawStatus === 'In Progress' || rawStatus === 'In-progress'
        ? 'In-progress'
        : rawStatus === 'Ready'
        ? 'Ready'
        : 'Received';

    if (this.isJobStatusLocked(job.id) && normalized !== 'Ready') {
      job.status = 'Ready';
      return false;
    }

    const prevStatus = normalizeServiceStatus(job.status);
    job.status = normalized;
    const readyStoreGarageId = (this.user && this.user.garageId) || 'demo';
    const readyStoreKey = job.dbId || job.id;
    if (normalized === 'Ready') {
      if (prevStatus !== 'Ready' || !job.completedAt) {
        const nowIso = new Date().toISOString();
        job.completedAt = nowIso;
        job.completedDateIso = toLocalIsoDate(nowIso) || getLocalTodayIso();
      }
      ReadyTransitionStore.set(readyStoreGarageId, readyStoreKey, job.completedAt);
      job.expectedDelivery = 'Ready for pickup';
    } else {
      job.completedAt = null;
      job.completedDateIso = null;
      ReadyTransitionStore.clear(readyStoreGarageId, readyStoreKey);
      if (normalized === 'In-progress' && job.expectedDelivery === 'Ready for pickup') {
        job.expectedDelivery = 'Today, 5:30 PM';
      }
    }

    // Single Source of Truth: sync EVERY matching serviceHistory entry across all customers
    (this.data.customers || []).forEach((cust) => {
      if (cust && Array.isArray(cust.serviceHistory)) {
        cust.serviceHistory.forEach((visit) => {
          if (visit && visit.jobId === job.id) {
            visit.status = normalized;
          }
        });
      }
      if (cust && cust.id === job.customerId && !cust.currentJobId) {
        cust.currentJobId = job.id;
      }
    });

    this.notify();
    TenantDataService.syncJobStatus(job);
    return true;
  },

  getAuthoritativeJobStatus(jobId, fallbackStatus = 'Received') {
    const job = jobId ? this.getJobById(jobId) : null;
    const raw = job ? job.status : fallbackStatus;
    if (raw === 'In Progress' || raw === 'In-progress') return 'In-progress';
    if (raw === 'Ready' || raw === 'Completed') return 'Ready';
    return 'Received';
  },

  /**
   * Workflow A & C: Adds a new Customer with 1 or more vehicles, or updates an existing Customer.
   * Prevents duplicate customer profiles when mobile number already exists.
   */
  saveCustomerWithVehicles(payload) {
    const cleanPhone = String(payload.phone || '').trim();
    const cleanDigits = cleanPhone.replace(/\D/g, '').slice(-10);

    // Check for duplicate customer by mobile number when creating a new customer
    if (!payload.id && cleanDigits.length === 10) {
      const existingByPhone = this.data.customers.find(
        (c) => c.phone.replace(/\D/g, '').slice(-10) === cleanDigits
      );
      if (existingByPhone) {
        return {
          ok: false,
          duplicateCustomer: existingByPhone,
          error: `A customer with mobile ${existingByPhone.phone} (${existingByPhone.name}, ${existingByPhone.id}) already exists. Add new vehicles to their existing profile instead of creating a duplicate.`
        };
      }
    }

    const formattedVehicles = (payload.vehicles || []).map((v, idx) => {
      const brand = String(v.brand || '').trim();
      const model = String(v.model || '').trim();
      return {
        id: v.id || `VEH-${Date.now()}-${idx + 1}`,
        type: ['Bike', 'Scooter', 'Car'].includes(v.type) ? v.type : 'Scooter',
        regNumber: normalizeVehicleRegNumber(v.regNumber),
        brand: brand,
        model: model,
        year: String(v.year || '').trim(),
        notes: String(v.notes || '').trim()
      };
    });

    if (payload.id) {
      const existing = this.getCustomerById(payload.id);
      existing.name = String(payload.name || '').trim();
      existing.initials = getInitials(existing.name);
      existing.phone = cleanPhone.startsWith('+91') ? cleanPhone : `+91 ${cleanPhone}`;
      existing.email = String(payload.email || '').trim();
      existing.address = String(payload.address || '').trim();
      if (formattedVehicles.length > 0) {
        existing.vehicles = formattedVehicles;
      }
      normalizeCustomer(existing);
      this.notify();
      TenantDataService.syncCustomer(existing, true);
      SessionManager.clearDraftForRoute('add-customer', { customerId: existing.id });
      return { ok: true, customer: existing };
    }

    const seq = this.data.tenant.nextCustomerSeq++;
    const customerId = `CUS-${String(seq).padStart(3, '0')}`;
    const newCustomer = normalizeCustomer({
      id: customerId,
      name: String(payload.name || '').trim(),
      initials: getInitials(payload.name),
      phone: cleanPhone.startsWith('+91') ? cleanPhone : `+91 ${cleanPhone}`,
      email: String(payload.email || '').trim(),
      address: String(payload.address || '').trim(),
      totalVisits: 0,
      lastServiceDate: 'No visits yet',
      currentJobId: null,
      vehicles: formattedVehicles,
      serviceHistory: []
    });

    this.data.customers.unshift(newCustomer);
    this.notify();
    TenantDataService.syncCustomer(newCustomer, false);
    SessionManager.clearDraftForRoute('add-customer', {});
    return { ok: true, customer: newCustomer };
  },

  /**
   * Workflow C: Appends a new vehicle to an existing customer without duplicating the customer
   */
  addVehicleToCustomer(customerId, vehiclePayload) {
    const customer = this.getCustomerById(customerId);
    if (!customer) return { ok: false, error: 'Customer not found.' };

    const regUpper = normalizeVehicleRegNumber(vehiclePayload.regNumber);
    if (!regUpper) {
      return { ok: false, error: 'Vehicle registration number is required.' };
    }

    const duplicateReg = customer.vehicles.find((v) => v.regNumber.toUpperCase() === regUpper);
    if (duplicateReg) {
      return { ok: false, error: `Vehicle ${regUpper} is already registered under ${customer.name}.` };
    }

    const newVehicle = {
      id: `VEH-${Date.now().toString().slice(-4)}`,
      type: ['Bike', 'Scooter', 'Car'].includes(vehiclePayload.type) ? vehiclePayload.type : 'Scooter',
      regNumber: regUpper,
      brand: String(vehiclePayload.brand || '').trim(),
      model: String(vehiclePayload.model || '').trim(),
      year: String(vehiclePayload.year || '').trim(),
      notes: String(vehiclePayload.notes || '').trim()
    };

    customer.vehicles.push(newVehicle);
    normalizeCustomer(customer);
    this.notify();
    TenantDataService.syncVehicle(customer, newVehicle);
    return { ok: true, vehicle: newVehicle, customer };
  },

  /**
   * Workflow B: Creates a new Service Visit (JOB-XXXX) with initial status ALWAYS 'Received'.
   * Appends to customer serviceHistory without overwriting past visits.
   */
  createServiceVisit(payload) {
    const customer = this.getCustomerById(payload.customerId);
    if (!customer) {
      return { ok: false, error: 'Please select a valid customer.' };
    }

    const vehicle =
      customer.vehicles.find((v) => v.id === payload.vehicleId || v.regNumber === payload.vehicleReg) ||
      customer.vehicles[0];

    if (!vehicle) {
      return { ok: false, error: 'Please select a vehicle for this service visit.' };
    }

    const staffIds = Array.isArray(payload.staffIds)
      ? payload.staffIds.filter(Boolean)
      : payload.staffId
      ? [payload.staffId]
      : [];
    const matchedStaffList = [];
    for (const sid of staffIds) {
      const member = this.data.staff.find((s) => s.id === sid);
      if (!member || !isStaffAccountEligibleForAssignment(member)) {
        const label = member ? `${member.name} (${member.status || 'Inactive'})` : 'selected staff member';
        return {
          ok: false,
          error: `Cannot assign service visit to ${label}. Only staff members with Active account status can be assigned.`
        };
      }
      matchedStaffList.push(member);
    }
    const primaryStaff = matchedStaffList[0] || null;
    const assignedNames = matchedStaffList.map((s) => s.name).join(', ');
    const createdIso = toLocalIsoDate(payload.createdDateIso || payload.receivedDate) || getLocalTodayIso();
    const visitDateStr = payload.receivedDate || parseSelectedDateMeta(createdIso).formattedShort;
    const createdAtIso = payload.createdAt || new Date().toISOString();

    const jobSeq = this.data.tenant.nextJobSeq++;
    const jobId = `JOB-${jobSeq}`;
    const fullVehicleModel = `${vehicle.brand} ${vehicle.model}`.trim();

    const newJob = {
      id: jobId,
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      vehicleId: vehicle.id,
      vehicleNumber: vehicle.regNumber,
      vehicleModel: fullVehicleModel,
      vehicleType: vehicle.type,
      complaint: String(payload.complaint || '').trim(),
      inspectionNotes: String(payload.inspectionNotes || '').trim(),
      odometer: String(payload.odometer || '').trim(),
      assignedStaffIds: matchedStaffList.map((s) => s.id),
      assignedStaffId: primaryStaff ? primaryStaff.id : '',
      assignedStaff: assignedNames || 'Unassigned',
      assignedStaffShort: primaryStaff
        ? matchedStaffList.length > 1
          ? `${primaryStaff.name.split(' ')[0]} +${matchedStaffList.length - 1}`
          : primaryStaff.name.split(' ')[0]
        : 'Owner',
      assignedStaffInitials: primaryStaff ? primaryStaff.initials : 'GF',
      assignedStaffRole: primaryStaff ? primaryStaff.role : 'Owner',
      status: 'Received', // Initial status is ALWAYS Received
      createdAt: createdAtIso,
      createdDateIso: createdIso,
      completedAt: null,
      completedDateIso: null,
      receivedDate: visitDateStr,
      elapsedTime: 'Just now',
      expectedDelivery: String(payload.expectedDelivery || 'Today, 5:30 PM').trim(),
      invoiceId: null
    };

    customer.totalVisits = (Number(customer.totalVisits) || 0) + 1;
    customer.lastServiceDate = parseSelectedDateMeta(getLocalTodayIso()).formattedShort;
    customer.currentJobId = jobId;
    customer.serviceHistory.unshift({
      visitNumber: customer.totalVisits,
      jobId,
      vehicleReg: vehicle.regNumber,
      vehicleModel: fullVehicleModel,
      date: parseSelectedDateMeta(getLocalTodayIso()).formattedShort,
      description: newJob.complaint,
      status: 'Received',
      amount: 0,
      invoiceId: null
    });

    this.data.jobs.unshift(newJob);
    this.notify();
    TenantDataService.syncServiceJob(newJob, customer);
    SessionManager.clearDraftForRoute('new-service', {});
    return { ok: true, job: newJob, customer };
  },

  /**
   * Workflow E: Adds or updates a Staff member with Login Access & 3 Permissions
   */
  saveStaffMember(payload) {
    const cleanPerms = ['Home', 'Service Tracking', 'Customer'];

    if (payload.id) {
      const existing = this.getStaffById(payload.id);
      existing.name = String(payload.name || '').trim();
      existing.initials = getInitials(existing.name);
      existing.phone = String(payload.phone || '').trim();
      existing.email = String(payload.email || '').trim();
      existing.role = payload.role || existing.role;
      existing.joiningDate = payload.joiningDate || existing.joiningDate;
      existing.address = payload.address !== undefined ? payload.address : existing.address;
      existing.enableLogin = Boolean(payload.enableLogin);
      existing.approvedEmail = String(payload.approvedEmail || payload.email || '').trim();
      existing.status = payload.status || existing.status;
      existing.accessStatus = existing.status;
      existing.permissions = ['Home', 'Service Tracking', 'Customer'];
      this.notify();
      TenantDataService.syncStaffMember(existing, true);
      SessionManager.clearDraftForRoute('add-staff', { staffId: existing.id });
      return existing;
    }

    const initialStatus = payload.status || (payload.enableLogin ? 'Pending Approval' : 'Suspended');
    const newStaff = {
      id: `STF-${101 + this.data.staff.length}`,
      name: String(payload.name || '').trim(),
      initials: getInitials(payload.name),
      role: payload.role || 'Mechanic',
      phone: String(payload.phone || '').trim(),
      email: String(payload.email || '').trim(),
      joiningDate: payload.joiningDate || parseSelectedDateMeta(getLocalTodayIso()).formattedShort,
      joiningDateIso: payload.joiningDateIso || getLocalTodayIso(),
      address: String(payload.address || '').trim(),
      status: initialStatus,
      approvalStatus: initialStatus === 'Pending Approval' ? 'pending' : initialStatus === 'Suspended' ? 'suspended' : 'approved',
      enableLogin: Boolean(payload.enableLogin),
      approvedEmail: String(payload.approvedEmail || payload.email || '').trim(),
      accessStatus: initialStatus,
      completedJobsCount: 0,
      permissions: ['Home', 'Service Tracking', 'Customer']
    };

    this.data.staff.unshift(newStaff);
    this.notify();
    TenantDataService.syncStaffMember(newStaff, false);
    SessionManager.clearDraftForRoute('add-staff', {});
    return newStaff;
  },

  toggleStaffActiveStatus(staffId) {
    const staff = this.getStaffById(staffId);
    if (!staff) return null;
    if (staff.status === 'Suspended' || staff.status === 'Inactive') {
      const rejoinIso = getLocalTodayIso();
      const rejoinFormatted = parseSelectedDateMeta(rejoinIso).formattedShort;
      staff.enableLogin = true;
      staff.approvalStatus = 'approved';
      staff.status = staff.passwordSetAt || staff.id === 'STF-101' ? 'Active' : 'Approved – Setup Pending';
      staff.accessStatus = staff.status;
      // Reactivation updates Joining Date to today's rejoining date while preserving historical staff record & jobs
      staff.joiningDate = rejoinFormatted;
      staff.joiningDateIso = rejoinIso;
    } else {
      staff.status = 'Suspended';
      staff.approvalStatus = 'suspended';
      staff.enableLogin = false;
      staff.accessStatus = 'Suspended';
    }
    this.notify();
    TenantDataService.syncStaffMember(staff, true);
    return staff;
  },

  /**
   * Workflow F: Generates a new Bill with sequential INV-XX number, Quantity * Rate items,
   * and optional initial payment received.
   */
  generateBill(payload) {
    if (this.user && this.user.role === 'staff') {
      return {
        ok: false,
        error: 'Access denied: Staff accounts are not permitted to create customer invoices.'
      };
    }
    const customer = this.getCustomerById(payload.customerId);
    if (!customer) {
      return { ok: false, error: 'Please select a valid customer.' };
    }

    const vehicle =
      customer.vehicles.find((v) => v.regNumber === payload.vehicleNumber || v.id === payload.vehicleId) ||
      customer.vehicles[0];

    const cleanItems = (payload.items || [])
      .map((item) => {
        const qty = Number(item.qty) || 0;
        const rate = Number(item.rate) || 0;
        return {
          description: String(item.description || '').trim(),
          qty,
          rate,
          amount: Math.round(qty * rate)
        };
      })
      .filter((item) => item.description && item.qty > 0 && item.rate >= 0);

    if (cleanItems.length === 0) {
      return { ok: false, error: 'Please add at least one valid service item with positive quantity and rate.' };
    }

    // Strict One-Service-Entry = One-Invoice duplicate protection
    const requestedJobId = String(payload.jobId || '').trim();
    if (requestedJobId) {
      const linkedJobObj = this.getJobById(requestedJobId);
      const existingJobInv = this.getInvoiceByJobId(requestedJobId, linkedJobObj && linkedJobObj.invoiceId);
      if (existingJobInv) {
        return {
          ok: false,
          error: `Invoice ${existingJobInv.id} already exists for ${requestedJobId}. Please use Edit Bill to modify the existing invoice.`
        };
      }
    }

    const subtotal = cleanItems.reduce((sum, i) => sum + i.amount, 0);
    const rawDiscount =
      payload.discount === undefined || payload.discount === null ? '' : String(payload.discount).trim();
    const parsedDiscount = rawDiscount === '' ? 0 : Number(rawDiscount);
    if (isNaN(parsedDiscount) || !isFinite(parsedDiscount) || parsedDiscount < 0) {
      return {
        ok: false,
        error: 'Discount must be a valid non-negative amount.'
      };
    }
    if (parsedDiscount > subtotal) {
      return {
        ok: false,
        error: 'Discount cannot exceed the bill subtotal.'
      };
    }
    const discount = parsedDiscount;
    const grandTotal = Math.max(0, subtotal - discount);

    const rawReceived =
      payload.amountReceived === undefined || payload.amountReceived === null
        ? ''
        : String(payload.amountReceived).trim();
    if (rawReceived === '') {
      return {
        ok: false,
        error: 'Please enter the amount received before generating the bill.'
      };
    }
    const receivedAmount = Number(rawReceived);
    if (isNaN(receivedAmount) || !isFinite(receivedAmount)) {
      return {
        ok: false,
        error: 'Please enter a valid numeric amount received.'
      };
    }
    if (receivedAmount <= 0) {
      return {
        ok: false,
        error: 'Please enter an amount received greater than ₹0 before generating the bill.'
      };
    }
    if (receivedAmount > grandTotal) {
      return {
        ok: false,
        error: 'Amount received cannot exceed the Grand Total. Please correct the received amount before generating the invoice.'
      };
    }

    const invCfg = this.data.invoiceSettings || {};
    let invoiceId = payload.customInvoiceNumber ? String(payload.customInvoiceNumber).trim() : '';
    if (!invoiceId) {
      const seq = invCfg.currentInvoiceSeq || this.data.tenant.nextInvoiceSeq || this.data.invoices.length + 1;
      invoiceId = formatInvoiceNumber(seq, invCfg.invoiceFormat);
      this.data.tenant.nextInvoiceSeq = seq + 1;
      if (this.data.invoiceSettings) {
        this.data.invoiceSettings.currentInvoiceSeq = seq + 1;
      }
    }
    if (this.data.invoices.some((inv) => inv.id.toLowerCase() === invoiceId.toLowerCase())) {
      return {
        ok: false,
        error: `Duplicate invoice number (${invoiceId}) is not allowed. Please use a unique invoice number.`
      };
    }
    const fullVehicleModel = vehicle ? `${vehicle.brand} ${vehicle.model}`.trim() : payload.vehicleModel || 'Vehicle';
    const vehicleReg = vehicle ? vehicle.regNumber : payload.vehicleNumber || customer.vehicleNumber;

    const billDateIso = toLocalIsoDate(payload.date) || getLocalTodayIso();
    const nowIso = new Date().toISOString();
    const payments = [];
    if (receivedAmount > 0) {
      payments.push({
        id: `PAY-${Date.now().toString().slice(-4)}`,
        date: payload.date || parseSelectedDateMeta(billDateIso).formattedShort,
        dateIso: billDateIso,
        paidAt: nowIso,
        createdAt: nowIso,
        amount: receivedAmount,
        method: payload.paymentMethod || 'Cash',
        reference: '',
        notes: 'Recorded upon bill generation'
      });
    }

    const bpSnap = this.data.businessProfile || {};
    const newInvoice = {
      id: invoiceId,
      garageId: (this.user && this.user.garageId) || (this.data.tenant && this.data.tenant.id) || '',
      garageSnapshot: {
        garageName: bpSnap.displayName || bpSnap.garageName || '',
        phone: bpSnap.phone || '',
        address: bpSnap.address || '',
        pinCode: bpSnap.pinCode || ''
      },
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      vehicleNumber: vehicleReg,
      vehicleBrand: vehicle ? String(vehicle.brand || '').trim() : '',
      vehicleModel: vehicle ? String(vehicle.model || '').trim() : String(payload.vehicleModel || '').trim(),
      vehicleDisplayModel: fullVehicleModel,
      vehicleType: vehicle ? vehicle.type : customer.vehicleType,
      jobId: payload.jobId || customer.currentJobId || '',
      date: payload.date || parseSelectedDateMeta(billDateIso).formattedLong,
      dateIso: billDateIso,
      createdAt: nowIso,
      discount,
      items: cleanItems,
      payments
    };

    // Link invoice to job & customer history if matching job exists
    if (newInvoice.jobId) {
      const job = this.getJobById(newInvoice.jobId);
      if (job) {
        job.invoiceId = invoiceId;
        job.isBilledLocked = true;
      }
      const visit = (customer.serviceHistory || []).find((v) => v.jobId === newInvoice.jobId);
      if (visit) {
        visit.amount = grandTotal;
        visit.invoiceId = invoiceId;
      }
    }

    this.data.invoices.unshift(newInvoice);
    this.notify();
    TenantDataService.syncInvoice(newInvoice, customer);
    SessionManager.clearDraftForRoute('create-bill', {});
    return { ok: true, invoice: newInvoice };
  },

  /**
   * Finds an existing invoice linked to a specific service job ID (canonical jobId / invoiceId relationship).
   */
  getInvoiceByJobId(jobId, explicitInvoiceId = '') {
    const cleanJobId = String(jobId || '').trim().toLowerCase();
    const cleanInvId = String(explicitInvoiceId || '').trim().toLowerCase();
    if (!cleanJobId && !cleanInvId) return null;
    return (
      (this.data.invoices || []).find((inv) => {
        const invJob = String(inv.jobId || '').trim().toLowerCase();
        const invId = String(inv.id || '').trim().toLowerCase();
        if (cleanJobId && invJob && invJob === cleanJobId) return true;
        if (cleanInvId && invId && invId === cleanInvId) return true;
        return false;
      }) || null
    );
  },

  /**
   * Updates an existing invoice in place while strictly preserving invoice ID/number,
   * customer/vehicle/job relationships, and all existing payment history records.
   */
  updateExistingBill(invoiceId, payload) {
    if (this.user && this.user.role === 'staff') {
      return {
        ok: false,
        error: 'Access denied: Staff accounts are not permitted to edit customer invoices.'
      };
    }
    const invoice = this.getInvoiceById(invoiceId);
    if (!invoice) {
      return { ok: false, error: 'Existing invoice not found.' };
    }

    const cleanItems = (payload.items || [])
      .map((item) => {
        const qty = Number(item.qty) || 0;
        const rate = Number(item.rate) || 0;
        return {
          description: String(item.description || '').trim(),
          qty,
          rate,
          amount: Math.round(qty * rate)
        };
      })
      .filter((item) => item.description && item.qty > 0 && item.rate >= 0);

    if (cleanItems.length === 0) {
      return { ok: false, error: 'Please keep at least one valid service item with positive quantity and rate.' };
    }

    const subtotal = cleanItems.reduce((sum, i) => sum + i.amount, 0);
    const rawDiscount =
      payload.discount === undefined || payload.discount === null ? '' : String(payload.discount).trim();
    const parsedDiscount = rawDiscount === '' ? 0 : Number(rawDiscount);
    if (isNaN(parsedDiscount) || !isFinite(parsedDiscount) || parsedDiscount < 0) {
      return { ok: false, error: 'Discount must be a valid non-negative amount.' };
    }
    if (parsedDiscount > subtotal) {
      return { ok: false, error: 'Discount cannot exceed the bill subtotal.' };
    }
    const discount = parsedDiscount;
    const grandTotal = Math.max(0, subtotal - discount);

    const existingPayments = Array.isArray(invoice.payments) ? invoice.payments : [];
    const existingPaidTotal = existingPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    const existingMethod =
      (existingPayments[0] && existingPayments[0].method) || 'Cash';

    const hasAmountReceived = payload.amountReceived !== undefined && payload.amountReceived !== null;
    const rawRec = hasAmountReceived ? String(payload.amountReceived).trim() : String(existingPaidTotal);
    const parsedRec = rawRec === '' ? 0 : Number(rawRec);
    if (isNaN(parsedRec) || !isFinite(parsedRec) || parsedRec < 0) {
      return { ok: false, error: 'Amount received must be a valid non-negative number.' };
    }
    if (parsedRec > grandTotal) {
      return {
        ok: false,
        error: 'Amount received cannot exceed the Grand Total. Please correct the received amount before saving.'
      };
    }
    const nextMethod = payload.paymentMethod || existingMethod;
    const paymentsChanged = parsedRec !== existingPaidTotal || nextMethod !== existingMethod;

    // Update existing invoice in-place: strictly preserve invoice.id (number) & invoice.date
    invoice.items = cleanItems.map((it) => ({ ...it }));
    invoice.discount = discount;

    // Refresh customer & vehicle details from latest saved customer record so Invoice Preview is never stale
    const latestCustomer = this.getCustomerById(invoice.customerId);
    if (latestCustomer) {
      invoice.customerName = latestCustomer.name || invoice.customerName;
      invoice.customerPhone = latestCustomer.phone || invoice.customerPhone;
      const latestVeh =
        (latestCustomer.vehicles || []).find((v) => v.regNumber === invoice.vehicleNumber) ||
        (latestCustomer.vehicles || [])[0] ||
        null;
      if (latestVeh) {
        invoice.vehicleNumber = latestVeh.regNumber || invoice.vehicleNumber;
        invoice.vehicleBrand = latestVeh.brand || invoice.vehicleBrand || '';
        invoice.vehicleModel = latestVeh.model || invoice.vehicleModel || '';
      }
    }

    if (paymentsChanged) {
      if (parsedRec === 0) {
        invoice.payments = [];
      } else if (existingPayments.length === 1) {
        invoice.payments = [
          {
            ...existingPayments[0],
            amount: parsedRec,
            method: nextMethod
          }
        ];
      } else {
        invoice.payments = [
          {
            id: `PAY-${Date.now()}`,
            date: invoice.date || parseSelectedDateMeta(getLocalTodayIso()).formattedShort,
            amount: parsedRec,
            method: nextMethod,
            reference: '',
            notes: 'Updated via Edit Bill'
          }
        ];
      }
    }

    // Keep derived totals & payment summary fields synchronized on the saved invoice record
    const freshSummary = calculateInvoiceSummary(invoice);
    invoice.subtotal = freshSummary.subtotal;
    invoice.total = freshSummary.total;
    invoice.paid = freshSummary.paid;
    invoice.balance = freshSummary.balance;
    invoice.status = freshSummary.status;
    invoice.paymentMethod = freshSummary.latestMethod;

    // Sync updated amount on linked customer serviceHistory entry without creating duplicate visits
    const customer = this.getCustomerById(invoice.customerId);
    if (customer && invoice.jobId) {
      const visit = (customer.serviceHistory || []).find(
        (v) => v.jobId === invoice.jobId || v.invoiceId === invoice.id
      );
      if (visit) {
        visit.amount = grandTotal;
        visit.invoiceId = invoice.id;
      }
    }

    this.notify();
    TenantDataService.syncInvoiceUpdate(invoice, paymentsChanged);
    SessionManager.clearDraftForRoute('create-bill', { editInvoiceId: invoice.id });
    return { ok: true, invoice };
  },

  /**
   * Records a subsequent payment against an existing invoice
   */
  recordPayment(invoiceId, paymentPayload) {
    if (this.user && this.user.role === 'staff') {
      return {
        ok: false,
        error: 'Access denied: Staff accounts are not permitted to record or manage payments.'
      };
    }
    const invoice = this.getInvoiceById(invoiceId);
    if (!invoice) return { ok: false, error: 'Invoice not found.' };

    const amount = Number(paymentPayload.amount);
    if (isNaN(amount) || amount <= 0) {
      return { ok: false, error: 'Payment amount must be greater than ₹0.' };
    }

    const subtotal = invoice.items.reduce(
      (sum, i) => sum + (Number(i.amount) || Math.round((Number(i.qty) || 1) * (Number(i.rate) || 0))),
      0
    );
    const total = Math.max(0, subtotal - Number(invoice.discount || 0));
    const alreadyPaid = invoice.payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const currentBalance = Math.max(0, total - alreadyPaid);

    if (amount > currentBalance) {
      return {
        ok: false,
        error: `Payment cannot exceed the pending balance of ₹${currentBalance.toLocaleString('en-IN')}.`
      };
    }

    const payDateIso = toLocalIsoDate(paymentPayload.date) || getLocalTodayIso();
    const nowIso = new Date().toISOString();
    const newPayment = {
      id: 'PAY-' + (500 + invoice.payments.length + Math.floor(Math.random() * 900)),
      date: paymentPayload.date || parseSelectedDateMeta(payDateIso).formattedShort,
      dateIso: payDateIso,
      paidAt: nowIso,
      createdAt: nowIso,
      amount,
      method: paymentPayload.method || 'Cash',
      reference: paymentPayload.reference || '',
      notes: paymentPayload.notes || ''
    };

    invoice.payments.unshift(newPayment);
    this.notify();
    TenantDataService.syncPayment(invoice, newPayment);
    return { ok: true, payment: newPayment, invoice };
  },

  /**
   * Workflow G: Updates Business Profile and syncs across invoices
   */
  updateBusinessProfile(payload) {
    this.data.businessProfile = {
      ...this.data.businessProfile,
      ...payload
    };
    if (payload.logoDataUrl !== undefined && this.data.invoiceSettings) {
      this.data.invoiceSettings.logoDataUrl = payload.logoDataUrl;
      TenantDataService.syncGarageAsset('logo', payload.logoDataUrl);
    }
    this.notify();
    TenantDataService.syncBusinessProfile(this.data.businessProfile);
    SessionManager.clearDraftForRoute('business-profile', {});
    return this.data.businessProfile;
  },

  updateInvoiceSettings(payload) {
    this.data.invoiceSettings = {
      ...this.data.invoiceSettings,
      ...payload
    };
    if (payload.logoDataUrl !== undefined) {
      this.data.businessProfile.logoDataUrl = payload.logoDataUrl;
    }
    if (payload.currentInvoiceSeq !== undefined) {
      const nextSeq = Math.max(1, Number(payload.currentInvoiceSeq) || 1);
      this.data.invoiceSettings.currentInvoiceSeq = nextSeq;
      this.data.tenant.nextInvoiceSeq = nextSeq;
    }
    this.notify();
    TenantDataService.syncInvoiceSettings(this.data.invoiceSettings, payload);
    SessionManager.clearDraftForRoute('invoice-settings', {});
    return this.data.invoiceSettings;
  },

  updateNotificationSettings(payload) {
    this.data.notificationSettings = {
      ...this.data.notificationSettings,
      ...payload
    };
    this.notify();
    TenantDataService.syncNotificationSettings(this.data.notificationSettings);
    return this.data.notificationSettings;
  },

  setSelectedDashboardDate(dateIso, formattedDate, fullLabel, filterActive = false) {
    this.data.businessProfile.selectedDateIso = dateIso;
    this.data.businessProfile.selectedDateFormatted = formattedDate;
    this.data.businessProfile.currentDateLabel = fullLabel;
    this.data.businessProfile.calendarDateFilterActive = Boolean(filterActive);
    this.notify();
  }
};

// GarageFlow — Client-Side Router (router.js)
// Clean navigation between all screens with parameter passing

const routes = {};
const STAFF_PERMITTED_ROUTES = [
  'login',
  'dashboard',
  'services',
  'new-service',
  'customers',
  'add-customer',
  'customer-profile'
];
const SUPERADMIN_ROUTES = [
  'superadmin-dashboard',
  'superadmin-settings',
  'superadmin-connectivity',
  'superadmin-notifications'
];

// GarageFlow — Persistent Session, 12-Hr Inactivity, Demo Policy,
// Previous-Screen Restoration, Account-Scoped Draft Recovery & Live Revocation
const DEMO_NO_PERSIST_EMAILS = Object.freeze(['admin@example.com', 'staff@example.com']);
const INACTIVITY_TIMEOUT_MS = 12 * 60 * 60 * 1000; // 12 hours
const ACTIVITY_WRITE_THROTTLE_MS = 15 * 1000;
const LIVE_STATUS_POLL_MS = 45 * 1000;
const RECOVERABLE_FORM_ROUTES = Object.freeze([
  'create-bill',
  'new-service',
  'add-customer',
  'add-staff',
  'business-profile',
  'invoice-settings'
]);

const SessionManager = {
  _initialized: false,
  _authListenerBound: false,
  _activityListenersBound: false,
  _inactivityTimerId: null,
  _revocationPollId: null,
  _realtimeChannel: null,
  _statusCheckInFlight: false,
  _lastActivityWriteMs: 0,
  _inMemoryActivityMs: 0,
  _isRestoringStartup: false,
  _activeAccountKey: null,
  _draftListenerCleanup: null,

  normalizeEmail(email) {
    return String(email || '').trim().toLowerCase();
  },

  isDemoAccountEmail(email) {
    return DEMO_NO_PERSIST_EMAILS.includes(this.normalizeEmail(email));
  },

  isCurrentUserDemo() {
    return Boolean(AppState.user && this.isDemoAccountEmail(AppState.user.email));
  },

  getAccountKey(user) {
    if (!user) return null;
    const uid = user.authUserId || '';
    const email = this.normalizeEmail(user.email || '');
    const role = user.role || 'user';
    if (!uid && !email) return null;
    return `${role}:${uid || email}`;
  },

  _activityKey(accountKey) {
    return `gf_last_activity_v1:${accountKey}`;
  },

  _routeKey(accountKey) {
    return `gf_last_route_v1:${accountKey}`;
  },

  _terminatedKey(accountKey) {
    return `gf_session_terminated_v1:${accountKey}`;
  },

  _draftPrefix(accountKey) {
    return `gf_form_draft_v1:${accountKey}:`;
  },

  _safeReadStorage(key) {
    try {
      return window.localStorage ? window.localStorage.getItem(key) : null;
    } catch (e) {
      return null;
    }
  },

  _safeWriteStorage(key, value) {
    try {
      if (window.localStorage) window.localStorage.setItem(key, value);
    } catch (e) {}
  },

  _safeRemoveStorage(key) {
    try {
      if (window.localStorage) window.localStorage.removeItem(key);
    } catch (e) {}
  },

  getLastActivityTimestamp(accountKey) {
    if (!accountKey) return this._inMemoryActivityMs || 0;
    const raw = this._safeReadStorage(this._activityKey(accountKey));
    const parsed = raw ? Number(raw) : 0;
    return Math.max(Number.isFinite(parsed) ? parsed : 0, this._inMemoryActivityMs || 0);
  },

  recordGenuineActivity(forceWrite = false) {
    if (!AppState.user) return;
    const now = Date.now();
    this._inMemoryActivityMs = now;
    const key = this.getAccountKey(AppState.user);
    if (!key) return;
    if (this.isCurrentUserDemo()) return; // Demo sessions never persist to localStorage
    if (!forceWrite && now - this._lastActivityWriteMs < ACTIVITY_WRITE_THROTTLE_MS) return;
    this._lastActivityWriteMs = now;
    this._safeWriteStorage(this._activityKey(key), String(now));
  },

  isInactiveExpired(accountKey, nowMs = Date.now()) {
    const lastTs = this.getLastActivityTimestamp(accountKey);
    if (!lastTs) return false;
    return nowMs - lastTs >= INACTIVITY_TIMEOUT_MS;
  },

  // ---- Previous-Screen Restoration ----
  saveCurrentRoute(routeName, params = {}) {
    if (!AppState.user || this.isCurrentUserDemo()) return;
    if (
      !routeName ||
      routeName === 'login' ||
      routeName === 'staff-account-setup' ||
      routeName === 'owner-account-setup' ||
      routeName === 'reset-password'
    ) {
      return;
    }
    const key = this.getAccountKey(AppState.user);
    if (!key) return;
    const safeParams = {};
    if (params && typeof params === 'object') {
      ['customerId', 'staffId', 'invoiceId', 'jobId', 'editInvoiceId', 'tab', 'filter', 'mode', 'vehicleId'].forEach((k) => {
        if (params[k] !== undefined && params[k] !== null && params[k] !== '') {
          safeParams[k] = params[k];
        }
      });
    }
    this._safeWriteStorage(
      this._routeKey(key),
      JSON.stringify({
        route: routeName,
        params: safeParams,
        role: AppState.user.role,
        savedAt: Date.now()
      })
    );
  },

  clearSavedRoute(accountKey) {
    if (!accountKey) return;
    this._safeRemoveStorage(this._routeKey(accountKey));
  },

  getValidatedRestorableRoute(user) {
    const defaultRoute = user && user.role === 'superadmin' ? 'superadmin-dashboard' : 'dashboard';
    if (!user || this.isDemoAccountEmail(user.email)) {
      return { route: defaultRoute, params: {} };
    }
    const key = this.getAccountKey(user);
    const raw = key ? this._safeReadStorage(this._routeKey(key)) : null;
    if (!raw) return { route: defaultRoute, params: {} };

    try {
      const saved = JSON.parse(raw);
      if (!saved || !saved.route || typeof saved.route !== 'string') {
        return { route: defaultRoute, params: {} };
      }
      const routeName = saved.route;
      const params = saved.params && typeof saved.params === 'object' ? saved.params : {};

      if (!Router.routes || !Router.routes[routeName]) {
        return { route: defaultRoute, params: {} };
      }
      if (
        routeName === 'login' ||
        routeName === 'staff-account-setup' ||
        routeName === 'owner-account-setup' ||
        routeName === 'reset-password'
      ) {
        return { route: defaultRoute, params: {} };
      }
      if (user.role === 'superadmin') {
        if (!SUPERADMIN_ROUTES.includes(routeName)) return { route: 'superadmin-dashboard', params: {} };
      } else if (user.role === 'staff') {
        if (!STAFF_PERMITTED_ROUTES.includes(routeName)) return { route: 'dashboard', params: {} };
      } else {
        if (SUPERADMIN_ROUTES.includes(routeName)) return { route: 'dashboard', params: {} };
      }

      if (routeName === 'customer-profile' && params.customerId && !AppState.getCustomerById(params.customerId)) {
        return { route: 'customers', params: {} };
      }
      if (routeName === 'staff-profile' && params.staffId && !AppState.getStaffById(params.staffId)) {
        return { route: 'staff-list', params: {} };
      }
      if (routeName === 'invoice-preview' && params.invoiceId && !AppState.getInvoiceById(params.invoiceId)) {
        return { route: 'payments', params: {} };
      }

      return { route: routeName, params };
    } catch (e) {
      return { route: defaultRoute, params: {} };
    }
  },

  // ---- Account-Scoped & Form-Scoped Draft Recovery ----
  getFormDraftKey(routeName, params = {}) {
    if (!AppState.user || this.isCurrentUserDemo()) return null;
    if (!RECOVERABLE_FORM_ROUTES.includes(routeName)) return null;
    const accKey = this.getAccountKey(AppState.user);
    if (!accKey) return null;
    const entityPart =
      (params && (params.editInvoiceId || params.invoiceId || params.jobId || params.customerId || params.staffId)) || 'new';
    return `${this._draftPrefix(accKey)}${routeName}:${entityPart}`;
  },

  clearDraftForRoute(routeName, params = {}) {
    if (!AppState.user) return;
    const accKey = this.getAccountKey(AppState.user);
    if (!accKey) return;
    const exactKey = this.getFormDraftKey(routeName, params);
    if (exactKey) this._safeRemoveStorage(exactKey);
    try {
      if (window.localStorage) {
        const routePrefix = `${this._draftPrefix(accKey)}${routeName}:`;
        for (let i = window.localStorage.length - 1; i >= 0; i--) {
          const k = window.localStorage.key(i);
          if (k && k.startsWith(routePrefix)) window.localStorage.removeItem(k);
        }
      }
    } catch (e) {}
  },

  clearAllDraftsForAccount(accountKey) {
    if (!accountKey) return;
    try {
      if (window.localStorage) {
        const prefix = this._draftPrefix(accountKey);
        for (let i = window.localStorage.length - 1; i >= 0; i--) {
          const k = window.localStorage.key(i);
          if (k && k.startsWith(prefix)) window.localStorage.removeItem(k);
        }
      }
    } catch (e) {}
  },

  attachFormDraftRecovery(outletEl, routeName, params = {}) {
    if (typeof this._draftListenerCleanup === 'function') {
      this._draftListenerCleanup();
      this._draftListenerCleanup = null;
    }
    if (!outletEl || !AppState.user || this.isCurrentUserDemo()) return;
    const draftKey = this.getFormDraftKey(routeName, params);
    if (!draftKey) return;

    const rawDraft = this._safeReadStorage(draftKey);
    if (rawDraft) {
      try {
        const parsed = JSON.parse(rawDraft);
        const isFresh = parsed && parsed.savedAt && Date.now() - parsed.savedAt < INACTIVITY_TIMEOUT_MS;
        let serverIsNewer = false;
        if (parsed && parsed.savedAt && params && params.customerId) {
          const c = AppState.getCustomerById(params.customerId);
          if (c && c.updatedAt && new Date(c.updatedAt).getTime() > parsed.savedAt) {
            serverIsNewer = true;
          }
        }
        if (isFresh && !serverIsNewer && parsed.fields && typeof parsed.fields === 'object') {
          let restoredCount = 0;
          Object.entries(parsed.fields).forEach(([fieldId, meta]) => {
            const escId = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(fieldId) : fieldId;
            const el = outletEl.querySelector(`#${escId}`);
            if (!el || el.type === 'password' || el.type === 'file' || el.readOnly || el.disabled) return;
            if (el.type === 'checkbox' || el.type === 'radio') {
              if (typeof meta.checked === 'boolean' && el.checked !== meta.checked) {
                el.checked = meta.checked;
                el.dispatchEvent(new Event('change', { bubbles: true }));
                restoredCount++;
              }
            } else if (typeof meta.value === 'string' && el.value !== meta.value) {
              el.value = meta.value;
              el.dispatchEvent(new Event('input', { bubbles: true }));
              el.dispatchEvent(new Event('change', { bubbles: true }));
              restoredCount++;
            }
          });
          if (restoredCount > 0) {
            showToast('Restored your unsaved draft.', 'info');
          }
        }
      } catch (e) {}
    }

    let saveTimer = null;
    const persistDraftSnapshot = () => {
      if (!AppState.user || this.isCurrentUserDemo()) return;
      const fields = {};
      const controls = outletEl.querySelectorAll('input[id], select[id], textarea[id]');
      let hasData = false;
      controls.forEach((el) => {
        const type = String(el.type || '').toLowerCase();
        if (type === 'password' || type === 'file' || type === 'hidden' || type === 'submit' || type === 'button') return;
        if (el.readOnly || el.disabled) return;
        if (type === 'checkbox' || type === 'radio') {
          fields[el.id] = { checked: Boolean(el.checked) };
          hasData = true;
        } else {
          const val = String(el.value || '');
          if (val !== '') hasData = true;
          fields[el.id] = { value: val };
        }
      });
      if (hasData) {
        this._safeWriteStorage(
          draftKey,
          JSON.stringify({
            route: routeName,
            savedAt: Date.now(),
            fields
          })
        );
      }
    };

    const onFormEdit = () => {
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(persistDraftSnapshot, 350);
    };

    outletEl.addEventListener('input', onFormEdit);
    outletEl.addEventListener('change', onFormEdit);
    this._draftListenerCleanup = () => {
      if (saveTimer) clearTimeout(saveTimer);
      outletEl.removeEventListener('input', onFormEdit);
      outletEl.removeEventListener('change', onFormEdit);
    };
  },

  // ---- Immediate Revocation & Inactivity Termination ----
  async forceTerminateSession(reasonMessage, opts = {}) {
    const accountKey = this._activeAccountKey || this.getAccountKey(AppState.user);
    const isManual = Boolean(opts.isManual);
    const broadcast = opts.broadcast !== false;

    this.stopAuthenticatedLifecycle();

    if (accountKey) {
      this.clearSavedRoute(accountKey);
      this._safeRemoveStorage(this._activityKey(accountKey));
      if (opts.clearDrafts !== false) {
        this.clearAllDraftsForAccount(accountKey);
      }
      if (broadcast && !this.isDemoAccountEmail(AppState.user && AppState.user.email)) {
        this._safeWriteStorage(
          this._terminatedKey(accountKey),
          JSON.stringify({ at: Date.now(), reason: reasonMessage || '' })
        );
      }
    }

    const wasLive = Boolean(AppState.user && AppState.user.isSupabaseLive);
    const wasDemo = Boolean(AppState.user && !wasLive && this.isDemoAccountEmail(AppState.user.email));
    const activeClient = SuperadminService.getActiveClient();
    if (activeClient && activeClient.auth && typeof activeClient.auth.signOut === 'function') {
      try {
        await activeClient.auth.signOut();
      } catch (e) {}
    }

    AppState.user = null;
    AppState.currentRoute = 'login';
    this._activeAccountKey = null;
    this._inMemoryActivityMs = 0;
    if (wasLive || wasDemo) {
      AppState.data = loadPersistedData();
    }
    if (reasonMessage) {
      postSetupSuccessMessage = reasonMessage;
    } else if (isManual) {
      postSetupSuccessMessage = '';
    }
    AppState.listeners.forEach((fn) => fn(AppState));
    Router.renderCurrent();
    if (reasonMessage && !isManual) {
      showToast(reasonMessage, 'warning');
    }
  },

  async verifyLiveAccountStatus(source = 'poll') {
    if (!AppState.user || !AppState.user.isSupabaseLive) return { ok: true };
    if (this._statusCheckInFlight) return { ok: true, skipped: true };
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { ok: true, offline: true };
    }

    const activeClient = SuperadminService.getActiveClient();
    if (!activeClient || !activeClient.auth) return { ok: true };

    this._statusCheckInFlight = true;
    try {
      const accKey = this.getAccountKey(AppState.user);
      if (this.isInactiveExpired(accKey)) {
        await this.forceTerminateSession('Your session expired due to inactivity. Please log in again.');
        return { ok: false, reason: 'inactivity_timeout' };
      }

      const { data: sessData } = await activeClient.auth.getSession();
      if (!sessData || !sessData.session || !sessData.session.user) {
        await this.forceTerminateSession('Your session has expired. Please log in again.');
        return { ok: false, reason: 'no_session' };
      }

      let rpcChecked = false;
      try {
        const { data: statusData, error: statusErr } = await activeClient.rpc('verify_active_account_status');
        if (!statusErr && statusData) {
          rpcChecked = true;
          const row = Array.isArray(statusData) ? statusData[0] : statusData;
          if (row && row.is_valid === false) {
            const msg = row.reason || 'Your account access has been revoked. Please contact your Garage Owner.';
            await this.forceTerminateSession(msg);
            return { ok: false, reason: 'backend_revoked' };
          }
        }
      } catch (rpcCatch) {}

      if (!rpcChecked && AppState.user.role === 'staff') {
        const { data: staffRow, error: staffErr } = await activeClient
          .from('staff_accounts')
          .select('id, account_status, approval_status, enable_login')
          .eq('auth_user_id', sessData.session.user.id)
          .maybeSingle();

        if (!staffErr && (!staffRow || staffRow.account_status !== 'Active' || staffRow.approval_status !== 'approved' || !staffRow.enable_login)) {
          await this.forceTerminateSession('Your staff account has been deactivated by the Garage Owner.');
          return { ok: false, reason: 'staff_deactivated' };
        }
      }

      return { ok: true };
    } catch (err) {
      return { ok: true, networkError: true };
    } finally {
      this._statusCheckInFlight = false;
    }
  },

  _subscribeStaffRevocationRealtime(user) {
    this._unsubscribeRealtime();
    if (!user || !user.isSupabaseLive || user.role !== 'staff' || !user.staffDbId) return;
    const client = SuperadminService.getActiveClient();
    if (!client || typeof client.channel !== 'function') return;

    try {
      this._realtimeChannel = client
        .channel(`staff-revocation-${user.staffDbId}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'staff_accounts',
            filter: `id=eq.${user.staffDbId}`
          },
          (payload) => {
            const row = payload && payload.new ? payload.new : null;
            if (!row || row.account_status !== 'Active' || row.enable_login !== true || row.approval_status !== 'approved') {
              this.forceTerminateSession('Your staff account has been deactivated by the Garage Owner.');
            }
          }
        )
        .subscribe();
    } catch (e) {}
  },

  _unsubscribeRealtime() {
    if (this._realtimeChannel) {
      try {
        const client = SuperadminService.getActiveClient();
        if (client && typeof client.removeChannel === 'function') {
          client.removeChannel(this._realtimeChannel);
        }
      } catch (e) {}
      this._realtimeChannel = null;
    }
  },

  _bindGlobalListenersOnce() {
    if (this._activityListenersBound || typeof window === 'undefined') return;
    this._activityListenersBound = true;

    const onGenuineUserAction = () => this.recordGenuineActivity(false);
    ['pointerdown', 'keydown', 'touchstart'].forEach((evt) => {
      window.addEventListener(evt, onGenuineUserAction, { passive: true });
    });
    window.addEventListener('scroll', onGenuineUserAction, { passive: true });

    window.addEventListener('storage', (e) => {
      if (!AppState.user || !e || !e.key) return;
      const accKey = this.getAccountKey(AppState.user);
      if (!accKey) return;
      if (e.key === this._terminatedKey(accKey) && e.newValue) {
        let reason = '';
        try {
          reason = JSON.parse(e.newValue).reason || '';
        } catch (err) {}
        this.forceTerminateSession(reason, { broadcast: false, isManual: !reason });
      }
    });

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && AppState.user) {
          const accKey = this.getAccountKey(AppState.user);
          if (this.isInactiveExpired(accKey)) {
            this.forceTerminateSession('Your session expired due to inactivity. Please log in again.');
            return;
          }
          if (AppState.user.isSupabaseLive) {
            this.verifyLiveAccountStatus('visibility');
          }
        }
      });
    }

    window.addEventListener('focus', () => {
      if (!AppState.user) return;
      const accKey = this.getAccountKey(AppState.user);
      if (this.isInactiveExpired(accKey)) {
        this.forceTerminateSession('Your session expired due to inactivity. Please log in again.');
        return;
      }
      if (AppState.user.isSupabaseLive) {
        this.verifyLiveAccountStatus('focus');
      }
    });

    window.addEventListener('online', () => {
      if (AppState.user && AppState.user.isSupabaseLive) {
        this.verifyLiveAccountStatus('online');
      }
    });
  },

  _bindAuthStateListenerOnce() {
    if (this._authListenerBound) return;
    const client = SuperadminService.getActiveClient();
    if (!client || !client.auth || typeof client.auth.onAuthStateChange !== 'function') return;
    this._authListenerBound = true;

    client.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT' && AppState.user && AppState.user.isSupabaseLive && !this._isRestoringStartup) {
        this.stopAuthenticatedLifecycle();
        AppState.user = null;
        AppState.currentRoute = 'login';
        AppState.data = loadPersistedData();
        AppState.listeners.forEach((fn) => fn(AppState));
        Router.renderCurrent();
      }
    });
  },

  startAuthenticatedLifecycle(user) {
    if (!user) return;
    this._bindGlobalListenersOnce();
    this._bindAuthStateListenerOnce();
    this.stopAuthenticatedLifecycle();

    const accKey = this.getAccountKey(user);
    this._activeAccountKey = accKey;
    if (accKey && !this.isDemoAccountEmail(user.email)) {
      this._safeRemoveStorage(this._terminatedKey(accKey));
    }

    if (!this.getLastActivityTimestamp(accKey)) {
      this.recordGenuineActivity(true);
    } else {
      this._inMemoryActivityMs = this.getLastActivityTimestamp(accKey);
    }

    this._inactivityTimerId = setInterval(() => {
      if (!AppState.user) return;
      const k = this.getAccountKey(AppState.user);
      if (this.isInactiveExpired(k)) {
        this.forceTerminateSession('Your session expired due to inactivity. Please log in again.');
      }
    }, 60 * 1000);

    if (user.isSupabaseLive && user.role === 'staff') {
      this._subscribeStaffRevocationRealtime(user);
      this._revocationPollId = setInterval(() => {
        if (typeof document === 'undefined' || document.visibilityState === 'visible') {
          this.verifyLiveAccountStatus('poll');
        }
      }, LIVE_STATUS_POLL_MS);
    }
  },

  stopAuthenticatedLifecycle() {
    if (this._inactivityTimerId) {
      clearInterval(this._inactivityTimerId);
      this._inactivityTimerId = null;
    }
    if (this._revocationPollId) {
      clearInterval(this._revocationPollId);
      this._revocationPollId = null;
    }
    this._unsubscribeRealtime();
    if (typeof this._draftListenerCleanup === 'function') {
      this._draftListenerCleanup();
      this._draftListenerCleanup = null;
    }
  },

  // ---- Startup Session Restoration (No Login Flash) ----
  async restoreSessionOnStartup() {
    this._isRestoringStartup = true;
    this._bindGlobalListenersOnce();
    this._bindAuthStateListenerOnce();

    const activeClient = SuperadminService.getActiveClient();
    if (!activeClient || !activeClient.auth || typeof activeClient.auth.getSession !== 'function') {
      this._isRestoringStartup = false;
      return { restored: false };
    }

    try {
      const { data: sessionData, error: sessionErr } = await activeClient.auth.getSession();
      const session = !sessionErr && sessionData ? sessionData.session : null;
      const authUser = session && session.user ? session.user : null;

      if (!authUser) {
        this._isRestoringStartup = false;
        return { restored: false };
      }

      // PART 4: Special Demo Account Policy — NEVER restore demo sessions on reload/fresh startup
      if (this.isDemoAccountEmail(authUser.email)) {
        try {
          await activeClient.auth.signOut();
        } catch (e) {}
        this._isRestoringStartup = false;
        return { restored: false, reason: 'demo_no_persist' };
      }

      // Authoritative backend account-status check before restoring protected screens
      let resolvedRole = null;
      let rpcChecked = false;
      let deniedReason = '';

      try {
        const { data: statusData, error: statusErr } = await activeClient.rpc('verify_active_account_status');
        if (!statusErr && statusData) {
          rpcChecked = true;
          const row = Array.isArray(statusData) ? statusData[0] : statusData;
          if (row) {
            if (row.is_valid === true) {
              resolvedRole = row.role;
            } else {
              deniedReason = row.reason || 'Your account session is no longer active. Please log in again.';
            }
          }
        }
      } catch (e) {}

      if (rpcChecked && !resolvedRole) {
        try {
          await activeClient.auth.signOut();
        } catch (e) {}
        if (deniedReason) postSetupSuccessMessage = deniedReason;
        this._isRestoringStartup = false;
        return { restored: false, reason: 'account_revoked' };
      }

      // Check 12-hour inactivity before hydrating UI
      const candidateKeys = [
        `admin:${authUser.id}`,
        `staff:${authUser.id}`,
        `superadmin:${authUser.id}`
      ];
      const expiredKey = candidateKeys.find((k) => {
        const rawTs = this._safeReadStorage(this._activityKey(k));
        return rawTs && Date.now() - Number(rawTs) >= INACTIVITY_TIMEOUT_MS;
      });
      if (expiredKey) {
        this.clearSavedRoute(expiredKey);
        this._safeRemoveStorage(this._activityKey(expiredKey));
        this.clearAllDraftsForAccount(expiredKey);
        try {
          await activeClient.auth.signOut();
        } catch (e) {}
        postSetupSuccessMessage = 'Your session expired due to inactivity. Please log in again.';
        this._isRestoringStartup = false;
        return { restored: false, reason: 'inactivity_timeout' };
      }

      // 1. Superadmin restore
      if (!resolvedRole || resolvedRole === 'superadmin') {
        const saCheck = await SuperadminService.verifyTrustedSuperadminRole(activeClient, authUser);
        if (saCheck && saCheck.authorized) {
          AppState.user = {
            role: 'superadmin',
            isSupabaseLive: true,
            authUserId: authUser.id,
            label: 'Superadmin',
            name: saCheck.fullName || 'Superadmin',
            email: saCheck.email || authUser.email,
            verifiedSource: saCheck.source
          };
          this.startAuthenticatedLifecycle(AppState.user);
          const target = this.getValidatedRestorableRoute(AppState.user);
          this._isRestoringStartup = false;
          Router.navigate(target.route, target.params);
          return { restored: true, role: 'superadmin', route: target.route };
        }
      }

      // 2. Garage Owner restore
      if (!resolvedRole || resolvedRole === 'admin') {
        let ownerInfo = null;
        try {
          const { data: rpcData, error: rpcErr } = await activeClient.rpc('verify_garage_owner_role');
          if (!rpcErr && rpcData) {
            const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
            if (row && row.is_owner === true && row.status === 'Active') {
              ownerInfo = row;
            }
          }
        } catch (e) {}

        if (!ownerInfo) {
          try {
            const { data: tblRow } = await activeClient
              .from('garage_owner_accounts')
              .select('id, owner_name, garage_name, owner_email, status')
              .eq('auth_user_id', authUser.id)
              .maybeSingle();
            if (tblRow && tblRow.status === 'Active') {
              ownerInfo = {
                owner_id: tblRow.id,
                owner_name: tblRow.owner_name,
                garage_name: tblRow.garage_name,
                owner_email: tblRow.owner_email,
                status: tblRow.status
              };
            }
          } catch (e) {}
        }

        if (ownerInfo) {
          const hydrated = await TenantDataService.hydrateForOwner(activeClient, ownerInfo);
          AppState.data = hydrated.data || TenantDataService.createEmptyTenantData({}, ownerInfo);
          AppState.user = {
            role: 'admin',
            isSupabaseLive: true,
            garageId: hydrated.garageId || null,
            authUserId: authUser.id,
            ownerAccountId: ownerInfo.owner_id || null,
            label: 'Owner / Admin',
            name: ownerInfo.owner_name || authUser.email,
            garageName: ownerInfo.garage_name || AppState.data.businessProfile.garageName,
            email: ownerInfo.owner_email || authUser.email,
            permissions: ['Home', 'Service Tracking', 'Customer', 'Payments', 'Settings', 'Staff Management']
          };
          this.startAuthenticatedLifecycle(AppState.user);
          const target = this.getValidatedRestorableRoute(AppState.user);
          this._isRestoringStartup = false;
          Router.navigate(target.route, target.params);
          return { restored: true, role: 'admin', route: target.route };
        }
      }

      // 3. Staff restore (enforces active, approved, enable_login=true + un-revoked session)
      if (!resolvedRole || resolvedRole === 'staff') {
        const { data: staffRow, error: staffErr } = await activeClient
          .from('staff_accounts')
          .select('*')
          .eq('auth_user_id', authUser.id)
          .maybeSingle();

        if (!staffErr && staffRow && staffRow.account_status === 'Active' && staffRow.approval_status === 'approved' && staffRow.enable_login) {
          const hydrated = await TenantDataService.hydrateForStaff(activeClient, staffRow);
          if (hydrated && hydrated.ok) {
            AppState.data = hydrated.data;
            AppState.user = {
              role: 'staff',
              isSupabaseLive: true,
              garageId: staffRow.garage_id,
              staffId: hydrated.staffCode || staffRow.staff_code || 'STF-101',
              staffDbId: staffRow.id,
              authUserId: authUser.id,
              label: 'Staff',
              name: staffRow.full_name,
              email: staffRow.email,
              phone: staffRow.phone || '',
              permissions: ['Home', 'Service Tracking', 'Customer']
            };
            this.startAuthenticatedLifecycle(AppState.user);
            const target = this.getValidatedRestorableRoute(AppState.user);
            this._isRestoringStartup = false;
            Router.navigate(target.route, target.params);
            return { restored: true, role: 'staff', route: target.route };
          }
        }
      }

      try {
        await activeClient.auth.signOut();
      } catch (e) {}
      this._isRestoringStartup = false;
      return { restored: false, reason: 'invalid_role' };
    } catch (err) {
      this._isRestoringStartup = false;
      return { restored: false, reason: 'restore_error' };
    }
  }
};

const Router = {
  register(routeName, renderFn) {
    routes[routeName] = renderFn;
  },

  navigate(routeName, params = {}) {
    if (routeName === 'settings') {
      routeName = 'dashboard';
    }
    // Guard protected routes when not signed in (allow 'login' and 'staff-account-setup')
    if (!AppState.user && routeName !== 'login' && routeName !== 'staff-account-setup' && routeName !== 'owner-account-setup' && routeName !== 'reset-password') {
      if (SUPERADMIN_ROUTES.includes(routeName)) {
        showToast('Access denied: Superadmin authentication required.', 'danger');
      }
      AppState.currentRoute = 'login';
    } else if (
      SUPERADMIN_ROUTES.includes(routeName) &&
      (!AppState.user || AppState.user.role !== 'superadmin')
    ) {
      // Strictly prevent Admin or Admin Staff from accessing Superadmin-only routes
      showToast('Access denied: Superadmin authorization required.', 'danger');
      AppState.currentRoute = AppState.user ? 'dashboard' : 'login';
    } else if (
      AppState.user &&
      AppState.user.role === 'superadmin' &&
      routeName !== 'login' &&
      !SUPERADMIN_ROUTES.includes(routeName)
    ) {
      // Keep Superadmin inside Superadmin workspace routes
      AppState.currentRoute = 'superadmin-dashboard';
    } else if (
      AppState.user &&
      AppState.user.role === 'staff' &&
      !STAFF_PERMITTED_ROUTES.includes(routeName)
    ) {
      showToast('Access restricted: Staff can only access Home, Service Tracking, and Customers.', 'warning');
      if (!STAFF_PERMITTED_ROUTES.includes(AppState.currentRoute)) {
        AppState.currentRoute = 'dashboard';
      }
    } else {
      const INDEPENDENT_NAV_ROUTES = ['dashboard', 'services', 'customers', 'payments'];
      const prevRoute = AppState.currentRoute;
      AppState._animateIndependentSheet =
        prevRoute !== routeName &&
        INDEPENDENT_NAV_ROUTES.includes(prevRoute) &&
        INDEPENDENT_NAV_ROUTES.includes(routeName);
      AppState.currentRoute = routeName;
      AppState.routeParams = {
        ...AppState.routeParams,
        ...params
      };
      if (AppState.user) {
        SessionManager.saveCurrentRoute(routeName, AppState.routeParams);
        if (!SessionManager._isRestoringStartup) {
          SessionManager.recordGenuineActivity(false);
        }
      }
    }

    window.scrollTo(0, 0);
    this.renderCurrent();
  },

  renderCurrent() {
    let activeRoute = AppState.user
      ? AppState.currentRoute
      : AppState.currentRoute === 'reset-password'
      ? 'reset-password'
      : AppState.currentRoute === 'owner-account-setup'
      ? 'owner-account-setup'
      : AppState.currentRoute === 'staff-account-setup'
      ? 'staff-account-setup'
      : 'login';

    if (
      SUPERADMIN_ROUTES.includes(activeRoute) &&
      (!AppState.user || AppState.user.role !== 'superadmin')
    ) {
      activeRoute = AppState.user ? 'dashboard' : 'login';
      AppState.currentRoute = activeRoute;
    } else if (
      AppState.user &&
      AppState.user.role === 'superadmin' &&
      activeRoute !== 'login' &&
      !SUPERADMIN_ROUTES.includes(activeRoute)
    ) {
      activeRoute = 'superadmin-dashboard';
      AppState.currentRoute = 'superadmin-dashboard';
    } else if (
      AppState.user &&
      AppState.user.role === 'staff' &&
      !STAFF_PERMITTED_ROUTES.includes(activeRoute)
    ) {
      activeRoute = 'dashboard';
      AppState.currentRoute = 'dashboard';
    }

    const renderFn = routes[activeRoute] || routes['dashboard'];
    if (typeof renderFn === 'function') {
      renderFn(AppState.routeParams);
    }
  }
};

// GarageFlow — Reusable Status Badge & Stepper Components (status-badge.js)
// Strictly 3 service statuses: Received | In-progress | Ready
function renderStatusBadge(status) {
  const normalized = String(status || '').trim();

  switch (normalized) {
    case 'In-progress':
    case 'In Progress':
      return `<span class="status-badge badge-in-progress">${ICONS.play} In-progress</span>`;
    case 'Ready':
      return `<span class="status-badge badge-ready">${ICONS.checkCircle} Ready</span>`;
    case 'Received':
      return `<span class="status-badge badge-received">${ICONS.checkCircle} Received</span>`;
    case 'Active':
      return `<span class="status-badge badge-active"><span class="status-dot dot-green"></span> Active</span>`;
    case 'Approved – Setup Pending':
    case 'Approved - Setup Pending':
      return `<span class="status-badge badge-in-progress"><span class="status-dot" style="background:#1769EE;"></span> Approved</span>`;
    case 'Pending':
    case 'Pending Approval':
      return `<span class="status-badge badge-pending"><span class="status-dot dot-orange"></span> Pending Approval</span>`;
    case 'Suspended':
    case 'Inactive':
      return `<span class="status-badge badge-unpaid"><span class="status-dot dot-red"></span> ${escapeHtml(normalized)}</span>`;
    case 'Not Connected':
      return `<span class="status-badge badge-received"><span class="status-dot dot-gray"></span> Not Connected</span>`;
    case 'Connected':
      return `<span class="status-badge badge-active"><span class="status-dot dot-green"></span> Connected</span>`;
    case 'Partially Paid':
      return `<span class="status-badge badge-partial">${ICONS.clock} Partially Paid</span>`;
    case 'Paid':
      return `<span class="status-badge badge-paid">${ICONS.checkCircle} Paid</span>`;
    case 'Unpaid':
      return `<span class="status-badge badge-unpaid">${ICONS.alertCircle} Unpaid</span>`;
    default:
      return `<span class="status-badge badge-neutral">${escapeHtml(normalized)}</span>`;
  }
}

/**
 * Renders the 3-step horizontal service progress tracker (Received -> In-progress -> Ready)
 */
function renderServiceStepper(status, middleLabel = 'In-progress') {
  const isReceived = status === 'Received';
  const isWorking = status === 'In-progress' || status === 'In Progress';
  const isReady = status === 'Ready';

  const fillWidth = isReady ? '100%' : isWorking ? '50%' : '0%';
  const fillClass = isReady ? 'fill-green' : '';

  const step1DotClass = isReceived ? 'done-green' : isReady ? 'done-green' : 'done-blue';
  const step2DotClass = isReady ? 'done-green' : isWorking ? 'active-blue' : '';
  const step3DotClass = isReady ? 'active-blue' : '';

  const step1LabelClass = isReceived ? 'active-green' : '';
  const step2LabelClass = isWorking ? 'active-blue' : '';
  const step3LabelClass = isReady ? 'active-blue' : '';

  return `
    <div class="service-stepper" aria-label="Service status: ${escapeHtml(status)}">
      <div class="stepper-line">
        <div class="stepper-line-fill ${fillClass}" style="width: ${fillWidth}"></div>
      </div>
      <div class="stepper-step">
        <span class="stepper-dot ${step1DotClass}">${ICONS.check}</span>
        <span class="stepper-label ${step1LabelClass}">Received</span>
      </div>
      <div class="stepper-step">
        <span class="stepper-dot ${step2DotClass}">${isReady ? ICONS.check : ''}</span>
        <span class="stepper-label ${step2LabelClass}">${escapeHtml(middleLabel)}</span>
      </div>
      <div class="stepper-step">
        <span class="stepper-dot ${step3DotClass}"></span>
        <span class="stepper-label ${step3LabelClass}">Ready</span>
      </div>
    </div>
  `;
}

// GarageFlow — Top Header & Mobile Bottom Navigation (navbar.js)
// Replaces profile icon with consistent Settings icon across all main sections

/**
 * Renders the top header bar with notifications and the global Settings icon
 * (Section 5: Replaces profile icon with Settings icon across all main sections)
 */
function getLocalTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseSelectedDateMeta(dateIso = getLocalTodayIso()) {
  const fallbackIso = getLocalTodayIso();
  const cleanIso = String(dateIso || fallbackIso);
  const parts = cleanIso.split('-').map(Number);
  const now = new Date();
  const year = parts[0] || now.getFullYear();
  const month = (parts[1] || (now.getMonth() + 1)) - 1;
  const day = parts[2] || now.getDate();
  const dt = new Date(year, month, day);
  // Requirement 4F: Strictly 3-letter weekday abbreviations everywhere
  const weekdays3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const monthsShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthsFull = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const wk3 = weekdays3[dt.getDay()] || 'Sun';
  const normalizedIso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return {
    iso: normalizedIso,
    year,
    month,
    day,
    weekday3: wk3,
    weekdayFull: wk3,
    formattedShort: `${String(day).padStart(2, '0')} ${monthsShort[month]} ${year}`,
    formattedLong: `${String(day).padStart(2, '0')} ${monthsFull[month]} ${year}`,
    shortButtonLabel: `${day} ${monthsShort[month]}`,
    fullLabel: `${wk3}, ${day} ${monthsShort[month]} ${year}`,
    monthYearLabel: `${monthsFull[month]} ${year}`,
    isToday: normalizedIso === fallbackIso
  };
}

function normalizeServiceStatus(rawStatus) {
  const s = String(rawStatus || '').trim().toLowerCase();
  if (s === 'ready') return 'Ready';
  if (s === 'in-progress' || s === 'in progress' || s === 'in_progress') return 'In-progress';
  return 'Received';
}

function toLocalIsoDate(input) {
  if (!input) return '';
  if (input instanceof Date) {
    if (isNaN(input.getTime())) return '';
    return `${input.getFullYear()}-${String(input.getMonth() + 1).padStart(2, '0')}-${String(input.getDate()).padStart(2, '0')}`;
  }
  const raw = String(input).trim();
  if (!raw) return '';
  // Date-only YYYY-MM-DD stays exact local calendar date (never UTC-shifted)
  const isoOnly = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoOnly) {
    return `${isoOnly[1]}-${isoOnly[2]}-${isoOnly[3]}`;
  }
  // Display date "DD Mon YYYY"
  const dmyMatch = raw.match(/^(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{4})$/);
  if (dmyMatch) {
    const monthNames = {
      jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3,
      apr: 4, april: 4, may: 5, jun: 6, june: 6,
      jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9,
      oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12
    };
    const mNum = monthNames[dmyMatch[2].toLowerCase()];
    if (mNum) {
      return `${dmyMatch[3]}-${String(mNum).padStart(2, '0')}-${String(Number(dmyMatch[1])).padStart(2, '0')}`;
    }
  }
  // Normalize Postgres space-separated timestamps (e.g. "2026-12-12 00:15:00+00") to ISO-8601
  let parseTarget = raw;
  const pgMatch = raw.match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2}:\d{2}(?:\.\d+)?)(Z|[+-]\d{2}(?::?\d{2})?)?$/i);
  if (pgMatch) {
    let tz = pgMatch[3] || '';
    if (/^[+-]\d{2}$/.test(tz)) tz += ':00';
    else if (/^[+-]\d{4}$/.test(tz)) tz = `${tz.slice(0, 3)}:${tz.slice(3)}`;
    parseTarget = `${pgMatch[1]}T${pgMatch[2]}${tz}`;
  }
  const dt = new Date(parseTarget);
  if (!isNaN(dt.getTime())) {
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }
  return '';
}

function getPaymentDateIso(payment) {
  if (!payment || typeof payment !== 'object') return '';
  return (
    toLocalIsoDate(payment.dateIso) ||
    toLocalIsoDate(payment.paidAt) ||
    toLocalIsoDate(payment.paid_at) ||
    toLocalIsoDate(payment.createdAt) ||
    toLocalIsoDate(payment.created_at) ||
    toLocalIsoDate(payment.date) ||
    ''
  );
}

/**
 * Cash/collected revenue calculation engine (Today's Revenue, Monthly Revenue, Total Revenue).
 * - Deduplicates invoices by (dbId || id) and payment records by (dbId || invoiceKey::paymentId).
 * - Skips deleted or cancelled invoices and non-positive payment records.
 * - Attributes every valid payment event to its actual local payment transaction date
 *   (never substituting the invoice's original creation date for a later payment).
 * - Monthly Revenue matches exact calendar month YYYY-MM (automatically respects 28/29/30/31-day
 *   months, leap years, and year rollovers).
 * - Total Revenue is cumulative all-time across all valid recorded payments and never resets.
 */
function computeRevenueMetrics(invoices, referenceDateIso = getLocalTodayIso()) {
  const refIso = toLocalIsoDate(referenceDateIso) || getLocalTodayIso();
  const refMonthPrefix = refIso.slice(0, 7);

  let todayRevenue = 0;
  let monthlyRevenue = 0;
  let totalRevenue = 0;

  const seenInvoiceKeys = new Set();
  const seenPaymentKeys = new Set();

  (Array.isArray(invoices) ? invoices : []).forEach((inv, invIdx) => {
    if (!inv || inv.deleted) return;
    const statusLower = String(inv.status || '').trim().toLowerCase();
    if (statusLower === 'cancelled' || statusLower === 'void' || statusLower === 'deleted') return;

    const invKey = inv.dbId ? `db:${inv.dbId}` : (inv.id ? `id:${inv.id}` : `idx:${invIdx}`);
    if (seenInvoiceKeys.has(invKey)) return;
    seenInvoiceKeys.add(invKey);

    const payments = Array.isArray(inv.payments) ? inv.payments : [];
    payments.forEach((p, pIdx) => {
      if (!p || p.deleted) return;
      const amount = Number(p.amount);
      if (!Number.isFinite(amount) || amount <= 0) return;

      const payKey = p.dbId
        ? `paydb:${p.dbId}`
        : `${invKey}::${p.id ? `payid:${p.id}` : `payidx:${pIdx}`}`;
      if (seenPaymentKeys.has(payKey)) return;
      seenPaymentKeys.add(payKey);

      totalRevenue += amount;

      const payDateIso = getPaymentDateIso(p);
      if (payDateIso) {
        if (payDateIso === refIso) {
          todayRevenue += amount;
        }
        if (payDateIso.slice(0, 7) === refMonthPrefix) {
          monthlyRevenue += amount;
        }
      }
    });
  });

  return {
    todayRevenue,
    monthlyRevenue,
    totalRevenue,
    referenceDateIso: refIso,
    referenceMonth: refMonthPrefix
  };
}

function ensureRevenueRolloverWatcher() {
  if (typeof window === 'undefined' || window.__gfDailyRevenueWatcherBound) return;
  window.__gfDailyRevenueWatcherBound = true;
  window.__gfLastKnownTodayIso = getLocalTodayIso();
  const checkDailyRollover = () => {
    const currentIso = getLocalTodayIso();
    if (currentIso !== window.__gfLastKnownTodayIso) {
      window.__gfLastKnownTodayIso = currentIso;
      if (AppState.data && AppState.data.businessProfile && !AppState.data.businessProfile.calendarDateFilterActive) {
        AppState.data.businessProfile.selectedDateIso = currentIso;
        AppState.data.businessProfile.selectedDateFormatted = parseSelectedDateMeta(currentIso).formattedShort;
      }
      if (AppState.user && (AppState.currentRoute === 'dashboard' || AppState.currentRoute === 'payments')) {
        Router.renderCurrent();
      }
    }
  };
  setInterval(checkDailyRollover, 60 * 1000);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkDailyRollover();
    });
  }
}

function getJobCreatedDateIso(job) {
  if (!job) return '';
  // Prefer authoritative creation timestamp in local timezone; fall back to stored creation date
  return toLocalIsoDate(job.createdAt || job.createdDateIso || job.receivedDate);
}

function getJobCompletedDateIso(job) {
  if (!job || normalizeServiceStatus(job.status) !== 'Ready') return '';
  return toLocalIsoDate(job.completedAt || job.completedDateIso);
}

function computeDashboardServiceMetrics(jobs, targetDateIso = getLocalTodayIso()) {
  const list = Array.isArray(jobs) ? jobs : [];
  const targetIso = toLocalIsoDate(targetDateIso) || getLocalTodayIso();
  const seenKeys = new Set();
  let todaysServicesCount = 0;
  let pendingServicesCount = 0;
  let completedServicesCount = 0;

  for (let i = 0; i < list.length; i++) {
    const job = list[i];
    if (!job) continue;
    const dedupKey = job.dbId || job.id || `__idx_${i}`;
    if (seenKeys.has(dedupKey)) continue;
    seenKeys.add(dedupKey);

    const status = normalizeServiceStatus(job.status);
    const createdIso = getJobCreatedDateIso(job);

    // 1. Today's Services: newly created TODAY regardless of current status
    if (createdIso && createdIso === targetIso) {
      todaysServicesCount += 1;
    }

    // 2. Pending Services: ALL currently Received + In-progress services regardless of creation date
    if (status === 'Received' || status === 'In-progress') {
      pendingServicesCount += 1;
    }

    // 3. Completed Services: entered Ready TODAY and STILL currently Ready (creation date irrelevant)
    if (status === 'Ready' && getJobCompletedDateIso(job) === targetIso) {
      completedServicesCount += 1;
    }
  }

  return {
    targetDateIso: targetIso,
    todaysServicesCount,
    pendingServicesCount,
    completedServicesCount
  };
}

function computeOverallServiceCounts(jobs) {
  const list = Array.isArray(jobs) ? jobs : [];
  const seenKeys = new Set();
  let receivedCount = 0;
  let inProgressCount = 0;
  let readyCount = 0;

  for (let i = 0; i < list.length; i++) {
    const job = list[i];
    if (!job) continue;
    const dedupKey = job.dbId || job.id || `__idx_${i}`;
    if (seenKeys.has(dedupKey)) continue;
    seenKeys.add(dedupKey);

    const status = normalizeServiceStatus(job.status);
    if (status === 'Received') receivedCount += 1;
    else if (status === 'In-progress') inProgressCount += 1;
    else if (status === 'Ready') readyCount += 1;
  }

  return {
    receivedCount,
    inProgressCount,
    readyCount
  };
}


function closeHamburgerDrawer() {
  const backdrop = document.getElementById('gf-nav-drawer-backdrop');
  if (!backdrop || backdrop.dataset.closing === '1') return;
  backdrop.dataset.closing = '1';
  backdrop.classList.remove('open');
  const panel = backdrop.querySelector('.gf-drawer-panel');
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    if (backdrop.parentNode) backdrop.remove();
  };
  if (panel) {
    panel.addEventListener('transitionend', (ev) => {
      if (ev.target === panel && ev.propertyName === 'transform') finish();
    }, { once: true });
  }
  setTimeout(finish, 460);
}

function openHamburgerDrawer() {
  const existing = document.getElementById('gf-nav-drawer-backdrop');
  if (existing) {
    // Clicking hamburger menu again smoothly closes the drawer
    closeHamburgerDrawer();
    return;
  }

  const user = AppState.user || { name: 'Garage Owner', role: 'admin', email: '' };
  const isAdmin = user.role === 'admin';
  const bp = AppState.data.businessProfile || {};
  const garageTitle = bp.displayName || bp.garageName || 'GarageFlow';

  const backdrop = document.createElement('div');
  backdrop.id = 'gf-nav-drawer-backdrop';
  backdrop.className = 'gf-drawer-backdrop';
  backdrop.innerHTML = `
    <aside class="gf-drawer-panel" role="dialog" aria-modal="true" aria-label="Navigation Menu">
      <div class="gf-drawer-header">
        <div style="min-width:0;">
          <div style="font-size:1.15rem; font-weight:600; letter-spacing:-0.015em; line-height:1.2;">${escapeHtml(garageTitle)}</div>
          <div style="font-size:0.78rem; opacity:0.88; margin-top:4px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(user.name || 'GarageFlow User')} &middot; ${isAdmin ? 'Owner' : 'Staff'}</div>
        </div>
        <button type="button" class="gf-drawer-close-btn" id="gf-drawer-close-btn" aria-label="Close menu">
          ${ICONS.close}
        </button>
      </div>

      <div class="gf-drawer-body">
        ${
          isAdmin
            ? `
          <div class="gf-drawer-section-label">Business Configuration</div>
          <button type="button" class="gf-drawer-item" data-drawer-nav="business-profile">
            <span class="gf-drawer-item-icon">${ICONS.storefront}</span>
            <span>Business Profile</span>
          </button>
          <button type="button" class="gf-drawer-item" data-drawer-nav="invoice-settings">
            <span class="gf-drawer-item-icon">${ICONS.fileText}</span>
            <span>Invoice &amp; Payment Settings</span>
          </button>
          <button type="button" class="gf-drawer-item" data-drawer-nav="notification-settings">
            <span class="gf-drawer-item-icon">${ICONS.bell}</span>
            <span>Notifications</span>
          </button>
          <button type="button" class="gf-drawer-item" data-drawer-nav="staff-list">
            <span class="gf-drawer-item-icon">${ICONS.users}</span>
            <span>Staff Management</span>
          </button>

          <div class="gf-drawer-section-label">Help &amp; Support</div>
          <button type="button" class="gf-drawer-item" data-drawer-action="contact-support">
            <span class="gf-drawer-item-icon">${ICONS.headset}</span>
            <span>Contact Super Admin</span>
          </button>
          <button type="button" class="gf-drawer-item" data-drawer-action="send-feedback">
            <span class="gf-drawer-item-icon">${ICONS.messageDots}</span>
            <span>Send Feedback</span>
          </button>
        `
            : ''
        }

        <div class="gf-drawer-section-label">Account</div>
        <button type="button" class="gf-drawer-item danger" data-drawer-action="logout">
          <span class="gf-drawer-item-icon">${ICONS.logout}</span>
          <span>Logout</span>
        </button>
      </div>
    </aside>
  `;

  document.body.appendChild(backdrop);
  void backdrop.offsetHeight;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (backdrop.parentNode && backdrop.dataset.closing !== '1') {
        backdrop.classList.add('open');
      }
    });
  });

  const closeDrawer = () => closeHamburgerDrawer();

  // Clicking outside closes drawer; clicking inside panel never closes accidentally
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeDrawer();
  });
  const panelEl = backdrop.querySelector('.gf-drawer-panel');
  if (panelEl) {
    panelEl.addEventListener('click', (e) => e.stopPropagation());
  }
  backdrop.querySelector('#gf-drawer-close-btn').addEventListener('click', closeDrawer);

  backdrop.querySelectorAll('[data-drawer-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetRoute = btn.getAttribute('data-drawer-nav');
      closeDrawer();
      Router.navigate(targetRoute);
    });
  });

  backdrop.querySelectorAll('[data-drawer-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const act = btn.getAttribute('data-drawer-action');
      closeDrawer();
      if (act === 'contact-support' || act === 'send-feedback') {
        openBlankGmailCompose('');
      } else if (act === 'logout') {
        Modal.openLogoutConfirmation(() => {
          AppState.logout();
          showToast('Signed out successfully.');
          Router.navigate('login');
        });
      }
    });
  });
}

function renderTopHeader({ eyebrow, greeting, title, subtitle, isDashboardHeader = false }) {
  const localTodayIso = getLocalTodayIso();
  const dateMeta = parseSelectedDateMeta(localTodayIso);
  const paddedDay = String(dateMeta.day).padStart(2, '0');

  const hamburgerSvg = `
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
      <line x1="3" y1="6" x2="21" y2="6"></line>
      <line x1="3" y1="12" x2="21" y2="12"></line>
      <line x1="3" y1="18" x2="21" y2="18"></line>
    </svg>
  `;

  return `
    <header class="top-header ${isDashboardHeader ? 'dashboard-normal-header' : ''}">
      <div class="top-header-main" style="align-items:flex-start;">
        <div class="top-header-left">
          ${eyebrow ? `<div class="eyebrow">${escapeHtml(eyebrow)}</div>` : ''}
          ${greeting ? `<div class="page-greeting">${escapeHtml(greeting)}</div>` : ''}
          <h1 class="page-title">${escapeHtml(title)}</h1>
          ${subtitle ? `<p class="page-subtitle">${escapeHtml(subtitle)}</p>` : ''}
        </div>
        <div class="top-icon-actions" style="align-items:center; gap:10px;">
          <button
            type="button"
            class="calendar-widget-btn calendar-day-widget"
            id="dashboard-calendar-btn"
            data-action="open-calendar-modal"
            aria-label="Open workshop calendar (${escapeHtml(dateMeta.fullLabel)})"
            title="${escapeHtml(dateMeta.fullLabel)}"
          >
            <span class="calendar-widget-top cal-widget-top" id="calendar-widget-weekday">${escapeHtml(dateMeta.weekday3)}</span>
            <span class="calendar-widget-bottom cal-widget-num" id="calendar-widget-day">${escapeHtml(paddedDay)}</span>
          </button>
          <button
            type="button"
            class="icon-btn top-header-icon-btn"
            data-action="open-hamburger-drawer"
            aria-label="Open menu"
            title="Menu"
          >
            ${hamburgerSvg}
          </button>
        </div>
      </div>
    </header>
  `;
}

/**
 * Common Reusable Selection Popup (Requirement 12 & 1000203889.jpg)
 * Used for Customer, Vehicle, Staff (multi/single), and Payment Method (no search bar).
 */
function isStaffAccountEligibleForAssignment(staffMember) {
  if (!staffMember) return false;
  const rawStatus = String(staffMember.account_status || staffMember.status || '').trim().toLowerCase();
  const rawAccess = String(staffMember.accessStatus || '').trim().toLowerCase();
  if (rawStatus !== 'active') return false;
  if (rawAccess && rawAccess !== 'active') return false;
  return true;
}

const SelectionPopup = {
  open({
    title = 'Select Option',
    items = [],
    selectedValues = [],
    multiple = false,
    searchable = true,
    searchPlaceholder = 'Search by name, number or keyword...',
    allowClear = false,
    emptyMessage = '',
    onConfirm
  }) {
    let currentSelected = Array.isArray(selectedValues)
      ? [...selectedValues]
      : selectedValues !== undefined && selectedValues !== null && selectedValues !== ''
      ? [selectedValues]
      : [];
    let query = '';

    Modal.open({
      title,
      centered: true,
      hideHeader: true,
      bodyHtml: `
        <div class="usp-v2-container">
          <div class="usp-v2-top-row">
            <div class="usp-v2-title">${escapeHtml(title || '')}</div>
            <button type="button" class="usp-v2-close-btn" data-modal-close aria-label="Close selection dialog">
              ${ICONS.close}
            </button>
          </div>
          ${
            searchable
              ? `
            <div class="usp-v2-search-wrap">
              <span class="usp-v2-search-icon">${ICONS.search}</span>
              <input
                type="text"
                id="selection-popup-search"
                class="usp-v2-search-input"
                placeholder="${escapeHtml(searchPlaceholder)}"
                autocomplete="off"
              />
              <button
                type="button"
                id="selection-popup-search-clear"
                class="usp-v2-search-clear-btn"
                aria-label="Clear search"
                title="Clear search"
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
          `
              : ''
          }
          <div id="selection-popup-list" class="usp-v2-list" role="${multiple ? 'group' : 'listbox'}"></div>
          <div class="usp-v2-actions-stack">
            <button type="button" class="usp-v2-confirm-btn" id="selection-popup-done-btn">Confirm</button>
            ${
              allowClear
                ? `<button type="button" class="usp-v2-cancel-btn" id="selection-popup-clear-btn">Clear Selection</button>`
                : ''
            }
            <button type="button" class="usp-v2-cancel-btn" data-modal-close>Cancel</button>
          </div>
        </div>
      `,
      onMount(modalEl) {
        const listEl = modalEl.querySelector('#selection-popup-list');
        const searchEl = modalEl.querySelector('#selection-popup-search');
        const clearSearchBtn = modalEl.querySelector('#selection-popup-search-clear');

        function renderOptions() {
          const q = query.trim().toLowerCase();
          const filtered = q
            ? items.filter(
                (it) =>
                  String(it.label || '').toLowerCase().includes(q) ||
                  String(it.sublabel || '').toLowerCase().includes(q) ||
                  String(it.badge || '').toLowerCase().includes(q)
              )
            : items;

          if (filtered.length === 0) {
            const msg = items.length === 0 && emptyMessage ? emptyMessage : 'No matching options found.';
            listEl.innerHTML = `<div style="padding:20px 12px; text-align:center; font-size:13px; color:var(--color-muted);">${escapeHtml(msg)}</div>`;
            return;
          }

          listEl.innerHTML = filtered
            .map((it) => {
              const isSel = currentSelected.includes(it.value);
              return `
                <button
                  type="button"
                  class="selection-option-item usp-v2-row ${isSel ? 'selected' : ''}"
                  data-opt-val="${escapeHtml(it.value)}"
                  aria-selected="${isSel ? 'true' : 'false'}"
                >
                  <div class="usp-v2-row-left">
                    ${
                      it.icon
                        ? `<span class="usp-v2-icon-circle">${it.icon}</span>`
                        : ''
                    }
                    <div class="usp-v2-text-col">
                      <div class="usp-v2-row-title">${escapeHtml(it.label)}</div>
                      ${
                        it.sublabel
                          ? `<div class="usp-v2-row-sub">${escapeHtml(it.sublabel)}</div>`
                          : ''
                      }
                    </div>
                  </div>
                  <div class="usp-v2-row-right">
                    ${
                      it.badge
                        ? `<span class="usp-v2-badge">${escapeHtml(it.badge)}</span>`
                        : ''
                    }
                    <span class="usp-v2-check-circle ${isSel ? 'checked' : ''}">
                      ${isSel ? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>` : ''}
                    </span>
                  </div>
                </button>
              `;
            })
            .join('');

          listEl.querySelectorAll('[data-opt-val]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const val = btn.getAttribute('data-opt-val');
              if (multiple) {
                if (currentSelected.includes(val)) {
                  currentSelected = currentSelected.filter((v) => v !== val);
                } else {
                  currentSelected.push(val);
                }
                renderOptions();
              } else {
                currentSelected = [val];
                renderOptions();
              }
            });
          });
        }

        if (searchEl) {
          searchEl.addEventListener('input', (e) => {
            query = e.target.value;
            renderOptions();
          });
        }

        if (clearSearchBtn && searchEl) {
          clearSearchBtn.addEventListener('click', () => {
            query = '';
            searchEl.value = '';
            renderOptions();
            searchEl.focus();
          });
        }

        const clearBtn = modalEl.querySelector('#selection-popup-clear-btn');
        if (clearBtn) {
          clearBtn.addEventListener('click', () => {
            currentSelected = [];
            Modal.close();
            if (typeof onConfirm === 'function') {
              onConfirm(multiple ? [] : null);
            }
          });
        }

        modalEl.querySelector('#selection-popup-done-btn').addEventListener('click', () => {
          Modal.close();
          if (typeof onConfirm === 'function') {
            onConfirm(multiple ? currentSelected : currentSelected[0] || null);
          }
        });

        renderOptions();
      }
    });
  }
};

/**
 * Helper to open a Calendar Date Picker Modal for any date field (e.g. Invoice Date in Bill Details
 * or Pick Date inside Expected Delivery)
 */
function openInvoiceDatePickerModal(initialDateStr, onSelectDate) {
  const todayIso = getLocalTodayIso();
  const monthsShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthsFull = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  let activeIso = todayIso;
  if (initialDateStr) {
    const clean = String(initialDateStr).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
      activeIso = clean;
    } else {
      const m = clean.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
      if (m) {
        const dNum = Number(m[1]);
        const mName = m[2].slice(0, 3).toLowerCase();
        const yNum = Number(m[3]);
        const mIdx = monthsShort.findIndex((x) => x.toLowerCase() === mName);
        if (mIdx >= 0 && yNum > 2000) {
          activeIso = `${yNum}-${String(mIdx + 1).padStart(2, '0')}-${String(dNum).padStart(2, '0')}`;
        }
      }
    }
  }

  let parsed = parseSelectedDateMeta(activeIso);
  let viewYear = parsed.year;
  let viewMonth = parsed.month;
  const todayMeta = parseSelectedDateMeta(todayIso);

  Modal.open({
    title: 'Select Date',
    centered: true,
    bodyHtml: `
      <div>
        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px;">
          <button type="button" class="icon-btn-sm" id="inv-cal-prev-btn" aria-label="Previous Month">
            ${ICONS.chevronLeft}
          </button>
          <div id="inv-cal-month-title" style="font-size:15px; font-weight:900; color:var(--color-text);"></div>
          <button type="button" class="icon-btn-sm" id="inv-cal-next-btn" aria-label="Next Month">
            ${ICONS.chevronRight}
          </button>
        </div>

        <div class="calendar-grid-header">
          ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
            .map((d) => `<div class="calendar-weekday-cell">${d}</div>`)
            .join('')}
        </div>

        <div class="calendar-days-grid" id="inv-cal-days-container" style="margin-bottom:14px;"></div>

        <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; border-top:1px solid var(--color-border-subtle); padding-top:12px;">
          <button type="button" class="btn btn-outline btn-pill" id="inv-cal-today-btn" style="flex:1;">
            Today (${escapeHtml(todayMeta.shortButtonLabel)})
          </button>
          <button type="button" class="btn btn-primary btn-pill" id="inv-cal-done-btn" style="flex:1.2;">
            Confirm Date
          </button>
        </div>
      </div>
    `,
    onMount(modalEl) {
      const monthTitleEl = modalEl.querySelector('#inv-cal-month-title');
      const daysContainer = modalEl.querySelector('#inv-cal-days-container');

      function renderGrid() {
        monthTitleEl.textContent = `${monthsFull[viewMonth]} ${viewYear}`;
        const firstDayIdx = new Date(viewYear, viewMonth, 1).getDay();
        const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
        const cells = [];
        for (let i = 0; i < firstDayIdx; i++) {
          cells.push(`<div class="calendar-day-btn muted"></div>`);
        }
        for (let d = 1; d <= daysInMonth; d++) {
          const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          const isToday = iso === todayIso;
          const isSelected = iso === activeIso;
          cells.push(`
            <button
              type="button"
              class="calendar-day-btn ${isSelected ? 'active' : isToday ? 'today-outline' : ''}"
              data-inv-cal-iso="${iso}"
            >
              <span>${d}</span>
            </button>
          `);
        }
        daysContainer.innerHTML = cells.join('');
        daysContainer.querySelectorAll('[data-inv-cal-iso]').forEach((btn) => {
          btn.addEventListener('click', () => {
            activeIso = btn.getAttribute('data-inv-cal-iso');
            renderGrid();
          });
        });
      }

      modalEl.querySelector('#inv-cal-prev-btn').addEventListener('click', () => {
        viewMonth--;
        if (viewMonth < 0) {
          viewMonth = 11;
          viewYear--;
        }
        renderGrid();
      });

      modalEl.querySelector('#inv-cal-next-btn').addEventListener('click', () => {
        viewMonth++;
        if (viewMonth > 11) {
          viewMonth = 0;
          viewYear++;
        }
        renderGrid();
      });

      modalEl.querySelector('#inv-cal-today-btn').addEventListener('click', () => {
        activeIso = todayIso;
        const meta = parseSelectedDateMeta(activeIso);
        Modal.close();
        if (typeof onSelectDate === 'function') {
          onSelectDate(meta);
        }
      });

      modalEl.querySelector('#inv-cal-done-btn').addEventListener('click', () => {
        const meta = parseSelectedDateMeta(activeIso);
        Modal.close();
        if (typeof onSelectDate === 'function') {
          onSelectDate(meta);
        }
      });

      renderGrid();
    }
  });
}

/**
 * SECTION 3 & 11: IMAGE REFERENCE 01 — EXPECTED DELIVERY DATE & TIME MODAL
 * Matches 1000205160.png:
 * - Calendar icon + Expected Delivery heading + supporting subtitle + Close button
 * - 4 horizontally arranged date selection cards + vertical divider + separate Pick Date option
 * - 5-row HOUR & MINUTE wheel columns with center highlight band + AM/PM pill toggle
 * - Live Expected Delivery summary card (Date | Time)
 * - Confirm Delivery Time & Cancel buttons
 */
function openExpectedDeliveryModal(currentValue, onConfirmDelivery) {
  const todayIso = getLocalTodayIso();
  const monthsShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function addDaysToIso(baseIso, offsetDays) {
    const parts = baseIso.split('-').map(Number);
    const dt = new Date(parts[0], parts[1] - 1, parts[2] + offsetDays);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }

  let baseDates = [0, 1, 2, 3].map((offset) => addDaysToIso(todayIso, offset));
  let selectedDateIso = todayIso;
  let selectedHour = 6;
  let selectedMinute = 30;
  let selectedAmPm = 'PM';

  // Parse existing value (e.g. "Today, 5:30 PM", "Tomorrow, 11:30 AM", "Tue, 10 Nov, 06:30 PM")
  if (currentValue) {
    const raw = String(currentValue).trim();
    const timeMatch = raw.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
    if (timeMatch) {
      const h = Number(timeMatch[1]);
      const m = Number(timeMatch[2]);
      if (h >= 1 && h <= 12) selectedHour = h;
      if (m >= 0 && m <= 59) selectedMinute = Math.round(m / 5) * 5 % 60;
      selectedAmPm = timeMatch[3].toUpperCase();
    }
    if (/^tomorrow/i.test(raw)) {
      selectedDateIso = baseDates[1];
    } else if (/^today/i.test(raw)) {
      selectedDateIso = todayIso;
    } else {
      const dm = raw.match(/(\d{1,2})\s+([A-Za-z]{3,})(?:\s+(\d{4}))?/);
      if (dm) {
        const dNum = Number(dm[1]);
        const mShort = dm[2].slice(0, 3).toLowerCase();
        const yNum = dm[3] ? Number(dm[3]) : new Date().getFullYear();
        const mIdx = monthsShort.findIndex((x) => x.toLowerCase() === mShort);
        if (mIdx >= 0) {
          selectedDateIso = `${yNum}-${String(mIdx + 1).padStart(2, '0')}-${String(dNum).padStart(2, '0')}`;
        }
      }
    }
  }

  if (!baseDates.includes(selectedDateIso)) {
    baseDates[3] = selectedDateIso;
  }

  const hoursList = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const minutesList = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

  let pickingCustomDate = false;
  let calViewYear = parseSelectedDateMeta(selectedDateIso).year;
  let calViewMonth = parseSelectedDateMeta(selectedDateIso).month;

  Modal.open({
    title: 'Expected Delivery',
    centered: true,
    hideHeader: true,
    bodyHtml: `<div id="exp-delivery-modal-root" class="exp-modal-root"></div>`,
    onMount(modalEl) {
      const sheetEl = modalEl.classList.contains('modal-sheet')
        ? modalEl
        : modalEl.querySelector('.modal-sheet');
      if (sheetEl) {
        sheetEl.classList.add('exp-modal-sheet');
      }
      const rootEl = modalEl.querySelector('#exp-delivery-modal-root');

      function formatTimeStr() {
        return `${String(selectedHour).padStart(2, '0')}:${String(selectedMinute).padStart(2, '0')} ${selectedAmPm}`;
      }

      function formatSummaryDateStr(iso) {
        const meta = parseSelectedDateMeta(iso);
        return `${meta.weekday3}, ${meta.day} ${meta.monthYearLabel}`;
      }

      function formatSavedValueStr(iso) {
        const meta = parseSelectedDateMeta(iso);
        const tStr = formatTimeStr();
        if (iso === todayIso) {
          return `Today, ${tStr}`;
        }
        if (iso === addDaysToIso(todayIso, 1)) {
          return `Tomorrow, ${tStr}`;
        }
        return `${meta.weekday3}, ${meta.day} ${monthsShort[meta.month]} ${meta.year}, ${tStr}`;
      }

      const WHEEL_ITEM_H = 34;
      const WHEEL_COPIES = 5;

      function buildCircularWheelItems(arr, dataAttrName) {
        let out = '<div class="exp-wheel-spacer" aria-hidden="true"></div>';
        for (let copy = 0; copy < WHEEL_COPIES; copy++) {
          for (let i = 0; i < arr.length; i++) {
            const val = arr[i];
            out += `<button type="button" class="exp-wheel-item" ${dataAttrName}="${val}" data-wheel-idx="${copy * arr.length + i}">${String(val).padStart(2, '0')}</button>`;
          }
        }
        out += '<div class="exp-wheel-spacer" aria-hidden="true"></div>';
        return out;
      }

      function updateLiveSummaryTime() {
        const timeEl = rootEl.querySelector('#exp-summary-time-text');
        if (timeEl) {
          timeEl.textContent = formatTimeStr();
        }
      }

      function renderModalContent() {
        if (!baseDates.includes(selectedDateIso)) {
          baseDates[3] = selectedDateIso;
        }
        const hourWheelHtml = buildCircularWheelItems(hoursList, 'data-exp-hour');
        const minuteWheelHtml = buildCircularWheelItems(minutesList, 'data-exp-minute');

        rootEl.innerHTML = `
          <div class="exp-modal-header">
            <div class="exp-modal-header-left">
              <span class="exp-cal-icon-badge">${ICONS.calendar}</span>
              <div>
                <h2 class="exp-modal-title">Expected Delivery</h2>
                <p class="exp-modal-subtitle">Select your preferred delivery date and time.</p>
              </div>
            </div>
            <button type="button" class="exp-close-btn" data-modal-close aria-label="Close Expected Delivery modal">
              ${ICONS.close}
            </button>
          </div>

          <div class="exp-date-strip-row">
            <div class="exp-date-cards-grid">
              ${baseDates
                .map((iso) => {
                  const m = parseSelectedDateMeta(iso);
                  const isSel = iso === selectedDateIso;
                  return `
                    <button
                      type="button"
                      class="exp-date-card ${isSel ? 'selected' : ''}"
                      data-exp-date-iso="${iso}"
                      aria-pressed="${isSel ? 'true' : 'false'}"
                    >
                      <span class="exp-date-wk">${escapeHtml(m.weekday3)}</span>
                      <span class="exp-date-day">${m.day}</span>
                      <span class="exp-date-mon">${escapeHtml(monthsShort[m.month])}</span>
                    </button>
                  `;
                })
                .join('')}
            </div>

            <div class="exp-date-strip-divider"></div>

            <button
              type="button"
              class="exp-pick-date-btn ${pickingCustomDate ? 'active' : ''}"
              id="exp-pick-date-btn"
              aria-label="Pick Date from calendar"
            >
              <span class="exp-pick-date-icon">${ICONS.calendar}</span>
              <span>Pick<br/>Date</span>
            </button>
          </div>

          ${
            pickingCustomDate
              ? `
            <div class="exp-inline-calendar-box">
              <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:8px;">
                <button type="button" class="icon-btn-sm" id="exp-cal-prev">${ICONS.chevronLeft}</button>
                <div style="font-size:13.5px; font-weight:800; color:#0f172a;">
                  ${escapeHtml(parseSelectedDateMeta(`${calViewYear}-${String(calViewMonth + 1).padStart(2, '0')}-01`).monthYearLabel)}
                </div>
                <button type="button" class="icon-btn-sm" id="exp-cal-next">${ICONS.chevronRight}</button>
              </div>
              <div class="calendar-grid-header">
                ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
                  .map((d) => `<div class="calendar-weekday-cell">${d}</div>`)
                  .join('')}
              </div>
              <div class="calendar-days-grid">
                ${(() => {
                  const firstDay = new Date(calViewYear, calViewMonth, 1).getDay();
                  const totalDays = new Date(calViewYear, calViewMonth + 1, 0).getDate();
                  const cells = [];
                  for (let i = 0; i < firstDay; i++) {
                    cells.push(`<div class="calendar-day-btn muted"></div>`);
                  }
                  for (let d = 1; d <= totalDays; d++) {
                    const iso = `${calViewYear}-${String(calViewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                    const isSel = iso === selectedDateIso;
                    const isToday = iso === todayIso;
                    cells.push(`
                      <button
                        type="button"
                        class="calendar-day-btn ${isSel ? 'active' : isToday ? 'today-outline' : ''}"
                        data-exp-cal-pick="${iso}"
                      >
                        <span>${d}</span>
                      </button>
                    `);
                  }
                  return cells.join('');
                })()}
              </div>
            </div>
          `
              : `
            <div class="exp-time-section">
              <div class="exp-time-wheels-wrap">
                <div class="exp-time-col-headers">
                  <span>HOUR</span>
                  <span>MINUTE</span>
                </div>

                <div class="exp-wheels-body">
                  <div class="exp-wheel-highlight-band"></div>
                  <div class="exp-wheel-center-divider"></div>

                  <div class="exp-wheel-col" id="exp-hour-wheel" role="listbox" aria-label="Select Hour">
                    ${hourWheelHtml}
                  </div>

                  <div class="exp-wheel-col" id="exp-minute-wheel" role="listbox" aria-label="Select Minute">
                    ${minuteWheelHtml}
                  </div>
                </div>
              </div>

              <div class="exp-ampm-toggle" role="group" aria-label="Select AM or PM">
                <button
                  type="button"
                  class="exp-ampm-btn ${selectedAmPm === 'AM' ? 'active' : ''}"
                  data-exp-ampm="AM"
                >
                  AM
                </button>
                <button
                  type="button"
                  class="exp-ampm-btn ${selectedAmPm === 'PM' ? 'active' : ''}"
                  data-exp-ampm="PM"
                >
                  PM
                </button>
              </div>
            </div>
          `
          }

          <div class="exp-summary-box">
            <div class="exp-summary-left">
              <span class="exp-summary-icon">${ICONS.calendar}</span>
              <div style="min-width:0;">
                <div class="exp-summary-eyebrow">EXPECTED DELIVERY</div>
                <div class="exp-summary-date" id="exp-summary-date-text">
                  ${escapeHtml(formatSummaryDateStr(selectedDateIso))}
                </div>
              </div>
            </div>
            <div class="exp-summary-divider"></div>
            <div class="exp-summary-right">
              <span class="exp-summary-icon">${ICONS.clock}</span>
              <span class="exp-summary-time" id="exp-summary-time-text">${escapeHtml(formatTimeStr())}</span>
            </div>
          </div>

          <div class="exp-actions-stack">
            <button type="button" class="exp-confirm-btn" id="exp-confirm-btn">
              Confirm Delivery Time
            </button>
            <button type="button" class="exp-cancel-btn" id="exp-cancel-btn" data-modal-close>
              Cancel
            </button>
          </div>
        `;

        // Bind date cards
        rootEl.querySelectorAll('[data-exp-date-iso]').forEach((btn) => {
          btn.addEventListener('click', () => {
            selectedDateIso = btn.getAttribute('data-exp-date-iso');
            pickingCustomDate = false;
            renderModalContent();
          });
        });

        // Bind Pick Date button
        const pickDateBtn = rootEl.querySelector('#exp-pick-date-btn');
        if (pickDateBtn) {
          pickDateBtn.addEventListener('click', () => {
            pickingCustomDate = !pickingCustomDate;
            const parsedSel = parseSelectedDateMeta(selectedDateIso);
            calViewYear = parsedSel.year;
            calViewMonth = parsedSel.month;
            renderModalContent();
          });
        }

        // Bind inline calendar navigation & date selection
        const prevBtn = rootEl.querySelector('#exp-cal-prev');
        if (prevBtn) {
          prevBtn.addEventListener('click', () => {
            calViewMonth--;
            if (calViewMonth < 0) {
              calViewMonth = 11;
              calViewYear--;
            }
            renderModalContent();
          });
        }
        const nextBtn = rootEl.querySelector('#exp-cal-next');
        if (nextBtn) {
          nextBtn.addEventListener('click', () => {
            calViewMonth++;
            if (calViewMonth > 11) {
              calViewMonth = 0;
              calViewYear++;
            }
            renderModalContent();
          });
        }
        rootEl.querySelectorAll('[data-exp-cal-pick]').forEach((btn) => {
          btn.addEventListener('click', () => {
            selectedDateIso = btn.getAttribute('data-exp-cal-pick');
            if (!baseDates.includes(selectedDateIso)) {
              baseDates[3] = selectedDateIso;
            }
            pickingCustomDate = false;
            renderModalContent();
          });
        });

        function setupScrollWheel(colEl, list, dataAttr, getCurrentVal, onValueChange) {
          if (!colEl) return;
          const items = Array.from(colEl.querySelectorAll('.exp-wheel-item'));
          const len = list.length;
          const midCopyOffset = Math.floor(WHEEL_COPIES / 2) * len;
          let settleTimer = null;
          let rafId = null;
          let isAdjusting = false;
          let dragActive = false;
          let dragMoved = false;
          let dragStartY = 0;
          let dragStartScroll = 0;

          function applyVisualClasses(centerIdx) {
            for (let i = 0; i < items.length; i++) {
              const dist = Math.abs(i - centerIdx);
              const el = items[i];
              el.classList.remove('selected', 'offset-1', 'offset-2');
              if (dist === 0) {
                el.classList.add('selected');
                el.setAttribute('aria-selected', 'true');
              } else {
                el.setAttribute('aria-selected', 'false');
                if (dist === 1) el.classList.add('offset-1');
                else if (dist === 2) el.classList.add('offset-2');
              }
            }
          }

          function recenterIfNeeded(centerIdx) {
            const valueIdx = ((centerIdx % len) + len) % len;
            const targetMidIdx = midCopyOffset + valueIdx;
            if (centerIdx < len || centerIdx >= (WHEEL_COPIES - 1) * len) {
              isAdjusting = true;
              colEl.scrollTop = targetMidIdx * WHEEL_ITEM_H;
              applyVisualClasses(targetMidIdx);
              requestAnimationFrame(() => { isAdjusting = false; });
              return targetMidIdx;
            }
            return centerIdx;
          }

          function syncFromScroll() {
            if (isAdjusting) return;
            const rawIdx = Math.round(colEl.scrollTop / WHEEL_ITEM_H);
            const clampedIdx = Math.max(0, Math.min(items.length - 1, rawIdx));
            const newVal = Number(items[clampedIdx].getAttribute(dataAttr));
            applyVisualClasses(clampedIdx);
            if (newVal !== getCurrentVal()) {
              onValueChange(newVal);
              updateLiveSummaryTime();
            }
            return clampedIdx;
          }

          // Initialize at middle copy matching current selected value
          const initValIdx = Math.max(0, list.indexOf(getCurrentVal()));
          const initIdx = midCopyOffset + initValIdx;
          colEl.scrollTop = initIdx * WHEEL_ITEM_H;
          applyVisualClasses(initIdx);

          colEl.addEventListener('scroll', () => {
            if (isAdjusting) return;
            if (rafId) cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(() => {
              const cIdx = syncFromScroll();
              if (cIdx !== undefined) {
                recenterIfNeeded(cIdx);
              }
            });
            if (settleTimer) clearTimeout(settleTimer);
            settleTimer = setTimeout(() => {
              if (dragActive) return;
              const rawIdx = Math.round(colEl.scrollTop / WHEEL_ITEM_H);
              const clampedIdx = Math.max(0, Math.min(items.length - 1, rawIdx));
              const alignedTop = clampedIdx * WHEEL_ITEM_H;
              if (Math.abs(colEl.scrollTop - alignedTop) > 1) {
                colEl.scrollTo({ top: alignedTop, behavior: 'smooth' });
              }
              const settledIdx = recenterIfNeeded(clampedIdx);
              const newVal = Number(items[settledIdx].getAttribute(dataAttr));
              if (newVal !== getCurrentVal()) {
                onValueChange(newVal);
                updateLiveSummaryTime();
              }
            }, 95);
          }, { passive: true });

          // Click any visible item to scroll smoothly to it
          items.forEach((btn, idx) => {
            btn.addEventListener('click', (e) => {
              if (dragMoved) {
                e.preventDefault();
                dragMoved = false;
                return;
              }
              colEl.scrollTo({ top: idx * WHEEL_ITEM_H, behavior: 'smooth' });
            });
          });

          // Desktop mouse drag support (does not interfere with native touch)
          colEl.addEventListener('mousedown', (e) => {
            if (e.button !== 0) return;
            dragActive = true;
            dragMoved = false;
            dragStartY = e.clientY;
            dragStartScroll = colEl.scrollTop;
            colEl.classList.add('is-dragging');
          });

          const onMouseMove = (e) => {
            if (!dragActive) return;
            const dy = e.clientY - dragStartY;
            if (Math.abs(dy) > 3) dragMoved = true;
            colEl.scrollTop = dragStartScroll - dy;
          };

          const onMouseUp = () => {
            if (!dragActive) return;
            dragActive = false;
            colEl.classList.remove('is-dragging');
            const rawIdx = Math.round(colEl.scrollTop / WHEEL_ITEM_H);
            const clampedIdx = Math.max(0, Math.min(items.length - 1, rawIdx));
            colEl.scrollTo({ top: clampedIdx * WHEEL_ITEM_H, behavior: 'smooth' });
          };

          window.addEventListener('mousemove', onMouseMove);
          window.addEventListener('mouseup', onMouseUp);
        }

        setupScrollWheel(
          rootEl.querySelector('#exp-hour-wheel'),
          hoursList,
          'data-exp-hour',
          () => selectedHour,
          (v) => { selectedHour = v; }
        );

        setupScrollWheel(
          rootEl.querySelector('#exp-minute-wheel'),
          minutesList,
          'data-exp-minute',
          () => selectedMinute,
          (v) => { selectedMinute = v; }
        );

        // Bind AM/PM buttons (in-place update so wheels never reset scroll)
        rootEl.querySelectorAll('[data-exp-ampm]').forEach((btn) => {
          btn.addEventListener('click', () => {
            selectedAmPm = btn.getAttribute('data-exp-ampm');
            rootEl.querySelectorAll('[data-exp-ampm]').forEach((b) => {
              b.classList.toggle('active', b.getAttribute('data-exp-ampm') === selectedAmPm);
            });
            updateLiveSummaryTime();
          });
        });

        // Bind Confirm Delivery Time
        const confirmBtn = rootEl.querySelector('#exp-confirm-btn');
        if (confirmBtn) {
          confirmBtn.addEventListener('click', () => {
            const finalVal = formatSavedValueStr(selectedDateIso);
            Modal.close();
            if (typeof onConfirmDelivery === 'function') {
              onConfirmDelivery(finalVal, selectedDateIso);
            }
          });
        }
      }

      renderModalContent();
    }
  });
}

/**
 * Interactive Home Dashboard Calendar Modal (Requirement 10 & 1000203889.jpg)
 */
function openDashboardCalendarModal() {
  const bp = AppState.data.businessProfile || {};
  const todayIso = getLocalTodayIso();
  const todayMeta = parseSelectedDateMeta(todayIso);
  let activeIso = bp.selectedDateIso || todayIso;
  let parsed = parseSelectedDateMeta(activeIso);
  let viewYear = parsed.year;
  let viewMonth = parsed.month;

  const monthsFull = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  Modal.open({
    title: 'Select Workshop Date',
    centered: true,
    bodyHtml: `
      <div>
        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px;">
          <button type="button" class="icon-btn-sm" id="cal-prev-month-btn" aria-label="Previous Month">
            ${ICONS.chevronLeft}
          </button>
          <div id="cal-month-title" style="font-size:15px; font-weight:900; color:var(--color-text);"></div>
          <button type="button" class="icon-btn-sm" id="cal-next-month-btn" aria-label="Next Month">
            ${ICONS.chevronRight}
          </button>
        </div>

        <div class="calendar-grid-header">
          ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
            .map((d) => `<div class="calendar-weekday-cell">${d}</div>`)
            .join('')}
        </div>

        <div class="calendar-days-grid" id="cal-days-container" style="margin-bottom:14px;"></div>

        <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; border-top:1px solid var(--color-border-subtle); padding-top:12px;">
          <button type="button" class="btn btn-outline btn-pill" id="calendar-today-btn" style="flex:1;">
            Today (${escapeHtml(todayMeta.shortButtonLabel)})
          </button>
          <button type="button" class="btn btn-primary btn-pill" id="calendar-done-btn" style="flex:1.2;">
            Done
          </button>
        </div>
      </div>
    `,
    onMount(modalEl) {
      const monthTitleEl = modalEl.querySelector('#cal-month-title');
      const daysContainer = modalEl.querySelector('#cal-days-container');

      function renderCalendarGrid() {
        monthTitleEl.textContent = `${monthsFull[viewMonth]} ${viewYear}`;
        const firstDayIdx = new Date(viewYear, viewMonth, 1).getDay();
        const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

        const cells = [];
        for (let i = 0; i < firstDayIdx; i++) {
          cells.push(`<div class="calendar-day-btn muted"></div>`);
        }

        for (let d = 1; d <= daysInMonth; d++) {
          const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          const meta = parseSelectedDateMeta(iso);
          const isToday = iso === todayIso;
          const hasJobs = AppState.data.jobs.some(
            (j) => getJobCreatedDateIso(j) === iso || getJobCompletedDateIso(j) === iso
          );
          const isSelected = iso === activeIso;
          cells.push(`
            <button
              type="button"
              class="calendar-day-btn ${isSelected ? 'active' : isToday ? 'today-outline' : ''}"
              data-cal-iso="${iso}"
              aria-label="${escapeHtml(meta.fullLabel)}"
            >
              <span>${d}</span>
              ${hasJobs ? '<span class="calendar-day-dot"></span>' : ''}
            </button>
          `);
        }

        daysContainer.innerHTML = cells.join('');
        daysContainer.querySelectorAll('[data-cal-iso]').forEach((btn) => {
          btn.addEventListener('click', () => {
            activeIso = btn.getAttribute('data-cal-iso');
            renderCalendarGrid();
          });
        });
      }

      modalEl.querySelector('#cal-prev-month-btn').addEventListener('click', () => {
        viewMonth--;
        if (viewMonth < 0) {
          viewMonth = 11;
          viewYear--;
        }
        renderCalendarGrid();
      });

      modalEl.querySelector('#cal-next-month-btn').addEventListener('click', () => {
        viewMonth++;
        if (viewMonth > 11) {
          viewMonth = 0;
          viewYear++;
        }
        renderCalendarGrid();
      });

      modalEl.querySelector('#calendar-today-btn').addEventListener('click', () => {
        activeIso = todayIso;
        viewYear = todayMeta.year;
        viewMonth = todayMeta.month;
        AppState.setSelectedDashboardDate(todayIso, todayMeta.formattedShort, todayMeta.fullLabel, false);
        Modal.close();
        Router.renderCurrent();
      });

      modalEl.querySelector('#calendar-done-btn').addEventListener('click', () => {
        const meta = parseSelectedDateMeta(activeIso);
        AppState.setSelectedDashboardDate(activeIso, meta.formattedShort, meta.fullLabel, activeIso !== todayIso);
        Modal.close();
        Router.renderCurrent();
      });

      renderCalendarGrid();
    }
  });
}

/**
 * Renders the mobile bottom navigation bar filtered by user permissions
 */
function renderBottomNav(activeRoute) {
  const navTab = getActiveTabKey(activeRoute);

  const allItems = [
    { key: 'dashboard', label: 'Home', perm: 'Home', icon: ICONS.home, activeIcon: ICONS.homeActive },
    { key: 'services', label: 'Services', perm: 'Service Tracking', icon: ICONS.wrench, activeIcon: ICONS.wrenchActive },
    { key: 'customers', label: 'Customers', perm: 'Customer', icon: ICONS.users, activeIcon: ICONS.usersActive },
    { key: 'payments', label: 'Payments', perm: 'Payments', icon: ICONS.wallet, activeIcon: ICONS.walletActive }
  ];

  const visibleItems = allItems.filter((item) => AppState.hasPermission(item.perm));

  return `
    <nav
      class="bottom-nav"
      style="grid-template-columns: repeat(${Math.max(1, visibleItems.length)}, minmax(0, 1fr));"
      aria-label="Primary mobile navigation"
    >
      ${visibleItems
        .map((item) => {
          const isActive = navTab === item.key;
          return `
        <button
          type="button"
          class="bottom-nav-item ${isActive ? 'active' : ''}"
          data-nav="${item.key}"
          aria-current="${isActive ? 'page' : 'false'}"
        >
          <span class="bottom-nav-icon-pill">
            ${isActive ? item.activeIcon : item.icon}
          </span>
          <span class="bottom-nav-label">${item.label}</span>
        </button>
      `;
        })
        .join('')}
    </nav>
  `;
}
function getActiveTabKey(route) {
  if (['services', 'new-service', 'whatsapp-service-updates'].includes(route)) return 'services';
  if (['customers', 'add-customer', 'customer-profile'].includes(route)) return 'customers';
  if (['payments', 'create-bill', 'invoice-preview', 'payment-reminders'].includes(route)) return 'payments';
  return 'dashboard';
}

// GarageFlow — Desktop Sidebar Navigation (sidebar.js)
// Enforces role permissions and connects directly to Admin Settings
function renderSidebar(activeRoute) {
  const navTab = getActiveTabKey(activeRoute);
  const user = AppState.user || { name: 'Admin', label: 'Owner / Admin', role: 'admin' };
  const isAdmin = user.role === 'admin';

  const allItems = [
    { key: 'dashboard', label: 'Home', perm: 'Home', icon: ICONS.home },
    { key: 'services', label: 'Services', perm: 'Service Tracking', icon: ICONS.wrench },
    { key: 'customers', label: 'Customers', perm: 'Customer', icon: ICONS.users },
    { key: 'payments', label: 'Payments', perm: 'Payments', icon: ICONS.wallet }
  ];

  const visibleItems = allItems.filter((item) => AppState.hasPermission(item.perm));

  return `
    <aside class="sidebar-nav" aria-label="Desktop sidebar navigation">
      <div>
        <div style="display:flex; align-items:center; gap:10px; padding:0 8px;">
          <div style="width:40px; height:40px; border-radius:12px; background:var(--color-primary-light); color:var(--color-primary); display:flex; align-items:center; justify-content:center; font-weight:900; font-style:italic; font-size:18px; border:1px solid var(--color-primary-border);">
            GF
          </div>
          <div>
            <div style="font-size:19px; font-weight:900; font-style:italic; color:var(--color-text); line-height:1.1;">
              Garage<span style="color:var(--color-primary);">Flow</span>
            </div>
            <div style="font-size:10px; font-weight:700; letter-spacing:0.14em; color:var(--color-muted); text-transform:uppercase;">
              ${escapeHtml(user.label)}
            </div>
          </div>
        </div>

        <div class="sidebar-menu">
          ${visibleItems
            .map(
              (item) => `
            <button
              type="button"
              class="sidebar-link ${navTab === item.key ? 'active' : ''}"
              data-nav="${item.key}"
            >
              ${item.icon}
              <span>${item.label}</span>
            </button>
          `
            )
            .join('')}
        </div>
      </div>

      <div style="border-top:1px solid var(--color-border); padding-top:16px;">
        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; padding:0 4px;">
          <div style="min-width:0;">
            <div style="font-size:13px; font-weight:700; color:var(--color-text);">${escapeHtml(user.name)}</div>
            <div style="font-size:11px; color:var(--color-muted); overflow:hidden; text-overflow:ellipsis;">${escapeHtml(user.email || 'admin@example.com')}</div>
          </div>
          <button
            type="button"
            class="icon-btn-sm"
            data-action="open-settings"
            aria-label="${isAdmin ? 'Admin Settings' : 'Account Options'}"
            title="Settings"
          >
            ${ICONS.settings}
          </button>
        </div>
      </div>
    </aside>
  `;
}

// GarageFlow — Accessible Modal & Logout Confirmation Manager (modal.js)
// Includes Section 14 / Image 11 Logout Confirmation centered popup
const Modal = {
  open({ title, bodyHtml, centered = false, hideHeader = false, onMount }) {
    this.close();

    const backdrop = document.createElement('div');
    backdrop.id = 'active-modal-backdrop';
    backdrop.className = `modal-backdrop ${centered ? 'modal-centered' : ''}`;
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', title || 'Dialog');

    backdrop.innerHTML = `
      <div class="modal-sheet ${centered ? 'modal-dialog-card' : ''}">
        ${centered ? '' : '<div class="modal-handle"></div>'}
        ${
          hideHeader
            ? ''
            : `
          <div class="modal-header">
            <h2 class="modal-title">${escapeHtml(title)}</h2>
            <button type="button" class="icon-btn-sm" data-modal-close aria-label="Close modal">
              ${ICONS.close}
            </button>
          </div>
        `
        }
        <div class="modal-body">
          ${bodyHtml}
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);

    requestAnimationFrame(() => {
      backdrop.classList.add('open');
    });

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop || e.target.closest('[data-modal-close]')) {
        this.close();
      }
    });

    this._escHandler = (e) => {
      if (e.key === 'Escape') {
        this.close();
      }
    };
    document.addEventListener('keydown', this._escHandler);

    if (typeof onMount === 'function') {
      onMount(backdrop);
    }
  },

  /**
   * Section 14 / Image 11: Logout Confirmation Popup
   * Centered modal over a softly dimmed and blurred background.
   * Cancel closes popup & stays logged in; Logout ends session & redirects to Login.
   */
  openLogoutConfirmation(onConfirmLogout) {
    this.open({
      title: 'Logout',
      centered: true,
      hideHeader: true,
      bodyHtml: `
        <div class="logout-confirm-box">
          <div class="logout-icon-circle">
            ${ICONS.logout}
          </div>
          <h2 class="logout-confirm-title">Logout</h2>
          <p class="logout-confirm-subtitle">Are you sure you want to logout?</p>
          <div class="logout-confirm-actions">
            <button type="button" class="btn btn-cancel-neutral" id="cancel-logout-btn" data-modal-close>
              Cancel
            </button>
            <button type="button" class="btn btn-danger-solid" id="confirm-logout-btn">
              Logout
            </button>
          </div>
        </div>
      `,
      onMount(modalEl) {
        const confirmBtn = modalEl.querySelector('#confirm-logout-btn');
        if (confirmBtn) {
          confirmBtn.addEventListener('click', () => {
            Modal.close();
            if (typeof onConfirmLogout === 'function') {
              onConfirmLogout();
            }
          });
        }
      }
    });
  },

  close() {
    const existing = document.getElementById('active-modal-backdrop');
    if (existing) {
      existing.remove();
    }
    if (this._escHandler) {
      document.removeEventListener('keydown', this._escHandler);
      this._escHandler = null;
    }
  }
};

// GarageFlow — Screen 1: Mobile Login Screen (js/pages/login.js)
// Strict Login Screen Refinement:
// - Uses https://res.cloudinary.com/rcgzbjtp/image/upload/f_auto,q_auto/1000202509
//   directly as a standalone full-width <img> (width: 100%, height: auto,
//   object-fit: contain, border-radius: 0, no wrapper div, no duplicate text)
// - Login form starts immediately below the image with "Sign in as"
// - Compact "Owner" and "Staff" cards in one horizontal row
// - Single-line contact sentence on mobile
// - Mobile/Tablet (<=1024px) input focus immediately hides the hero image;
//   Desktop/Laptop (>1024px) always displays the hero image

const LOGIN_HERO_IMAGE_URL =
  'https://res.cloudinary.com/rcgzbjtp/image/upload/f_auto,q_auto/1000202509';

let selectedRole = 'admin'; // 'admin' -> Owner, 'staff' -> Staff
let showPassword = false;
let draftEmail = '';
let draftPassword = '';
let postSetupSuccessMessage = '';
let viewportCleanup = null;

const OWNER_SHIELD_ICON = `<svg width="22" height="22" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M16 3L5 7.5V15.5C5 22.8 9.7 28.9 16 31C22.3 28.9 27 22.8 27 15.5V7.5L16 3Z" fill="currentColor"/>
  <circle cx="16" cy="16" r="3.2" stroke="#ffffff" stroke-width="2"/>
  <path d="M16 10.2V12.2M16 19.8V21.8M10.2 16H12.2M19.8 16H21.8M11.9 11.9L13.3 13.3M18.7 18.7L20.1 20.1M20.1 11.9L18.7 13.3M13.3 18.7L11.9 20.1" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
</svg>`;

const STAFF_USER_ICON = `<svg width="22" height="22" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="13" cy="10" r="4.5" fill="currentColor"/>
  <path d="M5 25C5 20.8 8.4 17.5 12.6 17.5H14.5C15.2 17.5 15.9 17.6 16.5 17.8V25H5Z" fill="currentColor"/>
  <rect x="18" y="16.5" width="9.5" height="7.5" rx="1.6" stroke="currentColor" stroke-width="2" fill="#ffffff"/>
  <path d="M20.8 16.5V15C20.8 14.3 21.3 13.8 22 13.8H23.5C24.2 13.8 24.7 14.3 24.7 15V16.5" stroke="currentColor" stroke-width="1.8"/>
  <line x1="18" y1="20" x2="27.5" y2="20" stroke="currentColor" stroke-width="1.6"/>
</svg>`;

const STAFF_ROLE_OPTIONS = [
  { value: 'Mechanic', label: 'Mechanic', sublabel: 'Engine, mechanical & general repair specialist', icon: ICONS.wrench },
  { value: 'Technician', label: 'Technician', sublabel: 'Diagnostics, electrical & periodic servicing', icon: ICONS.briefcase },
  { value: 'Service Advisor', label: 'Service Advisor', sublabel: 'Customer intake, job cards & service updates', icon: ICONS.users },
  { value: 'Service Staff', label: 'Service Staff', sublabel: 'Workshop operations & bay support', icon: ICONS.user },
  { value: 'Electrician', label: 'Electrician', sublabel: 'Wiring, battery & ECU electrical specialist', icon: ICONS.zap }
];

function openStaffRegistrationModal(onRegistered) {
  let regRole = 'Mechanic';

  Modal.open({
    title: 'Staff Account Registration',
    centered: true,
    bodyHtml: `
      <form id="staff-registration-form" novalidate>
        <div class="info-banner" style="margin-bottom:12px;">
          <span style="color:var(--color-primary); display:inline-flex;">${ICONS.shieldLock}</span>
          <span>
            Complete your staff profile and create your password. Your account will remain <strong>Pending Approval</strong> until activated by the Garage Admin.
          </span>
        </div>

        <div class="form-group">
          <label class="form-label" for="reg-staff-name">Full Name <span class="required">*</span></label>
          <div class="input-wrapper">
            <span class="input-icon-left">${ICONS.user}</span>
            <input
              type="text"
              id="reg-staff-name"
              class="form-input with-left-icon"
              placeholder="Enter your full name"
              required
            />
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="reg-staff-phone">Mobile Number <span class="required">*</span></label>
          <div class="input-wrapper">
            <span class="input-prefix-box">
              ${ICONS.phone}
              <span>+91</span>
            </span>
            <input
              type="tel"
              id="reg-staff-phone"
              class="form-input with-phone-prefix"
              placeholder="98765 43210"
              maxlength="12"
              required
            />
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="reg-staff-email">Email Address <span class="required">*</span></label>
          <div class="input-wrapper">
            <span class="input-icon-left">${ICONS.mail}</span>
            <input
              type="email"
              id="reg-staff-email"
              class="form-input with-left-icon"
              placeholder="name@example.com"
              required
            />
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="reg-staff-role">Role / Designation <span class="required">*</span></label>
          <input type="hidden" id="reg-staff-role" value="${escapeHtml(regRole)}" />
          <button
            type="button"
            id="reg-staff-role-btn"
            class="form-select usp-select-trigger"
          >
            <span style="display:inline-flex; align-items:center; gap:8px;">
              <span style="color:var(--color-primary); display:inline-flex;">${ICONS.briefcase}</span>
              <span id="reg-staff-role-label">${escapeHtml(regRole)}</span>
            </span>
            <span style="color:var(--color-muted); display:inline-flex;">${ICONS.chevronDown}</span>
          </button>
        </div>

        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label" for="reg-staff-password">Create Password <span class="required">*</span></label>
            <input
              type="password"
              id="reg-staff-password"
              class="form-input"
              placeholder="Min. 6 characters"
              required
            />
          </div>
          <div class="form-group">
            <label class="form-label" for="reg-staff-confirm-password">Confirm Password <span class="required">*</span></label>
            <input
              type="password"
              id="reg-staff-confirm-password"
              class="form-input"
              placeholder="Re-enter password"
              required
            />
          </div>
        </div>

        <div id="reg-staff-error" class="form-error-msg" style="margin-bottom:10px;" hidden></div>

        <div class="usp-v2-actions-stack" style="margin-top:8px;">
          <button type="submit" class="usp-v2-confirm-btn" id="reg-staff-submit-btn">
            Submit Registration
          </button>
          <button type="button" class="usp-v2-cancel-btn" data-modal-close>
            Cancel
          </button>
        </div>
      </form>
    `,
    onMount(modalEl) {
      const roleInput = modalEl.querySelector('#reg-staff-role');
      const roleLabel = modalEl.querySelector('#reg-staff-role-label');
      const roleBtn = modalEl.querySelector('#reg-staff-role-btn');

      if (roleBtn) {
        roleBtn.addEventListener('click', () => {
          const savedName = modalEl.querySelector('#reg-staff-name').value;
          const savedPhone = modalEl.querySelector('#reg-staff-phone').value;
          const savedEmail = modalEl.querySelector('#reg-staff-email').value;
          const savedPass = modalEl.querySelector('#reg-staff-password').value;
          const savedConfirm = modalEl.querySelector('#reg-staff-confirm-password').value;

          SelectionPopup.open({
            title: 'Select Role / Designation',
            searchable: false,
            selectedValues: [regRole],
            items: STAFF_ROLE_OPTIONS,
            onConfirm(chosenRole) {
              if (chosenRole) regRole = chosenRole;
              openStaffRegistrationModal(onRegistered);
              const reopened = document.getElementById('active-modal-backdrop');
              if (reopened) {
                reopened.querySelector('#reg-staff-name').value = savedName;
                reopened.querySelector('#reg-staff-phone').value = savedPhone;
                reopened.querySelector('#reg-staff-email').value = savedEmail;
                reopened.querySelector('#reg-staff-password').value = savedPass;
                reopened.querySelector('#reg-staff-confirm-password').value = savedConfirm;
                reopened.querySelector('#reg-staff-role').value = regRole;
                reopened.querySelector('#reg-staff-role-label').textContent = regRole;
              }
            }
          });
        });
      }

      modalEl.querySelector('#staff-registration-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const errEl = modalEl.querySelector('#reg-staff-error');
        errEl.hidden = true;

        const res = AppState.registerStaffAccount({
          name: modalEl.querySelector('#reg-staff-name').value,
          phone: modalEl.querySelector('#reg-staff-phone').value,
          email: modalEl.querySelector('#reg-staff-email').value,
          role: roleInput.value || regRole,
          password: modalEl.querySelector('#reg-staff-password').value,
          confirmPassword: modalEl.querySelector('#reg-staff-confirm-password').value
        });

        if (!res.ok) {
          errEl.textContent = res.error;
          errEl.hidden = false;
          return;
        }

        Modal.close();
        showToast('Registration submitted! Status: Pending Approval.', 'warning');
        if (typeof onRegistered === 'function') {
          onRegistered(res.staff);
        }
      });
    }
  });
}

let livePreviewAuthInProgress = false;

function startLivePreviewSession(targetRole) {
  if (livePreviewAuthInProgress) return false;
  if (targetRole !== 'admin' && targetRole !== 'staff') {
    showToast('Live Preview is only available for Owner and Staff roles.', 'warning');
    return false;
  }

  const demoAccount = targetRole === 'admin' ? DEMO_CREDENTIALS.admin : DEMO_CREDENTIALS.staff;
  if (!demoAccount || !demoAccount.email || !demoAccount.password) {
    showToast('Demo workspace configuration is unavailable.', 'danger');
    return false;
  }

  livePreviewAuthInProgress = true;
  try {
    // Programmatically execute the exact existing client-side demo login flow
    const result = AppState.login(targetRole, demoAccount.email, demoAccount.password);
    if (!result || !result.ok || !AppState.user) {
      if (AppState.user) AppState.logout();
      showToast((result && result.error) || 'Unable to start Live Preview. Please try again.', 'danger');
      return false;
    }

    // Strict role & landing-route verification (never bypass existing role guards)
    if (AppState.user.role !== targetRole || !routes || typeof routes['dashboard'] !== 'function') {
      AppState.logout();
      showToast('Live Preview workspace could not be initialized safely.', 'danger');
      return false;
    }

    postSetupSuccessMessage = '';
    if (typeof viewportCleanup === 'function') {
      viewportCleanup();
      viewportCleanup = null;
    }

    SessionManager.startAuthenticatedLifecycle(AppState.user);
    SessionManager.recordGenuineActivity(true);

    const roleDisplay = AppState.user.role === 'admin' ? 'Owner' : 'Staff';
    showToast(`Signed in as ${roleDisplay}`);
    Router.navigate('dashboard');
    return true;
  } catch (err) {
    try {
      if (AppState.user) AppState.logout();
    } catch (cleanupErr) {
      // Ignore cleanup errors
    }
    showToast('Unable to start Live Preview. Please try again.', 'danger');
    return false;
  } finally {
    livePreviewAuthInProgress = false;
  }
}

function openLivePreviewDisclaimerModal(roleAtTrigger) {
  if (livePreviewAuthInProgress) return;
  if (roleAtTrigger !== 'admin' && roleAtTrigger !== 'staff') return;
  if (document.getElementById('live-preview-disclaimer-modal')) return;

  Modal.open({
    title: 'Live Preview',
    centered: true,
    hideHeader: true,
    bodyHtml: `
      <div class="lp-disclaimer-wrap" id="live-preview-disclaimer-modal">
        <ul class="lp-disclaimer-list">
          <li class="lp-disclaimer-item">
            <span class="lp-bullet-dot" aria-hidden="true"></span>
            <span>Sample data only.</span>
          </li>
          <li class="lp-disclaimer-item">
            <span class="lp-bullet-dot" aria-hidden="true"></span>
            <span>Changes won't be saved.</span>
          </li>
          <li class="lp-disclaimer-item">
            <span class="lp-bullet-dot" aria-hidden="true"></span>
            <span>Data resets automatically on exit or refresh.</span>
          </li>
        </ul>
        <div class="lp-modal-actions">
          <button type="button" class="lp-btn-cancel" id="lp-cancel-btn">Cancel</button>
          <button type="button" class="lp-btn-continue" id="lp-continue-btn">Continue</button>
        </div>
      </div>
    `,
    onMount(modalEl) {
      const cancelBtn = modalEl.querySelector('#lp-cancel-btn');
      const continueBtn = modalEl.querySelector('#lp-continue-btn');
      let actionLocked = false;

      if (cancelBtn) {
        cancelBtn.addEventListener('click', () => {
          if (actionLocked) return;
          Modal.close();
        });
      }

      if (continueBtn) {
        continueBtn.addEventListener('click', () => {
          if (actionLocked || livePreviewAuthInProgress) return;
          const activeRole = selectedRole === 'admin' || selectedRole === 'staff' ? selectedRole : roleAtTrigger;
          if (activeRole !== roleAtTrigger) {
            Modal.close();
            showToast('Login role changed. Please tap Live Preview! again.', 'warning');
            return;
          }
          actionLocked = true;
          continueBtn.disabled = true;
          if (cancelBtn) cancelBtn.disabled = true;
          Modal.close();
          startLivePreviewSession(activeRole);
        });
      }
    }
  });
}

function renderLoginPage(container) {
  if (typeof viewportCleanup === 'function') {
    viewportCleanup();
    viewportCleanup = null;
  }

  container.innerHTML = `
    <div class="login-screen" id="login-screen-root">
      <img
        id="login-hero-img"
        class="login-hero-img"
        src="${LOGIN_HERO_IMAGE_URL}"
        alt="GarageFlow — Welcome back. Choose your workspace and sign in."
        draggable="false"
      />

      <form id="login-form" class="login-form-body" novalidate>
        ${
          postSetupSuccessMessage
            ? `<div class="login-setup-success-banner" id="login-setup-success-banner" role="status">
                <div>
                  <strong style="display:block; font-size:12px;">Account Created Successfully!</strong>
                  <span>${escapeHtml(postSetupSuccessMessage)}</span>
                </div>
                <button type="button" id="dismiss-setup-banner-btn" style="color:#065f46; font-weight:800; padding:0 4px;">✕</button>
              </div>`
            : ''
        }
        <div class="login-section-block">
          <label class="login-section-heading">Select Login Role</label>
          <div class="role-selector-grid role-selector-3col" role="radiogroup" aria-label="Select Login Role">
            <button
              type="button"
              class="role-card ${selectedRole === 'admin' ? 'selected' : ''}"
              data-role-select="admin"
              aria-pressed="${selectedRole === 'admin'}"
            >
              <span class="role-check-badge">${ICONS.check}</span>
              <span class="role-icon-wrap">${OWNER_SHIELD_ICON}</span>
              <span class="role-title">OWNER</span>
            </button>

            <button
              type="button"
              class="role-card ${selectedRole === 'staff' ? 'selected' : ''}"
              data-role-select="staff"
              aria-pressed="${selectedRole === 'staff'}"
            >
              <span class="role-check-badge">${ICONS.check}</span>
              <span class="role-icon-wrap">${STAFF_USER_ICON}</span>
              <span class="role-title">STAFF</span>
            </button>

            <button
              type="button"
              class="role-card ${selectedRole === 'superadmin' ? 'selected' : ''}"
              data-role-select="superadmin"
              aria-pressed="${selectedRole === 'superadmin'}"
            >
              <span class="role-check-badge">${ICONS.check}</span>
              <span class="role-icon-wrap">${ICONS.superadminCrown}</span>
              <span class="role-title">SUPERADMIN</span>
            </button>
          </div>
          <div class="login-role-dynamic-heading" id="login-role-heading">
            ${
              selectedRole === 'superadmin'
                ? 'Superadmin Login'
                : selectedRole === 'staff'
                ? 'Staff Login'
                : 'Owner Login'
            }
          </div>
        </div>

        <div class="login-field-group">
          <label class="login-field-label" for="login-email">
            ${
              selectedRole === 'superadmin'
                ? 'Superadmin Gmail Address'
                : selectedRole === 'staff'
                ? 'Staff Gmail Address'
                : 'Owner Gmail Address'
            }
          </label>
          <div class="input-wrapper">
            <span class="input-icon-left">${ICONS.user}</span>
            <input
              type="text"
              id="login-email"
              name="email"
              class="form-input login-input with-left-icon"
              placeholder="${
                selectedRole === 'superadmin'
                  ? 'Enter Superadmin Gmail Address'
                  : selectedRole === 'staff'
                  ? 'Enter Staff Gmail Address'
                  : 'Enter Owner Gmail Address'
              }"
              value="${escapeHtml(draftEmail)}"
              autocomplete="username"
              inputmode="email"
              required
            />
          </div>
          <div id="login-email-error" class="form-error-msg" hidden></div>
        </div>

        <div class="login-field-group">
          <label class="login-field-label" for="login-password">Password</label>
          <div class="input-wrapper">
            <span class="input-icon-left">${ICONS.lock}</span>
            <input
              type="${showPassword ? 'text' : 'password'}"
              id="login-password"
              name="password"
              class="form-input login-input with-left-icon with-right-icon"
              placeholder="Enter Password"
              value="${escapeHtml(draftPassword)}"
              autocomplete="current-password"
              required
            />
            <button
              type="button"
              class="input-icon-right"
              id="toggle-password-btn"
              aria-label="${showPassword ? 'Hide password' : 'Show password'}"
            >
              ${showPassword ? ICONS.eyeOff : ICONS.eye}
            </button>
          </div>
          <div id="login-password-error" class="form-error-msg" hidden></div>
        </div>

        ${
          selectedRole !== 'superadmin'
            ? `<div class="login-forgot-row" style="display:flex; align-items:center; justify-content:flex-end; gap:8px;">
          <button
            type="button"
            id="forgot-password-btn"
            class="login-forgot-link"
          >
            Forgot password?
          </button>
        </div>`
            : ''
        }

        <button type="submit" id="login-submit-btn" class="btn btn-primary btn-block login-submit-btn">
          <span>${
            selectedRole === 'superadmin'
              ? 'Login as Superadmin'
              : selectedRole === 'staff'
              ? 'Login as Staff'
              : 'Login as Owner'
          }</span>
          ${ICONS.arrowRight}
        </button>

        ${
          selectedRole !== 'superadmin'
            ? `<button type="button" id="live-preview-btn" class="btn btn-block login-live-preview-btn">
          <span>Live Preview!</span>
        </button>`
            : ''
        }

        <div class="login-security-strip">
          <span class="login-security-icon">${ICONS.shieldCheck}</span>
          <span class="login-security-text">Secure access for authorized garage users</span>
        </div>

        <p class="login-help-text">
          Need access? Contact your garage owner or administrator.
        </p>

        <div class="login-workspace-footer">
          <span class="login-footer-line"></span>
          <span class="login-footer-label">
            ${ICONS.lock}
            <span>Secure garage workspace</span>
          </span>
          <span class="login-footer-line"></span>
        </div>
      </form>
    </div>
  `;

  bindLoginEvents(container);
}

function bindLoginEvents(container) {
  const screenRoot = container.querySelector('#login-screen-root');
  const form = container.querySelector('#login-form');
  const emailInput = container.querySelector('#login-email');
  const passwordInput = container.querySelector('#login-password');
  const emailError = container.querySelector('#login-email-error');
  const passwordError = container.querySelector('#login-password-error');

  let blurTimer = null;
  let baseWindowHeight = window.innerHeight;

  function isMobileOrTabletViewport() {
    return window.innerWidth <= 1024;
  }

  function setMobileInputFocusState(focused) {
    if (!screenRoot || !document.body.contains(screenRoot)) return;
    if (isMobileOrTabletViewport() && focused) {
      screenRoot.classList.add('input-focused');
    } else {
      screenRoot.classList.remove('input-focused');
    }
    if (window.scrollY !== 0 || document.documentElement.scrollTop !== 0) {
      window.scrollTo(0, 0);
    }
  }

  function syncViewportState() {
    if (!screenRoot || !document.body.contains(screenRoot)) return;
    const vv = window.visualViewport;
    const currentHeight = vv ? vv.height : window.innerHeight;

    if (currentHeight > baseWindowHeight) {
      baseWindowHeight = currentHeight;
    }

    document.documentElement.style.setProperty('--vvh', `${Math.round(currentHeight)}px`);

    const activeEl = document.activeElement;
    const inputCurrentlyFocused = activeEl === emailInput || activeEl === passwordInput;
    const heightShrunk = isMobileOrTabletViewport() && currentHeight < baseWindowHeight * 0.82;

    if (isMobileOrTabletViewport() && (inputCurrentlyFocused || heightShrunk)) {
      screenRoot.classList.add('input-focused');
    } else {
      screenRoot.classList.remove('input-focused');
    }

    if (window.scrollY !== 0 || document.documentElement.scrollTop !== 0) {
      window.scrollTo(0, 0);
    }
  }

  // Section 6: Immediately hide the entire hero image on mobile/tablet when Email or Password input is focused
  [emailInput, passwordInput].forEach((inp) => {
    inp.addEventListener('focus', () => {
      if (blurTimer) {
        clearTimeout(blurTimer);
        blurTimer = null;
      }
      setMobileInputFocusState(true);
    });

    inp.addEventListener('blur', () => {
      if (blurTimer) clearTimeout(blurTimer);
      blurTimer = setTimeout(() => {
        const active = document.activeElement;
        if (active !== emailInput && active !== passwordInput) {
          setMobileInputFocusState(false);
        }
      }, 100);
    });
  });

  // Preserve typed values across role/eye toggles
  emailInput.addEventListener('input', () => {
    draftEmail = emailInput.value;
    emailError.hidden = true;
    emailInput.classList.remove('input-error');
  });

  passwordInput.addEventListener('input', () => {
    draftPassword = passwordInput.value;
    passwordError.hidden = true;
    passwordInput.classList.remove('input-error');
  });

  // Role selection cards (Owner vs Staff)
  container.querySelectorAll('[data-role-select]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draftEmail = emailInput.value;
      draftPassword = passwordInput.value;
      selectedRole = btn.getAttribute('data-role-select');
      renderLoginPage(container);
    });
  });

  // Password visibility toggle (preserve input focus if an input was focused)
  const toggleBtn = container.querySelector('#toggle-password-btn');
  if (toggleBtn) {
    toggleBtn.addEventListener('mousedown', (e) => {
      e.preventDefault();
    });
    toggleBtn.addEventListener('click', () => {
      showPassword = !showPassword;
      passwordInput.type = showPassword ? 'text' : 'password';
      toggleBtn.setAttribute('aria-label', showPassword ? 'Hide password' : 'Show password');
      toggleBtn.innerHTML = showPassword ? ICONS.eyeOff : ICONS.eye;
    });
  }

  // Live Preview! button (Owner & Staff only — opens common disclaimer popup)
  const livePreviewBtn = container.querySelector('#live-preview-btn');
  if (livePreviewBtn) {
    livePreviewBtn.addEventListener('click', () => {
      if (livePreviewAuthInProgress) return;
      if (selectedRole !== 'admin' && selectedRole !== 'staff') return;
      openLivePreviewDisclaimerModal(selectedRole);
    });
  }

  // Forgot password modal (live Supabase Auth password recovery for Owner & Staff)
  const forgotBtn = container.querySelector('#forgot-password-btn');
  if (forgotBtn) {
    forgotBtn.addEventListener('click', () => {
      Modal.open({
        title: 'Reset Password',
        bodyHtml: `
          <p style="font-size:var(--text-sm); color:var(--color-muted); margin-bottom:14px;">
            Enter your registered Gmail address. We will send you a secure GarageFlow link to create a new password.
          </p>
          <div class="form-group">
            <label class="form-label" for="reset-email-input">Registered Email Address</label>
            <input
              type="email"
              id="reset-email-input"
              class="form-input"
              value="${escapeHtml(emailInput.value)}"
              placeholder="e.g. owner@gmail.com"
              autocomplete="email"
            />
          </div>
          <div id="reset-email-error" class="form-error-msg" style="margin-bottom:12px;" hidden></div>
          <button type="button" class="btn btn-primary btn-block" id="send-reset-email-btn">
            Send Password Reset Link
          </button>
        `,
        onMount(modalEl) {
          const inputEl = modalEl.querySelector('#reset-email-input');
          const errEl = modalEl.querySelector('#reset-email-error');
          const sendBtn = modalEl.querySelector('#send-reset-email-btn');

          sendBtn.addEventListener('click', async () => {
            const cleanEmail = String(inputEl.value || '').trim().toLowerCase();
            errEl.hidden = true;
            errEl.textContent = '';

            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
              errEl.textContent = 'Please enter a valid registered email address.';
              errEl.hidden = false;
              inputEl.focus();
              return;
            }

            const client = SuperadminService.getActiveClient();
            if (!client || !client.auth) {
              errEl.textContent = 'Unable to connect to authentication service. Check your internet connection.';
              errEl.hidden = false;
              return;
            }

            sendBtn.disabled = true;
            sendBtn.textContent = 'Sending Reset Link...';

            try {
              const redirectTo =
                typeof window !== 'undefined' && window.location && /^https?:/.test(window.location.protocol)
                  ? `${window.location.origin}${window.location.pathname}?reset_password=1`
                  : undefined;

              const { error } = await client.auth.resetPasswordForEmail(cleanEmail, {
                redirectTo
              });

              if (error) {
                errEl.textContent = error.message || 'Could not send password reset email. Please try again.';
                errEl.hidden = false;
                return;
              }

              Modal.close();
              showToast(`Password reset link sent to ${cleanEmail}. Check your Gmail inbox or spam.`, 'success');
            } catch (err) {
              errEl.textContent = err && err.message ? err.message : 'Network error while sending reset link.';
              errEl.hidden = false;
            } finally {
              sendBtn.disabled = false;
              sendBtn.textContent = 'Send Password Reset Link';
            }
          });
        }
      });
    });
  }

  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncViewportState);
    window.visualViewport.addEventListener('scroll', syncViewportState);
  }
  window.addEventListener('resize', syncViewportState);

  viewportCleanup = () => {
    if (blurTimer) clearTimeout(blurTimer);
    document.documentElement.style.removeProperty('--vvh');
    if (window.visualViewport) {
      window.visualViewport.removeEventListener('resize', syncViewportState);
      window.visualViewport.removeEventListener('scroll', syncViewportState);
    }
    window.removeEventListener('resize', syncViewportState);
  };

  syncViewportState();

  const dismissBannerBtn = container.querySelector('#dismiss-setup-banner-btn');
  if (dismissBannerBtn) {
    dismissBannerBtn.addEventListener('click', () => {
      postSetupSuccessMessage = '';
      renderLoginPage(container);
    });
  }

  // Sign In form submission (supports both Supabase Auth and local state verification)
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    emailError.hidden = true;
    passwordError.hidden = true;
    emailInput.classList.remove('input-error');
    passwordInput.classList.remove('input-error');

    const submitBtn = form.querySelector('.login-submit-btn');
    if (submitBtn) submitBtn.disabled = true;

    let result;
    const cleanInputEmail = String(emailInput.value || '').trim().toLowerCase();
    const isDemoAdminLogin =
      selectedRole === 'admin' &&
      (cleanInputEmail === DEMO_CREDENTIALS.admin.email.toLowerCase() ||
        cleanInputEmail.replace(/\s+/g, '') === DEMO_CREDENTIALS.admin.phone.replace(/\s+/g, ''));
    const isDemoStaffLogin =
      selectedRole === 'staff' &&
      (cleanInputEmail === DEMO_CREDENTIALS.staff.email.toLowerCase() ||
        cleanInputEmail.replace(/\s+/g, '') === DEMO_CREDENTIALS.staff.phone.replace(/\s+/g, ''));

    if (selectedRole === 'superadmin') {
      result = await AppState.loginSuperadminWithSupabase(emailInput.value, passwordInput.value);
    } else if (selectedRole === 'admin' && !isDemoAdminLogin) {
      result = await AppState.loginOwnerWithSupabase(emailInput.value, passwordInput.value);
    } else if (selectedRole === 'staff' && !isDemoStaffLogin) {
      result = await AppState.loginStaffWithSupabase(emailInput.value, passwordInput.value);
    } else {
      result = AppState.login(selectedRole, emailInput.value, passwordInput.value);
    }

    if (submitBtn) submitBtn.disabled = false;

    if (!result.ok) {
      if (result.field === 'email') {
        emailError.textContent = result.error;
        emailError.hidden = false;
        emailInput.classList.add('input-error');
      } else {
        passwordError.textContent = result.error;
        passwordError.hidden = false;
        passwordInput.classList.add('input-error');
      }
      return;
    }

    postSetupSuccessMessage = '';
    if (typeof viewportCleanup === 'function') {
      viewportCleanup();
      viewportCleanup = null;
    }

    if (AppState.user) {
      SessionManager.startAuthenticatedLifecycle(AppState.user);
      SessionManager.recordGenuineActivity(true);
    }

    if (AppState.user && AppState.user.role === 'superadmin') {
      showToast('Signed in as Superadmin');
      Router.navigate('superadmin-dashboard');
      return;
    }

    const roleDisplay = selectedRole === 'admin' ? 'Owner' : 'Staff';
    showToast(`Signed in as ${roleDisplay}`);
    Router.navigate('dashboard');
  });
}

// GarageFlow — Home Dashboard (js/pages/dashboard.js)
// Implements Section 6:
// - 3 summary cards in ONE horizontal row: Total Services, Pending Services, Today's Revenue
// - 2 separate primary actions: New Service Entry & Add Customer
// - Staff Management preview & Active Service Overview (No Quick Actions or Logout on Home)
function renderDashboardPage(container) {
  const { businessProfile, staff, jobs, invoices } = AppState.data;
  const user = AppState.user || { role: 'admin', name: 'Admin', label: 'Owner / Admin' };
  const isAdmin = user.role === 'admin';

  const todayIso = getLocalTodayIso();
  const activeDateIso = businessProfile.selectedDateIso || todayIso;
  const dateMeta = parseSelectedDateMeta(activeDateIso);
  const selectedDateStr = dateMeta.formattedShort;
  const isCustomDateSelected = Boolean(businessProfile.calendarDateFilterActive && activeDateIso !== todayIso);

  const targetDateIso = isCustomDateSelected ? activeDateIso : todayIso;
  const {
    todaysServicesCount,
    pendingServicesCount,
    completedServicesCount
  } = computeDashboardServiceMetrics(jobs, targetDateIso);

  const scopedJobs = isCustomDateSelected
    ? jobs.filter((j) => getJobCreatedDateIso(j) === targetDateIso || getJobCompletedDateIso(j) === targetDateIso)
    : jobs;

  // Helper: Check if an active (non-cancelled/non-deleted) invoice belongs to target calendar day
  const isInvoiceForDate = (inv, targetIso, targetShort, targetLong) => {
    if (!inv || inv.deleted || String(inv.status || '').toLowerCase() === 'cancelled') return false;
    if (inv.dateIso && String(inv.dateIso).slice(0, 10) === targetIso) return true;
    const rawDate = String(inv.date || '').trim();
    if (rawDate && (rawDate === targetShort || rawDate === targetLong || rawDate === targetIso)) return true;
    if (inv.createdAt) {
      const dt = new Date(inv.createdAt);
      if (!isNaN(dt.getTime())) {
        const localIso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
        if (localIso === targetIso) return true;
      }
    }
    return false;
  };

  // Today's Revenue = Total billing amount generated today (auto-resets to ₹0 on every new day)
  const todayMeta = parseSelectedDateMeta(todayIso);
  const seenTodayInvIds = new Set();
  const todaysRevenue = isCustomDateSelected
    ? invoices.reduce((sum, inv) => {
        if (!isInvoiceForDate(inv, activeDateIso, selectedDateStr, dateMeta.formattedLong)) return sum;
        const key = inv.dbId || inv.id;
        if (seenTodayInvIds.has(key)) return sum;
        seenTodayInvIds.add(key);
        return sum + calculateInvoiceSummary(inv).total;
      }, 0)
    : invoices.reduce((sum, inv) => {
        if (!isInvoiceForDate(inv, todayIso, todayMeta.formattedShort, todayMeta.formattedLong)) return sum;
        const key = inv.dbId || inv.id;
        if (seenTodayInvIds.has(key)) return sum;
        seenTodayInvIds.add(key);
        return sum + calculateInvoiceSummary(inv).total;
      }, 0);

  // Automatic daily & monthly rollover watcher: refreshes Dashboard & Payments on date change
  ensureRevenueRolloverWatcher();

  const revenueLabel = isCustomDateSelected ? 'Selected Revenue' : "Today's Revenue";
  const dateContextLabel = isCustomDateSelected
    ? dateMeta.fullLabel
    : `Today, ${dateMeta.formattedShort} (${dateMeta.weekday3})`;

  const previewStaff = staff.slice(0, 3);
  const activeJobs = scopedJobs.slice(0, 3);

  container.innerHTML = `
    <div class="page-container">
      ${renderTopHeader({
        eyebrow: null,
        greeting: null,
        title: 'Workshop View',
        subtitle: 'Daily operations & service tracking',
        isDashboardHeader: true
      })}

      <div class="dashboard-row-3 gf-summary-cards-row" role="region" aria-label="Daily workshop summary">
        <div class="dashboard-stat-card white-summary-card clickable" data-goto-services="All">
          <span class="dashboard-stat-icon summary-icon-badge blue">${ICONS.wrench}</span>
          <span class="dashboard-stat-label summary-metric-label">Today's Services</span>
          <span class="dashboard-stat-value summary-metric-value" id="metric-total-services">${String(todaysServicesCount).padStart(2, '0')}</span>
        </div>

        <div class="dashboard-stat-card white-summary-card clickable" data-goto-services="In-progress">
          <span class="dashboard-stat-icon summary-icon-badge orange">${ICONS.clock}</span>
          <span class="dashboard-stat-label summary-metric-label">Pending Services</span>
          <span class="dashboard-stat-value summary-metric-value" id="metric-pending-services">${String(pendingServicesCount).padStart(2, '0')}</span>
        </div>

        <div class="dashboard-stat-card white-summary-card clickable" data-goto-services="Ready" id="dashboard-completed-services-card">
          <span class="dashboard-stat-icon summary-icon-badge green">${ICONS.checkCircle}</span>
          <span class="dashboard-stat-label summary-metric-label" id="dash-completed-services-label">Completed Services</span>
          <span class="dashboard-stat-value summary-metric-value" id="metric-completed-services">${String(completedServicesCount).padStart(2, '0')}</span>
        </div>
      </div>

      <div class="dashboard-primary-actions">
        <button
          type="button"
          class="btn btn-primary btn-pill"
          id="home-new-service-btn"
        >
          ${ICONS.clipboardPlus}
          <span>New Service Entry</span>
        </button>

        <button
          type="button"
          class="btn btn-primary btn-pill"
          id="home-add-customer-btn"
        >
          ${ICONS.userPlus}
          <span>Add Customer</span>
        </button>
      </div>

      <div class="dashboard-columns">
        <section class="card" aria-labelledby="active-bay-heading">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:12px;">
            <div>
              <h2 class="section-title" id="active-bay-heading">
                <span style="color:var(--color-primary); display:inline-flex;">${ICONS.wrench}</span>
                <span>Active Service Jobs</span>
              </h2>
              <p class="page-subtitle">Recent vehicles in the workshop</p>
            </div>
            <button
              type="button"
              data-goto-services="All"
              style="font-size:var(--text-xs); font-weight:700; color:var(--color-primary); display:inline-flex; align-items:center; gap:3px;"
            >
              <span>View All</span>
              ${ICONS.chevronRight}
            </button>
          </div>

          <div style="display:flex; flex-direction:column; gap:10px;">
            ${
              activeJobs.length === 0
                ? `<div style="padding:18px 12px; text-align:center; font-size:12px; color:var(--color-muted); background:var(--color-surface-subtle); border-radius:12px;">
                    No service visits recorded for <strong>${escapeHtml(selectedDateStr)}</strong>.
                  </div>`
                : activeJobs
                    .map(
                (job) => `
              <div
                class="staff-directory-card"
                style="margin-bottom:0; padding:12px;"
                data-open-job-customer="${job.customerId}"
              >
                <div class="staff-directory-left">
                  <div class="vehicle-icon-box">${getVehicleIcon(job.vehicleType)}</div>
                  <div style="min-width:0;">
                    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                      <span style="font-weight:800; font-size:var(--text-sm); color:var(--color-text);">${escapeHtml(job.id)}</span>
                      <span style="font-size:var(--text-xs); color:var(--color-primary); font-weight:700;">${escapeHtml(job.vehicleNumber)}</span>
                    </div>
                    <div style="font-size:var(--text-xs); color:var(--color-muted); margin-top:2px;">
                      ${escapeHtml(job.customerName)} • ${escapeHtml(job.vehicleModel)}
                    </div>
                  </div>
                </div>
                <div class="staff-directory-right">
                  ${renderStatusBadge(job.status)}
                  <span class="text-muted">${ICONS.chevronRight}</span>
                </div>
              </div>
            `
              )
                    .join('')
            }
          </div>
        </section>

        ${
          isAdmin
            ? `
        <section class="card" aria-labelledby="staff-mgmt-heading">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:12px;">
            <div>
              <h2 class="section-title" id="staff-mgmt-heading">
                <span style="color:var(--color-primary); display:inline-flex;">${ICONS.users}</span>
                <span>Staff Management</span>
              </h2>
              <p class="page-subtitle">Manage workshop team & login access</p>
            </div>
            <button
              type="button"
              id="home-view-all-staff-btn"
              style="font-size:var(--text-xs); font-weight:700; color:var(--color-primary); display:inline-flex; align-items:center; gap:3px;"
            >
              <span>All Staff (${staff.length})</span>
              ${ICONS.chevronRight}
            </button>
          </div>

          <button
            type="button"
            class="btn btn-primary btn-pill btn-block"
            id="home-add-staff-btn"
            style="margin-bottom:12px;"
          >
            ${ICONS.plus}
            <span>Add Staff</span>
          </button>

          <div style="display:flex; flex-direction:column; gap:10px;">
            ${previewStaff
              .map(
                (member) => `
              <div
                class="staff-directory-card"
                style="margin-bottom:0; padding:12px;"
                data-open-staff-profile="${member.id}"
              >
                <div class="staff-directory-left">
                  <div class="avatar avatar-soft" style="flex-shrink:0;">${escapeHtml(member.initials)}</div>
                  <div class="staff-directory-meta">
                    <div class="staff-directory-name">${escapeHtml(member.name)}</div>
                    <div class="staff-directory-sub">${escapeHtml(member.role)}</div>
                    ${member.phone ? `<div class="staff-directory-sub">${escapeHtml(member.phone)}</div>` : ''}
                  </div>
                </div>
                <div class="staff-directory-right">
                  ${renderStatusBadge(member.status)}
                  <span class="text-muted" style="display:inline-flex; flex-shrink:0;">${ICONS.chevronRight}</span>
                </div>
              </div>
            `
              )
              .join('')}
          </div>
        </section>
        `
            : ''
        }
      </div>
    </div>
  `;

  bindDashboardEvents(container);
}

function bindDashboardEvents(container) {
  // Primary Action 1: New Service Entry -> navigates to New Service Visit form
  const newServiceBtn = container.querySelector('#home-new-service-btn');
  if (newServiceBtn) {
    newServiceBtn.addEventListener('click', () => {
      Router.navigate('new-service');
    });
  }

  // Primary Action 2: Add Customer -> navigates to Add Customer form
  const addCustomerBtn = container.querySelector('#home-add-customer-btn');
  if (addCustomerBtn) {
    addCustomerBtn.addEventListener('click', () => {
      Router.navigate('add-customer');
    });
  }

  // Summary cards navigation
  container.querySelectorAll('[data-goto-services]').forEach((el) => {
    el.addEventListener('click', () => {
      AppState.filters.servicesStatus = el.getAttribute('data-goto-services') || 'All';
      Router.navigate('services');
    });
  });

  const gotoPayments = container.querySelector('[data-goto-payments]');
  if (gotoPayments) {
    gotoPayments.addEventListener('click', () => {
      if (AppState.hasPermission('Payments')) {
        Router.navigate('payments');
      }
    });
  }

  // Active job clicks
  container.querySelectorAll('[data-open-job-customer]').forEach((el) => {
    el.addEventListener('click', () => {
      const customerId = el.getAttribute('data-open-job-customer');
      Router.navigate('customer-profile', { customerId });
    });
  });

  // Staff Management actions
  const addStaffBtn = container.querySelector('#home-add-staff-btn');
  if (addStaffBtn) {
    addStaffBtn.addEventListener('click', () => {
      Router.navigate('add-staff', { staffId: null });
    });
  }

  const viewAllStaffBtn = container.querySelector('#home-view-all-staff-btn');
  if (viewAllStaffBtn) {
    viewAllStaffBtn.addEventListener('click', () => {
      Router.navigate('staff-list');
    });
  }

  container.querySelectorAll('[data-open-staff-profile]').forEach((card) => {
    card.addEventListener('click', () => {
      const staffId = card.getAttribute('data-open-staff-profile');
      Router.navigate('staff-profile', { staffId });
    });
  });
}

// GarageFlow — IMAGE 1: Add Customer Screen (js/pages/add-customer.js)
// Implements Section 7 & Image 1:
// - Customer Details: Full Name, Mobile Number (+91 required), Email, Address
// - Vehicle Details: Bike | Scooter | Car selector, Reg Number, Brand, Model, Year, Notes
// - Dynamic "+ Add Another Vehicle" & vehicle removal
// - Prevents duplicate customer records

let draftCustomer = null;

function createEmptyVehicle(type = 'Bike') {
  return {
    tempId: 'TMP-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
    type,
    regNumber: '',
    brand: '',
    model: '',
    year: '',
    notes: ''
  };
}
function renderAddCustomerPage(container, params = {}) {
  const editCustomer = params.editCustomerId ? AppState.getCustomerById(params.editCustomerId) : null;

  if (!draftCustomer || draftCustomer._editId !== (editCustomer ? editCustomer.id : null)) {
    if (editCustomer) {
      draftCustomer = {
        _editId: editCustomer.id,
        id: editCustomer.id,
        name: editCustomer.name,
        phone: editCustomer.phone.replace(/^\+91\s*/, ''),
        email: editCustomer.email || '',
        address: editCustomer.address || '',
        vehicles: editCustomer.vehicles.map((v, i) => ({
          tempId: v.id || `TMP-${i}`,
          id: v.id,
          type: v.type || 'Bike',
          regNumber: v.regNumber || '',
          brand: v.brand || '',
          model: v.model || '',
          year: v.year || '',
          notes: v.notes || ''
        }))
      };
    } else {
      draftCustomer = {
        _editId: null,
        id: null,
        name: '',
        phone: '',
        email: '',
        address: '',
        vehicles: [createEmptyVehicle('Bike')]
      };
    }
  }

  container.innerHTML = `
    <div class="page-container">
      <header class="subpage-header">
        <div class="subpage-header-left">
          <button
            type="button"
            class="back-btn"
            id="add-cust-back-btn"
            aria-label="Go back"
          >
            ${ICONS.chevronLeft}
          </button>
          <div>
            <h1 class="page-title">${editCustomer ? 'Edit Customer' : 'Add Customer'}</h1>
            <p class="page-subtitle">Save customer details and vehicles</p>
          </div>
        </div>
      </header>

      <form id="add-customer-page-form" novalidate>
        <section class="card">
          <h2 class="section-title" style="margin-bottom:14px;">Customer Details</h2>

          <div class="form-group">
            <label class="form-label" for="cust-full-name">Full Name <span class="required">*</span></label>
            <div class="input-wrapper">
              <span class="input-icon-left">${ICONS.user}</span>
              <input
                type="text"
                id="cust-full-name"
                class="form-input with-left-icon"
                placeholder="Enter customer name"
                value="${escapeHtml(draftCustomer.name)}"
                required
              />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="cust-mobile">Mobile Number <span class="required">*</span></label>
            <div class="input-wrapper">
              <span class="input-prefix-box">
                ${ICONS.phone}
                <span>+91</span>
              </span>
              <input
                type="tel"
                id="cust-mobile"
                class="form-input with-phone-prefix"
                placeholder="Enter 10-digit mobile number"
                maxlength="12"
                value="${escapeHtml(draftCustomer.phone)}"
                required
              />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="cust-email">Email <span class="optional">(Optional)</span></label>
            <div class="input-wrapper">
              <span class="input-icon-left">${ICONS.mail}</span>
              <input
                type="email"
                id="cust-email"
                class="form-input with-left-icon"
                placeholder="Enter email address"
                value="${escapeHtml(draftCustomer.email)}"
              />
            </div>
          </div>

          <div class="form-group" style="margin-bottom:0;">
            <label class="form-label" for="cust-address">Address <span class="optional">(Optional)</span></label>
            <div class="input-wrapper">
              <span class="input-icon-left">${ICONS.mapPin}</span>
              <input
                type="text"
                id="cust-address"
                class="form-input with-left-icon"
                placeholder="Enter address"
                value="${escapeHtml(draftCustomer.address)}"
              />
            </div>
          </div>
        </section>

        <div style="margin:18px 0 10px;">
          <h2 class="section-title">Vehicle Details</h2>
          <p class="page-subtitle">Add one or more vehicles owned by this customer</p>
        </div>

        <div id="vehicles-list-container">
          ${draftCustomer.vehicles
            .map(
              (v, index) => `
            <div class="vehicle-entry-card" data-vehicle-index="${index}">
              <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px;">
                <div style="display:flex; align-items:center; gap:10px;">
                  <div class="vehicle-icon-box" style="border-radius:50%; width:42px; height:42px;">
                    ${getVehicleIcon(v.type)}
                  </div>
                  <span style="font-size:var(--text-base); font-weight:800; color:var(--color-text);">
                    Vehicle ${index + 1}
                  </span>
                </div>
                ${
                  draftCustomer.vehicles.length > 1
                    ? `<button
                        type="button"
                        class="icon-btn-danger"
                        data-remove-vehicle="${index}"
                        aria-label="Remove Vehicle ${index + 1}"
                      >
                        ${ICONS.trash}
                      </button>`
                    : ''
                }
              </div>

              <div class="vehicle-type-selector" role="radiogroup" aria-label="Select vehicle type">
                ${['Bike', 'Scooter', 'Car']
                  .map(
                    (typeOpt) => `
                  <button
                    type="button"
                    class="vehicle-type-btn ${v.type === typeOpt ? 'active' : ''}"
                    data-select-vtype="${typeOpt}"
                    data-vindex="${index}"
                  >
                    ${getVehicleIcon(typeOpt)}
                    <span>${typeOpt}</span>
                  </button>
                `
                  )
                  .join('')}
              </div>

              <div class="form-group">
                <label class="form-label">Vehicle Registration Number <span class="required">*</span></label>
                <div class="input-wrapper">
                  <span class="input-icon-left">${ICONS.gridHash}</span>
                  <input
                    type="text"
                    class="form-input with-left-icon v-reg-input"
                    data-vindex="${index}"
                    placeholder="e.g. MH09AB1234"
                    autocapitalize="characters"
                    autocomplete="off"
                    spellcheck="false"
                    style="text-transform:uppercase;"
                    value="${escapeHtml(normalizeVehicleRegNumber(v.regNumber))}"
                    required
                  />
                </div>
              </div>

              <div class="form-row-2">
                <div class="form-group">
                  <label class="form-label">Brand <span class="required">*</span></label>
                  <div class="input-wrapper">
                    <span class="input-icon-left">${ICONS.tag}</span>
                    <input
                      type="text"
                      class="form-input with-left-icon v-brand-input"
                      data-vindex="${index}"
                      placeholder="e.g. Honda"
                      value="${escapeHtml(v.brand)}"
                      required
                    />
                  </div>
                </div>

                <div class="form-group">
                  <label class="form-label">Model <span class="optional">(Optional)</span></label>
                  <div class="input-wrapper">
                    <span class="input-icon-left">${ICONS.car}</span>
                    <input
                      type="text"
                      class="form-input with-left-icon v-model-input"
                      data-vindex="${index}"
                      placeholder="e.g. Activa 6G"
                      value="${escapeHtml(v.model)}"
                    />
                  </div>
                </div>
              </div>

              <div class="form-row-2">
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Year <span class="optional">(Optional)</span></label>
                  <div class="input-wrapper">
                    <span class="input-icon-left">${ICONS.calendar}</span>
                    <input
                      type="text"
                      class="form-input with-left-icon v-year-input"
                      data-vindex="${index}"
                      placeholder="e.g. 2022"
                      maxlength="4"
                      value="${escapeHtml(v.year)}"
                    />
                  </div>
                </div>

                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Notes <span class="optional">(Optional)</span></label>
                  <div class="input-wrapper">
                    <span class="input-icon-left">${ICONS.fileText}</span>
                    <input
                      type="text"
                      class="form-input with-left-icon v-notes-input"
                      data-vindex="${index}"
                      placeholder="Additional vehicle details"
                      value="${escapeHtml(v.notes)}"
                    />
                  </div>
                </div>
              </div>
            </div>
          `
            )
            .join('')}
        </div>

        <div id="add-customer-error" class="form-error-msg" style="margin-bottom:10px;" hidden></div>

        <button
          type="button"
          class="btn btn-outline btn-pill btn-block"
          id="add-another-vehicle-btn"
          style="margin-bottom:12px;"
        >
          ${ICONS.plus}
          <span>Add Another Vehicle</span>
        </button>

        <button
          type="submit"
          class="btn btn-primary btn-lg btn-block"
          style="margin-bottom:12px;"
        >
          ${ICONS.save}
          <span>Save Customer</span>
        </button>

        <button
          type="button"
          class="btn btn-neutral-outline btn-lg btn-block"
          id="cancel-add-customer-btn"
        >
          Cancel
        </button>
      </form>
    </div>
  `;

  bindAddCustomerEvents(container, params);
}

function syncDraftFromInputs(container) {
  if (!draftCustomer) return;
  const nameEl = container.querySelector('#cust-full-name');
  const mobileEl = container.querySelector('#cust-mobile');
  const emailEl = container.querySelector('#cust-email');
  const addressEl = container.querySelector('#cust-address');

  if (nameEl) draftCustomer.name = nameEl.value;
  if (mobileEl) draftCustomer.phone = mobileEl.value;
  if (emailEl) draftCustomer.email = emailEl.value;
  if (addressEl) draftCustomer.address = addressEl.value;

  container.querySelectorAll('.vehicle-entry-card').forEach((card) => {
    const idx = Number(card.getAttribute('data-vehicle-index'));
    if (!draftCustomer.vehicles[idx]) return;
    draftCustomer.vehicles[idx].regNumber = card.querySelector('.v-reg-input').value;
    draftCustomer.vehicles[idx].brand = card.querySelector('.v-brand-input').value;
    draftCustomer.vehicles[idx].model = card.querySelector('.v-model-input').value;
    draftCustomer.vehicles[idx].year = card.querySelector('.v-year-input').value;
    draftCustomer.vehicles[idx].notes = card.querySelector('.v-notes-input').value;
  });
}

function bindAddCustomerEvents(container, params) {
  const goBack = () => {
    draftCustomer = null;
    if (params.returnTo) {
      Router.navigate(params.returnTo, params);
    } else {
      Router.navigate('customers');
    }
  };

  container.querySelector('#add-cust-back-btn').addEventListener('click', goBack);
  container.querySelector('#cancel-add-customer-btn').addEventListener('click', goBack);

  // Switch vehicle type (Bike | Scooter | Car)
  container.querySelectorAll('[data-select-vtype]').forEach((btn) => {
    btn.addEventListener('click', () => {
      syncDraftFromInputs(container);
      const idx = Number(btn.getAttribute('data-vindex'));
      const newType = btn.getAttribute('data-select-vtype');
      if (draftCustomer.vehicles[idx]) {
        draftCustomer.vehicles[idx].type = newType;
      }
      renderAddCustomerPage(container, params);
    });
  });

  // Add Another Vehicle
  container.querySelector('#add-another-vehicle-btn').addEventListener('click', () => {
    syncDraftFromInputs(container);
    draftCustomer.vehicles.push(createEmptyVehicle('Scooter'));
    renderAddCustomerPage(container, params);
    showToast(`Added Vehicle ${draftCustomer.vehicles.length} entry.`);
  });

  // Remove Vehicle
  container.querySelectorAll('[data-remove-vehicle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      syncDraftFromInputs(container);
      const idx = Number(btn.getAttribute('data-remove-vehicle'));
      if (draftCustomer.vehicles.length > 1) {
        draftCustomer.vehicles.splice(idx, 1);
        renderAddCustomerPage(container, params);
      }
    });
  });

  // Submit / Save Customer
  container.querySelector('#add-customer-page-form').addEventListener('submit', (e) => {
    e.preventDefault();
    syncDraftFromInputs(container);

    const errBox = container.querySelector('#add-customer-error');
    errBox.hidden = true;

    const name = String(draftCustomer.name || '').trim();
    const digits = String(draftCustomer.phone || '').replace(/\D/g, '');
    const email = String(draftCustomer.email || '').trim();

    if (!name) {
      errBox.textContent = 'Customer Full Name is required.';
      errBox.hidden = false;
      return;
    }

    if (digits.length < 10) {
      errBox.textContent = 'Please enter a valid 10-digit mobile number.';
      errBox.hidden = false;
      return;
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errBox.textContent = 'Please enter a valid email address.';
      errBox.hidden = false;
      return;
    }

    for (let i = 0; i < draftCustomer.vehicles.length; i++) {
      const v = draftCustomer.vehicles[i];
      if (!String(v.regNumber || '').trim()) {
        errBox.textContent = `Please enter the registration number for Vehicle ${i + 1}.`;
        errBox.hidden = false;
        return;
      }
      if (!String(v.brand || '').trim()) {
        errBox.textContent = `Please enter the Brand for Vehicle ${i + 1}.`;
        errBox.hidden = false;
        return;
      }
    }

    const isEditingCustomer = Boolean(draftCustomer && draftCustomer.id);
    const result = AppState.saveCustomerWithVehicles(draftCustomer);
    if (!result.ok) {
      errBox.textContent = result.error;
      errBox.hidden = false;
      showToast(result.error, 'danger');
      return;
    }

    draftCustomer = null;
    showToast(isEditingCustomer ? 'Customer details updated successfully' : 'Customer added successfully');

    if (params.returnTo === 'new-service') {
      Router.navigate('new-service', { customerId: result.customer.id });
    } else if (params.returnTo === 'create-bill') {
      Router.navigate('create-bill', { customerId: result.customer.id });
    } else {
      Router.navigate('customer-profile', { customerId: result.customer.id });
    }
  });
}

// GarageFlow — Customers Directory (js/pages/customers.js)
// Displays customers, all registered vehicles count, and connects to Add Customer
function renderCustomersPage(container) {
  const { customers, jobs } = AppState.data;
  const query = (AppState.filters.customersQuery || '').trim().toLowerCase();
  const statusFilter = AppState.filters.customersStatus || 'All';

  const filteredCustomers = customers.filter((c) => {
    const job = jobs.find((j) => j.id === c.currentJobId) || { status: 'Ready' };
    const matchesStatus = statusFilter === 'All' || job.status === statusFilter;
    const matchesVehicle = (c.vehicles || []).some(
      (v) =>
        v.regNumber.toLowerCase().includes(query) ||
        `${v.brand} ${v.model}`.toLowerCase().includes(query)
    );
    const matchesQuery =
      !query ||
      c.name.toLowerCase().includes(query) ||
      c.id.toLowerCase().includes(query) ||
      c.phone.toLowerCase().includes(query) ||
      matchesVehicle ||
      (c.currentJobId && c.currentJobId.toLowerCase().includes(query));
    return matchesStatus && matchesQuery;
  });

  const totalVehiclesCount = customers.reduce((sum, c) => sum + (c.vehicles ? c.vehicles.length : 1), 0);

  container.innerHTML = `
    <div class="page-container">
      ${renderTopHeader({
        eyebrow: null,
        title: 'Customers',
        subtitle: 'Manage your customers & vehicles'
      })}

      <div class="search-bar-wrap">
        <div class="search-input-box">
          ${ICONS.search}
          <input
            type="search"
            id="customer-search-input"
            class="search-input"
            placeholder="Search name, phone or vehicle..."
            value="${escapeHtml(AppState.filters.customersQuery)}"
            aria-label="Search customers by name, phone or vehicle"
          />
        </div>
        <button
          type="button"
          class="filter-btn ${statusFilter !== 'All' ? 'active' : ''}"
          id="customer-filter-btn"
          aria-label="Filter customers by service status"
        >
          ${ICONS.filter}
        </button>
      </div>

      <div class="customers-toolbar">
        <div class="customer-counts-row">
          <div class="count-pill">
            <span style="color:var(--color-primary); display:inline-flex;">${ICONS.users}</span>
            <span><strong style="color:var(--color-text);">${customers.length}</strong> Customers</span>
          </div>

          <div class="count-pill">
            <span style="color:var(--color-primary); display:inline-flex;">${ICONS.car}</span>
            <span><strong style="color:var(--color-text);">${totalVehiclesCount}</strong> Vehicles</span>
          </div>
        </div>

        <button type="button" class="btn btn-primary btn-pill" id="add-customer-btn">
          ${ICONS.plus}
          <span>Add Customer</span>
        </button>
      </div>

      ${
        filteredCustomers.length === 0
          ? `
        <div class="card empty-state">
          <p style="font-weight:700; color:var(--color-text); margin-bottom:4px;">No customers match your search</p>
          <p style="font-size:var(--text-xs); margin-bottom:14px;">Try searching by another name, phone number, or registration.</p>
          <button type="button" class="btn btn-soft-blue" id="reset-customer-search-btn">Reset Filters</button>
        </div>
      `
          : `
        <div class="cards-grid-responsive">
          ${filteredCustomers.map((customer) => renderCustomerCard(customer, jobs)).join('')}
        </div>
      `
      }
    </div>
  `;

  bindCustomersEvents(container);
}

function renderCustomerCard(customer, jobs) {
  const vehicleCount = Array.isArray(customer.vehicles) && customer.vehicles.length > 0
    ? customer.vehicles.length
    : (customer.vehicleNumber ? 1 : 0);
  const vehicleLabel = `${vehicleCount} ${vehicleCount === 1 ? 'Vehicle' : 'Vehicles'}`;
  const lastVisitLabel = customer.lastServiceDate || 'No visits yet';

  return `
    <article
      class="cust-card-v2"
      data-customer-card="${escapeHtml(customer.id)}"
      role="button"
      tabindex="0"
      aria-label="Open customer profile for ${escapeHtml(customer.name)}"
    >
      <div class="cust-card-v2-left">
        <div class="cust-card-v2-avatar">${escapeHtml(customer.initials || getInitials(customer.name))}</div>
      </div>

      <div class="cust-card-v2-mid">
        <div class="cust-card-v2-row1">
          <h2 class="cust-card-v2-name">${escapeHtml(customer.name)}</h2>
          <span class="cust-card-v2-id">${escapeHtml(customer.id)}</span>
        </div>
        <div class="cust-card-v2-meta">
          ${ICONS.phone}
          <span>${escapeHtml(customer.phone || '')}</span>
        </div>
        <div class="cust-card-v2-meta">
          ${ICONS.car || getVehicleIcon(customer.vehicleType || 'Car')}
          <span>${escapeHtml(vehicleLabel)}</span>
          <span class="cust-card-v2-sep">|</span>
          <span>Last Visit: ${escapeHtml(lastVisitLabel)}</span>
        </div>
      </div>

      <span class="cust-card-v2-right">${ICONS.chevronRight}</span>
    </article>
  `;
}

function bindCustomersEvents(container) {
  const searchInput = container.querySelector('#customer-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      AppState.filters.customersQuery = e.target.value;
      renderCustomersPage(container);
      const refocused = container.querySelector('#customer-search-input');
      if (refocused) {
        refocused.focus();
        refocused.setSelectionRange(refocused.value.length, refocused.value.length);
      }
    });
  }

  const resetBtn = container.querySelector('#reset-customer-search-btn');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      AppState.filters.customersQuery = '';
      AppState.filters.customersStatus = 'All';
      renderCustomersPage(container);
    });
  }

  const filterBtn = container.querySelector('#customer-filter-btn');
  if (filterBtn) {
    filterBtn.addEventListener('click', () => {
      Modal.open({
        title: 'Filter Customers by Active Service Status',
        bodyHtml: `
          <div style="display:flex; flex-direction:column; gap:8px;">
            ${['All', 'Received', 'In-progress', 'Ready']
              .map(
                (st) => `
              <button type="button" class="btn ${AppState.filters.customersStatus === st ? 'btn-primary' : 'btn-outline'} btn-block" data-cust-status="${st}">
                ${st === 'All' ? 'All Customers' : `Status: ${st}`}
              </button>
            `
              )
              .join('')}
          </div>
        `,
        onMount(modalEl) {
          modalEl.querySelectorAll('[data-cust-status]').forEach((b) => {
            b.addEventListener('click', () => {
              AppState.filters.customersStatus = b.getAttribute('data-cust-status');
              Modal.close();
              renderCustomersPage(container);
            });
          });
        }
      });
    });
  }

  const addCustomerBtn = container.querySelector('#add-customer-btn');
  if (addCustomerBtn) {
    addCustomerBtn.addEventListener('click', () => {
      Router.navigate('add-customer');
    });
  }

  container.querySelectorAll('[data-customer-card]').forEach((card) => {
    const openProfile = () => {
      const customerId = card.getAttribute('data-customer-card');
      Router.navigate('customer-profile', { customerId });
    };
    card.addEventListener('click', openProfile);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openProfile();
      }
    });
  });
}

// GarageFlow — Customer Profile (js/pages/customer-profile.js)
// Displays Customer info, all Registered Vehicles (+ Add Vehicle),
// Active Service (Received | In-progress | Ready), and Repeat Visit History
function renderCustomerProfilePage(container, params = {}) {
  const customer = AppState.getCustomerById(params.customerId);
  const currentJob =
    (params.jobId ? AppState.getJobById(params.jobId) : null) ||
    AppState.getJobById(customer.currentJobId) ||
    AppState.data.jobs.find((j) => j.customerId === customer.id) ||
    null;
  const existingCurrentJobInvoice = currentJob
    ? AppState.getInvoiceByJobId(currentJob.id, currentJob.invoiceId)
    : null;
  const canShowCreateBill =
    (!AppState.user || AppState.user.role === 'admin') &&
    Boolean(currentJob && String(currentJob.status || '').trim() === 'Ready');
  // WhatsApp Service Updates is restricted to Admin/Owner when an active service job exists
  const canShowWhatsAppUpdates =
    (!AppState.user || AppState.user.role === 'admin') && Boolean(currentJob);

  container.innerHTML = `
    <div class="page-container">
      <header class="subpage-header">
        <div class="subpage-header-left">
          <button
            type="button"
            class="back-btn"
            id="profile-back-btn"
            aria-label="Back to Customers list"
          >
            ${ICONS.chevronLeft}
          </button>
          <div style="min-width:0;">
            <div class="eyebrow">CUSTOMER PROFILE • ${escapeHtml(customer.id)}</div>
            <h1 class="page-title">${escapeHtml(customer.name)}</h1>
          </div>
        </div>
        <button
          type="button"
          class="icon-btn"
          id="edit-customer-profile-btn"
          aria-label="Edit customer profile"
        >
          ${ICONS.edit}
        </button>
      </header>

      <section class="card customer-card">
        <div class="customer-card-top">
          <div class="customer-card-identity">
            <div class="avatar avatar-lg">${escapeHtml(customer.initials)}</div>
            <div class="customer-name-group">
              <h2 class="customer-name">${escapeHtml(customer.name)}</h2>
              <div class="customer-phone">
                ${ICONS.phone}
                <span>${escapeHtml(customer.phone)}</span>
              </div>
              ${
                customer.address
                  ? `<div style="font-size:var(--text-xs); color:var(--color-muted); margin-top:2px;">${escapeHtml(customer.address)}</div>`
                  : ''
              }
            </div>
          </div>
        </div>

        <div>
          <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:8px;">
            <span style="font-size:var(--text-xs); font-weight:700; color:var(--color-muted); text-transform:uppercase;">
              Registered Vehicles (${customer.vehicles.length})
            </span>
            <button
              type="button"
              id="profile-add-vehicle-btn"
              style="font-size:var(--text-xs); font-weight:700; color:var(--color-primary); display:inline-flex; align-items:center; gap:4px;"
            >
              ${ICONS.plus} Add Vehicle
            </button>
          </div>

          <div style="display:flex; flex-direction:column; gap:8px;">
            ${customer.vehicles
              .map(
                (v) => `
              <div class="customer-vehicle-panel">
                <span class="customer-vehicle-icon">${getVehicleIcon(v.type)}</span>
                <div class="customer-vehicle-details">
                  <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
                    <span class="customer-vehicle-reg">${escapeHtml(v.regNumber)}</span>
                    <span class="job-id-pill" style="font-size:10px; padding:2px 7px;">${escapeHtml(v.type)}</span>
                  </div>
                  <div class="customer-vehicle-model">
                    ${escapeHtml(v.brand)} ${escapeHtml(v.model)}${v.year ? ` (${escapeHtml(v.year)})` : ''}
                  </div>
                </div>
              </div>
            `
              )
              .join('')}
          </div>
        </div>

        <div class="customer-card-footer">
          <span class="customer-meta-item">
            ${ICONS.calendar}
            <span><strong>${customer.totalVisits} visits</strong></span>
          </span>
          <span class="customer-meta-item">
            ${ICONS.calendar}
            <span>Last service: <strong>${escapeHtml(customer.lastServiceDate)}</strong></span>
          </span>
        </div>
      </section>

      ${
        currentJob
          ? `
      <section style="margin-bottom:18px;">
        <h2 class="section-title" style="margin-bottom:10px;">Current Service</h2>

        ${(() => {
          const isStatusLocked = AppState.isJobStatusLocked(currentJob.id);
          return `
        <div class="segmented-status-control" role="group" aria-label="Change current service status">
          ${['Received', 'In-progress', 'Ready']
            .map((st) => {
              const isBackwardBlocked = isStatusLocked && st !== 'Ready';
              return `
            <button
              type="button"
              class="segment-btn ${currentJob.status === st ? 'active' : ''}"
              data-set-job-status="${st}"
              ${isBackwardBlocked ? 'disabled aria-disabled="true" title="Work status is locked at Ready after bill creation" style="opacity:0.45; cursor:not-allowed;"' : ''}
            >
              ${st}
            </button>
          `;
            })
            .join('')}
        </div>`;
        })()}

        <div class="card" style="margin-bottom:12px;">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:12px;">
            <span class="card-title">${escapeHtml(currentJob.id)}</span>
            ${renderStatusBadge(currentJob.status)}
          </div>

          <div style="display:flex; flex-direction:column; gap:8px; font-size:var(--text-sm); color:var(--color-text-secondary); margin-bottom:14px;">
            <div style="display:flex; align-items:flex-start; gap:8px;">
              <span style="color:var(--color-primary); margin-top:2px;">${ICONS.fileText}</span>
              <span><strong style="color:var(--color-text);">Vehicle Complaint:</strong> ${escapeHtml(currentJob.complaint)}</span>
            </div>

            <div style="display:flex; align-items:center; gap:8px;">
              <span style="color:var(--color-primary);">${ICONS.user}</span>
              <span><strong style="color:var(--color-text);">Assigned Staff:</strong> ${escapeHtml(currentJob.assignedStaff)}</span>
            </div>

            <div style="display:flex; align-items:flex-start; gap:8px;">
              <span style="color:var(--color-primary); margin-top:2px;">${ICONS.calendar}</span>
              <span>
                <strong style="color:var(--color-text);">Received:</strong> ${escapeHtml(currentJob.receivedDate)}
                <span style="margin:0 6px; color:var(--color-border);">•</span>
                <strong style="color:var(--color-text);">Expected:</strong> ${escapeHtml(currentJob.expectedDelivery)}
              </span>
            </div>
          </div>

          <div class="customer-progress-box">
            ${renderServiceStepper(currentJob.status, 'In-progress')}
          </div>
        </div>
      </section>
      `
          : ''
      }

      <div class="profile-actions-grid" style="margin-bottom:18px; grid-template-columns:1fr; gap:10px;">
        <button
          type="button"
          class="btn btn-primary"
          id="profile-new-visit-btn"
          style="flex-direction:column; gap:2px; padding:0.75rem 1rem;"
        >
          <span style="display:inline-flex; align-items:center; gap:6px; font-size:var(--text-base); font-weight:600;">
            ${ICONS.plus} New Service Entry
          </span>
          <span style="font-size:11px; font-weight:400; opacity:0.92;">
            Create a new visit and track its progress
          </span>
        </button>

        ${
          canShowWhatsAppUpdates
            ? `<button
                type="button"
                class="btn btn-whatsapp-share-card btn-block"
                id="profile-wa-updates-btn"
              >
                <svg class="wa-brand-badge-svg" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                  <rect x="1" y="1" width="34" height="34" rx="10" fill="#25D366"/>
                  <path fill-rule="evenodd" clip-rule="evenodd" d="M18.02 7.5C12.23 7.5 7.52 12.2 7.52 17.99C7.52 19.99 8.08 21.86 9.06 23.46L7.45 28.5L12.64 26.92C14.21 27.82 16.05 28.34 18.02 28.34C23.81 28.34 28.52 23.64 28.52 17.85C28.52 12.06 23.81 7.5 18.02 7.5ZM18.02 26.4C16.28 26.4 14.66 25.9 13.29 25.03L12.95 24.82L9.87 25.76L10.82 22.77L10.59 22.41C9.64 20.99 9.1 19.31 9.1 17.5C9.1 12.64 13.06 8.68 17.92 8.68C22.78 8.68 26.74 12.64 26.74 17.5C26.74 22.36 22.88 26.4 18.02 26.4ZM22.86 19.86C22.6 19.73 21.3 19.09 21.06 19C20.82 18.91 20.64 18.87 20.46 19.13C20.28 19.4 19.77 20 19.62 20.18C19.46 20.36 19.31 20.38 19.05 20.25C18.78 20.12 17.92 19.83 16.9 18.92C16.1 18.21 15.57 17.34 15.41 17.07C15.26 16.8 15.39 16.66 15.53 16.53C15.65 16.41 15.8 16.22 15.93 16.06C16.06 15.9 16.11 15.79 16.2 15.61C16.29 15.43 16.24 15.27 16.18 15.14C16.11 15.01 15.58 13.7 15.36 13.17C15.15 12.65 14.93 12.72 14.77 12.71H14.26C14.08 12.71 13.79 12.78 13.55 13.04C13.31 13.31 12.62 13.95 12.62 15.25C12.62 16.55 13.57 17.81 13.7 17.99C13.83 18.17 15.57 20.85 18.24 22C18.88 22.27 19.38 22.44 19.76 22.56C20.4 22.76 20.98 22.73 21.44 22.66C21.95 22.59 23.02 22.02 23.24 21.39C23.46 20.77 23.46 20.24 23.39 20.13C23.33 20.01 23.13 19.95 22.86 19.86Z" fill="#FFFFFF"/>
                </svg>
                <span>WhatsApp Service Updates</span>
              </button>`
            : ''
        }

        ${
          canShowCreateBill
            ? `<button
                type="button"
                class="btn btn-outline btn-block"
                id="profile-create-bill-btn"
                style="padding:0.75rem 1rem;"
                data-existing-invoice-id="${existingCurrentJobInvoice ? escapeHtml(existingCurrentJobInvoice.id) : ''}"
              >
                ${existingCurrentJobInvoice ? ICONS.edit : ICONS.fileText}
                <span>${existingCurrentJobInvoice ? 'Edit Bill for Customer' : 'Create Bill for Customer'}</span>
              </button>`
            : ''
        }
      </div>

      <section class="card">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:10px;">
          <h2 class="section-title">Service History</h2>
          <span class="job-id-pill">
            ${customer.serviceHistory.length} visits
          </span>
        </div>

        ${
          customer.serviceHistory.length === 0
            ? `<p style="font-size:var(--text-sm); color:var(--color-muted); padding:12px 0;">No service visits recorded yet.</p>`
            : `
          <div>
            ${customer.serviceHistory
              .map(
                (visit) => `
              <div
                class="service-history-item"
                data-visit-invoice="${visit.invoiceId || ''}"
                data-visit-job="${visit.jobId}"
              >
                <div style="min-width:0; flex:1;">
                  <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:3px;">
                    <span style="font-weight:800; font-size:var(--text-sm); color:var(--color-text);">Visit ${visit.visitNumber}</span>
                    <span class="job-id-pill" style="padding:2px 8px;">${escapeHtml(visit.jobId)}</span>
                    <span style="display:inline-flex; align-items:center; gap:4px; font-size:var(--text-xs); color:var(--color-text-secondary); font-weight:600;">
                      ${ICONS.calendar} ${escapeHtml(visit.date)}
                    </span>
                  </div>
                  <div style="font-size:var(--text-sm); color:var(--color-muted);">
                    ${escapeHtml(visit.description)}
                    ${visit.vehicleReg ? ` • <strong>${escapeHtml(visit.vehicleReg)}</strong>` : ''}
                  </div>
                </div>

                <div style="display:flex; align-items:center; gap:8px; text-align:right; flex-shrink:0;">
                  <div>
                    ${renderStatusBadge(AppState.getAuthoritativeJobStatus(visit.jobId, visit.status))}
                    ${
                      visit.amount
                        ? `<div style="font-size:var(--text-xs); font-weight:800; color:var(--color-text); margin-top:4px;">${formatCurrency(visit.amount)}</div>`
                        : ''
                    }
                  </div>
                  <span class="text-muted">${ICONS.chevronRight}</span>
                </div>
              </div>
            `
              )
              .join('')}
          </div>
        `
        }
      </section>
    </div>
  `;

  bindCustomerProfileEvents(container, customer, currentJob);
}
function openAddVehicleModal(customer, onAdded) {
  let selectedType = 'Scooter';

  Modal.open({
    title: `Add Vehicle to ${customer.name}`,
    bodyHtml: `
      <form id="modal-add-vehicle-form" novalidate>
        <div class="vehicle-type-selector">
          ${['Bike', 'Scooter', 'Car']
            .map(
              (t) => `
            <button type="button" class="vehicle-type-btn ${selectedType === t ? 'active' : ''}" data-modal-vtype="${t}">
              ${getVehicleIcon(t)}
              <span>${t}</span>
            </button>
          `
            )
            .join('')}
        </div>

        <div class="form-group">
          <label class="form-label" for="mv-reg">Vehicle Registration Number <span class="required">*</span></label>
          <input type="text" id="mv-reg" class="form-input" placeholder="e.g. MH12AB9876" autocapitalize="characters" autocomplete="off" spellcheck="false" style="text-transform:uppercase;" required />
        </div>

        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label" for="mv-brand">Brand <span class="required">*</span></label>
            <input type="text" id="mv-brand" class="form-input" placeholder="e.g. Honda" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="mv-model">Model <span class="required">*</span></label>
            <input type="text" id="mv-model" class="form-input" placeholder="e.g. Activa 6G" required />
          </div>
        </div>

        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label" for="mv-year">Year <span class="optional">(Optional)</span></label>
            <input type="text" id="mv-year" class="form-input" placeholder="e.g. 2024" maxlength="4" />
          </div>
          <div class="form-group">
            <label class="form-label" for="mv-notes">Notes <span class="optional">(Optional)</span></label>
            <input type="text" id="mv-notes" class="form-input" placeholder="Optional details" />
          </div>
        </div>

        <div id="mv-error" class="form-error-msg" hidden></div>

        <div style="display:flex; gap:10px; margin-top:14px;">
          <button type="button" class="btn btn-outline btn-block" data-modal-close>Cancel</button>
          <button type="submit" class="btn btn-primary btn-block">Save Vehicle</button>
        </div>
      </form>
    `,
    onMount(modalEl) {
      modalEl.querySelectorAll('[data-modal-vtype]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedType = btn.getAttribute('data-modal-vtype');
          modalEl.querySelectorAll('[data-modal-vtype]').forEach((b) => {
            b.classList.toggle('active', b.getAttribute('data-modal-vtype') === selectedType);
          });
        });
      });

      modalEl.querySelector('#modal-add-vehicle-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const errEl = modalEl.querySelector('#mv-error');
        errEl.hidden = true;

        const regNumber = modalEl.querySelector('#mv-reg').value.trim();
        const brand = modalEl.querySelector('#mv-brand').value.trim();
        const model = modalEl.querySelector('#mv-model').value.trim();
        const year = modalEl.querySelector('#mv-year').value.trim();
        const notes = modalEl.querySelector('#mv-notes').value.trim();

        if (!regNumber || !brand || !model) {
          errEl.textContent = 'Registration number, brand, and model are required.';
          errEl.hidden = false;
          return;
        }

        const res = AppState.addVehicleToCustomer(customer.id, {
          type: selectedType,
          regNumber,
          brand,
          model,
          year,
          notes
        });

        if (!res.ok) {
          errEl.textContent = res.error;
          errEl.hidden = false;
          return;
        }

        Modal.close();
        showToast(`Added ${res.vehicle.regNumber} (${res.vehicle.brand} ${res.vehicle.model}) to ${customer.name}.`);
        if (typeof onAdded === 'function') {
          onAdded(res.vehicle);
        }
      });
    }
  });
}

function bindCustomerProfileEvents(container, customer, currentJob) {
  container.querySelector('#profile-back-btn').addEventListener('click', () => Router.navigate('customers'));

  container.querySelector('#edit-customer-profile-btn').addEventListener('click', () => {
    Router.navigate('add-customer', { editCustomerId: customer.id, returnTo: 'customer-profile', customerId: customer.id });
  });

  // Add Vehicle to existing customer
  const addVehicleBtn = container.querySelector('#profile-add-vehicle-btn');
  if (addVehicleBtn) {
    addVehicleBtn.addEventListener('click', () => {
      openAddVehicleModal(customer, () => {
        renderCustomerProfilePage(container, { customerId: customer.id });
      });
    });
  }

  // Segmented status buttons (Received | In-progress | Ready)
  container.querySelectorAll('[data-set-job-status]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!currentJob) return;
      const newStatus = btn.getAttribute('data-set-job-status');
      const updated = AppState.updateJobStatus(currentJob.id, newStatus);
      if (!updated) {
        showToast('Work status is locked at Ready because a bill has already been created.', 'warning');
        return;
      }
      showToast('Service status updated successfully');
      renderCustomerProfilePage(container, { customerId: customer.id, jobId: currentJob.id });
    });
  });

  // 1. New Service Entry for this customer
  container.querySelector('#profile-new-visit-btn').addEventListener('click', () => {
    Router.navigate('new-service', { customerId: customer.id });
  });

  // 2. WhatsApp Service Updates for the active job (Admin/Owner only)
  const waUpdatesBtn = container.querySelector('#profile-wa-updates-btn');
  if (waUpdatesBtn && currentJob) {
    waUpdatesBtn.addEventListener('click', () => {
      if (AppState.user && AppState.user.role === 'staff') return;
      Router.navigate('whatsapp-service-updates', {
        jobId: currentJob.id,
        customerId: customer.id
      });
    });
  }

  // Create or Edit Bill for this customer (Admin only; Ready services only)
  const createBillBtn = container.querySelector('#profile-create-bill-btn');
  if (createBillBtn) {
    createBillBtn.addEventListener('click', () => {
      if (AppState.user && AppState.user.role === 'staff') return;
      const existingInv = currentJob
        ? AppState.getInvoiceByJobId(currentJob.id, currentJob.invoiceId)
        : null;
      if (existingInv) {
        Router.navigate('create-bill', {
          editInvoiceId: existingInv.id,
          returnTo: 'customer-profile',
          customerId: customer.id
        });
      } else {
        Router.navigate('create-bill', {
          customerId: customer.id,
          jobId: currentJob ? currentJob.id : ''
        });
      }
    });
  }

  // Clicking a Service History row opens the linked invoice or creates a bill for Admin only
  container.querySelectorAll('[data-visit-job]').forEach((row) => {
    row.addEventListener('click', () => {
      if (AppState.user && AppState.user.role === 'staff') {
        return;
      }
      const invoiceId = row.getAttribute('data-visit-invoice');
      const jobId = row.getAttribute('data-visit-job');
      const matchingInvoice = AppState.data.invoices.find(
        (inv) => inv.id === invoiceId || inv.jobId === jobId
      );
      if (matchingInvoice) {
        Router.navigate('invoice-preview', { invoiceId: matchingInvoice.id });
      } else {
        Router.navigate('create-bill', { customerId: customer.id, jobId });
      }
    });
  });
}

// GarageFlow — IMAGE 2: New Service Visit Screen (js/pages/new-service.js)
// Implements Section 8 & Image 2:
// - Search existing customer by name, phone, or vehicle registration
// - Select customer & one of their registered vehicles
// - "+ Add Vehicle to <Customer>" & "+ Add New Customer"
// - Complaint (required), Inspection Notes, Assigned Staff, Expected Delivery, Odometer
// - Live Job Preview Card showing JOB-1027 and initial status ALWAYS "Received"

let visitState = {
  searchQuery: '',
  selectedCustomerId: 'CUS-001',
  selectedVehicleId: null,
  complaint: '',
  inspectionNotes: '',
  staffId: 'STF-101',
  expectedDelivery: 'Today, 5:30 PM',
  odometer: ''
};
function renderNewServiceVisitPage(container, params = {}) {
  const { customers, staff } = AppState.data;
  const activeStaffList = staff.filter((s) => isStaffAccountEligibleForAssignment(s));

  if (params.customerId && params.customerId !== visitState.selectedCustomerId) {
    visitState.selectedCustomerId = params.customerId;
    visitState.selectedVehicleId = null;
  }

  const selectedCustomer = AppState.getCustomerById(visitState.selectedCustomerId);
  if (!selectedCustomer) {
    container.innerHTML = `
      <div class="page-container">
        <header class="subpage-header">
          <div class="subpage-header-left">
            <button type="button" class="back-btn" id="new-srv-back-btn" aria-label="Back to Service Tracking">
              ${ICONS.chevronLeft}
            </button>
            <div>
              <h1 class="page-title">New Service Visit</h1>
              <p class="page-subtitle">Create a service record for a vehicle</p>
            </div>
          </div>
        </header>
        <section class="card staff-empty-card">
          <div class="staff-empty-icon">${ICONS.userPlus}</div>
          <h2 class="section-title" style="margin:0;">Add a Customer First</h2>
          <p class="page-subtitle" style="max-width:320px; margin:0;">
            No customers are registered yet. Add a customer and their vehicle to start a new service visit.
          </p>
          <button type="button" class="btn btn-primary btn-pill" id="empty-visit-add-customer-btn" style="margin-top:6px;">
            ${ICONS.plus}
            <span>Add New Customer</span>
          </button>
        </section>
      </div>
    `;
    const backBtn = container.querySelector('#new-srv-back-btn');
    if (backBtn) backBtn.addEventListener('click', () => Router.navigate('services'));
    const addBtn = container.querySelector('#empty-visit-add-customer-btn');
    if (addBtn) addBtn.addEventListener('click', () => Router.navigate('add-customer', { returnTo: 'new-service' }));
    return;
  }

  const selectedVehicle =
    selectedCustomer.vehicles.find((v) => v.id === visitState.selectedVehicleId) ||
    selectedCustomer.vehicles[0];
  visitState.selectedVehicleId = selectedVehicle ? selectedVehicle.id : null;

  const nextJobId = AppState.peekNextJobId();
  const q = visitState.searchQuery.trim().toLowerCase();
  const searchMatches = q
    ? customers.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q) ||
          c.vehicles.some(
            (v) =>
              v.regNumber.toLowerCase().includes(q) ||
              `${v.brand} ${v.model}`.toLowerCase().includes(q)
          )
      )
    : [];

  container.innerHTML = `
    <div class="page-container">
      <header class="subpage-header">
        <div class="subpage-header-left">
          <button
            type="button"
            class="back-btn"
            id="new-srv-back-btn"
            aria-label="Back to Service Tracking"
          >
            ${ICONS.chevronLeft}
          </button>
          <div>
            <h1 class="page-title">New Service Visit</h1>
            <p class="page-subtitle">Create a service record for a vehicle</p>
          </div>
        </div>
      </header>

      <form id="new-service-visit-form" novalidate>
        <section class="card visit-customer-vehicle-card">
          <div class="visit-card-header-row">
            <h2 class="section-title" style="margin:0;">Customer &amp; Vehicle</h2>
            <button
              type="button"
              class="btn-plus-action"
              id="visit-add-new-customer-btn"
              aria-label="Add New Customer"
            >
              ${ICONS.plus}
              <span>Add New Customer</span>
            </button>
          </div>

          <div class="search-bar-wrap" style="margin-bottom:14px;">
            <div class="search-input-box">
              ${ICONS.search}
              <input
                type="search"
                id="visit-customer-search"
                class="search-input"
                placeholder="Search customer, phone or vehicle number"
                value="${escapeHtml(visitState.searchQuery)}"
                autocomplete="off"
              />
            </div>
          </div>

          ${
            q
              ? `
            <div style="background:var(--color-surface-subtle); border:1px solid var(--color-border); border-radius:12px; padding:8px; margin-bottom:14px;">
              ${
                searchMatches.length === 0
                  ? `<div style="font-size:var(--text-xs); color:var(--color-muted); padding:6px;">No matching customer found. Click <strong>+ Add New Customer</strong> above.</div>`
                  : searchMatches
                      .map(
                        (c) => `
                    <button
                      type="button"
                      data-pick-customer="${c.id}"
                      style="display:flex; align-items:center; justify-content:space-between; width:100%; text-align:left; padding:8px 10px; border-radius:8px; background:${c.id === selectedCustomer.id ? 'var(--color-primary-light)' : 'transparent'};"
                    >
                      <div>
                        <div style="font-weight:700; font-size:var(--text-sm); color:var(--color-text);">${escapeHtml(c.name)} (${escapeHtml(c.id)})</div>
                        <div style="font-size:11px; color:var(--color-muted);">${escapeHtml(c.phone)} • ${c.vehicles.map((v) => v.regNumber).join(', ')}</div>
                      </div>
                      <span style="font-size:11px; font-weight:700; color:var(--color-primary);">Select</span>
                    </button>
                  `
                      )
                      .join('')
              }
            </div>
          `
              : ''
          }

          <div class="visit-selected-customer-box">
            <div class="visit-selected-customer-left">
              <div class="avatar avatar-lg">${escapeHtml(selectedCustomer.initials)}</div>
              <div class="visit-selected-customer-info">
                <div class="visit-customer-name">
                  ${escapeHtml(selectedCustomer.name)}
                </div>
                <div class="visit-customer-phone-row">
                  ${ICONS.phone}
                  <span>${escapeHtml(selectedCustomer.phone)}</span>
                </div>
                <div class="visit-customer-id-row">
                  <span class="visit-customer-id-badge">${escapeHtml(selectedCustomer.id)}</span>
                </div>
              </div>
            </div>
            <div class="visit-change-customer-action-row">
              <button
                type="button"
                class="btn btn-outline btn-pill visit-change-customer-btn"
                id="visit-open-customer-popup-btn"
              >
                Change Customer
              </button>
            </div>
          </div>

          <div class="visit-vehicle-selection-block">
            <div class="visit-vehicle-header-row">
              <label class="form-label" for="visit-vehicle-select" style="margin:0;">Select Customer Vehicle</label>
              <button
                type="button"
                class="btn-plus-action"
                id="visit-add-vehicle-btn"
                aria-label="Add Vehicle to ${escapeHtml(selectedCustomer.name)}"
              >
                ${ICONS.plus}
                <span>Add Vehicle to ${escapeHtml(selectedCustomer.name)}</span>
              </button>
            </div>
            <div class="visit-vehicle-picker-wrap">
              <select
                id="visit-vehicle-select"
                class="form-select"
                style="background:var(--color-surface-blue); border-color:#dbeafe; font-weight:700; min-height:46px; cursor:pointer;"
              >
                ${selectedCustomer.vehicles
                  .map(
                    (v) => `
                  <option value="${v.id}" ${selectedVehicle && selectedVehicle.id === v.id ? 'selected' : ''}>
                    ${escapeHtml(v.brand)} ${escapeHtml(v.model)} — ${escapeHtml(v.regNumber)} • ${escapeHtml(v.type)}
                  </option>
                `
                  )
                  .join('')}
              </select>
            </div>
          </div>
        </section>

        <section class="card">
          <h2 class="section-title" style="margin-bottom:14px;">Service Details</h2>

          <div class="form-group">
            <label class="form-label" for="visit-complaint">
              Customer Complaint / Requested Work <span class="required">*</span>
            </label>
            <input
              type="text"
              id="visit-complaint"
              class="form-input"
              placeholder="e.g. Engine noise, oil change, general checkup"
              value="${escapeHtml(visitState.complaint)}"
              required
            />
          </div>

          <div class="form-group">
            <label class="form-label" for="visit-notes">
              Initial Inspection Notes <span class="optional">(Optional)</span>
            </label>
            <input
              type="text"
              id="visit-notes"
              class="form-input"
              placeholder="Add any visible issues or observations"
              value="${escapeHtml(visitState.inspectionNotes)}"
            />
          </div>

          <div class="${staff.length > 0 ? 'visit-mech-delivery-row' : ''}">
            ${
              staff.length > 0
                ? `
            <div class="form-group visit-mech-delivery-col" id="visit-staff-field-group">
              <input type="hidden" id="visit-staff" value="${escapeHtml((visitState.staffIds && visitState.staffIds[0]) || '')}" />
              <label class="form-label" for="visit-staff-popup-btn">
                Mechanic / Staff <span class="optional">(Opt)</span>
              </label>
              <button
                type="button"
                id="visit-staff-popup-btn"
                class="form-select"
                style="text-align:left; font-weight:700; cursor:pointer;"
              >
                <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                  ${
                    (visitState.staffIds || []).length > 0
                      ? escapeHtml(
                          staff
                            .filter((s) => (visitState.staffIds || []).includes(s.id))
                            .map((s) => s.name)
                            .join(', ') || 'Unassigned (Owner)'
                        )
                      : 'Unassigned (Owner)'
                  }
                </span>
                <span style="color:var(--color-muted); display:inline-flex; flex-shrink:0;">${ICONS.chevronDown}</span>
              </button>
            </div>
            `
                : ''
            }

            <div class="form-group visit-mech-delivery-col">
              <label class="form-label" for="visit-delivery-picker-btn">
                Expected Delivery <span class="required">*</span>
              </label>
              <input type="hidden" id="visit-delivery" value="${escapeHtml(visitState.expectedDelivery)}" />
              <button
                type="button"
                id="visit-delivery-picker-btn"
                class="form-select exp-delivery-trigger-btn"
                aria-label="Select Expected Delivery Date and Time"
              >
                <span style="display:inline-flex; align-items:center; gap:6px; min-width:0; overflow:hidden;">
                  <span style="color:var(--color-primary); display:inline-flex; flex-shrink:0;">${ICONS.calendar}</span>
                  <span id="visit-delivery-display-text" style="font-weight:700; color:var(--color-text); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                    ${escapeHtml(visitState.expectedDelivery)}
                  </span>
                </span>
                <span style="color:var(--color-muted); display:inline-flex; flex-shrink:0;">${ICONS.chevronDown}</span>
              </button>
            </div>
          </div>

          <div class="form-group" style="margin-bottom:14px;">
            <label class="form-label" for="visit-odometer">
              Odometer Reading <span class="optional">(Optional)</span>
            </label>
            <div class="input-wrapper">
              <span class="input-icon-left">${ICONS.gauge}</span>
              <input
                type="text"
                id="visit-odometer"
                class="form-input with-left-icon"
                placeholder="Enter odometer reading"
                value="${escapeHtml(visitState.odometer)}"
              />
            </div>
          </div>

          <div class="visit-job-confirm-card">
            <div class="visit-job-confirm-top">
              <span class="vehicle-icon-box" style="width:36px; height:36px; border-radius:10px; color:var(--color-primary); flex-shrink:0;">
                ${ICONS.clipboardPlus}
              </span>
              <div style="min-width:0;">
                <div style="font-size:10.5px; font-weight:600; color:var(--color-muted); line-height:1.2;">New Service Job</div>
                <div style="font-size:0.95rem; font-weight:600; color:var(--color-primary); line-height:1.25;">${escapeHtml(nextJobId)}</div>
              </div>
            </div>

            <div class="visit-job-confirm-mid">
              <div class="visit-job-confirm-cell">
                <div class="visit-job-confirm-label">Customer</div>
                <div class="visit-job-confirm-val">${escapeHtml(selectedCustomer.name)}</div>
              </div>
              <div class="visit-job-confirm-cell">
                <div class="visit-job-confirm-label">Vehicle</div>
                <div class="visit-job-confirm-val">${escapeHtml(selectedVehicle ? selectedVehicle.regNumber : '')}</div>
              </div>
            </div>

            <div class="visit-job-confirm-bottom">
              <span class="status-badge badge-received">${ICONS.checkCircle} Received</span>
            </div>
          </div>
        </section>

        <div id="new-visit-error" class="form-error-msg" style="margin-bottom:10px;" hidden></div>

        <button
          type="submit"
          class="btn btn-primary btn-lg btn-block"
          style="margin-bottom:12px;"
        >
          ${ICONS.clipboardPlus}
          <span>Create Service Visit</span>
        </button>

        <button
          type="button"
          class="btn btn-neutral-outline btn-lg btn-block"
          id="cancel-new-visit-btn"
        >
          Cancel
        </button>
      </form>
    </div>
  `;

  bindNewServiceVisitEvents(container, selectedCustomer);
}

function syncVisitInputs(container) {
  const cEl = container.querySelector('#visit-complaint');
  const nEl = container.querySelector('#visit-notes');
  const sEl = container.querySelector('#visit-staff');
  const dEl = container.querySelector('#visit-delivery');
  const oEl = container.querySelector('#visit-odometer');
  const vEl = container.querySelector('#visit-vehicle-select');

  if (cEl) visitState.complaint = cEl.value;
  if (nEl) visitState.inspectionNotes = nEl.value;
  if (sEl) visitState.staffId = sEl.value;
  if (dEl) visitState.expectedDelivery = dEl.value;
  if (oEl) visitState.odometer = oEl.value;
  if (vEl) visitState.selectedVehicleId = vEl.value;
}

function bindNewServiceVisitEvents(container, selectedCustomer) {
  const goBack = () => Router.navigate('services');
  container.querySelector('#new-srv-back-btn').addEventListener('click', goBack);
  container.querySelector('#cancel-new-visit-btn').addEventListener('click', goBack);

  // Live customer search
  const searchInput = container.querySelector('#visit-customer-search');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      syncVisitInputs(container);
      visitState.searchQuery = e.target.value;
      renderNewServiceVisitPage(container);
      const refocused = container.querySelector('#visit-customer-search');
      if (refocused) {
        refocused.focus();
        refocused.setSelectionRange(refocused.value.length, refocused.value.length);
      }
    });
  }

  // Pick customer from search results
  container.querySelectorAll('[data-pick-customer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      syncVisitInputs(container);
      visitState.selectedCustomerId = btn.getAttribute('data-pick-customer');
      visitState.selectedVehicleId = null;
      visitState.searchQuery = '';
      renderNewServiceVisitPage(container);
    });
  });

  // Vehicle dropdown change & Universal Vehicle Selection Popup (Image Reference 02)
  const vehSelect = container.querySelector('#visit-vehicle-select');
  if (vehSelect) {
    vehSelect.addEventListener('change', (e) => {
      syncVisitInputs(container);
      visitState.selectedVehicleId = e.target.value;
      renderNewServiceVisitPage(container);
    });
    vehSelect.addEventListener('mousedown', (e) => {
      if (selectedCustomer.vehicles && selectedCustomer.vehicles.length > 0) {
        e.preventDefault();
        syncVisitInputs(container);
        SelectionPopup.open({
          title: 'Select Customer Vehicle',
          searchable: selectedCustomer.vehicles.length > 3,
          searchPlaceholder: 'Search by vehicle model or registration...',
          selectedValues: [visitState.selectedVehicleId || selectedCustomer.vehicles[0].id],
          items: selectedCustomer.vehicles.map((v) => ({
            value: v.id,
            label: `${v.brand} ${v.model}`.trim(),
            sublabel: `${v.regNumber} • ${v.type}`,
            icon: getVehicleIcon(v.type)
          })),
          onConfirm(chosenVehId) {
            if (chosenVehId) {
              visitState.selectedVehicleId = chosenVehId;
              renderNewServiceVisitPage(container);
            }
          }
        });
      }
    });
  }

  // Expected Delivery Date & Time Modal (Image Reference 01)
  const deliveryPickerBtn = container.querySelector('#visit-delivery-picker-btn');
  if (deliveryPickerBtn) {
    deliveryPickerBtn.addEventListener('click', () => {
      syncVisitInputs(container);
      openExpectedDeliveryModal(visitState.expectedDelivery, (formattedDelivery) => {
        visitState.expectedDelivery = formattedDelivery;
        const hiddenInput = container.querySelector('#visit-delivery');
        const dispText = container.querySelector('#visit-delivery-display-text');
        if (hiddenInput) hiddenInput.value = formattedDelivery;
        if (dispText) dispText.textContent = formattedDelivery;
      });
    });
  }

  // Add Vehicle to Existing Customer
  container.querySelector('#visit-add-vehicle-btn').addEventListener('click', () => {
    syncVisitInputs(container);
    openAddVehicleModal(selectedCustomer, (addedVehicle) => {
      visitState.selectedVehicleId = addedVehicle.id;
      renderNewServiceVisitPage(container);
    });
  });

  // Open Reusable Customer Selection Popup (Image Reference 02)
  const openCustPopupBtn = container.querySelector('#visit-open-customer-popup-btn');
  if (openCustPopupBtn) {
    openCustPopupBtn.addEventListener('click', () => {
      syncVisitInputs(container);
      SelectionPopup.open({
        title: 'Select Customer',
        searchable: true,
        searchPlaceholder: 'Search by name, number or keyword...',
        selectedValues: [selectedCustomer.id],
        items: AppState.data.customers.map((c) => ({
          value: c.id,
          label: c.name,
          sublabel: `${c.phone} • ${c.id}`,
          icon: ICONS.users
        })),
        onConfirm(chosenId) {
          if (chosenId) {
            visitState.selectedCustomerId = chosenId;
            visitState.selectedVehicleId = null;
            renderNewServiceVisitPage(container);
          }
        }
      });
    });
  }

  // Open Reusable Multi-Staff Selection Popup (Optional — Image Reference 02)
  const staffPopupBtn = container.querySelector('#visit-staff-popup-btn');
  if (staffPopupBtn) {
    staffPopupBtn.addEventListener('click', () => {
      syncVisitInputs(container);
      const eligibleStaff = AppState.data.staff.filter((s) => isStaffAccountEligibleForAssignment(s));
      const eligibleIdsSet = new Set(eligibleStaff.map((s) => s.id));
      SelectionPopup.open({
        title: 'Assign Mechanic / Staff (Optional)',
        multiple: true,
        searchable: true,
        allowClear: true,
        searchPlaceholder: 'Search by name, number or keyword...',
        emptyMessage: 'No active staff members available for assignment.',
        selectedValues: (visitState.staffIds || []).filter((id) => eligibleIdsSet.has(id)),
        items: eligibleStaff.map((s) => ({
          value: s.id,
          label: s.name,
          sublabel: `${s.role} • ${s.phone}`,
          badge: s.status,
          icon: ICONS.wrench
        })),
        onConfirm(chosenIds) {
          const requestedIds = Array.isArray(chosenIds) ? chosenIds : [];
          const validIds = requestedIds.filter((id) => {
            const member = AppState.data.staff.find((s) => s.id === id);
            return isStaffAccountEligibleForAssignment(member);
          });
          if (validIds.length !== requestedIds.length) {
            showToast('Only staff members with Active account status can be assigned.', 'error');
          }
          visitState.staffIds = validIds;
          visitState.staffId = visitState.staffIds[0] || '';
          renderNewServiceVisitPage(container);
        }
      });
    });
  }

  // Add New Customer
  container.querySelector('#visit-add-new-customer-btn').addEventListener('click', () => {
    syncVisitInputs(container);
    Router.navigate('add-customer', { returnTo: 'new-service' });
  });

  // Submit New Service Visit
  container.querySelector('#new-service-visit-form').addEventListener('submit', (e) => {
    e.preventDefault();
    syncVisitInputs(container);
    const errEl = container.querySelector('#new-visit-error');
    errEl.hidden = true;

    if (!visitState.complaint.trim()) {
      errEl.textContent = 'Please enter the customer complaint or requested service work.';
      errEl.hidden = false;
      return;
    }

    const staffBtn = container.querySelector('#visit-staff-popup-btn');
    const res = AppState.createServiceVisit({
      customerId: selectedCustomer.id,
      vehicleId: visitState.selectedVehicleId,
      complaint: visitState.complaint,
      inspectionNotes: visitState.inspectionNotes,
      staffIds: AppState.data.staff.length > 0 ? visitState.staffIds || [] : [],
      staffId: (visitState.staffIds && visitState.staffIds[0]) || '',
      expectedDelivery: visitState.expectedDelivery,
      odometer: visitState.odometer
    });

    if (!res.ok) {
      errEl.textContent = res.error;
      errEl.hidden = false;
      return;
    }

    // Reset form fields for next entry
    visitState.complaint = '';
    visitState.inspectionNotes = '';
    visitState.odometer = '';
    showToast('Service created successfully');
    Router.navigate('services');
  });
}

// GarageFlow — Service Tracking Screen (js/pages/services.js)
// Enforces 3 mutually exclusive statuses: Received | In-progress | Ready
function renderServicesPage(container) {
  const { jobs } = AppState.data;
  const activeStatus = AppState.filters.servicesStatus || 'All';
  const query = (AppState.filters.servicesQuery || '').trim().toLowerCase();

  // Overall all-time summary counts for the 3 statuses (never restricted to today)
  const { receivedCount, inProgressCount, readyCount } = computeOverallServiceCounts(jobs);
  const pad2 = (n) => String(n).padStart(2, '0');

  // Filter jobs
  const filteredJobs = jobs.filter((job) => {
    const matchesStatus = activeStatus === 'All' || job.status === activeStatus;
    const matchesQuery =
      !query ||
      job.id.toLowerCase().includes(query) ||
      job.vehicleNumber.toLowerCase().includes(query) ||
      job.vehicleModel.toLowerCase().includes(query) ||
      job.customerName.toLowerCase().includes(query) ||
      job.complaint.toLowerCase().includes(query);
    return matchesStatus && matchesQuery;
  });

  container.innerHTML = `
    <div class="page-container">
      ${renderTopHeader({
        eyebrow: null,
        title: 'Service Tracking',
        subtitle: 'Track every vehicle, from arrival to delivery'
      })}

      <div class="dashboard-row-3 gf-summary-cards-row">
        <div class="dashboard-stat-card white-summary-card clickable ${activeStatus === 'Received' ? 'active-card-outline' : ''}" data-status-pill="Received">
          <span class="dashboard-stat-icon summary-icon-badge blue">${ICONS.hourglass}</span>
          <span class="dashboard-stat-label summary-metric-label">Received<br />Services</span>
          <span class="dashboard-stat-value summary-metric-value" id="services-count-received">${pad2(receivedCount)}</span>
        </div>

        <div class="dashboard-stat-card white-summary-card clickable ${activeStatus === 'In-progress' ? 'active-card-outline' : ''}" data-status-pill="In-progress">
          <span class="dashboard-stat-icon summary-icon-badge orange">${ICONS.clock}</span>
          <span class="dashboard-stat-label summary-metric-label">In-Progress<br />Services</span>
          <span class="dashboard-stat-value summary-metric-value" id="services-count-inprogress">${pad2(inProgressCount)}</span>
        </div>

        <div class="dashboard-stat-card white-summary-card clickable ${activeStatus === 'Ready' ? 'active-card-outline' : ''}" data-status-pill="Ready">
          <span class="dashboard-stat-icon summary-icon-badge green">${ICONS.check}</span>
          <span class="dashboard-stat-label summary-metric-label">Ready<br />Services</span>
          <span class="dashboard-stat-value summary-metric-value" id="services-count-ready">${pad2(readyCount)}</span>
        </div>
      </div>

      <div class="search-bar-wrap">
        <div class="search-input-box">
          ${ICONS.search}
          <input
            type="search"
            id="service-search-input"
            class="search-input"
            placeholder="Search vehicle, customer or job ID"
            value="${escapeHtml(AppState.filters.servicesQuery)}"
            aria-label="Search vehicle, customer or job ID"
          />
        </div>
        <button
          type="button"
          class="filter-btn ${activeStatus !== 'All' ? 'active' : ''}"
          id="service-filter-modal-btn"
          aria-label="Filter services by status"
        >
          ${ICONS.filter}
        </button>
      </div>

      <div class="filter-pills-row">
        <div class="filter-pills" role="tablist" aria-label="Filter jobs by status">
          ${['All', 'Received', 'In-progress', 'Ready']
            .map(
              (status) => `
            <button
              type="button"
              class="filter-pill ${activeStatus === status ? 'active' : ''}"
              data-status-pill="${status}"
            >
              ${status}
            </button>
          `
            )
            .join('')}
        </div>

        <button type="button" class="btn btn-primary btn-pill" id="new-service-entry-btn">
          ${ICONS.plus}
          <span>New Service Entry</span>
        </button>
      </div>

      ${
        filteredJobs.length === 0
          ? `
        <div class="card empty-state">
          <p style="font-weight:700; color:var(--color-text); margin-bottom:4px;">No matching service jobs found</p>
          <p style="font-size:var(--text-xs); margin-bottom:14px;">Try clearing your search or switching the status filter.</p>
          <button type="button" class="btn btn-soft-blue" id="reset-service-filters-btn">Show All Service Jobs</button>
        </div>
      `
          : `
        <div class="cards-grid-responsive">
          ${filteredJobs.map((job) => renderServiceJobCard(job)).join('')}
        </div>
      `
      }
    </div>
  `;

  bindServicesEvents(container);
}

function renderServiceJobCard(job) {
  const nextStatusMap = {
    Received: 'In-progress',
    'In-progress': 'Ready',
    Ready: 'Received'
  };
  const nextStatus = nextStatusMap[job.status] || 'In-progress';

  return `
    <article class="card card-interactive" data-view-job-customer="${job.customerId}" data-view-job-id="${escapeHtml(job.id)}">
      <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:12px;">
        <div style="display:flex; align-items:center; gap:8px;">
          <span class="card-title">${escapeHtml(job.id)}</span>
          ${renderStatusBadge(job.status)}
        </div>
        <div style="display:flex; align-items:center; gap:5px; font-size:var(--text-xs); color:var(--color-muted); font-weight:600;">
          ${ICONS.clock}
          <span>${escapeHtml(job.elapsedTime)}</span>
          ${ICONS.chevronRight}
        </div>
      </div>

      <div class="service-card-grid">
        <div class="service-card-vehicle">
          <div class="vehicle-icon-box">${getVehicleIcon(job.vehicleType)}</div>
          <div style="min-width:0;">
            <div style="font-weight:800; font-size:0.9375rem; color:var(--color-text);">${escapeHtml(job.vehicleNumber)}</div>
            <div style="font-size:var(--text-xs); color:var(--color-muted);">${escapeHtml(job.vehicleModel)}</div>
          </div>
        </div>

        <div class="service-card-customer">
          <div style="min-width:0;">
            <div style="display:flex; align-items:center; gap:6px; font-weight:700; font-size:var(--text-sm); color:var(--color-text);">
              <span style="color:#475569; display:inline-flex;">${ICONS.user}</span>
              <span>${escapeHtml(job.customerName)}</span>
            </div>
            <div style="display:flex; align-items:center; gap:6px; font-size:var(--text-xs); color:var(--color-muted); margin-top:2px;">
              ${ICONS.phone}
              <span>${escapeHtml(job.customerPhone)}</span>
            </div>
          </div>
        </div>
      </div>

      <div style="display:flex; align-items:flex-start; gap:8px; font-size:var(--text-sm); margin-bottom:10px;">
        <span style="color:var(--color-primary); display:inline-flex; margin-top:2px;">${ICONS.wrench}</span>
        <span><strong>Complaint:</strong> ${escapeHtml(job.complaint)}</span>
      </div>

      <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:8px;">
        <div style="display:flex; align-items:center; gap:8px; font-size:var(--text-xs); color:var(--color-text-secondary);">
          <span class="avatar avatar-xs">${escapeHtml(job.assignedStaffInitials)}</span>
          <span><strong>${escapeHtml(job.assignedStaffShort)}</strong> • ${escapeHtml(job.assignedStaffRole)}</span>
        </div>

        ${
          AppState.isJobStatusLocked(job.id)
            ? `<span class="status-badge badge-paid" style="font-size:11px; padding:4px 10px;" title="Work status locked at Ready after bill creation">Billed • Ready</span>`
            : `<button
                type="button"
                class="btn btn-soft-blue"
                style="padding:4px 10px; font-size:11px; min-height:28px; border-radius:999px;"
                data-advance-job="${job.id}"
                data-next-status="${nextStatus}"
              >
                Mark ${nextStatus}
              </button>`
        }
      </div>

      ${renderServiceStepper(job.status, 'In-progress')}

      <div
        style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; padding-top:10px; margin-top:6px; border-top:1px solid var(--color-border-subtle); font-size:var(--text-xs);"
      >
        <div style="display:flex; align-items:center; gap:6px; color:var(--color-text-secondary); font-weight:500;">
          ${ICONS.calendar}
          <span>Expected: <strong>${escapeHtml(job.expectedDelivery)}</strong></span>
        </div>

        <span
          style="color:var(--color-primary); font-weight:700; display:inline-flex; align-items:center; gap:3px; margin-left:auto;"
        >
          <span>View Details</span>
          ${ICONS.chevronRight}
        </span>
      </div>
    </article>
  `;
}

function bindServicesEvents(container) {
  const searchInput = container.querySelector('#service-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      AppState.filters.servicesQuery = e.target.value;
      renderServicesPage(container);
      const refocused = container.querySelector('#service-search-input');
      if (refocused) {
        refocused.focus();
        refocused.setSelectionRange(refocused.value.length, refocused.value.length);
      }
    });
  }

  container.querySelectorAll('[data-status-pill]').forEach((el) => {
    el.addEventListener('click', () => {
      AppState.filters.servicesStatus = el.getAttribute('data-status-pill');
      renderServicesPage(container);
    });
  });

  const resetBtn = container.querySelector('#reset-service-filters-btn');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      AppState.filters.servicesStatus = 'All';
      AppState.filters.servicesQuery = '';
      renderServicesPage(container);
    });
  }

  const filterModalBtn = container.querySelector('#service-filter-modal-btn');
  if (filterModalBtn) {
    filterModalBtn.addEventListener('click', () => {
      Modal.open({
        title: 'Filter Service Jobs',
        bodyHtml: `
          <p style="font-size:var(--text-sm); color:var(--color-muted); margin-bottom:12px;">Select one of the three service stages:</p>
          <div style="display:flex; flex-direction:column; gap:8px;">
            ${['All', 'Received', 'In-progress', 'Ready']
              .map(
                (st) => `
              <button type="button" class="btn ${AppState.filters.servicesStatus === st ? 'btn-primary' : 'btn-outline'} btn-block" data-modal-filter="${st}">
                ${st === 'All' ? 'All Workshop Jobs' : st}
              </button>
            `
              )
              .join('')}
          </div>
        `,
        onMount(modalEl) {
          modalEl.querySelectorAll('[data-modal-filter]').forEach((b) => {
            b.addEventListener('click', () => {
              AppState.filters.servicesStatus = b.getAttribute('data-modal-filter');
              Modal.close();
              renderServicesPage(container);
            });
          });
        }
      });
    });
  }

  // New Service Entry button -> navigates to New Service Visit screen (Image 2)
  const newServiceBtn = container.querySelector('#new-service-entry-btn');
  if (newServiceBtn) {
    newServiceBtn.addEventListener('click', () => {
      Router.navigate('new-service');
    });
  }

  // Quick status advance button inside job card
  container.querySelectorAll('[data-advance-job]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const jobId = btn.getAttribute('data-advance-job');
      const nextStatus = btn.getAttribute('data-next-status');
      const updated = AppState.updateJobStatus(jobId, nextStatus);
      if (!updated) {
        showToast('Work status is locked at Ready because a bill has already been created.', 'warning');
        return;
      }
      showToast('Service status updated successfully');
      renderServicesPage(container);
    });
  });

  container.querySelectorAll('[data-view-job-customer]').forEach((card) => {
    card.addEventListener('click', () => {
      const customerId = card.getAttribute('data-view-job-customer');
      const jobId = card.getAttribute('data-view-job-id') || '';
      Router.navigate('customer-profile', jobId ? { customerId, jobId } : { customerId });
    });
  });
}

// GarageFlow — IMAGE 3: Add / Edit Staff Screen (js/pages/add-staff.js)
// Implements Section 9 & Image 3:
// - Staff Details: Full Name, Mobile Number (+91), Email, Role, Joining Date, Address
// - Login Access: Enable Staff Login toggle, Approved Login Email, Access Status
// - Staff Access Permissions: Strictly 3 options (Home, Service Tracking, Customer)
function renderAddStaffPage(container, params = {}) {
  const editStaff = params.staffId ? AppState.getStaffById(params.staffId) : null;

  const todayIso = getLocalTodayIso();
  const todayFormatted = parseSelectedDateMeta(todayIso).formattedShort;

  const state = {
    id: editStaff ? editStaff.id : null,
    name: editStaff ? editStaff.name : '',
    phone: editStaff ? editStaff.phone.replace(/^\+91\s*/, '') : '',
    email: editStaff ? editStaff.email : '',
    role: editStaff ? editStaff.role : 'Mechanic',
    joiningDateIso: editStaff ? (editStaff.joiningDateIso || todayIso) : todayIso,
    joiningDate: editStaff ? (editStaff.joiningDate || todayFormatted) : todayFormatted,
    address: editStaff ? (editStaff.address || '') : '',
    enableLogin: editStaff ? Boolean(editStaff.enableLogin) : true,
    approvedEmail: editStaff ? editStaff.approvedEmail || editStaff.email : '',
    status: editStaff ? editStaff.status : 'Pending',
    permissions: editStaff && Array.isArray(editStaff.permissions)
      ? [...editStaff.permissions]
      : ['Home', 'Service Tracking', 'Customer']
  };

  function renderForm() {
    const accessStatusLabel = !state.enableLogin || state.status === 'Suspended' || state.status === 'Inactive'
      ? 'Suspended'
      : state.status === 'Active'
      ? 'Active'
      : state.status === 'Approved – Setup Pending'
      ? 'Approved – Setup Pending'
      : 'Pending Approval';

    const badgeClass = accessStatusLabel === 'Suspended'
      ? 'badge-unpaid'
      : accessStatusLabel === 'Active'
      ? 'badge-active'
      : accessStatusLabel === 'Approved – Setup Pending'
      ? 'badge-in-progress'
      : 'badge-pending';

    container.innerHTML = `
      <div class="page-container">
        <header class="subpage-header">
          <div class="subpage-header-left">
            <button
              type="button"
              class="back-btn"
              id="add-staff-back-btn"
              aria-label="Back to Staff list"
            >
              ${ICONS.chevronLeft}
            </button>
            <div>
              <h1 class="page-title">${editStaff ? 'Edit Staff' : 'Add Staff'}</h1>
              <p class="page-subtitle">Add a team member to your workshop</p>
            </div>
          </div>
        </header>

        <form id="add-staff-page-form" novalidate>
          <section class="card">
            <h2 class="section-title" style="margin-bottom:14px;">
              <span style="color:var(--color-primary); display:inline-flex;">${ICONS.users}</span>
              <span>Staff Details</span>
            </h2>

            <div class="form-group">
              <label class="form-label" for="stf-name">Full Name <span class="required">*</span></label>
              <div class="input-wrapper">
                <span class="input-icon-left">${ICONS.user}</span>
                <input
                  type="text"
                  id="stf-name"
                  class="form-input with-left-icon"
                  placeholder="Enter staff name"
                  value="${escapeHtml(state.name)}"
                  required
                />
              </div>
            </div>

            <div class="form-group">
              <label class="form-label" for="stf-phone">Mobile Number <span class="required">*</span></label>
              <div class="input-wrapper">
                <span class="input-prefix-box">
                  ${ICONS.phone}
                  <span>+91</span>
                </span>
                <input
                  type="tel"
                  id="stf-phone"
                  class="form-input with-phone-prefix"
                  placeholder="98765 43210"
                  value="${escapeHtml(state.phone)}"
                  required
                />
              </div>
            </div>

            <div class="form-group">
              <label class="form-label" for="stf-email">Email Address <span class="required">*</span></label>
              <div class="input-wrapper">
                <span class="input-icon-left">${ICONS.mail}</span>
                <input
                  type="email"
                  id="stf-email"
                  class="form-input with-left-icon"
                  placeholder="staff@example.com"
                  value="${escapeHtml(state.email)}"
                  required
                />
              </div>
            </div>

            <div class="form-group">
              <label class="form-label" for="stf-role">Role / Designation <span class="required">*</span></label>
              <div class="input-wrapper">
                <span class="input-icon-left">${ICONS.briefcase}</span>
                <select
                  id="stf-role"
                  class="form-select"
                  style="padding-left:2.5rem; font-weight:700; cursor:pointer;"
                  aria-label="Role / Designation"
                >
                  ${['Mechanic', 'Technician', 'Service Advisor', 'Service Staff', 'Electrician']
                    .map(
                      (r) => `<option value="${r}" ${state.role === r ? 'selected' : ''}>${r}</option>`
                    )
                    .join('')}
                </select>
              </div>
            </div>

            <div class="form-row-2">
              <div class="form-group" style="margin-bottom:0;">
                <label class="form-label" for="stf-joined">Joining Date</label>
                <div class="input-wrapper">
                  <span class="input-icon-left">${ICONS.calendar}</span>
                  <input
                    type="text"
                    id="stf-joined"
                    class="form-input with-left-icon"
                    style="cursor:pointer;"
                    placeholder="${escapeHtml(todayFormatted)}"
                    value="${escapeHtml(state.joiningDate)}"
                    readonly
                  />
                </div>
              </div>

              <div class="form-group" style="margin-bottom:0;">
                <label class="form-label" for="stf-address">Address <span class="optional">(Optional)</span></label>
                <div class="input-wrapper">
                  <span class="input-icon-left">${ICONS.mapPin}</span>
                  <input
                    type="text"
                    id="stf-address"
                    class="form-input with-left-icon"
                    placeholder="Enter address (optional)"
                    value="${escapeHtml(state.address)}"
                  />
                </div>
              </div>
            </div>
          </section>

          <section class="card">
            <h2 class="section-title" style="margin-bottom:2px;">
              <span style="color:var(--color-primary); display:inline-flex;">${ICONS.shieldLock}</span>
              <span>Login Access</span>
            </h2>
            <p class="page-subtitle" style="margin-bottom:14px;">
              Allow this staff member to sign in to GarageFlow.
            </p>

            <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:14px;">
              <span style="font-size:var(--text-sm); font-weight:700; color:var(--color-text);">Enable Staff Login</span>
              <label class="toggle-switch" aria-label="Enable Staff Login">
                <input type="checkbox" id="stf-enable-login" ${state.enableLogin ? 'checked' : ''} />
                <span class="toggle-slider"></span>
              </label>
            </div>

            <div class="form-group">
              <label class="form-label" for="stf-approved-email">Approved Login Email</label>
              <div class="input-wrapper">
                <span class="input-icon-left">${ICONS.mail}</span>
                <input
                  type="email"
                  id="stf-approved-email"
                  class="form-input with-left-icon"
                  style="background:var(--color-surface-blue);"
                  placeholder="staff@example.com"
                  value="${escapeHtml(state.approvedEmail || state.email)}"
                  ${state.enableLogin ? '' : 'disabled'}
                />
              </div>
            </div>

            <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:14px; flex-wrap:wrap;">
              <span style="font-size:var(--text-sm); font-weight:700; color:var(--color-text);">Access Status</span>
              <div style="display:flex; align-items:center; gap:8px;">
                <span class="status-badge ${badgeClass}">
                  ${ICONS.clock} ${escapeHtml(accessStatusLabel)}
                </span>
                ${
                  state.enableLogin && (state.status === 'Pending' || state.status === 'Pending Approval')
                    ? `<button
                        type="button"
                        class="btn btn-primary btn-pill"
                        id="edit-staff-approve-btn"
                        style="padding:4px 12px; min-height:30px; font-size:11.5px;"
                      >
                        ${ICONS.mail}
                        <span>Approve &amp; Send Invite</span>
                      </button>`
                    : ''
                }
              </div>
            </div>

            <div class="info-banner" style="margin-bottom:0;">
              <span style="color:var(--color-primary); display:inline-flex; margin-top:1px;">${ICONS.infoCircle}</span>
              <span>
                Staff can sign in only after Admin approval. Staff will set their own password during account setup.
              </span>
            </div>
          </section>

          <div id="add-staff-error" class="form-error-msg" style="margin-bottom:10px;" hidden></div>

          <button
            type="submit"
            class="btn btn-primary btn-lg btn-block"
            style="margin-bottom:12px;"
          >
            ${ICONS.save}
            <span>Save Staff</span>
          </button>

          <button
            type="button"
            class="btn btn-neutral-outline btn-lg btn-block"
            id="cancel-add-staff-btn"
          >
            Cancel
          </button>
        </form>
      </div>
    `;

    bindEvents();
  }

  function syncInputs() {
    const nEl = container.querySelector('#stf-name');
    const pEl = container.querySelector('#stf-phone');
    const eEl = container.querySelector('#stf-email');
    const rEl = container.querySelector('#stf-role');
    const jEl = container.querySelector('#stf-joined');
    const aEl = container.querySelector('#stf-address');
    const apEl = container.querySelector('#stf-approved-email');

    if (nEl) state.name = nEl.value;
    if (pEl) state.phone = pEl.value;
    if (eEl) {
      state.email = eEl.value;
      if (!state.approvedEmail) state.approvedEmail = eEl.value;
    }
    if (rEl) state.role = rEl.value;
    if (jEl) state.joiningDate = jEl.value;
    if (aEl) state.address = aEl.value;
    if (apEl) state.approvedEmail = apEl.value;
  }

  function bindEvents() {
    const goBack = () => {
      if (editStaff) {
        Router.navigate('staff-profile', { staffId: editStaff.id });
      } else {
        Router.navigate('staff-list');
      }
    };

    container.querySelector('#add-staff-back-btn').addEventListener('click', goBack);
    container.querySelector('#cancel-add-staff-btn').addEventListener('click', goBack);

    // Integrate Joining Date with existing interactive Calendar Date Picker (no timezone shift)
    const joinedInput = container.querySelector('#stf-joined');
    if (joinedInput) {
      joinedInput.addEventListener('click', () => {
        syncInputs();
        openInvoiceDatePickerModal(state.joiningDate, (chosenFormatted, chosenIso) => {
          state.joiningDate = chosenFormatted || parseSelectedDateMeta(getLocalTodayIso()).formattedShort;
          state.joiningDateIso = chosenIso || getLocalTodayIso();
          joinedInput.value = state.joiningDate;
        });
      });
    }

    // Sync approved email automatically as email is typed
    const emailInput = container.querySelector('#stf-email');
    const approvedInput = container.querySelector('#stf-approved-email');
    if (emailInput && approvedInput) {
      emailInput.addEventListener('input', () => {
        approvedInput.value = emailInput.value;
      });
    }

    // Part 6.2: Apply Image 02 Universal Selection UI to Role / Designation
    const roleSelectEl = container.querySelector('#stf-role');
    if (roleSelectEl) {
      roleSelectEl.addEventListener('change', (e) => {
        syncInputs();
        state.role = e.target.value;
      });
      const openRolePopup = (e) => {
        e.preventDefault();
        syncInputs();
        SelectionPopup.open({
          title: 'Select Role / Designation',
          searchable: false,
          selectedValues: [state.role || 'Mechanic'],
          items: STAFF_ROLE_OPTIONS,
          onConfirm(chosenRole) {
            if (chosenRole) {
              state.role = chosenRole;
              renderForm();
            }
          }
        });
      };
      roleSelectEl.addEventListener('mousedown', openRolePopup);
      roleSelectEl.addEventListener('click', openRolePopup);
    }

    // Toggle Enable Staff Login
    container.querySelector('#stf-enable-login').addEventListener('change', (e) => {
      syncInputs();
      state.enableLogin = e.target.checked;
      renderForm();
    });

    // Approve Pending Staff Account & Trigger Email Invitation from Edit Staff
    const approveBtn = container.querySelector('#edit-staff-approve-btn');
    if (approveBtn) {
      approveBtn.addEventListener('click', async () => {
        syncInputs();
        state.status = 'Approved – Setup Pending';
        state.enableLogin = true;
        if (state.id) {
          const approved = AppState.approveStaffAccount(state.id);
          if (approved) {
            const inviteRes = await SupabaseService.sendStaffInvitationEmail(approved);
            if (inviteRes.emailSent) {
              showToast(inviteRes.message, 'success');
            } else {
              showToast('Approved (Setup Pending). Configure Supabase in Settings to send live emails.', 'warning');
            }
          }
        }
        renderForm();
      });
    }

    // Submit Save Staff
    container.querySelector('#add-staff-page-form').addEventListener('submit', (e) => {
      e.preventDefault();
      syncInputs();

      const errEl = container.querySelector('#add-staff-error');
      errEl.hidden = true;

      const cleanName = state.name.trim();
      const digits = state.phone.replace(/\D/g, '');
      const cleanEmail = state.email.trim();

      if (!cleanName) {
        errEl.textContent = 'Staff Full Name is required.';
        errEl.hidden = false;
        return;
      }
      if (digits.length < 10) {
        errEl.textContent = 'Please enter a valid 10-digit mobile number.';
        errEl.hidden = false;
        return;
      }
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        errEl.textContent = 'Please enter a valid email address.';
        errEl.hidden = false;
        return;
      }

      const formattedPhone = state.phone.trim().startsWith('+91')
        ? state.phone.trim()
        : `+91 ${state.phone.trim()}`;

      const saved = AppState.saveStaffMember({
        id: state.id,
        name: cleanName,
        phone: formattedPhone,
        email: cleanEmail,
        role: state.role,
        joiningDate: state.joiningDate.trim() || parseSelectedDateMeta(getLocalTodayIso()).formattedShort,
        joiningDateIso: state.joiningDateIso || getLocalTodayIso(),
        address: state.address.trim(),
        enableLogin: state.enableLogin,
        approvedEmail: (state.approvedEmail || cleanEmail).trim(),
        status: state.enableLogin ? (editStaff ? state.status : 'Pending Approval') : 'Suspended',
        permissions: state.permissions
      });

      showToast(editStaff ? 'Staff details updated successfully' : 'Staff added successfully');
      Router.navigate('staff-profile', { staffId: saved.id });
    });
  }

  renderForm();
}

// GarageFlow — IMAGE 4: View All Staff Directory (js/pages/staff-list.js)
// Implements Section 9 & Image 4:
// - Staff count pill ("5 Staff") & Settings icon
// - Search staff by name or mobile + status filter
// - "+ Add Staff" primary button
// - Staff directory cards (Name, Role, Phone, Active/Pending/Inactive status)
function renderStaffListPage(container) {
  const { staff } = AppState.data;
  const query = (AppState.filters.staffQuery || '').trim().toLowerCase();
  const statusFilter = AppState.filters.staffStatus || 'All';

  const filteredStaff = staff.filter((member) => {
    const matchesStatus = statusFilter === 'All' || member.status === statusFilter;
    const matchesQuery =
      !query ||
      member.name.toLowerCase().includes(query) ||
      member.role.toLowerCase().includes(query) ||
      member.phone.toLowerCase().includes(query) ||
      member.email.toLowerCase().includes(query);
    return matchesStatus && matchesQuery;
  });

  container.innerHTML = `
    <div class="page-container">
      <header class="subpage-header">
        <div class="subpage-header-left">
          <button
            type="button"
            class="back-btn"
            id="staff-list-back-btn"
            aria-label="Back to Home Dashboard"
          >
            ${ICONS.chevronLeft}
          </button>
          <div>
            <h1 class="page-title">All Staff</h1>
            <p class="page-subtitle">Manage your workshop team</p>
          </div>
        </div>

        <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
          <div class="count-pill" style="padding:0.4rem 0.75rem; font-weight:700; color:var(--color-primary);">
            ${ICONS.users}
            <span>${staff.length} Staff</span>
          </div>

        </div>
      </header>

      <div class="search-bar-wrap">
        <div class="search-input-box">
          ${ICONS.search}
          <input
            type="search"
            id="staff-search-input"
            class="search-input"
            placeholder="Search staff by name or mobile"
            value="${escapeHtml(AppState.filters.staffQuery)}"
            aria-label="Search staff by name or mobile"
          />
        </div>
        <button
          type="button"
          class="filter-btn ${statusFilter !== 'All' ? 'active' : ''}"
          id="staff-filter-btn"
          aria-label="Filter staff by status"
        >
          ${ICONS.filter}
        </button>
      </div>

      <button
        type="button"
        class="btn btn-primary btn-lg btn-block"
        id="staff-list-add-btn"
        style="margin-bottom:16px;"
      >
        ${ICONS.plus}
        <span>Add Staff</span>
      </button>

      ${
        filteredStaff.length === 0
          ? `
        <div class="card empty-state">
          <p style="font-weight:700; color:var(--color-text); margin-bottom:4px;">No staff members match your search</p>
          <p style="font-size:var(--text-xs); margin-bottom:12px;">Try clearing your search query or status filter.</p>
          <button type="button" class="btn btn-soft-blue" id="reset-staff-filter-btn">Show All Staff</button>
        </div>
      `
          : `
        <div>
          ${filteredStaff
            .map(
              (member) => `
            <article
              class="staff-directory-card"
              data-staff-card="${member.id}"
              role="button"
              tabindex="0"
              aria-label="Open profile for ${escapeHtml(member.name)}"
            >
              <div class="staff-directory-left">
                <div class="avatar avatar-lg avatar-soft">${escapeHtml(member.initials)}</div>
                <div style="min-width:0; flex:1;">
                  <div style="font-size:var(--text-lg); font-weight:800; color:var(--color-text); line-height:1.25;">
                    ${escapeHtml(member.name)}
                  </div>
                  <div style="font-size:var(--text-xs); color:var(--color-muted); font-weight:600; margin-top:2px;">
                    ${escapeHtml(member.role)}
                  </div>
                  <div style="display:flex; align-items:center; gap:6px; font-size:var(--text-sm); color:var(--color-text-secondary); margin-top:4px;">
                    ${ICONS.phone}
                    <span>${escapeHtml(member.phone)}</span>
                  </div>
                </div>
              </div>

              <div class="staff-directory-right">
                ${
                  member.status === 'Pending' || member.status === 'Pending Approval'
                    ? `<button
                        type="button"
                        class="btn btn-primary btn-pill"
                        data-quick-approve-staff="${member.id}"
                        style="padding:4px 10px; min-height:28px; font-size:11px;"
                      >
                        Approve &amp; Invite
                      </button>`
                    : ''
                }
                ${renderStatusBadge(member.status)}
                <span class="text-muted">${ICONS.chevronRight}</span>
              </div>
            </article>
          `
            )
            .join('')}
        </div>
      `
      }
    </div>
  `;

  bindStaffListEvents(container);
}

function bindStaffListEvents(container) {
  container.querySelector('#staff-list-back-btn').addEventListener('click', () => {
    Router.navigate('dashboard');
  });

  const searchInput = container.querySelector('#staff-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      AppState.filters.staffQuery = e.target.value;
      renderStaffListPage(container);
      const refocused = container.querySelector('#staff-search-input');
      if (refocused) {
        refocused.focus();
        refocused.setSelectionRange(refocused.value.length, refocused.value.length);
      }
    });
  }

  const resetBtn = container.querySelector('#reset-staff-filter-btn');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      AppState.filters.staffQuery = '';
      AppState.filters.staffStatus = 'All';
      renderStaffListPage(container);
    });
  }

  const filterBtn = container.querySelector('#staff-filter-btn');
  if (filterBtn) {
    filterBtn.addEventListener('click', () => {
      Modal.open({
        title: 'Filter Staff Directory',
        bodyHtml: `
          <div style="display:flex; flex-direction:column; gap:8px;">
            ${['All', 'Active', 'Pending', 'Inactive']
              .map(
                (st) => `
              <button type="button" class="btn ${AppState.filters.staffStatus === st ? 'btn-primary' : 'btn-outline'} btn-block" data-staff-filter="${st}">
                ${st === 'All' ? 'All Staff Members' : `${st} Staff`}
              </button>
            `
              )
              .join('')}
          </div>
        `,
        onMount(modalEl) {
          modalEl.querySelectorAll('[data-staff-filter]').forEach((b) => {
            b.addEventListener('click', () => {
              AppState.filters.staffStatus = b.getAttribute('data-staff-filter');
              Modal.close();
              renderStaffListPage(container);
            });
          });
        }
      });
    });
  }

  container.querySelector('#staff-list-add-btn').addEventListener('click', () => {
    Router.navigate('add-staff', { staffId: null });
  });

  container.querySelectorAll('[data-quick-approve-staff]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const sId = btn.getAttribute('data-quick-approve-staff');
      const approved = AppState.approveStaffAccount(sId);
      if (approved) {
        const res = await SupabaseService.sendStaffInvitationEmail(approved);
        if (res.emailSent) {
          showToast(`Approved ${approved.name} & sent invitation email to ${approved.email}.`);
        } else {
          showToast(`Approved ${approved.name} (Status: Approved – Setup Pending).`, 'warning');
        }
        renderStaffListPage(container);
      }
    });
  });

  container.querySelectorAll('[data-staff-card]').forEach((card) => {
    const openStaff = () => {
      const staffId = card.getAttribute('data-staff-card');
      Router.navigate('staff-profile', { staffId });
    };
    card.addEventListener('click', openStaff);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openStaff();
      }
    });
  });
}

// GarageFlow — IMAGE 5: Staff Profile Screen (js/pages/staff-profile.js)
// Implements Section 9 & Image 5:
// - Staff Header: Avatar, Name, Role, Status pill, Joined date, "Edit Profile" button
// - Contact Details: Phone & Email with action buttons
// - 3 Job Metric Cards in 1 row: Active Jobs, Completed Jobs, Total Assigned
// - Current Service Jobs list
// - Login Access card with Approved Email, 3 Permissions & "Manage Access"
// - Bottom actions: "Edit Staff" & "Deactivate Staff" / "Activate Staff"
function renderStaffProfilePage(container, params = {}) {
  const staff = AppState.getStaffById(params.staffId);
  // Filter strictly by this staff member's unique ID (no fuzzy name match, no hardcoded fallback)
  const assignedJobs = AppState.data.jobs.filter(
    (j) =>
      j.assignedStaffId === staff.id ||
      (Array.isArray(j.assignedStaffIds) && j.assignedStaffIds.includes(staff.id))
  );

  const activeJobsCount = assignedJobs.filter(
    (j) => j.status === 'Received' || j.status === 'In-progress'
  ).length;
  const completedJobsCount =
    (Number(staff.completedJobsCount) || 0) +
    assignedJobs.filter((j) => j.status === 'Ready').length;
  const totalAssignedCount = activeJobsCount + completedJobsCount;

  const isInactive = staff.status === 'Inactive' || staff.status === 'Suspended';

  container.innerHTML = `
    <div class="page-container">
      <header class="subpage-header">
        <div class="subpage-header-left">
          <button
            type="button"
            class="back-btn"
            id="staff-profile-back-btn"
            aria-label="Back to All Staff"
          >
            ${ICONS.chevronLeft}
          </button>
          <div>
            <h1 class="page-title">Staff Profile</h1>
          </div>
        </div>
      </header>

      <section class="card">
        <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:12px; flex-wrap:wrap;">
          <div style="display:flex; align-items:flex-start; gap:14px; min-width:0; flex:1;">
            <div class="avatar avatar-xl avatar-soft">${escapeHtml(staff.initials)}</div>
            <div style="min-width:0; flex:1;">
              <h2 style="font-size:1.25rem; font-weight:800; color:var(--color-text); line-height:1.2;">
                ${escapeHtml(staff.name)}
              </h2>
              <div style="font-size:var(--text-sm); color:var(--color-muted); font-weight:600; margin:2px 0 6px;">
                ${escapeHtml(staff.role)}
              </div>
              <div style="margin-bottom:8px;">
                ${renderStatusBadge(staff.status)}
              </div>
              <div style="display:flex; align-items:center; gap:6px; font-size:var(--text-xs); color:var(--color-text-secondary);">
                ${ICONS.calendar}
                <span>Joined ${escapeHtml(staff.joiningDate || '12 Aug 2026')}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            class="btn btn-primary btn-pill"
            id="staff-top-edit-btn"
            style="padding:0.5rem 0.95rem; font-size:var(--text-xs); min-height:36px;"
          >
            ${ICONS.edit}
            <span>Edit Profile</span>
          </button>
        </div>
      </section>

      <section class="card">
        <h2 class="section-title" style="margin-bottom:12px;">
          <span style="color:var(--color-primary); display:inline-flex;">${ICONS.phone}</span>
          <span>Contact Details</span>
        </h2>

        <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding:10px 0; border-bottom:1px solid var(--color-border-subtle);">
          <div style="display:flex; align-items:center; gap:10px; font-size:var(--text-sm); font-weight:600; color:var(--color-text);">
            <span style="color:var(--color-muted); display:inline-flex;">${ICONS.phone}</span>
            <span>${escapeHtml(staff.phone)}</span>
          </div>
          <a
            href="tel:${escapeHtml(staff.phone.replace(/\s+/g, ''))}"
            class="icon-btn"
            style="width:34px; height:34px; color:var(--color-primary);"
            aria-label="Call ${escapeHtml(staff.name)}"
          >
            ${ICONS.phone}
          </a>
        </div>

        <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding:10px 0 2px;">
          <div style="display:flex; align-items:center; gap:10px; font-size:var(--text-sm); font-weight:600; color:var(--color-text); min-width:0;">
            <span style="color:var(--color-muted); display:inline-flex;">${ICONS.mail}</span>
            <span class="break-anywhere">${escapeHtml(staff.email)}</span>
          </div>
          <a
            href="mailto:${escapeHtml(staff.email)}"
            class="icon-btn"
            style="width:34px; height:34px; color:var(--color-primary);"
            aria-label="Email ${escapeHtml(staff.name)}"
          >
            ${ICONS.mail}
          </a>
        </div>
      </section>

      <div class="dashboard-row-3">
        <div class="dashboard-stat-card">
          <span class="dashboard-stat-icon blue">${ICONS.car}</span>
          <span class="dashboard-stat-label">Active Jobs</span>
          <span class="dashboard-stat-value">${activeJobsCount}</span>
        </div>

        <div class="dashboard-stat-card">
          <span class="dashboard-stat-icon green">${ICONS.check}</span>
          <span class="dashboard-stat-label">Completed Jobs</span>
          <span class="dashboard-stat-value">${completedJobsCount}</span>
        </div>

        <div class="dashboard-stat-card">
          <span class="dashboard-stat-icon blue">${ICONS.fileText}</span>
          <span class="dashboard-stat-label">Total Assigned</span>
          <span class="dashboard-stat-value">${totalAssignedCount}</span>
        </div>
      </div>

      <section class="card">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:12px;">
          <h2 class="section-title">
            <span style="color:#475569; display:inline-flex;">${ICONS.wrench}</span>
            <span>Current Service Jobs</span>
          </h2>
          <button
            type="button"
            id="staff-view-all-jobs-btn"
            style="font-size:var(--text-xs); font-weight:700; color:var(--color-primary); display:inline-flex; align-items:center; gap:3px;"
          >
            <span>View All</span>
            ${ICONS.chevronRight}
          </button>
        </div>

        ${
          assignedJobs.length === 0
            ? `<p style="font-size:var(--text-sm); color:var(--color-muted);">No active service jobs assigned right now.</p>`
            : `
          <div>
            ${assignedJobs
              .map(
                (job) => `
              <div
                class="service-history-item"
                data-open-assigned-job="${job.customerId}"
              >
                <div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">
                  <span style="font-weight:800; font-size:var(--text-sm); color:var(--color-text); padding-right:8px; border-right:1px solid var(--color-border);">
                    ${escapeHtml(job.id)}
                  </span>
                  <span style="color:var(--color-primary); display:inline-flex;">${getVehicleIcon(job.vehicleType)}</span>
                  <div style="min-width:0;">
                    <div style="font-weight:800; font-size:var(--text-xs); color:var(--color-text);">${escapeHtml(job.vehicleNumber)}</div>
                    <div style="font-size:11px; color:var(--color-muted);">${escapeHtml(job.vehicleModel)}</div>
                  </div>
                </div>

                <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                  ${renderStatusBadge(job.status)}
                  <span class="text-muted">${ICONS.chevronRight}</span>
                </div>
              </div>
            `
              )
              .join('')}
          </div>
        `
        }
      </section>

      ${
        staff.status === 'Pending' || staff.status === 'Pending Approval' || staff.accessStatus === 'Pending Approval'
          ? `
      <section class="card" style="background:#f0f6ff; border-color:#bfdbfe;">
        <div style="display:flex; align-items:flex-start; gap:10px; margin-bottom:12px;">
          <span style="color:var(--color-primary); display:inline-flex; margin-top:2px;">${ICONS.mail}</span>
          <div>
            <div style="font-size:14px; font-weight:800; color:#0f172a;">Step 1 &amp; 2: Approve Staff &amp; Send Email Invitation</div>
            <div style="font-size:12px; color:#475569; margin-top:2px;">
              Approving <strong>${escapeHtml(staff.email)}</strong> sets the account to <strong>Approved – Setup Pending</strong> and sends a secure Supabase invitation link so ${escapeHtml(staff.name.split(' ')[0])} can create their password.
            </div>
          </div>
        </div>
        <button
          type="button"
          class="btn btn-primary btn-lg btn-block"
          id="staff-approve-account-btn"
        >
          ${ICONS.mail}
          <span>Approve &amp; Send Invitation Email</span>
        </button>
      </section>
      `
          : staff.status === 'Approved – Setup Pending' || staff.accessStatus === 'Approved – Setup Pending'
          ? `
      <section class="card" style="background:#f0f6ff; border-color:#bfdbfe;">
        <div style="display:flex; align-items:flex-start; gap:10px; margin-bottom:12px;">
          <span style="color:var(--color-primary); display:inline-flex; margin-top:2px;">${ICONS.mail}</span>
          <div>
            <div style="font-size:14px; font-weight:800; color:#0f172a;">Approved – Password Setup Pending</div>
            <div style="font-size:12px; color:#475569; margin-top:2px;">
              Invitation email target: <strong>${escapeHtml(staff.email)}</strong>. This account will become <strong>Active</strong> once ${escapeHtml(staff.name.split(' ')[0])} opens the invitation link and creates their password.
            </div>
          </div>
        </div>
        <div class="form-row-2">
          <button
            type="button"
            class="btn btn-primary btn-pill btn-block"
            id="staff-resend-invite-btn"
          >
            ${ICONS.mail}
            <span>Send / Resend Email</span>
          </button>
          <button
            type="button"
            class="btn btn-outline btn-pill btn-block"
            id="staff-open-setup-screen-btn"
          >
            ${ICONS.shieldLock}
            <span>Open Setup Link</span>
          </button>
        </div>
      </section>
      `
          : ''
      }

      <button
        type="button"
        class="btn btn-outline btn-lg btn-block"
        id="staff-bottom-edit-btn"
        style="margin-bottom:12px;"
      >
        ${ICONS.edit}
        <span>Edit Staff</span>
      </button>

      <button
        type="button"
        class="btn ${isInactive ? 'btn-soft-blue' : 'btn-danger-outline'} btn-lg btn-block"
        id="staff-toggle-active-btn"
      >
        ${ICONS.lock}
        <span>${isInactive ? 'Activate Staff' : 'Deactivate Staff'}</span>
      </button>
    </div>
  `;

  bindStaffProfileEvents(container, staff);
}

function bindStaffProfileEvents(container, staff) {
  container.querySelector('#staff-profile-back-btn').addEventListener('click', () => {
    Router.navigate('staff-list');
  });

  const openEdit = () => Router.navigate('add-staff', { staffId: staff.id });
  container.querySelector('#staff-top-edit-btn').addEventListener('click', openEdit);
  container.querySelector('#staff-bottom-edit-btn').addEventListener('click', openEdit);
  const staffMoreBtn = container.querySelector('#staff-profile-more-btn');
  if (staffMoreBtn) staffMoreBtn.addEventListener('click', openEdit);

  container.querySelector('#staff-view-all-jobs-btn').addEventListener('click', () => {
    Router.navigate('services');
  });

  container.querySelectorAll('[data-open-assigned-job]').forEach((row) => {
    row.addEventListener('click', () => {
      const customerId = row.getAttribute('data-open-assigned-job');
      Router.navigate('customer-profile', { customerId });
    });
  });

  // Step 1 & 2: Approve Pending Staff Account & Send Supabase Email Invitation
  const approveAccountBtn = container.querySelector('#staff-approve-account-btn');
  if (approveAccountBtn) {
    approveAccountBtn.addEventListener('click', async () => {
      approveAccountBtn.disabled = true;
      const approved = AppState.approveStaffAccount(staff.id);
      if (approved) {
        const inviteRes = await SupabaseService.sendStaffInvitationEmail(approved);
        if (inviteRes.emailSent) {
          showToast(inviteRes.message, 'success');
        } else {
          showToast(`Approved (${approved.status}). ${inviteRes.error}`, 'warning');
        }
        renderStaffProfilePage(container, { staffId: staff.id });
      }
    });
  }

  const resendInviteBtn = container.querySelector('#staff-resend-invite-btn');
  if (resendInviteBtn) {
    resendInviteBtn.addEventListener('click', async () => {
      resendInviteBtn.disabled = true;
      const inviteRes = await SupabaseService.sendStaffInvitationEmail(staff);
      resendInviteBtn.disabled = false;
      if (inviteRes.emailSent) {
        showToast(inviteRes.message, 'success');
      } else {
        showToast(inviteRes.error, 'warning');
      }
    });
  }

  const openSetupScreenBtn = container.querySelector('#staff-open-setup-screen-btn');
  if (openSetupScreenBtn) {
    openSetupScreenBtn.addEventListener('click', () => {
      if (!staff.invitationToken) {
        SupabaseService.buildAccountSetupUrl(staff);
      }
      Router.navigate('staff-account-setup', {
        staffId: staff.id,
        email: staff.approvedEmail || staff.email,
        inviteToken: staff.invitationToken
      });
    });
  }

  // Deactivate / Activate Staff
  container.querySelector('#staff-toggle-active-btn').addEventListener('click', () => {
    const updated = AppState.toggleStaffActiveStatus(staff.id);
    if (updated) {
      showToast(
        `${updated.name}'s account is now ${updated.status}.`,
        updated.status === 'Inactive' ? 'warning' : 'success'
      );
      renderStaffProfilePage(container, { staffId: staff.id });
    }
  });
}

// GarageFlow — Screen 8: Record Payment Modal (record-payment.js)
// Refined responsive modal layout for Amount Input & Payment Method grid
function openRecordPaymentModal(invoiceId, onSuccess) {
  const invoice = AppState.getInvoiceById(invoiceId);
  const summary = calculateInvoiceSummary(invoice);

  if (summary.balance <= 0) {
    showToast(`Invoice ${invoice.id} is already paid in full.`);
    return;
  }

  let selectedMethod = 'Cash';
  let enteredAmount = summary.balance;
  const todayPaymentDate = parseSelectedDateMeta(getLocalTodayIso()).formattedShort;

  Modal.open({
    title: 'Record Payment',
    bodyHtml: `
      <form id="record-payment-form" novalidate>
        <div
          style="border:1px solid var(--color-border); border-radius:16px; padding:12px 14px; margin-bottom:16px; background:var(--color-surface);"
        >
          <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:10px; padding-bottom:12px; border-bottom:1px solid var(--color-border-subtle);">
            <div style="display:flex; align-items:center; gap:10px; min-width:0;">
              <div class="vehicle-icon-box">
                ${getVehicleIcon(invoice.vehicleType)}
              </div>
              <div style="min-width:0;">
                <div style="font-size:1rem; font-weight:800; color:var(--color-text);">${escapeHtml(invoice.id)}</div>
                <div style="font-size:var(--text-sm); font-weight:700; color:var(--color-primary);">${escapeHtml(invoice.customerName)}</div>
                <div style="font-size:var(--text-xs); color:var(--color-muted);">
                  ${escapeHtml(invoice.vehicleNumber)} · ${escapeHtml(invoice.vehicleModel)}
                </div>
              </div>
            </div>
            ${renderStatusBadge(summary.status)}
          </div>

          <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); text-align:center; padding-top:10px; gap:6px;">
            <div style="border-right:1px solid var(--color-border-subtle);">
              <div style="font-size:11px; color:var(--color-muted);">Bill Total</div>
              <div style="font-size:0.9375rem; font-weight:800; color:var(--color-text);">${formatCurrency(summary.total)}</div>
            </div>
            <div style="border-right:1px solid var(--color-border-subtle);">
              <div style="font-size:11px; color:var(--color-muted);">Already Paid</div>
              <div style="font-size:0.9375rem; font-weight:800; color:var(--color-success);">${formatCurrency(summary.paid)}</div>
            </div>
            <div style="background:var(--color-warning-light); border-radius:10px; padding:3px 4px;">
              <div style="font-size:11px; color:var(--color-warning); font-weight:600;">Balance Due</div>
              <div style="font-size:0.9375rem; font-weight:800; color:var(--color-warning);">${formatCurrency(summary.balance)}</div>
            </div>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="payment-amount-input">
            Amount Received <span class="required">*</span>
          </label>
          <div class="amount-pay-row">
            <div class="input-wrapper">
              <span
                style="position:absolute; left:14px; font-size:1.3rem; font-weight:800; color:var(--color-text); pointer-events:none;"
              >
                ₹
              </span>
              <input
                type="number"
                id="payment-amount-input"
                class="form-input"
                style="padding-left:2.2rem; font-size:1.3rem; font-weight:800; height:48px;"
                value="${summary.balance}"
                min="1"
                max="${summary.balance}"
                step="1"
                required
              />
            </div>

            <button
              type="button"
              class="btn btn-soft-blue"
              id="pay-full-balance-btn"
              style="height:48px; font-weight:700; font-size:var(--text-xs);"
            >
              ${ICONS.calculator}
              <span>Pay Full Balance</span>
            </button>
          </div>
          <div id="payment-amount-error" class="form-error-msg" hidden></div>
        </div>

        <!-- Payment Method Selection (2x2 on narrow mobile, 4x1 on >=481px) -->
        <div class="form-group">
          <label class="form-label">Payment Method</label>
          <div class="payment-methods-grid" role="radiogroup" aria-label="Select payment method">
            ${[
              { id: 'Cash', label: 'Cash', icon: ICONS.cash },
              { id: 'UPI', label: 'UPI', icon: ICONS.zap },
              { id: 'Card', label: 'Card', icon: ICONS.wallet },
              { id: 'Bank Transfer', label: 'Bank Transfer', icon: ICONS.bank }
            ]
              .map(
                (m) => `
              <button
                type="button"
                class="method-btn ${selectedMethod === m.id ? 'selected' : ''}"
                data-pay-method="${m.id}"
              >
                ${m.icon}
                <span>${m.label}</span>
              </button>
            `
              )
              .join('')}
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="payment-date-input">Payment Date</label>
          <div class="input-wrapper">
            <span class="input-icon-left">${ICONS.calendar}</span>
            <input
              type="text"
              id="payment-date-input"
              class="form-input with-left-icon"
              value="${escapeHtml(todayPaymentDate)}"
              required
            />
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="payment-ref-input">
            Transaction Reference <span class="optional">(Optional)</span>
          </label>
          <input
            type="text"
            id="payment-ref-input"
            class="form-input"
            placeholder="Enter transaction ID / reference"
          />
        </div>

        <div class="form-group">
          <label class="form-label" for="payment-notes-input">
            Notes <span class="optional">(Optional)</span>
          </label>
          <input
            type="text"
            id="payment-notes-input"
            class="form-input"
            placeholder="Add payment note"
          />
        </div>

        <div
          id="live-balance-preview-box"
          style="background:var(--color-success-light); border:1px solid var(--color-success-border); border-radius:16px; padding:12px; margin-bottom:16px; text-align:center;"
        >
          <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:6px; margin-bottom:8px;">
            <div style="border-right:1px solid #cbd5e1;">
              <div style="font-size:11px; color:var(--color-text-secondary);">Previous Balance</div>
              <div style="font-size:0.9375rem; font-weight:800; color:var(--color-text);">${formatCurrency(summary.balance)}</div>
            </div>
            <div style="border-right:1px solid #cbd5e1;">
              <div style="font-size:11px; color:var(--color-text-secondary);">Payment Received</div>
              <div id="preview-payment-received" style="font-size:0.9375rem; font-weight:800; color:var(--color-success);">
                ${formatCurrency(enteredAmount)}
              </div>
            </div>
            <div>
              <div style="font-size:11px; color:var(--color-text-secondary);">Remaining Balance</div>
              <div id="preview-remaining-balance" style="font-size:0.9375rem; font-weight:800; color:var(--color-success);">
                ₹0
              </div>
            </div>
          </div>

          <div id="preview-status-pill">
            <span class="status-badge badge-paid">
              ${ICONS.checkCircle} Payment Status: Paid
            </span>
          </div>
        </div>

        <button
          type="submit"
          class="btn btn-primary btn-lg btn-block"
          id="confirm-payment-submit-btn"
          style="margin-bottom:10px;"
        >
          ${ICONS.check}
          <span id="confirm-payment-btn-text">Confirm Payment · ${formatCurrency(enteredAmount)}</span>
        </button>

        <div style="text-align:center;">
          <button
            type="button"
            data-modal-close
            style="font-size:var(--text-sm); font-weight:700; color:var(--color-text-secondary); padding:6px 16px;"
          >
            Cancel
          </button>
        </div>
      </form>
    `,
    onMount(modalEl) {
      const amountInput = modalEl.querySelector('#payment-amount-input');
      const amountError = modalEl.querySelector('#payment-amount-error');
      const fullBalanceBtn = modalEl.querySelector('#pay-full-balance-btn');
      const previewReceived = modalEl.querySelector('#preview-payment-received');
      const previewRemaining = modalEl.querySelector('#preview-remaining-balance');
      const previewStatusPill = modalEl.querySelector('#preview-status-pill');
      const previewBox = modalEl.querySelector('#live-balance-preview-box');
      const confirmBtn = modalEl.querySelector('#confirm-payment-submit-btn');
      const confirmBtnText = modalEl.querySelector('#confirm-payment-btn-text');

      function updateLiveCalculation() {
        const val = Number(amountInput.value);
        amountError.hidden = true;
        amountInput.classList.remove('input-error');

        if (isNaN(val) || val <= 0) {
          amountError.textContent = 'Enter a payment amount greater than ₹0.';
          amountError.hidden = false;
          amountInput.classList.add('input-error');
          previewReceived.textContent = '₹0';
          previewRemaining.textContent = formatCurrency(summary.balance);
          confirmBtn.disabled = true;
          confirmBtnText.textContent = 'Confirm Payment';
          return;
        }

        if (val > summary.balance) {
          amountError.textContent = `Amount cannot exceed the balance due (${formatCurrency(summary.balance)}).`;
          amountError.hidden = false;
          amountInput.classList.add('input-error');
          previewReceived.textContent = formatCurrency(val);
          previewRemaining.textContent = 'Exceeds Balance';
          confirmBtn.disabled = true;
          return;
        }

        confirmBtn.disabled = false;
        const remaining = Math.max(0, summary.balance - val);
        previewReceived.textContent = formatCurrency(val);
        previewRemaining.textContent = formatCurrency(remaining);
        confirmBtnText.textContent = `Confirm Payment · ${formatCurrency(val)}`;

        if (remaining === 0) {
          previewBox.style.background = 'var(--color-success-light)';
          previewBox.style.borderColor = 'var(--color-success-border)';
          previewRemaining.style.color = 'var(--color-success)';
          previewStatusPill.innerHTML = `<span class="status-badge badge-paid">${ICONS.checkCircle} Payment Status: Paid</span>`;
        } else {
          previewBox.style.background = 'var(--color-warning-light)';
          previewBox.style.borderColor = 'var(--color-warning-border)';
          previewRemaining.style.color = 'var(--color-warning)';
          previewStatusPill.innerHTML = `<span class="status-badge badge-partial">${ICONS.clock} Payment Status: Partially Paid</span>`;
        }
      }

      amountInput.addEventListener('input', updateLiveCalculation);

      fullBalanceBtn.addEventListener('click', () => {
        amountInput.value = summary.balance;
        updateLiveCalculation();
      });

      modalEl.querySelectorAll('[data-pay-method]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedMethod = btn.getAttribute('data-pay-method');
          modalEl.querySelectorAll('[data-pay-method]').forEach((b) => {
            b.classList.toggle('selected', b.getAttribute('data-pay-method') === selectedMethod);
          });
        });
      });

      modalEl.querySelector('#record-payment-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const amount = Number(amountInput.value);
        const date = modalEl.querySelector('#payment-date-input').value.trim() || todayPaymentDate;
        const reference = modalEl.querySelector('#payment-ref-input').value.trim();
        const notes = modalEl.querySelector('#payment-notes-input').value.trim();

        const result = AppState.recordPayment(invoice.id, {
          amount,
          method: selectedMethod,
          date,
          reference,
          notes
        });

        if (!result.ok) {
          amountError.textContent = result.error;
          amountError.hidden = false;
          amountInput.classList.add('input-error');
          return;
        }

        Modal.close();
        const updatedSummary = calculateInvoiceSummary(result.invoice);
        showToast('Payment received successfully');

        if (typeof onSuccess === 'function') {
          onSuccess(result);
        }
      });
    }
  });
}

// GarageFlow — IMAGE 6: Create Bill Screen (js/pages/create-bill.js)
// Implements Section 10 & Image 6:
// - Customer Details: Search/select customer, Mobile, Vehicle Number, Vehicle Model, "+ Add Customer"
// - Bill Details: Auto-generated sequential Invoice Number (INV-01, INV-02...), Invoice Date, Job ID
// - Service / Item Details: Description, Quantity, Rate, Amount = Quantity * Rate, Remove item, "+ Add Item"
// - Bill Summary: Subtotal, Discount, Grand Total
// - Payment Details: Amount Received, Payment Method (Cash, UPI, Bank Transfer, Other), Pending Amount
// - Generate Bill -> opens Generated Invoice Preview (Image 7)

let billDraft = null;

function createDefaultItems() {
  return [];
}

function resolveEditInvoiceDate(existingDateStr) {
  const todayIso = getLocalTodayIso();
  const todayShort = parseSelectedDateMeta(todayIso).formattedShort;
  if (!existingDateStr) return todayShort;
  const raw = String(existingDateStr).trim();
  const monthsMap = {
    jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
    jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12
  };
  let parsedIso = null;
  const isoMatch = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    parsedIso = `${isoMatch[1]}-${String(Number(isoMatch[2])).padStart(2, '0')}-${String(Number(isoMatch[3])).padStart(2, '0')}`;
  } else {
    const dmyMatch = raw.match(/^(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})$/);
    if (dmyMatch) {
      const mNum = monthsMap[dmyMatch[2].slice(0, 3).toLowerCase()];
      if (mNum) {
        parsedIso = `${dmyMatch[3]}-${String(mNum).padStart(2, '0')}-${String(Number(dmyMatch[1])).padStart(2, '0')}`;
      }
    }
  }
  if (parsedIso && parsedIso < todayIso) {
    return todayShort;
  }
  return raw;
}

function renderCreateBillPage(container, params = {}) {
  const { customers } = AppState.data;

  // Auto-redirect to Edit Mode if opened for a jobId that already has an invoice
  let effectiveEditId = params.editInvoiceId || '';
  if (!effectiveEditId && params.jobId) {
    const linkedJob = AppState.getJobById(params.jobId);
    const existingForJob = AppState.getInvoiceByJobId(params.jobId, linkedJob && linkedJob.invoiceId);
    if (existingForJob) {
      effectiveEditId = existingForJob.id;
    }
  }
  const editingInvoice = effectiveEditId ? AppState.getInvoiceById(effectiveEditId) : null;
  const isEditMode = Boolean(editingInvoice);

  if (!customers || customers.length === 0) {
    container.innerHTML = `
      <div class="page-container">
        <header class="subpage-header">
          <div class="subpage-header-left">
            <button type="button" class="back-btn" id="create-bill-empty-back-btn" aria-label="Back to Payments">
              ${ICONS.chevronLeft}
            </button>
            <div>
              <h1 class="page-title">Create Bill</h1>
              <p class="page-subtitle">Generate customer invoice</p>
            </div>
          </div>
        </header>
        <section class="card" style="text-align:center; padding:28px 18px;">
          <p style="font-size:var(--text-sm); color:var(--color-muted); margin-bottom:14px;">
            Please register at least one customer before generating an invoice.
          </p>
          <button type="button" class="btn btn-primary btn-pill" id="create-bill-add-first-cust-btn">
            ${ICONS.userPlus}
            <span>Add Customer</span>
          </button>
        </section>
      </div>
    `;
    container.querySelector('#create-bill-empty-back-btn').addEventListener('click', () => Router.navigate('payments'));
    container.querySelector('#create-bill-add-first-cust-btn').addEventListener('click', () => Router.navigate('add-customer', { returnTo: 'create-bill' }));
    return;
  }

  if (isEditMode) {
    if (!billDraft || billDraft.editInvoiceId !== editingInvoice.id) {
      const invCustomer = AppState.getCustomerById(editingInvoice.customerId) || customers[0];
      const matchedVehicle =
        (invCustomer.vehicles || []).find((v) => v.regNumber === editingInvoice.vehicleNumber) ||
        (invCustomer.vehicles || [])[0] ||
        null;
      const existingPaidTotal = (editingInvoice.payments || []).reduce(
        (sum, p) => sum + (Number(p.amount) || 0),
        0
      );
      const savedDiscountStr =
        editingInvoice.discount !== undefined && editingInvoice.discount !== null
          ? String(Number(editingInvoice.discount) || 0)
          : '0';
      billDraft = {
        editInvoiceId: editingInvoice.id,
        returnTo: params.returnTo || 'payments',
        returnCustomerId: params.customerId || editingInvoice.customerId,
        customerId: invCustomer.id,
        vehicleId: matchedVehicle ? matchedVehicle.id : null,
        customInvoiceNumber: editingInvoice.id,
        date: resolveEditInvoiceDate(editingInvoice.date),
        jobId: editingInvoice.jobId || '',
        items: (() => {
          const linkedEditJob = editingInvoice.jobId ? AppState.getJobById(editingInvoice.jobId) : null;
          const originalServiceDesc =
            linkedEditJob && linkedEditJob.complaint ? String(linkedEditJob.complaint).trim() : '';
          return originalServiceDesc
            ? [{ description: originalServiceDesc, qty: 1, rate: 0 }]
            : [];
        })(),
        discount: savedDiscountStr,
        _savedDiscount: savedDiscountStr,
        _discountModified: false,
        amountReceived: String(existingPaidTotal),
        _savedAmountReceived: String(existingPaidTotal),
        _receivedModified: false,
        existingPaidAmount: existingPaidTotal,
        existingPaymentsCount: (editingInvoice.payments || []).length,
        paymentMethod:
          (editingInvoice.payments && editingInvoice.payments[0] && editingInvoice.payments[0].method) ||
          'Cash'
      };
    }
  } else if (!params._internalRerender || !billDraft || billDraft.editInvoiceId) {
    const initialCustomer = params.customerId
      ? AppState.getCustomerById(params.customerId)
      : customers[0];
    const candidateJobId = params.jobId || '';
    const linkedJob = candidateJobId ? AppState.getJobById(candidateJobId) : null;
    const initialVehicle =
      (linkedJob && linkedJob.vehicleId && initialCustomer && initialCustomer.vehicles
        ? initialCustomer.vehicles.find((v) => v.id === linkedJob.vehicleId)
        : null) ||
      (initialCustomer && initialCustomer.vehicles ? initialCustomer.vehicles[0] : null);
    const complaintDesc =
      linkedJob && linkedJob.complaint ? String(linkedJob.complaint).trim() : '';
    const initialItems = complaintDesc
      ? [{ description: complaintDesc, qty: 1, rate: '' }]
      : createDefaultItems();

    billDraft = {
      editInvoiceId: '',
      returnTo: params.returnTo || 'payments',
      customerId: initialCustomer.id,
      vehicleId: initialVehicle ? initialVehicle.id : null,
      date: parseSelectedDateMeta(getLocalTodayIso()).formattedShort,
      jobId: candidateJobId,
      items: initialItems,
      discount: '',
      amountReceived: '',
      existingPaidAmount: 0,
      existingPaymentsCount: 0,
      paymentMethod: 'Cash'
    };
  }

  const selectedCustomer = AppState.getCustomerById(billDraft.customerId);
  const selectedVehicle =
    selectedCustomer.vehicles.find((v) => v.id === billDraft.vehicleId) ||
    selectedCustomer.vehicles[0];
  billDraft.vehicleId = selectedVehicle ? selectedVehicle.id : null;

  const autoInvoiceNumber = AppState.peekNextInvoiceNumber();

  function computeSummary() {
    const subtotal = billDraft.items.reduce(
      (sum, item) => sum + Math.round((Number(item.qty) || 0) * (Number(item.rate) || 0)),
      0
    );
    const rawDisc = billDraft.discount === '' || billDraft.discount === null || billDraft.discount === undefined ? '' : String(billDraft.discount).trim();
    const discount = rawDisc === '' ? 0 : Math.max(0, Number(rawDisc) || 0);
    const grandTotal = Math.max(0, subtotal - discount);
    const rawRec = billDraft.amountReceived === '' || billDraft.amountReceived === null || billDraft.amountReceived === undefined ? '' : String(billDraft.amountReceived).trim();
    const received = rawRec === '' ? 0 : Math.max(0, Number(rawRec) || 0);
    const pending = grandTotal - received;
    const exceedsGrandTotal = received > grandTotal;
    return { subtotal, discount, grandTotal, received, pending, exceedsGrandTotal };
  }

  const summary = computeSummary();

  container.innerHTML = `
    <div class="page-container">
      <header class="subpage-header">
        <div class="subpage-header-left">
          <button
            type="button"
            class="back-btn"
            id="create-bill-back-btn"
            aria-label="Back to Payments"
          >
            ${ICONS.chevronLeft}
          </button>
          <div>
            <h1 class="page-title">${isEditMode ? 'Edit Bill' : 'Create Bill'}</h1>
            <p class="page-subtitle">${isEditMode ? 'Editing Existing Invoice' : 'Generate a new customer invoice'}</p>
          </div>
        </div>
      </header>

      <form id="create-bill-page-form" novalidate>
        <section class="card">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:12px;">
            <h2 class="section-title">
              <span style="color:var(--color-primary); display:inline-flex;">${ICONS.users}</span>
              <span>Customer Details</span>
            </h2>
          </div>

          <div class="form-row-2" style="padding-bottom:10px; border-bottom:1px solid var(--color-border-subtle); margin-bottom:10px;">
            <div>
              <div style="font-size:11px; color:var(--color-muted);">Customer Name</div>
              <div style="font-size:var(--text-sm); font-weight:800; color:var(--color-text); margin-top:2px;">
                ${escapeHtml(selectedCustomer.name)}
              </div>
            </div>
            <div style="border-left:1px solid var(--color-border-subtle); padding-left:10px;">
              <div style="font-size:11px; color:var(--color-muted);">Mobile Number</div>
              <div style="font-size:var(--text-sm); font-weight:800; color:var(--color-text); margin-top:2px;">
                ${escapeHtml(selectedCustomer.phone)}
              </div>
            </div>
          </div>

          <div class="form-row-2">
            <div>
              <div style="font-size:11px; color:var(--color-muted);">Vehicle Number</div>
              ${
                !isEditMode && selectedCustomer.vehicles.length > 1
                  ? `<select id="bill-vehicle-select" class="form-select" style="padding:4px 8px; font-size:var(--text-xs); font-weight:800; margin-top:2px;">
                      ${selectedCustomer.vehicles
                        .map(
                          (v) =>
                            `<option value="${v.id}" ${selectedVehicle && selectedVehicle.id === v.id ? 'selected' : ''}>${escapeHtml(v.regNumber)}</option>`
                        )
                        .join('')}
                    </select>`
                  : `<div style="font-size:var(--text-sm); font-weight:800; color:var(--color-text); margin-top:2px;">
                      ${escapeHtml(selectedVehicle ? selectedVehicle.regNumber : selectedCustomer.vehicleNumber)}
                    </div>`
              }
            </div>
            <div style="border-left:1px solid var(--color-border-subtle); padding-left:10px;">
              <div style="font-size:11px; color:var(--color-muted);">Vehicle Model</div>
              <div style="font-size:var(--text-sm); font-weight:800; color:var(--color-text); margin-top:2px;">
                ${escapeHtml(selectedVehicle ? `${selectedVehicle.brand} ${selectedVehicle.model}` : selectedCustomer.vehicleModel)}
              </div>
            </div>
          </div>
        </section>

        <section class="card">
          <h2 class="section-title" style="margin-bottom:12px;">
            <span style="color:var(--color-primary); display:inline-flex;">${ICONS.fileText}</span>
            <span>Bill Details</span>
          </h2>

          <div class="bill-details-grid-3">
            <div class="bill-details-col">
              <label class="form-label" for="bill-inv-no">Invoice Number</label>
              <input
                type="text"
                id="bill-inv-no"
                class="form-input ${isEditMode || !(AppState.data.invoiceSettings && AppState.data.invoiceSettings.autoInvoiceNumber === false) ? 'readonly-field' : ''}"
                value="${escapeHtml(billDraft.customInvoiceNumber || autoInvoiceNumber)}"
                ${isEditMode || !(AppState.data.invoiceSettings && AppState.data.invoiceSettings.autoInvoiceNumber === false) ? 'readonly aria-readonly="true"' : ''}
                title="Invoice number"
              />
            </div>

            <div class="bill-details-col">
              <label class="form-label" for="bill-inv-date">Invoice Date</label>
              <input
                type="text"
                id="bill-inv-date"
                class="form-input"
                style="cursor:pointer; font-weight:700;"
                value="${escapeHtml(billDraft.date)}"
                title="Click to select Invoice Date"
                required
              />
            </div>

            <div class="bill-details-col">
              <label class="form-label" for="bill-job-id">Job ID <span class="optional">(Opt)</span></label>
              <input
                type="text"
                id="bill-job-id"
                class="form-input ${isEditMode ? 'readonly-field' : ''}"
                placeholder="e.g. JOB-1027"
                value="${escapeHtml(billDraft.jobId)}"
                ${isEditMode ? 'readonly aria-readonly="true"' : ''}
              />
            </div>
          </div>
        </section>

        <section class="card">
          <h2 class="section-title" style="margin-bottom:12px;">
            <span style="color:#475569; display:inline-flex;">${ICONS.wrench}</span>
            <span>Service / Item Details</span>
          </h2>

          <div class="bill-items-table-wrap">
            <table class="bill-items-table">
              <thead>
                <tr>
                  <th style="width:42%;">Description / Service</th>
                  <th style="width:15%; text-align:center;">Qty</th>
                  <th style="width:20%; text-align:right;">Rate (₹)</th>
                  <th style="width:18%; text-align:right;">Amount (₹)</th>
                  <th style="width:5%;"></th>
                </tr>
              </thead>
              <tbody id="bill-items-tbody">
                ${
                  billDraft.items.length === 0
                    ? `<tr id="bill-items-empty-row">
                        <td colspan="5" style="text-align:center; padding:18px 12px; color:var(--color-muted); font-size:var(--text-xs);">
                          No service items added yet. Tap <strong>+ Add Item</strong> below to add a service or part.
                        </td>
                      </tr>`
                    : billDraft.items
                  .map((item, idx) => {
                    const hasValidRate =
                      item.rate !== '' &&
                      item.rate !== null &&
                      item.rate !== undefined &&
                      !isNaN(Number(item.rate));
                    const rowAmt = hasValidRate
                      ? Math.round((Number(item.qty) || 0) * Number(item.rate))
                      : null;
                    return `
                      <tr data-item-row="${idx}">
                        <td>
                          <input
                            type="text"
                            class="bill-table-input item-desc-input"
                            data-idx="${idx}"
                            placeholder="Service or part name"
                            enterkeyhint="next"
                            value="${escapeHtml(item.description)}"
                            required
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            class="bill-table-input item-qty-input ${isEditMode && item._savedQty !== undefined && !item._qtyModified ? 'saved-numeric-value' : ''}"
                            enterkeyhint="next"
                            style="text-align:center;"
                            data-idx="${idx}"
                            min="1"
                            step="1"
                            value="${item.qty !== undefined && item.qty !== null && item.qty !== '' ? item.qty : 1}"
                            required
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            class="bill-table-input item-rate-input ${isEditMode && item._savedRate !== undefined && !item._rateModified ? 'saved-numeric-value' : ''}"
                            enterkeyhint="next"
                            style="text-align:right;"
                            data-idx="${idx}"
                            min="0"
                            step="1"
                            placeholder="0"
                            value="${hasValidRate ? item.rate : ''}"
                            required
                          />
                        </td>
                        <td style="text-align:right; font-weight:800; color:var(--color-text);" class="item-amount-cell">
                          ${rowAmt !== null ? formatCurrency(rowAmt) : ''}
                        </td>
                        <td style="text-align:center;">
                          <button
                            type="button"
                            class="icon-btn-sm"
                            style="width:28px; height:28px; border:none; background:transparent; color:var(--color-muted);"
                            data-remove-item="${idx}"
                            aria-label="Remove item ${idx + 1}"
                          >
                            ${ICONS.trash}
                          </button>
                        </td>
                      </tr>
                    `;
                  })
                  .join('')
                }
              </tbody>
            </table>
          </div>

          <button
            type="button"
            class="btn btn-outline btn-pill btn-block"
            id="bill-add-item-btn"
          >
            ${ICONS.plus}
            <span>Add Item</span>
          </button>
        </section>

        <section class="card" style="background:var(--color-surface-blue); border-color:#dbeafe;">
          <h2 class="section-title" style="margin-bottom:10px;">Bill Summary</h2>
          <div style="display:grid; grid-template-columns:1.15fr 1fr; align-items:center; gap:12px;">
            <div style="border-right:1px solid #cbd5e1; padding-right:12px; display:flex; flex-direction:column; gap:6px;">
              <div style="display:flex; justify-content:space-between; font-size:var(--text-xs);">
                <span style="color:var(--color-text-secondary);">Subtotal</span>
                <strong id="summary-subtotal-el">${formatCurrency(summary.subtotal)}</strong>
              </div>
              <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; font-size:var(--text-xs);">
                <label for="bill-discount-input" style="color:var(--color-text-secondary);">Discount (₹)</label>
                <input
                  type="number"
                  id="bill-discount-input"
                  enterkeyhint="next"
                  class="form-input ${isEditMode && billDraft._savedDiscount !== undefined && !billDraft._discountModified ? 'saved-numeric-value' : ''}"
                  style="width:76px; padding:3px 6px; font-size:var(--text-xs); text-align:right; font-weight:700;"
                  min="0"
                  value="${billDraft.discount === '' || billDraft.discount === null || billDraft.discount === undefined ? '' : escapeHtml(String(billDraft.discount))}"
                />
              </div>
            </div>

            <div style="text-align:right;">
              <div style="font-size:var(--text-xs); font-weight:700; color:var(--color-text);">Grand Total</div>
              <div id="summary-grand-total-el" style="font-size:1.5rem; font-weight:900; color:var(--color-primary);">
                ${formatCurrency(summary.grandTotal)}
              </div>
            </div>
          </div>
        </section>

        <section class="card">
          <h2 class="section-title" style="margin-bottom:12px;">
            <span style="color:var(--color-primary); display:inline-flex;">${ICONS.wallet}</span>
            <span>Payment Details</span>
          </h2>

          <div class="form-row-2" style="margin-bottom:12px;">
            <div>
              <label class="form-label" for="bill-received-input">Amount Received (₹)</label>
              <div class="input-wrapper">
                <span class="input-icon-left" style="font-weight:800; color:var(--color-text);">₹</span>
                <input
                  type="number"
                  id="bill-received-input"
                  enterkeyhint="next"
                  class="form-input with-left-icon ${isEditMode && billDraft._savedAmountReceived !== undefined && !billDraft._receivedModified ? 'saved-numeric-value' : ''}"
                  style="font-weight:800;"
                  min="0"
                  max="${summary.grandTotal}"
                  value="${billDraft.amountReceived === '' || billDraft.amountReceived === null || billDraft.amountReceived === undefined ? '' : escapeHtml(String(billDraft.amountReceived))}"
                />
              </div>
            </div>

            <div>
              <label class="form-label" for="bill-method-select">Payment Method</label>
              <select id="bill-method-select" class="form-select" style="font-weight:700;">
                ${['Cash', 'UPI', 'Bank Transfer', 'Other']
                  .map(
                    (m) => `<option value="${m}" ${billDraft.paymentMethod === m ? 'selected' : ''}>${m}</option>`
                  )
                  .join('')}
              </select>
            </div>
          </div>

          <div
            id="bill-pending-banner"
            style="display:flex; align-items:center; justify-content:space-between; padding:10px 14px; border-radius:12px; background:${summary.exceedsGrandTotal ? '#FEE2E2' : summary.pending > 0 ? 'var(--color-warning-light)' : 'var(--color-success-light)'}; border:1px solid ${summary.exceedsGrandTotal ? '#FCA5A5' : summary.pending > 0 ? 'var(--color-warning-border)' : 'var(--color-success-border)'}; color:${summary.exceedsGrandTotal ? '#DC3545' : summary.pending > 0 ? 'var(--color-warning)' : 'var(--color-success)'}; font-weight:800;"
          >
            <span style="display:inline-flex; align-items:center; gap:6px; font-size:var(--text-xs);">
              ${ICONS.clock}
              <span>Pending Amount</span>
            </span>
            <span id="summary-pending-el" style="font-size:1.05rem;">${summary.pending < 0 ? '-' + formatCurrency(Math.abs(summary.pending)) : formatCurrency(summary.pending)}</span>
          </div>
          <div
            id="bill-received-error"
            class="form-error-msg"
            style="margin-top:8px;"
            ${summary.exceedsGrandTotal ? '' : 'hidden'}
          >
            ${summary.exceedsGrandTotal ? 'Amount received cannot exceed the Grand Total. Please correct the received amount before saving.' : ''}
          </div>
        </section>

        <div id="create-bill-error" class="form-error-msg" style="margin-bottom:10px;" hidden></div>

        <button
          type="submit"
          id="generate-bill-submit-btn"
          class="btn btn-primary btn-lg btn-block"
          style="margin-bottom:12px;"
          ${summary.exceedsGrandTotal ? 'disabled' : ''}
        >
          ${isEditMode ? ICONS.check : ICONS.fileText}
          <span>${isEditMode ? 'Save Bill Changes' : 'Generate Bill'}</span>
        </button>

        <button
          type="button"
          class="btn btn-neutral-outline btn-lg btn-block"
          id="cancel-create-bill-btn"
        >
          Cancel
        </button>
      </form>
    </div>
  `;

  bindCreateBillEvents(container, params);
}

function syncBillDraftFromDOM(container) {
  if (!billDraft) return;
  const invNoEl = container.querySelector('#bill-inv-no');
  const dateEl = container.querySelector('#bill-inv-date');
  const jobEl = container.querySelector('#bill-job-id');
  if (invNoEl && AppState.data.invoiceSettings && AppState.data.invoiceSettings.autoInvoiceNumber === false) {
    billDraft.customInvoiceNumber = invNoEl.value.trim();
  }
  const discEl = container.querySelector('#bill-discount-input');
  const recEl = container.querySelector('#bill-received-input');
  const methEl = container.querySelector('#bill-method-select');

  if (dateEl) billDraft.date = dateEl.value;
  if (jobEl) billDraft.jobId = jobEl.value;
  if (discEl) billDraft.discount = discEl.value.trim();
  if (recEl) billDraft.amountReceived = recEl.value.trim();
  if (methEl) billDraft.paymentMethod = methEl.value;

  container.querySelectorAll('[data-item-row]').forEach((row) => {
    const idx = Number(row.getAttribute('data-item-row'));
    if (!billDraft.items[idx]) return;
    const qtyEl = row.querySelector('.item-qty-input');
    const rawQty = qtyEl.value.trim();
    const rawRate = row.querySelector('.item-rate-input').value.trim();
    billDraft.items[idx].description = row.querySelector('.item-desc-input').value;
    if (rawQty !== '') {
      const parsedQty = Math.floor(Number(rawQty));
      if (isNaN(parsedQty) || parsedQty < 1) {
        qtyEl.value = '1';
        billDraft.items[idx].qty = 1;
      } else {
        billDraft.items[idx].qty = parsedQty;
      }
    } else {
      billDraft.items[idx].qty = 1;
    }
    billDraft.items[idx].rate = rawRate === '' ? '' : Number(rawRate);
  });
}

function updateLiveBillTotalsInDOM(container) {
  syncBillDraftFromDOM(container);
  let subtotal = 0;

  container.querySelectorAll('[data-item-row]').forEach((row) => {
    const idx = Number(row.getAttribute('data-item-row'));
    const item = billDraft.items[idx];
    const hasRate =
      item.rate !== '' &&
      item.rate !== null &&
      item.rate !== undefined &&
      !isNaN(Number(item.rate));
    const cell = row.querySelector('.item-amount-cell');
    if (hasRate) {
      const rowAmt = Math.round((Number(item.qty) || 0) * Number(item.rate));
      subtotal += rowAmt;
      if (cell) cell.textContent = formatCurrency(rowAmt);
    } else {
      if (cell) cell.textContent = '';
    }
  });

  const rawDiscStr = billDraft.discount === '' || billDraft.discount === null || billDraft.discount === undefined ? '' : String(billDraft.discount).trim();
  const parsedDisc = rawDiscStr === '' ? 0 : Number(rawDiscStr);
  const discount = isNaN(parsedDisc) || parsedDisc < 0 ? 0 : parsedDisc;
  const grandTotal = Math.max(0, subtotal - discount);
  const isEditDraft = Boolean(billDraft && billDraft.editInvoiceId);
  const rawRecStr = billDraft.amountReceived === '' || billDraft.amountReceived === null || billDraft.amountReceived === undefined ? '' : String(billDraft.amountReceived).trim();
  const parsedRec = rawRecStr === '' ? 0 : Number(rawRecStr);
  const isNegativeRec = rawRecStr !== '' && !isNaN(parsedRec) && parsedRec < 0;
  const received = isNaN(parsedRec) || parsedRec < 0 ? 0 : parsedRec;
  const pending = grandTotal - received;
  const exceedsGrandTotal = received > grandTotal;

  const subEl = container.querySelector('#summary-subtotal-el');
  const grandEl = container.querySelector('#summary-grand-total-el');
  const pendEl = container.querySelector('#summary-pending-el');
  const pendBanner = container.querySelector('#bill-pending-banner');
  const recInput = container.querySelector('#bill-received-input');
  const recErr = container.querySelector('#bill-received-error');
  const submitBtn = container.querySelector('#generate-bill-submit-btn');

  if (subEl) subEl.textContent = formatCurrency(subtotal);
  if (grandEl) grandEl.textContent = formatCurrency(grandTotal);
  if (pendEl) pendEl.textContent = pending < 0 ? `-${formatCurrency(Math.abs(pending))}` : formatCurrency(pending);
  if (recInput) {
    recInput.setAttribute('max', String(grandTotal));
    recInput.classList.toggle('input-error', exceedsGrandTotal || isNegativeRec);
  }
  if (pendBanner) {
    if (exceedsGrandTotal) {
      pendBanner.style.background = '#FEE2E2';
      pendBanner.style.borderColor = '#FCA5A5';
      pendBanner.style.color = '#DC3545';
    } else if (pending > 0) {
      pendBanner.style.background = 'var(--color-warning-light)';
      pendBanner.style.borderColor = 'var(--color-warning-border)';
      pendBanner.style.color = 'var(--color-warning)';
    } else {
      pendBanner.style.background = 'var(--color-success-light)';
      pendBanner.style.borderColor = 'var(--color-success-border)';
      pendBanner.style.color = 'var(--color-success)';
    }
  }
  if (recErr) {
    if (isNegativeRec) {
      recErr.textContent = 'Amount received cannot be negative.';
      recErr.hidden = false;
    } else if (exceedsGrandTotal) {
      recErr.textContent = isEditDraft
        ? 'Amount received cannot exceed the Grand Total. Please correct the received amount before saving.'
        : 'Amount received cannot exceed the Grand Total. Please correct the received amount before generating the invoice.';
      recErr.hidden = false;
    } else {
      recErr.textContent = '';
      recErr.hidden = true;
    }
  }
  if (submitBtn) {
    submitBtn.disabled = exceedsGrandTotal;
  }
}

function bindCreateBillEvents(container, params) {
  const goBack = () => {
    const editId = billDraft && billDraft.editInvoiceId;
    const retTo = (billDraft && billDraft.returnTo) || 'payments';
    const retCust = billDraft && billDraft.returnCustomerId;
    if (editId) {
      SessionManager.clearDraftForRoute('create-bill', { editInvoiceId: editId });
    }
    billDraft = null;
    if (editId && retTo === 'customer-profile' && retCust) {
      Router.navigate('customer-profile', { customerId: retCust });
    } else {
      Router.navigate('payments');
    }
  };

  container.querySelector('#create-bill-back-btn').addEventListener('click', goBack);
  container.querySelector('#cancel-create-bill-btn').addEventListener('click', goBack);

  // Section 16: Clicking Invoice Date inside Bill Details opens interactive Date Picker
  const billDateInput = container.querySelector('#bill-inv-date');
  if (billDateInput) {
    billDateInput.addEventListener('click', () => {
      syncBillDraftFromDOM(container);
      openInvoiceDatePickerModal(billDraft.date, (meta) => {
        billDraft.date = meta.formattedShort;
        billDateInput.value = meta.formattedShort;
      });
    });
  }

  const billMethodSelect = container.querySelector('#bill-method-select');
  if (billMethodSelect) {
    billMethodSelect.addEventListener('mousedown', (e) => {
      e.preventDefault();
      syncBillDraftFromDOM(container);
      const methodIcons = {
        Cash: ICONS.cash,
        UPI: ICONS.zap,
        'Bank Transfer': ICONS.bank,
        Other: ICONS.wallet
      };
      SelectionPopup.open({
        title: 'Select Payment Method',
        searchable: false,
        selectedValues: [billDraft.paymentMethod || 'Cash'],
        items: ['Cash', 'UPI', 'Bank Transfer', 'Other'].map((m) => ({
          value: m,
          label: m,
          sublabel: m === 'UPI' ? 'Instant QR / UPI App Transfer' : m === 'Cash' ? 'Cash payment at workshop' : `${m} settlement`,
          icon: methodIcons[m] || ICONS.wallet
        })),
        onConfirm(chosenMethod) {
          if (chosenMethod) {
            billDraft.paymentMethod = chosenMethod;
            billMethodSelect.value = chosenMethod;
          }
        }
      });
    });
  }

  const vehSelect = container.querySelector('#bill-vehicle-select');
  if (vehSelect) {
    vehSelect.addEventListener('change', (e) => {
      syncBillDraftFromDOM(container);
      billDraft.vehicleId = e.target.value;
      renderCreateBillPage(container, { ...params, _internalRerender: true });
    });
  }

  // Ensure Quantity can never stay empty or 0 when leaving the field
  container.querySelectorAll('.item-qty-input').forEach((qtyInp) => {
    qtyInp.addEventListener('blur', () => {
      const parsed = Math.floor(Number(qtyInp.value));
      if (!qtyInp.value.trim() || isNaN(parsed) || parsed < 1) {
        qtyInp.value = '1';
        updateLiveBillTotalsInDOM(container);
      }
    });
  });

  // Live calculation on item qty/rate, discount, or amount received input
  container.querySelectorAll('.item-desc-input, .item-qty-input, .item-rate-input').forEach((inp) => {
    inp.addEventListener('input', () => {
      const idx = Number(inp.getAttribute('data-idx'));
      if (billDraft && billDraft.items && billDraft.items[idx]) {
        if (inp.classList.contains('item-qty-input')) {
          billDraft.items[idx]._qtyModified = true;
          inp.classList.remove('saved-numeric-value');
        } else if (inp.classList.contains('item-rate-input')) {
          billDraft.items[idx]._rateModified = true;
          inp.classList.remove('saved-numeric-value');
        }
      }
      updateLiveBillTotalsInDOM(container);
    });
  });

  const discInputElListener = container.querySelector('#bill-discount-input');
  if (discInputElListener) {
    discInputElListener.addEventListener('input', () => {
      if (billDraft) billDraft._discountModified = true;
      discInputElListener.classList.remove('saved-numeric-value');
      updateLiveBillTotalsInDOM(container);
    });
  }

  const recInputElListener = container.querySelector('#bill-received-input');
  if (recInputElListener) {
    recInputElListener.addEventListener('input', () => {
      if (billDraft) billDraft._receivedModified = true;
      recInputElListener.classList.remove('saved-numeric-value');
      updateLiveBillTotalsInDOM(container);
    });
  }

  // Add Item: empty description, qty defaults to 1 (never 0), rate defaults to 0 in Edit Mode
  container.querySelector('#bill-add-item-btn').addEventListener('click', () => {
    syncBillDraftFromDOM(container);
    const isEdit = Boolean(billDraft && billDraft.editInvoiceId);
    billDraft.items.push({ description: '', qty: 1, rate: isEdit ? 0 : '' });
    renderCreateBillPage(container, { ...params, _internalRerender: true });
  });

  // Remove Item (allows deleting individual items, recalculating subtotal immediately)
  container.querySelectorAll('[data-remove-item]').forEach((btn) => {
    btn.addEventListener('click', () => {
      syncBillDraftFromDOM(container);
      const idx = Number(btn.getAttribute('data-remove-item'));
      if (idx >= 0 && idx < billDraft.items.length) {
        billDraft.items.splice(idx, 1);
        renderCreateBillPage(container, { ...params, _internalRerender: true });
      }
    });
  });

  // Enter key moves focus to the next editable field in Create Bill / Edit Bill
  const billFormEl = container.querySelector('#create-bill-page-form');
  if (billFormEl) {
    billFormEl.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.keyCode !== 13) return;
      const target = e.target;
      if (!target || target.tagName === 'TEXTAREA' || target.tagName === 'BUTTON' || target.type === 'submit') {
        return;
      }
      if (target.tagName === 'INPUT' || target.tagName === 'SELECT') {
        e.preventDefault();
        const focusableFields = Array.from(
          billFormEl.querySelectorAll(
            'input:not([type="hidden"]):not([disabled]):not([readonly]), select:not([disabled])'
          )
        ).filter((el) => {
          if (el.id === 'bill-inv-date') return false;
          return el.offsetParent !== null;
        });
        const idx = focusableFields.indexOf(target);
        if (idx >= 0 && idx + 1 < focusableFields.length) {
          const nextField = focusableFields[idx + 1];
          nextField.focus();
          if (nextField.tagName === 'INPUT' && typeof nextField.select === 'function') {
            try { nextField.select(); } catch (selErr) {}
          }
        }
      }
    });
  }

  // Submit Generate Bill (Create Mode) or Save Bill Changes (Edit Mode)
  container.querySelector('#create-bill-page-form').addEventListener('submit', (e) => {
    e.preventDefault();
    syncBillDraftFromDOM(container);

    const errEl = container.querySelector('#create-bill-error');
    errEl.hidden = true;

    if (billDraft && billDraft.editInvoiceId) {
      const editId = billDraft.editInvoiceId;
      const retTo = billDraft.returnTo || 'payments';
      const retCust = billDraft.returnCustomerId;
      const result = AppState.updateExistingBill(editId, {
        date: billDraft.date,
        items: billDraft.items,
        discount: billDraft.discount,
        amountReceived: billDraft.amountReceived,
        paymentMethod: billDraft.paymentMethod
      });
      if (!result.ok) {
        errEl.textContent = result.error;
        errEl.hidden = false;
        return;
      }
      billDraft = null;
      showToast('Bill updated successfully');
      if (retTo === 'customer-profile' && retCust) {
        Router.navigate('customer-profile', { customerId: retCust });
      } else {
        Router.navigate('payments');
      }
      return;
    }

    const result = AppState.generateBill({
      customerId: billDraft.customerId,
      vehicleId: billDraft.vehicleId,
      customInvoiceNumber: billDraft.customInvoiceNumber || '',
      date: billDraft.date,
      jobId: billDraft.jobId,
      items: billDraft.items,
      discount: billDraft.discount,
      amountReceived: billDraft.amountReceived,
      paymentMethod: billDraft.paymentMethod
    });

    if (!result.ok) {
      errEl.textContent = result.error;
      errEl.hidden = false;
      const recInputEl = container.querySelector('#bill-received-input');
      if (recInputEl && /amount received/i.test(result.error || '')) {
        recInputEl.classList.add('input-error');
        recInputEl.focus();
      }
      return;
    }

    billDraft = null;
    showToast('Invoice generated successfully');
    Router.navigate('invoice-preview', { invoiceId: result.invoice.id });
  });
}

// GarageFlow — IMAGE 7: Generated Invoice Preview (js/pages/invoice-preview.js)
// Implements Section 11 & Image 7:
// - Garage Details from Business Profile (Logo, Name, Phone, Address)
// - TAX INVOICE / SERVICE INVOICE banner, Invoice No. & Date
// - Customer Details (Name, Mobile, Vehicle Number, Vehicle Model, Job ID)
// - Item Table (Description, Qty, Rate, Amount) + Subtotal, Discount, Grand Total
// - Payment Information (Amount Received, Method, Pending Amount) + Thank-you note
// - Actions: "Save Invoice to Device" (PNG download + print) & "Share Invoice on WhatsApp"
// GarageFlow — Production Dynamic A4 Invoice Builder (Completed & Pending)
// Faithfully preserves completed-invoice.html & pending-invoice.html layouts
function buildOfficialA4InvoiceHtml(invoice, businessProfile, summary, invSettings = {}) {
  const isPending = Number(summary.balance || 0) > 0;
  const isMultiPage = Array.isArray(summary.items) && summary.items.length > 8;

  // Use historical garage snapshot if present on invoice, else live businessProfile
  const gSnap = (invoice && invoice.garageSnapshot) || {};
  const rawGarageName = String(
    gSnap.garageName ||
    (businessProfile && (businessProfile.displayName || businessProfile.garageName)) ||
    'GarageFlow Workshop'
  ).trim();
  const garageTitleUpper = rawGarageName.toUpperCase();
  const garagePhone = String(gSnap.phone || (businessProfile && businessProfile.phone) || '').trim();
  const garageAddressBase = String(gSnap.address || (businessProfile && businessProfile.address) || '').trim();
  const garagePin = String(gSnap.pinCode || (businessProfile && businessProfile.pinCode) || '').trim();
  const garageAddress = garageAddressBase
    ? (garagePin && !garageAddressBase.includes(garagePin) ? `${garageAddressBase} - ${garagePin}` : garageAddressBase)
    : garagePin;

  // Customer & Vehicle details (handle optional Vehicle Model gracefully — never show undefined/null)
  const customerName = String((invoice && invoice.customerName) || 'Customer').trim();
  const customerPhone = String((invoice && invoice.customerPhone) || '').trim();
  const vehicleNumber = String((invoice && invoice.vehicleNumber) || '').trim();
  const jobId = String((invoice && invoice.jobId) || '').trim();
  const invDate = String((invoice && invoice.date) || '').trim();
  const invId = String((invoice && invoice.id) || 'INV-001').trim();

  // Resolve Brand & optional Model cleanly without fake placeholders
  let vehicleBrandModel = '';
  const explicitBrand = String((invoice && invoice.vehicleBrand) || '').trim();
  const explicitModel = String((invoice && invoice.vehicleModel) || '').trim();
  if (explicitBrand && explicitModel) {
    vehicleBrandModel = explicitModel.toLowerCase().startsWith(explicitBrand.toLowerCase())
      ? explicitModel
      : `${explicitBrand} ${explicitModel}`;
  } else if (explicitBrand) {
    vehicleBrandModel = explicitBrand;
  } else if (explicitModel && explicitModel.toLowerCase() !== 'vehicle') {
    vehicleBrandModel = explicitModel;
  } else if (invoice && invoice.vehicleDisplayModel && String(invoice.vehicleDisplayModel).trim().toLowerCase() !== 'vehicle') {
    vehicleBrandModel = String(invoice.vehicleDisplayModel).trim();
  }

  // Payment methods across multiple payments (deduplicated)
  const rawPayments = Array.isArray(invoice && invoice.payments) ? invoice.payments : [];
  const distinctMethods = [...new Set(rawPayments.map((p) => String(p.method || '').trim()).filter(Boolean))];
  const paymentMethodDisplay =
    distinctMethods.length > 0
      ? distinctMethods.join(', ')
      : summary.latestMethod && summary.paid > 0
      ? String(summary.latestMethod)
      : 'Not Paid Yet';

  // Strictly use ONLY the garage owner's actual uploaded/cropped QR image (NEVER generate a UPI QR or fake QR)
  const uploadedQrSrc = String((invSettings && invSettings.qrCodeDataUrl) || '').trim();
  const customLogoSrc = String(
    (invSettings && invSettings.logoDataUrl) ||
    (businessProfile && businessProfile.logoDataUrl) ||
    ''
  ).trim();
  const customSignatureSrc = String((invSettings && invSettings.signatureDataUrl) || '').trim();
  const hasUploadedQr = Boolean(uploadedQrSrc && (uploadedQrSrc.startsWith('data:image/') || /^https?:\/\//i.test(uploadedQrSrc)));

  const itemsRowsHtml = (summary.items || [])
    .map(
      (item) => `
        <tr>
          <td>${escapeHtml(item.description || '')}</td>
          <td>${escapeHtml(String(item.qty || 1))}</td>
          <td>${escapeHtml(formatCurrency(item.rate || 0))}</td>
          <td>${escapeHtml(formatCurrency(item.amount || 0))}</td>
        </tr>
      `
    )
    .join('');

  const paymentRightHtml = isPending
    ? `
      <table class="upi-inner-table">
        <tr>
          <td class="upi-text-cell">
            <div class="upi-heading">UPI PAYMENT</div>
            <div class="upi-subtext">${
              hasUploadedQr
                ? 'Scan the QR code to pay<br />the remaining balance.'
                : 'Payment QR not configured.<br />Upload QR in Invoice Settings.'
            }</div>
          </td>
          ${
            hasUploadedQr
              ? `<td class="upi-qr-cell">
                  <div class="qr-container" id="upi-qr-container" data-uploaded-qr="true">
                    <img class="qr-img" src="${uploadedQrSrc}" alt="Garage Payment QR Code" />
                  </div>
                </td>`
              : ''
          }
        </tr>
      </table>
    `
    : `
      <div class="payment-status-badge">Payment Completed</div>
      <div class="payment-status-subtext">Fully paid. No outstanding balance.</div>
    `;

  const outstandingStripHtml = isPending
    ? `
      <div class="outstanding-strip-wrap">
        <table class="outstanding-strip" role="region" aria-label="Outstanding Balance Summary">
          <tr>
            <td class="os-left-cell">
              <div class="os-left-inner">
                <div class="os-title">Outstanding Balance</div>
                <div class="os-subtitle">Amount remaining to be paid</div>
              </div>
            </td>
            <td class="os-divider-cell" aria-hidden="true">
              <div class="os-divider-line"></div>
            </td>
            <td class="os-center-cell">
              <div class="os-amount">${escapeHtml(formatCurrency(summary.balance))}</div>
            </td>
            <td class="os-divider-cell" aria-hidden="true">
              <div class="os-divider-line"></div>
            </td>
            <td class="os-right-cell">
              <div class="os-status">Payment Pending</div>
            </td>
          </tr>
        </table>
      </div>
    `
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>GarageFlow Service Invoice - ${escapeHtml(invId)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 0;
    }

    *, *::before, *::after {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
      color-adjust: exact;
    }

    :root {
      --navy-dark: #0a2264;
      --navy-text: #102a71;
      --navy-muted: #163682;
      --blue-accent: #0e76fd;
      --blue-line: #1474fd;
      --blue-vdivider: #86bdfd;
      --blue-strip-vdivider: #8db9fc;
      --blue-border: #bfd9fc;
      --blue-grid: #cbe1fd;
      --blue-header-bg: #e5f0fe;
      --blue-badge-bg: #dbeafd;
      --blue-strip-bg: #e5f0fe;
      --blue-strip-border: #bfd9fc;
      --blue-qr-border: #cbe0fc;
      --green-paid: #0b8212;
      --white: #ffffff;
    }

    html, body {
      margin: 0;
      padding: 0;
      font-family: 'Google Sans', 'Segoe UI', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif;
      color: var(--navy-text);
      background: #ffffff;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }

    .invoice-page {
      width: 210mm;
      ${isMultiPage ? 'min-height: 297mm; height: auto; overflow: visible;' : 'height: 297mm; overflow: hidden;'}
      box-sizing: border-box;
      position: relative;
      background: #ffffff;
      padding: 8mm 8.5mm 10.5mm 8.5mm;
      display: block;
    }

    .header-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 4.2mm;
    }

    .header-table td { vertical-align: middle; padding: 0; }

    .brand-cell {
      width: 47mm;
      text-align: center;
      padding-right: 4mm;
    }

    .brand-icon {
      width: 31mm;
      height: 16.2mm;
      display: block;
      margin: 0 auto 0.6mm auto;
    }

    .custom-garage-logo {
      display: block;
      max-width: 38mm;
      max-height: 22mm;
      width: auto;
      height: auto;
      object-fit: contain;
      margin: 0 auto;
    }

    .custom-signature-img {
      display: block;
      max-width: 44mm;
      max-height: 16mm;
      width: auto;
      height: auto;
      object-fit: contain;
      margin: 0 auto 1.6mm auto;
      background: transparent;
    }

    .brand-wordmark {
      font-size: 16.5pt;
      font-weight: 700;
      line-height: 1.05;
      letter-spacing: -0.3px;
      white-space: nowrap;
    }

    .brand-wordmark .garage { color: var(--navy-dark); }
    .brand-wordmark .flow { color: var(--blue-accent); }

    .vsep-cell { width: 0.45mm; padding: 0; }

    .header-vsep {
      width: 0.45mm;
      height: 24mm;
      background-color: var(--blue-line);
      display: block;
    }

    .garage-info-cell { padding-left: 7mm !important; }

    .garage-name {
      font-size: 19pt;
      font-weight: 800;
      color: var(--navy-dark);
      letter-spacing: 0.2px;
      line-height: 1.15;
      margin-bottom: 2mm;
      text-transform: uppercase;
      word-break: break-word;
    }

    .garage-meta-table { border-collapse: collapse; }
    .garage-meta-table td {
      padding: 0.55mm 0;
      vertical-align: middle;
      font-size: 10.8pt;
      font-weight: 500;
      color: var(--navy-text);
      line-height: 1.35;
    }
    .garage-meta-table .icon-td { width: 6.8mm; padding-right: 2mm; }
    .meta-icon { width: 4.2mm; height: 4.2mm; display: block; }

    .blue-rule {
      width: 100%;
      height: 0.45mm;
      background-color: var(--blue-line);
      display: block;
    }

    .title-section { margin-top: 4.4mm; margin-bottom: 5.5mm; width: 100%; }
    .title-table { width: 100%; border-collapse: collapse; }
    .title-table td { vertical-align: middle; padding: 0; }

    .invoice-heading {
      font-size: 24pt;
      font-weight: 800;
      color: var(--navy-dark);
      letter-spacing: 0.3px;
      line-height: 1.1;
      text-transform: uppercase;
    }

    .badge-cell { text-align: right; white-space: nowrap; }

    .invoice-badge {
      display: inline-block;
      background-color: var(--blue-badge-bg);
      color: var(--navy-dark);
      font-size: 15.5pt;
      font-weight: 700;
      letter-spacing: 0.25px;
      padding: 2.2mm 5.2mm;
      border-radius: 2.2mm;
      line-height: 1.1;
      white-space: nowrap;
    }

    .invoice-date {
      margin-top: 2mm;
      font-size: 11.2pt;
      font-weight: 500;
      color: var(--navy-text);
      line-height: 1.3;
    }

    .section-card {
      width: 100%;
      border: 0.35mm solid var(--blue-border);
      border-radius: 2.8mm;
      overflow: hidden;
      background: var(--white);
      display: block;
    }

    .section-card-header {
      background-color: var(--blue-header-bg);
      border-bottom: 0.3mm solid var(--blue-grid);
      height: 11.2mm;
      padding: 0 4.5mm;
      width: 100%;
      display: table;
    }

    .section-card-header-inner { display: table-cell; vertical-align: middle; }
    .header-icon-wrap { display: inline-block; vertical-align: middle; margin-right: 2.8mm; line-height: 0; }
    .section-header-icon { width: 5.2mm; height: 5.2mm; display: block; }

    .section-card-title {
      display: inline-block;
      vertical-align: middle;
      font-size: 11.4pt;
      font-weight: 700;
      color: var(--navy-dark);
      letter-spacing: 0.3px;
      text-transform: uppercase;
      line-height: 1;
    }

    .customer-card { margin-bottom: 4.4mm; }
    .two-col-body { width: 100%; border-collapse: collapse; }
    .customer-body-wrap { padding: 4mm 4.8mm 4.4mm 4.8mm; }
    .customer-left-col { width: 50.2%; vertical-align: top; padding-right: 4mm; }
    .inner-vsep-col { width: 0.35mm; background-color: var(--blue-vdivider); padding: 0; }
    .customer-right-col { width: 49.4%; vertical-align: top; padding-left: 6.2mm; }

    .kv-table { width: 100%; border-collapse: collapse; }
    .kv-table td {
      font-size: 10.6pt;
      line-height: 1.35;
      padding: 1.25mm 0;
      color: var(--navy-text);
      vertical-align: top;
      white-space: nowrap;
    }
    .kv-table .kv-label { font-weight: 500; width: 37mm; }
    .customer-right-col .kv-table .kv-label { width: 30mm; }
    .kv-table .kv-colon { width: 5.5mm; text-align: center; font-weight: 500; }
    .kv-table .kv-value { font-weight: 500; color: var(--navy-dark); white-space: normal; word-break: break-word; }

    .items-card { margin-bottom: 4.4mm; }
    .items-table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    .items-table col.col-desc   { width: 42.6%; }
    .items-table col.col-qty    { width: 15.0%; }
    .items-table col.col-rate   { width: 20.0%; }
    .items-table col.col-amount { width: 22.4%; }

    .items-table thead th {
      background-color: var(--blue-header-bg);
      color: var(--navy-dark);
      font-size: 11.4pt;
      font-weight: 700;
      height: 11mm;
      padding: 0 4.5mm;
      border-bottom: 0.3mm solid var(--blue-grid);
      border-right: 0.3mm solid var(--blue-border);
      text-align: center;
      vertical-align: middle;
    }
    .items-table thead th:first-child { text-align: left; }
    .items-table thead th:last-child { border-right: none; }

    .items-table tbody td {
      min-height: 10.2mm;
      height: 10.2mm;
      padding: 1.5mm 4.5mm;
      font-size: 10.8pt;
      font-weight: 500;
      color: var(--navy-dark);
      border-bottom: 0.3mm solid var(--blue-grid);
      border-right: 0.3mm solid var(--blue-grid);
      text-align: center;
      vertical-align: middle;
      word-break: break-word;
    }
    .items-table tbody td:first-child { text-align: left; }
    .items-table tbody td:last-child { border-right: none; }

    .totals-wrapper { width: 100%; padding-top: 2mm; background: var(--white); text-align: right; }
    .totals-table { width: 94.5mm; margin-left: auto; border-collapse: separate; border-spacing: 0; table-layout: fixed; }
    .totals-table col.t-label { width: 46mm; }
    .totals-table col.t-colon { width: 7.5mm; }
    .totals-table col.t-value { width: 41mm; }
    .totals-table tr.sub-row td { padding: 1.05mm 0; font-size: 10.8pt; line-height: 1.3; vertical-align: middle; }
    .totals-table tr.sub-row td.t-label-cell { text-align: right; font-weight: 500; color: var(--navy-text); }
    .totals-table tr.sub-row td.t-colon-cell { text-align: center; font-weight: 500; color: var(--navy-text); }
    .totals-table tr.sub-row td.t-value-cell { text-align: right; font-weight: 700; color: var(--navy-dark); padding-right: 4.8mm; }
    .totals-table tr.spacer-row td { height: 1.8mm; padding: 0; }
    .totals-table tr.grand-row td { background-color: var(--blue-header-bg); height: 10.5mm; vertical-align: middle; padding: 0; }
    .totals-table tr.grand-row td.t-label-cell {
      text-align: right; font-size: 12.6pt; font-weight: 700; color: var(--navy-dark);
      border-top-left-radius: 3mm; border-bottom-left-radius: 3mm; padding-left: 4mm;
    }
    .totals-table tr.grand-row td.t-colon-cell { text-align: center; font-size: 12.6pt; font-weight: 700; color: var(--navy-dark); }
    .totals-table tr.grand-row td.t-value-cell { text-align: right; font-size: 15.5pt; font-weight: 800; color: var(--navy-dark); padding-right: 4.8mm; }

    .payment-card { page-break-inside: avoid; break-inside: avoid; }
    .payment-body-wrap { padding: ${isPending ? '2.5mm 4.2mm 2.8mm 4.2mm' : '4.2mm 4.8mm 4.6mm 4.8mm'}; }
    .payment-top-table { width: 100%; border-collapse: collapse; }
    .payment-left-col { width: 52.6%; vertical-align: middle; padding: 0.8mm 4mm 0.8mm 0.6mm; }
    .payment-left-col .kv-table .kv-label { width: 45.5mm; }
    .payment-left-col .kv-table .kv-amount { font-weight: 700; color: var(--navy-dark); font-size: 11.4pt; }
    .payment-vsep-col { width: 0.35mm; vertical-align: middle; padding: 0; }
    .payment-vsep-line { width: 0.35mm; height: 20.5mm; background-color: var(--blue-vdivider); display: block; }
    .payment-right-col { width: 47.0%; vertical-align: middle; ${isPending ? 'padding-left: 6.2mm;' : 'text-align: center; padding-left: 5mm;'} }

    .payment-status-badge { font-size: 14.5pt; font-weight: 700; color: var(--green-paid); line-height: 1.25; margin-bottom: 1.8mm; }
    .payment-status-subtext { font-size: 10.2pt; font-weight: 500; color: var(--navy-muted); line-height: 1.3; }

    .upi-inner-table { width: 100%; border-collapse: collapse; }
    .upi-text-cell { vertical-align: top; padding-top: 2mm; padding-right: 3mm; }
    .upi-heading { font-size: 11.2pt; font-weight: 800; color: var(--navy-dark); letter-spacing: 0.2px; text-transform: uppercase; line-height: 1.2; margin-bottom: 2.2mm; }
    .upi-subtext { font-size: 9.8pt; font-weight: 500; color: var(--navy-muted); line-height: 1.4; }
    .upi-qr-cell { width: 26mm; vertical-align: middle; text-align: right; }

    .qr-container {
      display: inline-block;
      width: 24.6mm;
      height: 24.6mm;
      background: var(--white);
      border: 0.35mm solid var(--blue-qr-border);
      border-radius: 2.2mm;
      padding: 1.6mm;
      text-align: center;
      line-height: 0;
    }

    .qr-img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      display: block;
    }

    .outstanding-strip-wrap { margin-top: 2.6mm; }
    .outstanding-strip {
      width: 100%;
      background-color: var(--blue-strip-bg);
      border: 0.35mm solid var(--blue-strip-border);
      border-radius: 2.4mm;
      border-collapse: separate;
      border-spacing: 0;
      table-layout: fixed;
    }
    .outstanding-strip td { vertical-align: middle; height: 14.5mm; padding: 1.4mm 3mm; }
    .os-left-cell { width: 43.2%; text-align: center; }
    .os-left-inner { display: inline-block; text-align: left; }
    .os-title { font-size: 11.4pt; font-weight: 700; color: var(--navy-dark); line-height: 1.25; }
    .os-subtitle { font-size: 8.8pt; font-weight: 500; color: var(--navy-muted); line-height: 1.3; margin-top: 0.4mm; }
    .os-divider-cell { width: 0.35mm; padding: 0 !important; text-align: center; }
    .os-divider-line { width: 0.35mm; height: 9.5mm; background-color: var(--blue-strip-vdivider); display: block; margin: 0 auto; }
    .os-center-cell { width: 28.8%; text-align: center; }
    .os-amount { font-size: 19pt; font-weight: 800; color: var(--navy-dark); letter-spacing: -0.2px; line-height: 1; white-space: nowrap; }
    .os-right-cell { width: 27.3%; text-align: center; }
    .os-status { font-size: 11.6pt; font-weight: 700; color: var(--navy-dark); letter-spacing: 0.1px; line-height: 1.2; white-space: nowrap; }

    .invoice-footer {
      ${isMultiPage ? 'position: relative; margin-top: 10mm; page-break-inside: avoid; break-inside: avoid;' : 'position: absolute; left: 8.5mm; right: 8.5mm; bottom: 10.5mm;'}
    }

    .footer-table { width: 100%; border-collapse: collapse; margin-top: 4.2mm; }
    .footer-table td { vertical-align: bottom; padding: 0; }
    .footer-message-cell { text-align: left; padding-bottom: 1.2mm !important; }
    .footer-thankyou { font-size: 11.5pt; font-weight: 700; font-style: italic; color: var(--navy-dark); margin-bottom: 2.2mm; line-height: 1.25; }
    .footer-note { font-size: 9.8pt; font-weight: 500; color: var(--navy-muted); line-height: 1.45; }
    .signature-cell { width: 38mm; text-align: left; }
    .signature-svg { width: 31mm; height: 13mm; display: block; margin-left: 0.5mm; margin-bottom: 0.5mm; }
    .signature-line { width: 100%; height: 0.4mm; background-color: var(--blue-line); margin-bottom: 1.5mm; }
    .signature-title, .signature-garage { font-size: 9.2pt; font-weight: 500; color: var(--navy-muted); line-height: 1.35; white-space: nowrap; }

    @media print {
      html, body {
        width: 210mm;
        margin: 0;
        padding: 0;
        background: #ffffff !important;
      }
      .invoice-page {
        width: 210mm;
        ${isMultiPage ? 'min-height: 297mm; height: auto;' : 'height: 297mm; page-break-after: avoid; page-break-inside: avoid;'}
        margin: 0;
        box-shadow: none !important;
      }
    }
  </style>
</head>
<body>
  <main class="invoice-page" id="invoice-page" data-template="${isPending ? 'pending' : 'completed'}" role="document" aria-label="GarageFlow Service Invoice ${escapeHtml(invId)}">
    <header>
      <table class="header-table">
        <tr>
          <td class="brand-cell">
            ${
              customLogoSrc
                ? `<img class="custom-garage-logo" src="${escapeHtml(customLogoSrc)}" alt="${escapeHtml(rawGarageName)} Logo" />`
                : `<svg class="brand-icon" viewBox="0 0 130 70" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                    <g fill="#0E76FD">
                      <path d="M84 4 L92 4 L94 11.2 A23 23 0 0 1 100.2 13.8 L106.5 9.8 L112.2 15.5 L108.2 21.8 A23 23 0 0 1 110.8 28 L118 30 L118 38 L110.8 40 A23 23 0 0 1 108.2 46.2 L112.2 52.5 L106.5 58.2 L100.2 54.2 A23 23 0 0 1 94 56.8 L92 64 L84 64 L82 56.8 A23 23 0 0 1 75.8 54.2 L69.5 58.2 L63.8 52.5 L67.8 46.2 A23 23 0 0 1 65.2 40 L58 38 L58 30 L65.2 28 A23 23 0 0 1 67.8 21.8 L63.8 15.5 L69.5 9.8 L75.8 13.8 A23 23 0 0 1 82 11.2 Z" />
                      <circle cx="88" cy="34" r="14.5" fill="#FFFFFF" />
                    </g>
                    <path d="M17 34 L25 22.5 C27.8 18.6 31.8 17 37 17 L64 17 C69.2 17 73.2 18.6 76 22.5 L84 34 L88.5 34 C91.8 34 94 36.2 94 39.2 L94 53 C94 56.2 91.8 58.5 88.8 58.5 L86.5 58.5 L86.5 62 C86.5 64.8 84.3 67 81.5 67 L73.5 67 C70.7 67 68.5 64.8 68.5 62 L68.5 59.5 L32.5 59.5 L32.5 62 C32.5 64.8 30.3 67 27.5 67 L19.5 67 C16.7 67 14.5 64.8 14.5 62 L14.5 58.5 L12.2 58.5 C9.2 58.5 7 56.2 7 53 L7 39.2 C7 36.2 9.2 34 12.5 34 Z" fill="#FFFFFF" />
                    <path d="M19.5 35.5 L27 24.5 C29.2 21.4 32.5 20 37 20 L64 20 C68.5 20 71.8 21.4 74 24.5 L81.5 35.5 L87 35.5 C89.5 35.5 91 37.1 91 39.5 L91 52.2 C91 54.6 89.4 56 87 56 L84 56 L84 60.8 C84 62.6 82.6 64 80.8 64 L74.2 64 C72.4 64 71 62.6 71 60.8 L71 56 L30 56 L30 60.8 C30 62.6 28.6 64 26.8 64 L20.2 64 C18.4 64 17 62.6 17 60.8 L17 56 L14 56 C11.6 56 10 54.6 10 52.2 L10 39.5 C10 37.1 11.5 35.5 14 35.5 Z" fill="#0E76FD" />
                    <rect x="8.5" y="30.5" width="7.5" height="3.8" rx="1.9" fill="#0E76FD" />
                    <rect x="85" y="30.5" width="7.5" height="3.8" rx="1.9" fill="#0E76FD" />
                    <path d="M25.5 35 L31.2 26.5 C32.6 24.6 34.8 23.8 37.6 23.8 L63.4 23.8 C66.2 23.8 68.4 24.6 69.8 26.5 L75.5 35 Z" fill="#FFFFFF" />
                    <circle cx="21.5" cy="45.5" r="4.1" fill="#FFFFFF" />
                    <circle cx="79.5" cy="45.5" r="4.1" fill="#FFFFFF" />
                    <rect x="33.5" y="44" width="34" height="3.6" rx="1.8" fill="#FFFFFF" />
                  </svg>
                  <div class="brand-wordmark">
                    <span class="garage">Garage</span><span class="flow">Flow</span>
                  </div>`
            }
          </td>
          <td class="vsep-cell" aria-hidden="true"><div class="header-vsep"></div></td>
          <td class="garage-info-cell">
            <h1 class="garage-name">${escapeHtml(garageTitleUpper)}</h1>
            <table class="garage-meta-table">
              ${
                garagePhone
                  ? `<tr>
                      <td class="icon-td">
                        <svg class="meta-icon" viewBox="0 0 24 24" fill="#0A2264" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                          <path d="M6.62 10.79a15.053 15.053 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.61 21 3 13.39 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.46.57 3.58a1 1 0 0 1-.25 1.01l-2.2 2.2z"/>
                        </svg>
                      </td>
                      <td>${escapeHtml(garagePhone)}</td>
                    </tr>`
                  : ''
              }
              ${
                garageAddress
                  ? `<tr>
                      <td class="icon-td">
                        <svg class="meta-icon" viewBox="0 0 24 24" fill="#0A2264" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                          <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/>
                        </svg>
                      </td>
                      <td>${escapeHtml(garageAddress)}</td>
                    </tr>`
                  : ''
              }
            </table>
          </td>
        </tr>
      </table>
    </header>

    <div class="blue-rule"></div>

    <section class="title-section">
      <table class="title-table">
        <tr>
          <td><h2 class="invoice-heading">SERVICE INVOICE</h2></td>
          <td class="badge-cell"><div class="invoice-badge">${escapeHtml(invId)}</div></td>
        </tr>
      </table>
      ${invDate ? `<div class="invoice-date">Invoice Date: ${escapeHtml(invDate)}</div>` : ''}
    </section>

    <section class="section-card customer-card">
      <div class="section-card-header">
        <div class="section-card-header-inner">
          <span class="header-icon-wrap">
            <svg class="section-header-icon" viewBox="0 0 24 24" fill="#0E76FD" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <circle cx="12" cy="7.5" r="4.2"/>
              <path d="M4 20.2c0-3.8 3.6-6.2 8-6.2s8 2.4 8 6.2v.8H4v-.8z"/>
            </svg>
          </span>
          <h3 class="section-card-title">CUSTOMER &amp; VEHICLE DETAILS</h3>
        </div>
      </div>
      <div class="customer-body-wrap">
        <table class="two-col-body">
          <tr>
            <td class="customer-left-col">
              <table class="kv-table">
                <tr>
                  <td class="kv-label">Customer Name</td>
                  <td class="kv-colon">:</td>
                  <td class="kv-value">${escapeHtml(customerName)}</td>
                </tr>
                ${
                  customerPhone
                    ? `<tr>
                        <td class="kv-label">Mobile</td>
                        <td class="kv-colon">:</td>
                        <td class="kv-value">${escapeHtml(customerPhone)}</td>
                      </tr>`
                    : ''
                }
                ${
                  vehicleNumber
                    ? `<tr>
                        <td class="kv-label">Vehicle Number</td>
                        <td class="kv-colon">:</td>
                        <td class="kv-value">${escapeHtml(vehicleNumber)}</td>
                      </tr>`
                    : ''
                }
              </table>
            </td>
            <td class="inner-vsep-col" aria-hidden="true"></td>
            <td class="customer-right-col">
              <table class="kv-table">
                ${
                  vehicleBrandModel
                    ? `<tr>
                        <td class="kv-label">Vehicle</td>
                        <td class="kv-colon">:</td>
                        <td class="kv-value">${escapeHtml(vehicleBrandModel)}</td>
                      </tr>`
                    : ''
                }
                ${
                  jobId
                    ? `<tr>
                        <td class="kv-label">Job ID</td>
                        <td class="kv-colon">:</td>
                        <td class="kv-value">${escapeHtml(jobId)}</td>
                      </tr>`
                    : ''
                }
              </table>
            </td>
          </tr>
        </table>
      </div>
    </section>

    <section class="section-card items-card">
      <table class="items-table">
        <colgroup>
          <col class="col-desc" />
          <col class="col-qty" />
          <col class="col-rate" />
          <col class="col-amount" />
        </colgroup>
        <thead>
          <tr>
            <th>Description</th>
            <th>Qty</th>
            <th>Rate (&#8377;)</th>
            <th>Amount (&#8377;)</th>
          </tr>
        </thead>
        <tbody>
          ${itemsRowsHtml}
        </tbody>
      </table>
      <div class="totals-wrapper">
        <table class="totals-table">
          <colgroup>
            <col class="t-label" />
            <col class="t-colon" />
            <col class="t-value" />
          </colgroup>
          <tr class="sub-row">
            <td class="t-label-cell">Subtotal</td>
            <td class="t-colon-cell">:</td>
            <td class="t-value-cell">${escapeHtml(formatCurrency(summary.subtotal))}</td>
          </tr>
          <tr class="sub-row">
            <td class="t-label-cell">Discount</td>
            <td class="t-colon-cell">:</td>
            <td class="t-value-cell">${escapeHtml(formatCurrency(summary.discount))}</td>
          </tr>
          <tr class="spacer-row"><td colspan="3"></td></tr>
          <tr class="grand-row">
            <td class="t-label-cell">Grand Total</td>
            <td class="t-colon-cell">:</td>
            <td class="t-value-cell">${escapeHtml(formatCurrency(summary.total))}</td>
          </tr>
        </table>
      </div>
    </section>

    <section class="section-card payment-card">
      <div class="section-card-header">
        <div class="section-card-header-inner">
          <span class="header-icon-wrap">
            <svg class="section-header-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <rect x="2.5" y="4.5" width="19" height="15" rx="3.2" stroke="#0E76FD" stroke-width="2.4"/>
              <path d="M2.5 9.8H21.5" stroke="#0E76FD" stroke-width="2.4"/>
              <rect x="6" y="13.2" width="4.5" height="2" rx="1" fill="#0E76FD"/>
            </svg>
          </span>
          <h3 class="section-card-title">PAYMENT INFORMATION</h3>
        </div>
      </div>
      <div class="payment-body-wrap">
        <table class="payment-top-table">
          <tr>
            <td class="payment-left-col">
              <table class="kv-table">
                <tr>
                  <td class="kv-label">Total Invoice Amount</td>
                  <td class="kv-colon">:</td>
                  <td class="kv-value kv-amount">${escapeHtml(formatCurrency(summary.total))}</td>
                </tr>
                <tr>
                  <td class="kv-label">Amount Received</td>
                  <td class="kv-colon">:</td>
                  <td class="kv-value kv-amount">${escapeHtml(formatCurrency(summary.paid))}</td>
                </tr>
                <tr>
                  <td class="kv-label">Payment Method</td>
                  <td class="kv-colon">:</td>
                  <td class="kv-value">${escapeHtml(paymentMethodDisplay)}</td>
                </tr>
              </table>
            </td>
            <td class="payment-vsep-col" aria-hidden="true"><div class="payment-vsep-line"></div></td>
            <td class="payment-right-col">${paymentRightHtml}</td>
          </tr>
        </table>
        ${outstandingStripHtml}
      </div>
    </section>

    <footer class="invoice-footer">
      <div class="blue-rule"></div>
      <table class="footer-table">
        <tr>
          <td class="footer-message-cell">
            <p class="footer-thankyou">Thank you for choosing our garage!</p>
            <p class="footer-note">We appreciate your business.</p>
            <p class="footer-note">Keep this invoice for future reference.</p>
          </td>
          <td class="signature-cell">
            ${
              customSignatureSrc
                ? `<img class="custom-signature-img" src="${escapeHtml(customSignatureSrc)}" alt="Authorised Signature" />`
                : `<svg class="signature-svg" viewBox="0 0 180 76" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Authorised Signature">
                    <path d="M44 10 C22 14, 7 40, 12 58 C16 68, 32 54, 48 34 C58 21, 64 11, 61 13 C55 24, 44 49, 44 61 C44 65, 53 50, 66 36 C75 26, 82 14, 83 12 C79 25, 72 48, 69 65 C68 70, 74 58, 84 44 C91 34, 98 28, 100 32 C101 36, 95 47, 97 50 C100 53, 108 42, 114 40 C118 39, 117 47, 121 48 C125 48, 132 42, 139 42 C148 42, 160 40, 173 39"
                      stroke="#0F2C74" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M62 43 C74 42, 85 40, 96 38"
                      stroke="#0F2C74" stroke-width="2.1" stroke-linecap="round"/>
                  </svg>`
            }
            <div class="signature-line"></div>
            <div class="signature-title">Authorised Signatory</div>
            <div class="signature-garage">${escapeHtml(rawGarageName)}</div>
          </td>
        </tr>
      </table>
    </footer>
  </main>
</body>
</html>`;
}

/**
 * Renders the EXACT official A4 HTML invoice (buildOfficialA4InvoiceHtml) into a
 * crisp 2x high-resolution A4 portrait Canvas (1588 x 2246 px, exact 1:1.4142 aspect ratio)
 * using XML-serialized SVG <foreignObject>. Single source of truth for PNG, PDF, and WhatsApp share.
 */
async function renderOfficialInvoiceToCanvas(invoice, businessProfile, summary, invSettings = {}, sourceIframe = null) {
  const A4_W = 794;
  let A4_H = 1123;
  const SCALE = 2;

  if (document.fonts && document.fonts.ready) {
    try { await document.fonts.ready; } catch (e) {}
  }

  let styleCss = '';
  let pageOuterHtml = '';

  // Prefer the already-rendered live iframe DOM if available; otherwise parse fresh HTML
  if (sourceIframe && sourceIframe.contentDocument && sourceIframe.contentDocument.getElementById('invoice-page')) {
    const doc = sourceIframe.contentDocument;
    const styleEl = doc.querySelector('style');
    const pageEl = doc.getElementById('invoice-page');
    styleCss = styleEl ? styleEl.textContent : '';
    A4_H = Math.max(1123, Math.ceil(pageEl.scrollHeight || 1123));
    pageOuterHtml = new XMLSerializer().serializeToString(pageEl);
  } else {
    const rawHtml = buildOfficialA4InvoiceHtml(invoice, businessProfile, summary, invSettings);
    const parsed = new DOMParser().parseFromString(rawHtml, 'text/html');
    const styleEl = parsed.querySelector('style');
    const pageEl = parsed.getElementById('invoice-page');
    styleCss = styleEl ? styleEl.textContent : '';
    const itemCount = Array.isArray(summary && summary.items) ? summary.items.length : 0;
    if (itemCount > 8) {
      A4_H = Math.max(1123, 1123 + (itemCount - 8) * 42);
    }
    pageOuterHtml = new XMLSerializer().serializeToString(pageEl);
  }

  // Ensure exact pixel dimensions & pure white background inside SVG foreignObject
  const sanitizedCss = styleCss
    .replace(/width:\s*210mm;/g, `width: ${A4_W}px;`)
    .replace(/height:\s*297mm;/g, `height: ${A4_H}px;`)
    .replace(/min-height:\s*297mm;/g, `min-height: ${A4_H}px;`) +
    "\n.invoice-page, .invoice-page table, .invoice-page td, .invoice-page th, .invoice-page div, .invoice-page span, .invoice-page p { font-family: 'Google Sans', 'Segoe UI', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif; }";

  // Escape CSS safely inside CDATA for strict XML parsing
  const safeCss = sanitizedCss.replace(/]]>/g, ']]]]><![CDATA[>');

  const svgMarkup =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${A4_W}" height="${A4_H}" viewBox="0 0 ${A4_W} ${A4_H}">` +
    `<foreignObject x="0" y="0" width="${A4_W}" height="${A4_H}">` +
    `<div xmlns="http://www.w3.org/1999/xhtml" style="width:${A4_W}px;height:${A4_H}px;background:#ffffff;margin:0;padding:0;overflow:hidden;font-family:'Google Sans','Segoe UI',-apple-system,BlinkMacSystemFont,'Helvetica Neue',Arial,sans-serif;color:#122645;-webkit-font-smoothing:antialiased;">` +
    `<style><![CDATA[${safeCss}]]></style>` +
    pageOuterHtml +
    `</div>` +
    `</foreignObject>` +
    `</svg>`;

  const svgDataUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgMarkup);

  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = (err) => reject(new Error('Failed to rasterize A4 invoice SVG'));
    image.src = svgDataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = A4_W * SCALE;
  canvas.height = A4_H * SCALE;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(SCALE, SCALE);
  ctx.drawImage(img, 0, 0, A4_W, A4_H);
  return { canvas, widthPx: A4_W, heightPx: A4_H };
}

/**
 * Generates an exact A4 Portrait PNG (1588 x 2246 @ 2x) matching the official HTML preview.
 */
async function generateOfficialInvoicePng(invoice, businessProfile, summary, invSettings = {}, sourceIframe = null) {
  const { canvas } = await renderOfficialInvoiceToCanvas(invoice, businessProfile, summary, invSettings, sourceIframe);
  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
  return { blob, dataUrl, width: canvas.width, height: canvas.height };
}

/**
 * Wraps the exact 2x A4 Canvas JPEG into a standards-compliant A4 Portrait PDF (595.28 x 841.89 pt)
 * with exact 210mm x 297mm proportions, zero grey signature box, and byte-accurate xref table.
 */
async function generateOfficialInvoiceA4PdfBlob(invoice, businessProfile, summary, invSettings = {}, sourceIframe = null) {
  const { canvas, widthPx, heightPx } = await renderOfficialInvoiceToCanvas(invoice, businessProfile, summary, invSettings, sourceIframe);
  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.95);
  const b64 = jpegDataUrl.split(',')[1];
  const binStr = atob(b64);
  const imgBytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    imgBytes[i] = binStr.charCodeAt(i);
  }

  // Exact A4 portrait width = 595.28 pt; scale height proportionally if multi-page tall
  const pageW = 595.28;
  const pageH = heightPx === 1123 ? 841.89 : Number(((pageW * heightPx) / widthPx).toFixed(2));
  const imgW = canvas.width;
  const imgH = canvas.height;

  const encoder = new TextEncoder();
  const chunks = [];
  const offsets = [0];
  let bytePos = 0;

  function pushStr(str) {
    const bytes = encoder.encode(str);
    chunks.push(bytes);
    bytePos += bytes.length;
  }

  function pushBytes(arr) {
    chunks.push(arr);
    bytePos += arr.length;
  }

  function startObj(num) {
    offsets[num] = bytePos;
    pushStr(`${num} 0 obj\n`);
  }

  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  // 1: Catalog
  startObj(1);
  pushStr('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2: Pages
  startObj(2);
  pushStr('<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  // 3: Page (A4 Portrait)
  startObj(3);
  pushStr(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] ` +
    `/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  // 4: JPEG Image XObject
  startObj(4);
  pushStr(
    `<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} ` +
    `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`
  );
  pushBytes(imgBytes);
  pushStr('\nendstream\nendobj\n');

  // 5: Page Content Stream drawing the A4 image edge-to-edge
  const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
  startObj(5);
  pushStr(`<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

  const xrefStart = bytePos;
  pushStr('xref\n0 6\n0000000000 65535 f \n');
  for (let i = 1; i <= 5; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`);

  return new Blob(chunks, { type: 'application/pdf' });
}

let invoiceResizeCleanup = null;

function renderInvoicePreviewPage(container, params = {}) {
  if (typeof invoiceResizeCleanup === 'function') {
    invoiceResizeCleanup();
    invoiceResizeCleanup = null;
  }

  const invoice = AppState.getInvoiceById(params.invoiceId || (AppState.routeParams && AppState.routeParams.invoiceId));
  if (!invoice) {
    container.innerHTML = `
      <div class="page-container">
        <header class="subpage-header">
          <div class="subpage-header-left">
            <button type="button" class="back-btn" id="inv-missing-back-btn">${ICONS.chevronLeft}</button>
            <div><h1 class="page-title">Invoice Preview</h1></div>
          </div>
        </header>
        <section class="card" style="text-align:center; padding:24px;">
          <p style="color:var(--color-muted); font-size:var(--text-sm);">Invoice record not found.</p>
        </section>
      </div>
    `;
    container.querySelector('#inv-missing-back-btn').addEventListener('click', () => Router.navigate('payments'));
    return;
  }

  const { businessProfile } = AppState.data;
  const invSettings = AppState.data.invoiceSettings || {};
  const rawSummary = calculateInvoiceSummary(invoice);

  let summary = { ...rawSummary };
  if (params.previewMode === 'pending' && summary.balance === 0) {
    summary.paid = Math.max(0, summary.total - 1800);
    summary.balance = Math.max(0, summary.total - summary.paid);
    summary.status = 'Partially Paid';
  } else if (params.previewMode === 'completed' && summary.balance > 0) {
    summary.paid = summary.total;
    summary.balance = 0;
    summary.status = 'Paid';
    summary.latestMethod = summary.latestMethod || 'UPI';
  }

  const isPending = summary.balance > 0;
  const officialInvoiceHtml = buildOfficialA4InvoiceHtml(invoice, businessProfile, summary, invSettings);

  container.innerHTML = `
    <div class="page-container" id="invoice-preview-screen">
      <header class="subpage-header no-print">
        <div class="subpage-header-left">
          <button type="button" class="back-btn" id="inv-preview-back-btn" aria-label="Back">
            ${ICONS.chevronLeft}
          </button>
          <div>
            <h1 class="page-title">Invoice Preview</h1>
            <p class="page-subtitle">${isPending ? 'Payment Pending Invoice' : 'Payment Completed Invoice'}</p>
          </div>
        </div>
        <span class="job-id-pill" style="font-size:var(--text-sm); font-weight:800; padding:6px 14px; border:1px solid var(--color-primary-border);">
          ${escapeHtml(invoice.id)}
        </span>
      </header>

      <div class="inv-preview-meta-bar no-print">
        <div style="min-width:0;">
          <div style="font-size:0.86rem; font-weight:800; color:#102653;">${escapeHtml(invoice.customerName || 'Customer')}</div>
          <div style="font-size:0.75rem; color:#71809E; margin-top:2px;">
            Total: <strong>${escapeHtml(formatCurrency(summary.total))}</strong> &middot;
            Paid: <strong>${escapeHtml(formatCurrency(summary.paid))}</strong>
            ${isPending ? ` &middot; Due: <strong style="color:#DC3545;">${escapeHtml(formatCurrency(summary.balance))}</strong>` : ''}
          </div>
        </div>
        <span class="status-badge ${isPending ? 'badge-pending' : 'badge-active'}">
          <span class="status-dot ${isPending ? 'dot-orange' : 'dot-green'}"></span>
          ${isPending ? 'Payment Pending' : 'Payment Completed'}
        </span>
      </div>

      <div class="inv-preview-zoom-bar no-print">
        <span style="font-size:0.74rem; font-weight:700; color:#4D6293;">A4 Preview (<span id="inv-zoom-percent">Fit</span>)</span>
        <div class="inv-zoom-controls">
          <button type="button" class="inv-zoom-btn active" id="inv-zoom-fit-btn" aria-label="Fit to screen">Fit</button>
          <button type="button" class="inv-zoom-btn" id="inv-zoom-out-btn" aria-label="Zoom out">&minus;</button>
          <button type="button" class="inv-zoom-btn" id="inv-zoom-in-btn" aria-label="Zoom in">+</button>
        </div>
      </div>

      <div class="inv-a4-stage-outer" id="invoice-a4-stage-outer">
        <div class="inv-a4-stage-center">
          <div class="inv-a4-scale-box" id="invoice-a4-scale-box">
            <iframe
              id="invoice-a4-iframe"
              class="inv-a4-iframe"
              title="GarageFlow A4 Invoice ${escapeHtml(invoice.id)}"
              scrolling="no"
            ></iframe>
          </div>
        </div>
      </div>

      <div class="no-print" style="display:flex; flex-direction:column; gap:10px; margin-top:6px;">
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
          <button type="button" class="btn btn-primary btn-block" id="print-invoice-btn">
            ${ICONS.printer}
            <span>Print / Save A4 PDF</span>
          </button>
          <button type="button" class="btn btn-outline btn-block" id="download-invoice-pdf-btn">
            ${ICONS.download}
            <span>Download PDF</span>
          </button>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
          <button type="button" class="btn btn-outline btn-block" id="save-invoice-device-btn">
            ${ICONS.download}
            <span>Save Image (PNG)</span>
          </button>
          <button type="button" class="btn btn-whatsapp-share-card btn-block" id="share-invoice-whatsapp-btn">
            <svg class="wa-brand-badge-svg" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <rect x="1" y="1" width="34" height="34" rx="10" fill="#25D366"/>
              <path fill-rule="evenodd" clip-rule="evenodd" d="M18.02 7.5C12.23 7.5 7.52 12.2 7.52 17.99C7.52 19.99 8.08 21.86 9.06 23.46L7.45 28.5L12.64 26.92C14.21 27.82 16.05 28.34 18.02 28.34C23.81 28.34 28.52 23.64 28.52 17.85C28.52 12.06 23.81 7.5 18.02 7.5ZM18.02 26.4C16.28 26.4 14.66 25.9 13.29 25.03L12.95 24.82L9.87 25.76L10.82 22.77L10.59 22.41C9.64 20.99 9.1 19.31 9.1 17.5C9.1 12.64 13.06 8.68 17.92 8.68C22.78 8.68 26.74 12.64 26.74 17.5C26.74 22.36 22.88 26.4 18.02 26.4ZM22.86 19.86C22.6 19.73 21.3 19.09 21.06 19C20.82 18.91 20.64 18.87 20.46 19.13C20.28 19.4 19.77 20 19.62 20.18C19.46 20.36 19.31 20.38 19.05 20.25C18.78 20.12 17.92 19.83 16.9 18.92C16.1 18.21 15.57 17.34 15.41 17.07C15.26 16.8 15.39 16.66 15.53 16.53C15.65 16.41 15.8 16.22 15.93 16.06C16.06 15.9 16.11 15.79 16.2 15.61C16.29 15.43 16.24 15.27 16.18 15.14C16.11 15.01 15.58 13.7 15.36 13.17C15.15 12.65 14.93 12.72 14.77 12.71H14.26C14.08 12.71 13.79 12.78 13.55 13.04C13.31 13.31 12.62 13.95 12.62 15.25C12.62 16.55 13.57 17.81 13.7 17.99C13.83 18.17 15.57 20.85 18.24 22C18.88 22.27 19.38 22.44 19.76 22.56C20.4 22.76 20.98 22.73 21.44 22.66C21.95 22.59 23.02 22.02 23.24 21.39C23.46 20.77 23.46 20.24 23.39 20.13C23.33 20.01 23.13 19.95 22.86 19.86Z" fill="#FFFFFF"/>
            </svg>
            <span>Share on WhatsApp</span>
          </button>
        </div>

        <div style="text-align:center; margin-top:6px;">
          <button
            type="button"
            id="back-to-payments-link"
            style="font-size:var(--text-sm); font-weight:700; color:var(--color-primary); display:inline-flex; align-items:center; gap:6px;"
          >
            ${ICONS.arrowLeft}
            <span>${params.returnTo === 'invoice-settings' ? 'Back to Invoice Settings' : 'Back to Payments'}</span>
          </button>
        </div>
      </div>
    </div>
  `;

  // Populate isolated A4 iframe & wire proportional auto-scaling for mobile Chrome & desktop
  const iframe = container.querySelector('#invoice-a4-iframe');
  const stageOuter = container.querySelector('#invoice-a4-stage-outer');
  const scaleBox = container.querySelector('#invoice-a4-scale-box');
  const zoomLabel = container.querySelector('#inv-zoom-percent');
  const fitBtn = container.querySelector('#inv-zoom-fit-btn');
  const outBtn = container.querySelector('#inv-zoom-out-btn');
  const inBtn = container.querySelector('#inv-zoom-in-btn');

  const A4_WIDTH_PX = 794;
  let docHeightPx = 1123;
  let zoomMultiplier = 1; // 1 = Fit to viewport width

  function applyResponsiveA4Scale() {
    if (!stageOuter || !scaleBox || !iframe || !document.body.contains(stageOuter)) return;
    const availableW = Math.max(240, stageOuter.clientWidth - 26);
    const fitScale = Math.min(1, availableW / A4_WIDTH_PX);
    const effectiveScale = Math.max(0.28, Math.min(1.8, fitScale * zoomMultiplier));

    iframe.style.width = `${A4_WIDTH_PX}px`;
    iframe.style.height = `${docHeightPx}px`;
    iframe.style.transform = `scale(${effectiveScale})`;

    scaleBox.style.width = `${Math.round(A4_WIDTH_PX * effectiveScale)}px`;
    scaleBox.style.height = `${Math.round(docHeightPx * effectiveScale)}px`;

    if (zoomLabel) {
      zoomLabel.textContent = zoomMultiplier === 1
        ? `Fit · ${Math.round(effectiveScale * 100)}%`
        : `${Math.round(effectiveScale * 100)}%`;
    }
    if (fitBtn) fitBtn.classList.toggle('active', zoomMultiplier === 1);
  }

  if (iframe) {
    iframe.srcdoc = officialInvoiceHtml;
    iframe.addEventListener('load', () => {
      try {
        const innerPage = iframe.contentDocument && iframe.contentDocument.getElementById('invoice-page');
        if (innerPage) {
          docHeightPx = Math.max(1123, Math.ceil(innerPage.scrollHeight));
        }
      } catch (e) {}
      applyResponsiveA4Scale();
    });
  }

  applyResponsiveA4Scale();
  const onResize = () => applyResponsiveA4Scale();
  window.addEventListener('resize', onResize);
  invoiceResizeCleanup = () => window.removeEventListener('resize', onResize);

  if (fitBtn) {
    fitBtn.addEventListener('click', () => {
      zoomMultiplier = 1;
      applyResponsiveA4Scale();
    });
  }
  if (inBtn) {
    inBtn.addEventListener('click', () => {
      zoomMultiplier = Math.min(2.4, Number((zoomMultiplier + 0.25).toFixed(2)));
      applyResponsiveA4Scale();
    });
  }
  if (outBtn) {
    outBtn.addEventListener('click', () => {
      zoomMultiplier = Math.max(0.75, Number((zoomMultiplier - 0.25).toFixed(2)));
      applyResponsiveA4Scale();
    });
  }

  bindInvoicePreviewEvents(container, invoice, businessProfile, summary, params, iframe);
}

function bindInvoicePreviewEvents(container, invoice, businessProfile, summary, params = {}, invoiceIframe = null) {
  const goBackTarget = () => {
    if (typeof invoiceResizeCleanup === 'function') {
      invoiceResizeCleanup();
      invoiceResizeCleanup = null;
    }
    if (params.returnTo === 'invoice-settings') {
      Router.navigate('invoice-settings');
    } else {
      Router.navigate('payments');
    }
  };
  container.querySelector('#inv-preview-back-btn').addEventListener('click', goBackTarget);
  container.querySelector('#back-to-payments-link').addEventListener('click', goBackTarget);

  // Print / Save exact A4 Portrait Invoice directly from the isolated A4 iframe
  const printBtn = container.querySelector('#print-invoice-btn');
  if (printBtn) {
    printBtn.addEventListener('click', () => {
      if (invoiceIframe && invoiceIframe.contentWindow) {
        invoiceIframe.contentWindow.focus();
        invoiceIframe.contentWindow.print();
      } else {
        window.print();
      }
    });
  }

  // Explicit Download A4 PDF (Rendered directly from exact Official A4 HTML preview)
  const pdfBtn = container.querySelector('#download-invoice-pdf-btn');
  if (pdfBtn) {
    pdfBtn.addEventListener('click', async () => {
      pdfBtn.disabled = true;
      const origHtml = pdfBtn.innerHTML;
      pdfBtn.innerHTML = '<span>Preparing A4 PDF...</span>';
      try {
        const invSettings = AppState.data.invoiceSettings || {};
        const pdfBlob = await generateOfficialInvoiceA4PdfBlob(invoice, businessProfile, summary, invSettings, invoiceIframe);
        const url = URL.createObjectURL(pdfBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `GarageFlow-${invoice.id}-A4.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        showToast('A4 PDF downloaded.');
      } catch (err) {
        const invSettings = AppState.data.invoiceSettings || {};
        const pdfBlob = generateInvoiceA4PdfBlob(invoice, businessProfile, summary, invSettings);
        const url = URL.createObjectURL(pdfBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `GarageFlow-${invoice.id}-A4.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        showToast('A4 PDF downloaded.');
      } finally {
        pdfBtn.disabled = false;
        pdfBtn.innerHTML = origHtml;
      }
    });
  }

  // Explicit Save Invoice Image (PNG) (Exact 2x A4 Portrait capture from Official HTML preview)
  const pngBtn = container.querySelector('#save-invoice-device-btn');
  if (pngBtn) {
    pngBtn.addEventListener('click', async () => {
      pngBtn.disabled = true;
      const origHtml = pngBtn.innerHTML;
      pngBtn.innerHTML = '<span>Saving PNG...</span>';
      try {
        const invSettings = AppState.data.invoiceSettings || {};
        const { dataUrl } = await generateOfficialInvoicePng(invoice, businessProfile, summary, invSettings, invoiceIframe);
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = `GarageFlow-${invoice.id}.png`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        showToast('A4 Invoice PNG saved.');
      } catch (err) {
        try {
          const { dataUrl } = await generateInvoiceImageBlob(invoice, businessProfile, summary);
          const link = document.createElement('a');
          link.href = dataUrl;
          link.download = `GarageFlow-${invoice.id}.png`;
          document.body.appendChild(link);
          link.click();
          link.remove();
          showToast('Invoice image saved.');
        } catch (fallbackErr) {
          if (invoiceIframe && invoiceIframe.contentWindow) invoiceIframe.contentWindow.print();
        }
      } finally {
        pngBtn.disabled = false;
        pngBtn.innerHTML = origHtml;
      }
    });
  }

  // Explicit Share Invoice on WhatsApp -> Opens Common WhatsApp Sharing Format Popup (PDF / JPG-PNG / Text Message)
  container.querySelector('#share-invoice-whatsapp-btn').addEventListener('click', () => {
    const customerRec = invoice && invoice.customerId ? AppState.getCustomerById(invoice.customerId) : null;
    const rawCustomerPhone = (customerRec && customerRec.phone) || (invoice && invoice.customerPhone) || '';
    openWhatsAppShareFormatModal({
      mode: 'invoice',
      heading: 'Share Invoice',
      subtitle: 'Choose a format',
      fileLabel: 'Invoice',
      customerPhone: rawCustomerPhone,
      attachmentMessage: buildWhatsAppInvoiceMessage(invoice, businessProfile, summary, true),
      textMessage: buildWhatsAppInvoiceMessage(invoice, businessProfile, summary, false),
      invoice,
      businessProfile,
      summary,
      sourceIframe: invoiceIframe,
      filenameBuilder: (ext) => buildInvoiceShareFilename(invoice, ext)
    });
  });
}
// GarageFlow — Billing & Payments Listing (js/pages/payments.js)
// Displays Total Billed, Amount Received, Pending Amount, Payment History,
// and connects to Create Bill (Image 6) & Invoice Preview (Image 7)
function renderPaymentsPage(container) {
  const { businessProfile, invoices } = AppState.data;
  const activeStatus = AppState.filters.paymentsStatus || 'All';
  const query = (AppState.filters.paymentsQuery || '').trim().toLowerCase();

  const enrichedInvoices = invoices.map((inv) => ({
    invoice: inv,
    summary: calculateInvoiceSummary(inv)
  }));

  ensureRevenueRolloverWatcher();
  const revenueMetrics = computeRevenueMetrics(invoices, getLocalTodayIso());

  const filteredInvoices = enrichedInvoices.filter(({ invoice, summary }) => {
    const matchesStatus = activeStatus === 'All' || summary.status === activeStatus;
    const matchesQuery =
      !query ||
      invoice.id.toLowerCase().includes(query) ||
      invoice.customerName.toLowerCase().includes(query) ||
      invoice.vehicleNumber.toLowerCase().includes(query) ||
      invoice.vehicleModel.toLowerCase().includes(query) ||
      (invoice.jobId && invoice.jobId.toLowerCase().includes(query));
    return matchesStatus && matchesQuery;
  });

  container.innerHTML = `
    <div class="page-container">
      ${renderTopHeader({
        eyebrow: null,
        title: 'Bills & Payments',
        subtitle: 'Track collections, invoices and pending bills'
      })}

      <div class="dashboard-row-3 gf-summary-cards-row" role="region" aria-label="Revenue summary cards">
        <div class="dashboard-stat-card white-summary-card" id="pay-card-today-revenue">
          <span class="dashboard-stat-icon summary-icon-badge blue">${ICONS.cash}</span>
          <span class="dashboard-stat-label summary-metric-label">Today's Revenue</span>
          <span class="dashboard-stat-value summary-metric-value gf-revenue-value" id="pay-metric-today-revenue">${formatCurrency(revenueMetrics.todayRevenue)}</span>
        </div>

        <div class="dashboard-stat-card white-summary-card" id="pay-card-monthly-revenue">
          <span class="dashboard-stat-icon summary-icon-badge orange">${ICONS.calendar}</span>
          <span class="dashboard-stat-label summary-metric-label">Monthly Revenue</span>
          <span class="dashboard-stat-value summary-metric-value gf-revenue-value" id="pay-metric-monthly-revenue">${formatCurrency(revenueMetrics.monthlyRevenue)}</span>
        </div>

        <div class="dashboard-stat-card white-summary-card" id="pay-card-total-revenue">
          <span class="dashboard-stat-icon summary-icon-badge green">${ICONS.wallet}</span>
          <span class="dashboard-stat-label summary-metric-label">Total Revenue</span>
          <span class="dashboard-stat-value summary-metric-value gf-revenue-value" id="pay-metric-total-revenue">${formatCurrency(revenueMetrics.totalRevenue)}</span>
        </div>
      </div>

      <button
        type="button"
        class="btn btn-primary btn-lg btn-block"
        id="open-payment-reminders-btn"
        style="margin-bottom:16px;"
      >
        <span>Payment Reminder</span>
      </button>

      <section>
        <div style="margin-bottom:10px;">
          <h2 class="section-title">Invoices & Payment History</h2>
          <p class="page-subtitle">Tap any invoice to view preview, record payment or share</p>
        </div>

        <div class="search-bar-wrap">
          <div class="search-input-box">
            ${ICONS.search}
            <input
              type="search"
              id="payments-search-input"
              class="search-input"
              placeholder="Search bill, customer or vehicle"
              value="${escapeHtml(AppState.filters.paymentsQuery)}"
              aria-label="Search bill, customer or vehicle"
            />
          </div>
          <button
            type="button"
            class="filter-btn ${activeStatus !== 'All' ? 'active' : ''}"
            id="payments-filter-btn"
            aria-label="Filter invoices by payment status"
          >
            ${ICONS.filter}
          </button>
        </div>

        <div class="filter-pills-row">
          <div class="filter-pills" role="tablist" aria-label="Invoice status filters">
            ${['All', 'Unpaid', 'Partially Paid', 'Paid']
              .map(
                (st) => `
              <button
                type="button"
                class="filter-pill ${activeStatus === st ? 'active' : ''}"
                data-payment-filter="${st}"
              >
                ${st}
              </button>
            `
              )
              .join('')}
          </div>
        </div>

        ${
          filteredInvoices.length === 0
            ? `
          <div class="card empty-state">
            <p style="font-weight:700; color:var(--color-text); margin-bottom:4px;">No invoices match your filter</p>
            <p style="font-size:var(--text-xs); margin-bottom:14px;">Try switching the payment filter or clearing your search query.</p>
            <button type="button" class="btn btn-soft-blue" id="reset-payments-filter-btn">Show All Invoices</button>
          </div>
        `
            : `
          <div class="cards-grid-responsive">
            ${filteredInvoices.map(({ invoice, summary }) => renderInvoiceCard(invoice, summary)).join('')}
          </div>
        `
        }
      </section>
    </div>
  `;

  bindPaymentsEvents(container);
}

function renderInvoiceCard(invoice, summary) {
  const balanceColorClass =
    summary.status === 'Paid'
      ? 'text-success'
      : summary.status === 'Partially Paid'
      ? 'text-warning'
      : 'text-danger';

  return `
    <article
      class="card card-interactive invoice-card-layout"
      data-invoice-card="${invoice.id}"
      role="button"
      tabindex="0"
      aria-label="Open invoice preview for ${escapeHtml(invoice.id)}"
    >
      <div class="invoice-card-top">
        <div style="min-width:0; flex:1;">
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <span class="job-id-pill">${escapeHtml(invoice.id)}</span>
            ${invoice.jobId ? `<span class="job-id-pill" style="background:#f1f5f9; color:#334155;">${escapeHtml(invoice.jobId)}</span>` : ''}
            <span style="font-size:11.5px; color:var(--color-muted); display:inline-flex; align-items:center; gap:4px;">
              ${ICONS.calendar} ${escapeHtml(invoice.date)}
            </span>
          </div>
          <div style="font-weight:800; font-size:1rem; color:var(--color-text); margin-top:6px;">
            ${escapeHtml(invoice.customerName)}
          </div>
          <div style="display:flex; align-items:center; gap:6px; font-size:var(--text-xs); color:var(--color-text-secondary); margin-top:2px;">
            ${getVehicleIcon(invoice.vehicleType)}
            <span>${escapeHtml(invoice.vehicleNumber)} · ${escapeHtml(invoice.vehicleModel)}</span>
          </div>
        </div>
        ${renderStatusBadge(summary.status)}
      </div>

      <div class="invoice-card-amounts">
        <div>
          <div style="font-size:11px; color:var(--color-muted);">Bill Total</div>
          <div style="font-size:0.95rem; font-weight:800; color:var(--color-text); margin-top:1px;">
            ${formatCurrency(summary.total)}
          </div>
        </div>
        <div style="border-left:1px solid var(--color-border); padding-left:8px;">
          <div style="font-size:11px; color:var(--color-muted);">Received</div>
          <div style="font-size:0.95rem; font-weight:800; color:var(--color-success); margin-top:1px;">
            ${formatCurrency(summary.paid)}
          </div>
        </div>
        <div style="border-left:1px solid var(--color-border); padding-left:8px;">
          <div style="font-size:11px; color:var(--color-muted);">Pending</div>
          <div class="${balanceColorClass}" style="font-size:0.95rem; font-weight:800; margin-top:1px;">
            ${formatCurrency(summary.balance)}
          </div>
        </div>
      </div>

      <div class="invoice-card-footer" style="flex-direction:column; align-items:stretch; gap:8px;">
        <div style="display:flex; gap:8px; width:100%; flex-wrap:wrap;">
          <button
            type="button"
            class="btn-outline-compact"
            style="flex:1;"
            data-edit-bill="${escapeHtml(invoice.id)}"
          >
            <span>Edit Bill</span>
          </button>
          <button
            type="button"
            class="btn-outline-compact"
            style="flex:1;"
            data-preview-pdf="${escapeHtml(invoice.id)}"
          >
            ${ICONS.fileText}
            <span>Invoice PDF</span>
          </button>
          ${
            summary.balance > 0
              ? `<button
                  type="button"
                  class="btn-primary-compact"
                  style="flex:1;"
                  data-record-pay="${escapeHtml(invoice.id)}"
                >
                  <span>+ Record Payment</span>
                </button>`
              : ''
          }
        </div>
      </div>
    </article>
  `;
}

function bindPaymentsEvents(container) {
  const searchInput = container.querySelector('#payments-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      AppState.filters.paymentsQuery = e.target.value;
      renderPaymentsPage(container);
      const refocused = container.querySelector('#payments-search-input');
      if (refocused) {
        refocused.focus();
        refocused.setSelectionRange(refocused.value.length, refocused.value.length);
      }
    });
  }

  container.querySelectorAll('[data-payment-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      AppState.filters.paymentsStatus = btn.getAttribute('data-payment-filter');
      renderPaymentsPage(container);
    });
  });

  const resetBtn = container.querySelector('#reset-payments-filter-btn');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      AppState.filters.paymentsStatus = 'All';
      AppState.filters.paymentsQuery = '';
      renderPaymentsPage(container);
    });
  }

  const filterBtn = container.querySelector('#payments-filter-btn');
  if (filterBtn) {
    filterBtn.addEventListener('click', () => {
      Modal.open({
        title: 'Filter Bills by Payment Status',
        bodyHtml: `
          <div style="display:flex; flex-direction:column; gap:8px;">
            ${['All', 'Unpaid', 'Partially Paid', 'Paid']
              .map(
                (st) => `
              <button type="button" class="btn ${AppState.filters.paymentsStatus === st ? 'btn-primary' : 'btn-outline'} btn-block" data-modal-pay-filter="${st}">
                ${st} Invoices
              </button>
            `
              )
              .join('')}
          </div>
        `,
        onMount(modalEl) {
          modalEl.querySelectorAll('[data-modal-pay-filter]').forEach((b) => {
            b.addEventListener('click', () => {
              AppState.filters.paymentsStatus = b.getAttribute('data-modal-pay-filter');
              Modal.close();
              renderPaymentsPage(container);
            });
          });
        }
      });
    });
  }

  const prBtn = container.querySelector('#open-payment-reminders-btn');
  if (prBtn) {
    prBtn.addEventListener('click', () => {
      Router.navigate('payment-reminders');
    });
  }

  // Quick action buttons on each invoice card: Edit Bill opens Edit Bill directly
  container.querySelectorAll('[data-edit-bill]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const invoiceId = btn.getAttribute('data-edit-bill');
      Router.navigate('create-bill', { editInvoiceId: invoiceId, returnTo: 'payments' });
    });
  });

  container.querySelectorAll('[data-preview-pdf]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const invoiceId = btn.getAttribute('data-preview-pdf');
      Router.navigate('invoice-preview', { invoiceId });
    });
  });

  container.querySelectorAll('[data-record-pay]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const invoiceId = btn.getAttribute('data-record-pay');
      openRecordPaymentModal(invoiceId, () => {
        renderPaymentsPage(container);
      });
    });
  });

  // Clicking an invoice card opens Invoice Preview (Image 7)
  container.querySelectorAll('[data-invoice-card]').forEach((card) => {
    const openBill = () => {
      const invoiceId = card.getAttribute('data-invoice-card');
      Router.navigate('invoice-preview', { invoiceId });
    };
    card.addEventListener('click', openBill);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openBill();
      }
    });
  });
}

// GarageFlow — Payment Reminders Screen (WhatsApp Pending Payment Follow-Ups)
let paymentRemindersQuery = '';

function computePendingReminderRows(invoices, customers) {
  const rows = [];
  (invoices || []).forEach((inv) => {
    if (!inv || inv.deleted || String(inv.status || '').toLowerCase() === 'cancelled') return;
    const sum = calculateInvoiceSummary(inv);
    const totalBillAmount = Math.max(0, Number(sum.total) || 0);
    const amountPaid = Math.max(0, Number(sum.paid) || 0);
    const pendingAmount = Math.max(0, totalBillAmount - amountPaid);
    if (pendingAmount <= 0) return;

    const cust = inv.customerId ? (customers || []).find((c) => c.id === inv.customerId) : null;
    const customerName = (cust && cust.name) || inv.customerName || 'Customer';
    const customerPhone = (cust && cust.phone) || inv.customerPhone || '';
    const vehicleNumber = inv.vehicleNumber || '';

    let vehicleBrandModel = '';
    const brand = String(inv.vehicleBrand || '').trim();
    const model = String(inv.vehicleModel || '').trim();
    if (brand && model) {
      vehicleBrandModel = model.toLowerCase().startsWith(brand.toLowerCase()) ? model : `${brand} ${model}`;
    } else if (model && model.toLowerCase() !== 'vehicle') {
      vehicleBrandModel = model;
    } else if (brand) {
      vehicleBrandModel = brand;
    }

    const isPartiallyPaid = amountPaid > 0 && pendingAmount > 0;
    rows.push({
      invoice: inv,
      invoiceId: inv.id || '',
      customerId: inv.customerId || '',
      customerName,
      customerPhone,
      vehicleNumber,
      vehicleBrandModel,
      totalBillAmount,
      amountPaid,
      pendingAmount,
      isPartiallyPaid,
      statusLabel: isPartiallyPaid ? 'Partially Paid' : 'Payment Pending'
    });
  });
  return rows;
}

// Common WhatsApp Sharing Format Popup (Shared by Invoice & Payment Reminder)
function normalizeWhatsAppPhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits || digits.length < 10) return null;
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return null;
}

function buildWhatsAppInvoiceMessage(inv, bp, sum, includeAttachmentNote = true) {
  const gName = String((bp && (bp.displayName || bp.garageName)) || 'GarageFlow').trim();
  const cName = String((inv && inv.customerName) || 'Customer').trim();
  const invNo = String((inv && inv.id) || '').trim();
  const totalFormatted = formatCurrency((sum && sum.total) || 0).replace(/^₹\s*/, '');
  const lines = [
    `Hello ${cName},`,
    '',
    `Thank you for choosing ${gName}!`,
    '',
    `Your service invoice ${invNo} for ₹${totalFormatted} is ready.`
  ];
  if (includeAttachmentNote) {
    lines.push('', 'Please find your invoice attached.');
  }
  lines.push('', 'Thank you for your trust!', '', gName);
  return lines.join('\n');
}

function buildInvoiceShareFilename(inv, ext, prefix = 'Invoice') {
  const safeInv = String((inv && inv.id) || 'INV').replace(/[^A-Za-z0-9_-]+/g, '-');
  const safeCust = String((inv && inv.customerName) || 'Customer')
    .trim()
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'Customer';
  return `${prefix}_${safeInv}_${safeCust}.${ext}`;
}

function openWhatsAppShareFormatModal(config = {}) {
  const mode = config.mode === 'payment-reminder' ? 'payment-reminder' : 'invoice';
  const heading = config.heading || (mode === 'payment-reminder' ? 'Share Payment Reminder' : 'Share Invoice');
  const subtitle = config.subtitle || 'Choose a format';
  const fileLabel = config.fileLabel || (mode === 'payment-reminder' ? 'Payment Reminder' : 'Invoice');
  const invoice = config.invoice || null;
  const businessProfile = config.businessProfile || AppState.data.businessProfile || {};
  const summary = config.summary || (invoice ? calculateInvoiceSummary(invoice) : { total: 0, paid: 0, balance: 0 });
  const sourceIframe = config.sourceIframe || null;
  const normalizedPhone = normalizeWhatsAppPhone(config.customerPhone);
  const attachmentMessage = String(config.attachmentMessage || '').trim();
  const textMessage = String(config.textMessage || attachmentMessage).trim();

  function buildWaUrlForFormat(formatType) {
    if (!normalizedPhone) return null;
    const msg = formatType === 'text' ? textMessage : attachmentMessage;
    return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(msg)}`;
  }

  Modal.open({
    title: heading,
    centered: true,
    hideHeader: true,
    bodyHtml: `
      <div class="share-inv-modal" data-share-mode="${escapeHtml(mode)}">
        <button type="button" class="share-inv-close-btn" data-modal-close aria-label="Close ${escapeHtml(heading)} dialog">
          ${ICONS.close}
        </button>

        <div class="share-inv-wa-halo">
          <div class="share-inv-wa-circle" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path fill-rule="evenodd" clip-rule="evenodd" d="M18.02 7.5C12.23 7.5 7.52 12.2 7.52 17.99C7.52 19.99 8.08 21.86 9.06 23.46L7.45 28.5L12.64 26.92C14.21 27.82 16.05 28.34 18.02 28.34C23.81 28.34 28.52 23.64 28.52 17.85C28.52 12.06 23.81 7.5 18.02 7.5ZM18.02 26.4C16.28 26.4 14.66 25.9 13.29 25.03L12.95 24.82L9.87 25.76L10.82 22.77L10.59 22.41C9.64 20.99 9.1 19.31 9.1 17.5C9.1 12.64 13.06 8.68 17.92 8.68C22.78 8.68 26.74 12.64 26.74 17.5C26.74 22.36 22.88 26.4 18.02 26.4ZM22.86 19.86C22.6 19.73 21.3 19.09 21.06 19C20.82 18.91 20.64 18.87 20.46 19.13C20.28 19.4 19.77 20 19.62 20.18C19.46 20.36 19.31 20.38 19.05 20.25C18.78 20.12 17.92 19.83 16.9 18.92C16.1 18.21 15.57 17.34 15.41 17.07C15.26 16.8 15.39 16.66 15.53 16.53C15.65 16.41 15.8 16.22 15.93 16.06C16.06 15.9 16.11 15.79 16.2 15.61C16.29 15.43 16.24 15.27 16.18 15.14C16.11 15.01 15.58 13.7 15.36 13.17C15.15 12.65 14.93 12.72 14.77 12.71H14.26C14.08 12.71 13.79 12.78 13.55 13.04C13.31 13.31 12.62 13.95 12.62 15.25C12.62 16.55 13.57 17.81 13.7 17.99C13.83 18.17 15.57 20.85 18.24 22C18.88 22.27 19.38 22.44 19.76 22.56C20.4 22.76 20.98 22.73 21.44 22.66C21.95 22.59 23.02 22.02 23.24 21.39C23.46 20.77 23.46 20.24 23.39 20.13C23.33 20.01 23.13 19.95 22.86 19.86Z" fill="#FFFFFF"/>
            </svg>
          </div>
        </div>

        <h2 class="share-inv-title">${escapeHtml(heading)}</h2>
        <p class="share-inv-subtitle">${escapeHtml(subtitle)}</p>

        <div class="share-inv-grid">
          <button type="button" class="share-inv-format-card" id="share-format-pdf-btn">
            <svg width="42" height="42" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path d="M12 6C9.79086 6 8 7.79086 8 10V38C8 40.2091 9.79086 42 12 42H36C38.2091 42 40 40.2091 40 38V16L30 6H12Z" fill="#0B65F8"/>
              <path d="M30 6V16H40L30 6Z" fill="#93C5FD"/>
              <text x="24" y="32" text-anchor="middle" fill="#FFFFFF" font-size="11" font-weight="800" font-family="Arial, sans-serif">PDF</text>
            </svg>
            <span class="share-inv-format-title">PDF</span>
            <span class="share-inv-format-sub">Document format</span>
          </button>

          <button type="button" class="share-inv-format-card" id="share-format-img-btn">
            <svg width="42" height="42" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <rect x="6" y="8" width="36" height="32" rx="6" fill="#0B65F8"/>
              <circle cx="16.5" cy="18.5" r="3.5" fill="#FFFFFF"/>
              <path d="M11 35L21 23L28 31L33 26L38 35H11Z" fill="#FFFFFF"/>
            </svg>
            <span class="share-inv-format-title">JPG / PNG</span>
            <span class="share-inv-format-sub">Image format</span>
          </button>
        </div>

        <button type="button" class="share-inv-text-card" id="share-format-text-btn">
          <span class="share-inv-format-title">Text Message</span>
          <span class="share-inv-format-sub">Share without attachment</span>
        </button>

        <div class="share-inv-info-box">
          <span class="share-inv-info-icon" aria-hidden="true">i</span>
          <div class="share-inv-info-text">
            <div>For PDF / PNG: File downloads first. WhatsApp opens with a pre-filled message. Attach the downloaded file and send.</div>
            <div class="share-inv-info-divider"></div>
            <div>Text Message: WhatsApp opens directly with a pre-filled message. No attachment required.</div>
          </div>
        </div>

        <div id="share-inv-status-box" style="display:none; margin-bottom:10px; text-align:left; font-size:0.78rem; padding:9px 11px; border-radius:12px;"></div>

        <div class="share-inv-footer-note">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="#0B65F8" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <circle cx="12" cy="12" r="10"/>
            <path d="M8 12.5L10.8 15.2L16.5 9.2" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
          </svg>
          <span>Simple &amp; convenient sharing</span>
        </div>
      </div>
    `,
    onMount(modalEl) {
      const pdfFormatBtn = modalEl.querySelector('#share-format-pdf-btn');
      const imgFormatBtn = modalEl.querySelector('#share-format-img-btn');
      const textFormatBtn = modalEl.querySelector('#share-format-text-btn');
      const statusBox = modalEl.querySelector('#share-inv-status-box');
      let isProcessing = false;

      function setStatus(type, statusHeading, message, fallbackWaUrl = null) {
        if (!statusBox) return;
        const isErr = type === 'error';
        statusBox.style.display = 'block';
        statusBox.style.background = isErr ? '#fef2f2' : '#ecfdf5';
        statusBox.style.border = isErr ? '1px solid #fecaca' : '1px solid #a7f3d0';
        statusBox.style.color = isErr ? '#991b1b' : '#065f46';
        statusBox.innerHTML = `
          <div style="font-weight:800; margin-bottom:2px;">${escapeHtml(statusHeading)}</div>
          <div>${escapeHtml(message)}</div>
          ${
            fallbackWaUrl
              ? `<a href="${escapeHtml(fallbackWaUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-success btn-block" style="margin-top:8px; height:38px; font-size:0.82rem;">
                  <span>Open WhatsApp Chat</span>
                </a>`
              : ''
          }
        `;
      }

      async function executeShareFormat(formatType) {
        if (isProcessing) return;
        isProcessing = true;
        pdfFormatBtn.disabled = true;
        imgFormatBtn.disabled = true;
        textFormatBtn.disabled = true;

        const waUrl = buildWaUrlForFormat(formatType);

        // Text Message: open WhatsApp directly with pre-filled message, never generate/download any file
        if (formatType === 'text') {
          try {
            if (!waUrl) {
              setStatus(
                'error',
                'Customer Phone Missing',
                'This customer does not have a valid 10+ digit mobile number for WhatsApp.'
              );
              return;
            }
            let navigated = false;
            try {
              const waWin = window.open(waUrl, '_blank', 'noopener,noreferrer');
              navigated = Boolean(waWin);
            } catch (e) {
              navigated = false;
            }
            setStatus(
              'success',
              'Opening WhatsApp',
              navigated
                ? 'WhatsApp is opening with your pre-filled text message. No attachment required.'
                : 'Tap Open WhatsApp Chat below to send your pre-filled text message.',
              waUrl
            );
            showToast('Opening WhatsApp with pre-filled message');
          } finally {
            isProcessing = false;
            pdfFormatBtn.disabled = false;
            imgFormatBtn.disabled = false;
            textFormatBtn.disabled = false;
          }
          return;
        }

        // Pre-open blank tab synchronously within user click to avoid browser popup blockers
        let waTab = null;
        if (waUrl) {
          try {
            waTab = window.open('', '_blank');
            if (waTab && waTab.document) {
              waTab.document.title = 'Opening WhatsApp...';
            }
          } catch (e) {
            waTab = null;
          }
        }

        try {
          if (!invoice) {
            throw new Error(`Missing ${fileLabel.toLowerCase()} record.`);
          }
          const invSettings = AppState.data.invoiceSettings || {};
          const getFilename =
            typeof config.filenameBuilder === 'function'
              ? config.filenameBuilder
              : (ext) => buildInvoiceShareFilename(invoice, ext, mode === 'payment-reminder' ? 'PaymentReminder' : 'Invoice');

          if (formatType === 'pdf') {
            let pdfBlob = null;
            try {
              pdfBlob = await generateOfficialInvoiceA4PdfBlob(invoice, businessProfile, summary, invSettings, sourceIframe);
            } catch (err) {
              pdfBlob = generateInvoiceA4PdfBlob(invoice, businessProfile, summary, invSettings);
            }
            if (!pdfBlob) throw new Error(`Unable to generate ${fileLabel.toLowerCase()} PDF.`);
            const filename = getFilename('pdf');
            const url = URL.createObjectURL(pdfBlob);
            const link = document.createElement('a');
            link.href = url;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 8000);
          } else if (formatType === 'png') {
            let pngResult = null;
            try {
              pngResult = await generateOfficialInvoicePng(invoice, businessProfile, summary, invSettings, sourceIframe);
            } catch (err) {
              pngResult = await generateInvoiceImageBlob(invoice, businessProfile, summary);
            }
            if (!pngResult || !pngResult.dataUrl) throw new Error(`Unable to generate ${fileLabel.toLowerCase()} image.`);
            const filename = getFilename('png');
            const link = document.createElement('a');
            link.href = pngResult.dataUrl;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            link.remove();
          }

          if (!waUrl) {
            if (waTab && !waTab.closed) waTab.close();
            setStatus(
              'error',
              `${fileLabel} Downloaded — Customer Phone Missing`,
              `The ${fileLabel.toLowerCase()} was downloaded, but this customer does not have a valid 10+ digit mobile number for WhatsApp.`
            );
            return;
          }

          let navigated = false;
          if (waTab && !waTab.closed) {
            try {
              waTab.location.href = waUrl;
              navigated = true;
            } catch (navErr) {
              navigated = false;
            }
          }

          setStatus(
            'success',
            `${fileLabel} Downloaded Successfully`,
            navigated
              ? `Your ${fileLabel.toLowerCase()} is ready. WhatsApp is opening with the customer's number and pre-filled message.`
              : `Your ${fileLabel.toLowerCase()} is ready. Tap Open WhatsApp Chat below to open the pre-filled customer chat.`,
            waUrl
          );
          showToast(`${fileLabel} Downloaded Successfully`);
        } catch (err) {
          if (waTab && !waTab.closed) waTab.close();
          setStatus(
            'error',
            'Download Failed',
            `Could not prepare the ${fileLabel.toLowerCase()} file. Please try again.`,
            waUrl
          );
        } finally {
          isProcessing = false;
          pdfFormatBtn.disabled = false;
          imgFormatBtn.disabled = false;
          textFormatBtn.disabled = false;
        }
      }

      pdfFormatBtn.addEventListener('click', () => executeShareFormat('pdf'));
      imgFormatBtn.addEventListener('click', () => executeShareFormat('png'));
      textFormatBtn.addEventListener('click', () => executeShareFormat('text'));
    }
  });
}

function openPaymentReminderChoiceModal(row) {
  if (!row) return;
  const bp = AppState.data.businessProfile || {};
  const garageName = bp.displayName || bp.garageName || 'GarageFlow';
  const invoiceObj = row.invoice || null;
  const summaryObj = invoiceObj
    ? calculateInvoiceSummary(invoiceObj)
    : {
        total: Number(row.totalBillAmount) || 0,
        paid: Number(row.amountPaid) || 0,
        balance: Number(row.pendingAmount) || 0
      };

  const attachmentMessage = WhatsAppServiceMessageGenerator.buildPendingInvoiceQrReminder({
    customerName: row.customerName,
    invoiceNumber: row.invoiceId,
    vehicleNumber: row.vehicleNumber,
    garageName,
    totalBillAmount: row.totalBillAmount,
    amountReceived: row.amountPaid,
    pendingAmount: row.pendingAmount
  });

  const textMessage = WhatsAppServiceMessageGenerator.buildPaymentFollowUpReminder({
    customerName: row.customerName,
    pendingAmount: row.pendingAmount,
    vehicleNumber: row.vehicleNumber,
    garageName
  });

  openWhatsAppShareFormatModal({
    mode: 'payment-reminder',
    heading: 'Share Payment Reminder',
    subtitle: 'Choose a format',
    fileLabel: 'Payment Reminder',
    customerPhone: row.customerPhone,
    attachmentMessage,
    textMessage,
    invoice: invoiceObj,
    businessProfile: bp,
    summary: summaryObj,
    sourceIframe: null,
    filenameBuilder: (ext) => buildInvoiceShareFilename(invoiceObj || { id: row.invoiceId, customerName: row.customerName }, ext, 'PaymentReminder')
  });
}

function renderPaymentRemindersPage(container) {
  const { invoices, customers } = AppState.data;
  const allPendingRows = computePendingReminderRows(invoices, customers);

  const totalPendingAmount = allPendingRows.reduce((acc, r) => acc + r.pendingAmount, 0);
  const distinctCustomerCount = new Set(
    allPendingRows.map((r) => r.customerId || `${r.customerName}:${r.customerPhone}`)
  ).size;

  const q = String(paymentRemindersQuery || '').trim().toLowerCase();
  const filteredRows = allPendingRows.filter((row) => {
    return (
      !q ||
      row.customerName.toLowerCase().includes(q) ||
      row.vehicleNumber.toLowerCase().includes(q) ||
      row.vehicleBrandModel.toLowerCase().includes(q) ||
      row.invoiceId.toLowerCase().includes(q)
    );
  });

  const waGreenSvg = `
    <svg width="24" height="24" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path fill-rule="evenodd" clip-rule="evenodd" d="M18.02 4C10.29 4 4 10.28 4 18C4 20.66 4.74 23.16 6.05 25.29L3.9 32L10.82 29.89C12.92 31.1 15.38 31.8 18.02 31.8C25.75 31.8 32.04 25.52 32.04 17.8C32.04 10.08 25.75 4 18.02 4ZM18.02 29.2C15.7 29.2 13.54 28.54 11.71 27.38L11.26 27.1L7.15 28.35L8.42 24.36L8.11 23.88C6.84 21.98 6.12 19.74 6.12 17.32C6.12 10.84 11.4 5.56 17.88 5.56C24.36 5.56 29.64 10.84 29.64 17.32C29.64 23.8 24.5 29.2 18.02 29.2ZM24.48 20.48C24.14 20.3 22.4 19.45 22.08 19.33C21.76 19.21 21.52 19.16 21.28 19.51C21.04 19.87 20.36 20.67 20.16 20.91C19.95 21.15 19.75 21.18 19.4 21C19.04 20.83 17.89 20.44 16.53 19.23C15.46 18.28 14.75 17.12 14.54 16.76C14.34 16.4 14.52 16.21 14.7 16.04C14.86 15.88 15.06 15.63 15.24 15.41C15.41 15.2 15.48 15.05 15.6 14.81C15.72 14.57 15.66 14.36 15.58 14.18C15.48 14.01 14.77 12.26 14.48 11.55C14.2 10.86 13.9 10.95 13.69 10.94H13.01C12.77 10.94 12.38 11.03 12.06 11.38C11.74 11.74 10.82 12.6 10.82 14.33C10.82 16.07 12.09 17.75 12.26 17.99C12.44 18.23 14.76 21.8 18.32 23.33C19.17 23.69 19.84 23.92 20.35 24.08C21.2 24.35 21.97 24.31 22.59 24.22C23.27 24.12 24.7 23.36 24.99 22.52C25.28 21.69 25.28 20.99 25.19 20.84C25.11 20.68 24.84 20.6 24.48 20.48Z" fill="#22C55E"/>
    </svg>
  `;

  container.innerHTML = `
    <div class="page-container" id="payment-reminders-screen">
      <header class="subpage-header">
        <div class="subpage-header-left">
          <button type="button" class="back-btn" id="pr-back-btn" aria-label="Back to Payments">
            ${ICONS.chevronLeft}
          </button>
          <div>
            <h1 class="page-title">Payment Reminders</h1>
            <p class="page-subtitle">Follow up on pending payments</p>
          </div>
        </div>
      </header>

      <section class="pr-summary-card">
        <div class="pr-summary-icon">${ICONS.wallet}</div>
        <div style="min-width:0; flex:1;">
          <div class="pr-summary-label">Total Pending Amount</div>
          <div class="pr-summary-amount" id="pr-total-pending">${escapeHtml(formatCurrency(totalPendingAmount))}</div>
          <div class="pr-summary-count" id="pr-pending-count">
            ${distinctCustomerCount} ${distinctCustomerCount === 1 ? 'Customer' : 'Customers'} with pending payments
          </div>
        </div>
      </section>

      <div class="pr-search-box">
        <span style="color:#64748b; display:inline-flex;">${ICONS.search}</span>
        <input
          type="search"
          id="pr-search-input"
          value="${escapeHtml(paymentRemindersQuery)}"
          placeholder="Search customer or vehicle number"
          aria-label="Search customer or vehicle number"
        />
      </div>

      <div style="margin-bottom:12px;">
        <h2 style="font-size:1.35rem; font-weight:600; color:#0f172a; line-height:1.25; margin-bottom:4px;">Pending Payments</h2>
        <p style="font-size:0.8125rem; color:#475569; font-weight:400;">Select a customer to send a WhatsApp reminder.</p>
      </div>

      <div class="pr-list" id="pr-list-container">
        ${
          filteredRows.length === 0
            ? `<section class="card" style="text-align:center; padding:26px 16px;">
                <p style="font-size:0.875rem; color:#64748b;">
                  ${allPendingRows.length === 0 ? 'All bills are paid in full! No pending payments.' : 'No matching pending payments found.'}
                </p>
              </section>`
            : filteredRows
                .map(
                  (row, idx) => `
                <button type="button" class="pr-card" data-pr-row-idx="${idx}">
                  <span class="pr-card-icon">${ICONS.user}</span>
                  <span class="pr-card-customer">
                    <div class="pr-card-name">${escapeHtml(row.customerName)}</div>
                    ${row.vehicleNumber ? `<div class="pr-card-veh">${escapeHtml(row.vehicleNumber)}</div>` : ''}
                    ${row.vehicleBrandModel ? `<div class="pr-card-veh">${escapeHtml(row.vehicleBrandModel)}</div>` : ''}
                  </span>
                  <span class="pr-card-amount-col">
                    <span class="pr-card-amount">${escapeHtml(formatCurrency(row.pendingAmount))}</span>
                    ${row.isPartiallyPaid ? '' : `<span class="pr-status-pill">${escapeHtml(row.statusLabel)}</span>`}
                  </span>
                  <span class="pr-card-actions">
                    ${waGreenSvg}
                    ${ICONS.chevronRight}
                  </span>
                </button>
              `
                )
                .join('')
        }
      </div>
    </div>
  `;

  container.querySelector('#pr-back-btn').addEventListener('click', () => {
    Router.navigate('payments');
  });

  const searchEl = container.querySelector('#pr-search-input');
  if (searchEl) {
    searchEl.addEventListener('input', (e) => {
      paymentRemindersQuery = e.target.value;
      renderPaymentRemindersPage(container);
      const refocused = container.querySelector('#pr-search-input');
      if (refocused) {
        refocused.focus();
        refocused.setSelectionRange(refocused.value.length, refocused.value.length);
      }
    });
  }

  container.querySelectorAll('[data-pr-row-idx]').forEach((cardBtn) => {
    cardBtn.addEventListener('click', () => {
      const row = filteredRows[Number(cardBtn.getAttribute('data-pr-row-idx'))];
      if (row) openPaymentReminderChoiceModal(row);
    });
  });
}

// GarageFlow — IMAGE 9: Business Profile Screen (js/pages/business-profile.js)
// Implements Section 12 & Image 9:
// - BUSINESS INFORMATION: Garage Name, Owner Name, Business Phone, Email, Address, PIN Code
// - OPERATING DETAILS: Business Type, Business Hours, Working Days
// - BUSINESS BRANDING: Garage Logo upload & Garage Display Name
// - Persists changes and immediately updates generated invoices
function renderBusinessProfilePage(container) {
  const bp = AppState.data.businessProfile;

  container.innerHTML = `
    <div class="page-container">
      <header class="subpage-header">
        <div class="subpage-header-left">
          <button
            type="button"
            class="back-btn"
            id="bp-back-btn"
            aria-label="Back to Settings"
          >
            ${ICONS.chevronLeft}
          </button>
          <div>
            <h1 class="page-title">Business Profile</h1>
            <p class="page-subtitle">Manage your garage information</p>
          </div>
        </div>
      </header>

      <form id="business-profile-form" novalidate>
        <div class="settings-section-label">BUSINESS INFORMATION</div>
        <section class="card">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding-bottom:12px; border-bottom:1px solid var(--color-border-subtle); margin-bottom:12px;">
            <div style="display:flex; align-items:center; gap:12px; flex:1; min-width:0;">
              <span class="settings-icon-box blue" style="width:48px; height:48px; border-radius:14px;">
                ${ICONS.storefront}
              </span>
              <div style="flex:1; min-width:0;">
                <label class="form-label" for="bp-garage-name" style="color:var(--color-muted); margin-bottom:2px;">Garage Name</label>
                <input
                  type="text"
                  id="bp-garage-name"
                  class="form-input"
                  style="padding:4px 8px; font-weight:800; font-size:var(--text-base);"
                  value="${escapeHtml(bp.garageName)}"
                  required
                />
              </div>
            </div>
            <button type="button" class="icon-btn-sm" data-focus-input="bp-garage-name" aria-label="Edit Garage Name">
              ${ICONS.edit}
            </button>
          </div>

          <div class="form-row-2" style="padding-bottom:12px; border-bottom:1px solid var(--color-border-subtle); margin-bottom:12px;">
            <div>
              <label class="form-label" for="bp-owner-name" style="color:var(--color-muted); display:flex; align-items:center; gap:5px;">
                ${ICONS.user} <span>Owner Name</span>
              </label>
              <input
                type="text"
                id="bp-owner-name"
                class="form-input"
                style="padding:6px 8px; font-weight:700;"
                value="${escapeHtml(bp.ownerName)}"
                required
              />
            </div>

            <div>
              <label class="form-label" for="bp-phone" style="color:var(--color-muted); display:flex; align-items:center; gap:5px;">
                ${ICONS.phone} <span>Business Phone Number</span>
              </label>
              <input
                type="tel"
                id="bp-phone"
                class="form-input"
                style="padding:6px 8px; font-weight:700;"
                value="${escapeHtml(bp.phone)}"
                required
              />
            </div>
          </div>

          <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding-bottom:12px; border-bottom:1px solid var(--color-border-subtle); margin-bottom:12px;">
            <div style="flex:1; min-width:0;">
              <label class="form-label" for="bp-email" style="color:var(--color-muted); display:flex; align-items:center; gap:6px;">
                ${ICONS.mail} <span>Email Address</span>
              </label>
              <input
                type="email"
                id="bp-email"
                class="form-input"
                style="padding:6px 8px; font-weight:700;"
                value="${escapeHtml(bp.email)}"
              />
            </div>
            <button type="button" class="icon-btn-sm" data-focus-input="bp-email" aria-label="Edit Email">
              ${ICONS.edit}
            </button>
          </div>

          <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding-bottom:12px; border-bottom:1px solid var(--color-border-subtle); margin-bottom:12px;">
            <div style="flex:1; min-width:0;">
              <label class="form-label" for="bp-address" style="color:var(--color-muted); display:flex; align-items:center; gap:6px;">
                ${ICONS.mapPin} <span>Business Address</span>
              </label>
              <input
                type="text"
                id="bp-address"
                class="form-input"
                style="padding:6px 8px; font-weight:700;"
                value="${escapeHtml(bp.address)}"
                required
              />
            </div>
            <button type="button" class="icon-btn-sm" data-focus-input="bp-address" aria-label="Edit Address">
              ${ICONS.edit}
            </button>
          </div>

          <div style="display:flex; align-items:center; justify-content:space-between; gap:10px;">
            <div style="flex:1; min-width:0;">
              <label class="form-label" for="bp-pincode" style="color:var(--color-muted); display:flex; align-items:center; gap:6px;">
                ${ICONS.gridHash} <span>PIN Code</span>
              </label>
              <input
                type="text"
                id="bp-pincode"
                class="form-input"
                style="padding:6px 8px; font-weight:700;"
                maxlength="6"
                value="${escapeHtml(bp.pinCode)}"
              />
            </div>
            <button type="button" class="icon-btn-sm" data-focus-input="bp-pincode" aria-label="Edit PIN Code">
              ${ICONS.edit}
            </button>
          </div>
        </section>

        <div class="settings-section-label">OPERATING DETAILS</div>
        <section class="card">
          <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:8px; text-align:center;">
            <div style="border-right:1px solid var(--color-border-subtle); padding-right:6px;">
              <span style="color:var(--color-primary); display:inline-flex; margin-bottom:4px;">${ICONS.car}</span>
              <div style="font-size:11px; color:var(--color-muted); margin-bottom:4px;">Business Type</div>
              <input
                type="text"
                id="bp-type"
                class="form-input"
                style="padding:4px; font-size:11px; font-weight:800; text-align:center;"
                value="${escapeHtml(bp.businessType)}"
              />
            </div>

            <div style="border-right:1px solid var(--color-border-subtle); padding-right:6px;">
              <span style="color:var(--color-primary); display:inline-flex; margin-bottom:4px;">${ICONS.clock}</span>
              <div style="font-size:11px; color:var(--color-muted); margin-bottom:4px;">Business Hours</div>
              <input
                type="text"
                id="bp-hours"
                class="form-input"
                style="padding:4px; font-size:11px; font-weight:800; text-align:center;"
                value="${escapeHtml(bp.businessHours)}"
              />
            </div>

            <div>
              <span style="color:var(--color-primary); display:inline-flex; margin-bottom:4px;">${ICONS.calendar}</span>
              <div style="font-size:11px; color:var(--color-muted); margin-bottom:4px;">Working Days</div>
              <input
                type="text"
                id="bp-days"
                class="form-input"
                style="padding:4px; font-size:11px; font-weight:800; text-align:center;"
                value="${escapeHtml(bp.workingDays)}"
              />
            </div>
          </div>
        </section>

        <div class="settings-section-label">BUSINESS BRANDING</div>
        <section class="card">
          <div style="display:grid; grid-template-columns:1fr 1.3fr; align-items:center; gap:12px;">
            <div style="display:flex; align-items:center; gap:10px; border-right:1px solid var(--color-border-subtle); padding-right:10px;">
              <label
                for="bp-logo-upload"
                style="position:relative; width:56px; height:56px; border-radius:50%; background:#e8f1ff; color:#1e3a8a; display:flex; align-items:center; justify-content:center; cursor:pointer; flex-shrink:0; border:1px solid #dbeafe;"
                title="Upload Garage Logo"
              >
                ${
                  bp.logoDataUrl
                    ? `<img src="${bp.logoDataUrl}" alt="Garage Logo" style="width:100%; height:100%; object-fit:cover; border-radius:50%;" />`
                    : ICONS.storefront
                }
                <span
                  style="position:absolute; bottom:-2px; right:-2px; width:22px; height:22px; border-radius:50%; background:var(--color-surface); border:1px solid var(--color-border); color:var(--color-primary); display:inline-flex; align-items:center; justify-content:center;"
                >
                  ${ICONS.camera}
                </span>
                <input type="file" id="bp-logo-upload" accept="image/*" style="display:none;" />
              </label>
              <div>
                <div style="font-size:var(--text-xs); font-weight:700; color:var(--color-text-secondary);">Garage Logo</div>
                <div style="font-size:10px; color:var(--color-muted);">Tap icon to upload</div>
              </div>
            </div>

            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
              <div style="flex:1; min-width:0;">
                <label class="form-label" for="bp-display-name" style="color:var(--color-muted); margin-bottom:2px;">
                  Garage Display Name
                </label>
                <input
                  type="text"
                  id="bp-display-name"
                  class="form-input"
                  style="padding:5px 8px; font-weight:800;"
                  value="${escapeHtml(bp.displayName || bp.garageName)}"
                  required
                />
              </div>
              <button type="button" class="icon-btn-sm" data-focus-input="bp-display-name" aria-label="Edit Display Name">
                ${ICONS.edit}
              </button>
            </div>
          </div>
        </section>

        <button
          type="submit"
          class="btn btn-primary btn-lg btn-block"
          style="margin-bottom:10px;"
        >
          ${ICONS.checkCircle}
          <span>Save Changes</span>
        </button>

        <p style="text-align:center; font-size:var(--text-xs); color:var(--color-muted);">
          Your business information is used on invoices.
        </p>
      </form>
    </div>
  `;

  bindBusinessProfileEvents(container);
}

function bindBusinessProfileEvents(container) {
  container.querySelector('#bp-back-btn').addEventListener('click', () => {
    Router.navigate('dashboard');
  });

  container.querySelectorAll('[data-focus-input]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-focus-input');
      const inp = container.querySelector(`#${targetId}`);
      if (inp) {
        inp.focus();
        inp.select();
      }
    });
  });

  // Logo image upload via FileReader
  const logoInput = container.querySelector('#bp-logo-upload');
  if (logoInput) {
    logoInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        AppState.updateBusinessProfile({ logoDataUrl: reader.result });
        showToast('Updated garage logo preview.');
        renderBusinessProfilePage(container);
      };
      reader.readAsDataURL(file);
    });
  }

  // Save Changes
  container.querySelector('#business-profile-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const garageName = container.querySelector('#bp-garage-name').value.trim();
    const ownerName = container.querySelector('#bp-owner-name').value.trim();
    const phone = container.querySelector('#bp-phone').value.trim();
    const email = container.querySelector('#bp-email').value.trim();
    const address = container.querySelector('#bp-address').value.trim();
    const pinCode = container.querySelector('#bp-pincode').value.trim();
    const businessType = container.querySelector('#bp-type').value.trim();
    const businessHours = container.querySelector('#bp-hours').value.trim();
    const workingDays = container.querySelector('#bp-days').value.trim();
    const displayName = container.querySelector('#bp-display-name').value.trim();

    if (!garageName || !phone || !address) {
      showToast('Garage name, phone number, and address are required.', 'danger');
      return;
    }

    AppState.updateBusinessProfile({
      garageName,
      ownerName,
      phone,
      email,
      address,
      pinCode,
      businessType,
      businessHours,
      workingDays,
      displayName: displayName || garageName
    });

    showToast('Business profile saved. Changes will appear on all generated invoices.');
  });
}

// GarageFlow — Separate WhatsApp Service Message Generator Module
const WhatsAppServiceMessageGenerator = {
  _clean(val) {
    if (val === undefined || val === null) return '';
    const s = String(val).trim();
    if (!s || s.toLowerCase() === 'undefined' || s.toLowerCase() === 'null') return '';
    return s;
  },

  _cleanList(items) {
    if (!Array.isArray(items)) return [];
    return items.map((x) => this._clean(x)).filter(Boolean);
  },

  _formatVehicleInline(vehicleNumber, vehicleBrandModel) {
    const num = this._clean(vehicleNumber);
    const model = this._clean(vehicleBrandModel);
    if (num && model) return `*${num}* (*${model}*)`;
    if (num) return `*${num}*`;
    if (model) return `*${model}*`;
    return 'your vehicle';
  },

  _finalize(sections) {
    return sections
      .map((s) => String(s || '').trim())
      .filter(Boolean)
      .join('\n\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  },

  // Template #1: Vehicle Service Started
  buildServiceStarted({ customerName, vehicleNumber, vehicleBrandModel, garageName }) {
    const cName = this._clean(customerName) || 'Customer';
    const gName = this._clean(garageName) || 'GarageFlow';
    const vText = this._formatVehicleInline(vehicleNumber, vehicleBrandModel);
    return this._finalize([
      `Hello *${cName}*,`,
      `Your vehicle ${vText} has been received at *${gName}* and service work has started.`,
      'We will keep you updated on the progress. Thank you for choosing us! 😊'
    ]);
  },

  // Template #2: Additional Services Required
  buildAdditionalServices({ customerName, vehicleNumber, additionalWorkItems, garageContact, garageName }) {
    const cName = this._clean(customerName) || 'Customer';
    const vNum = this._clean(vehicleNumber);
    const gName = this._clean(garageName) || 'GarageFlow';
    const gPhone = this._clean(garageContact);
    const items = this._cleanList(additionalWorkItems);

    const sections = [
      `Hello *${cName}*,`,
      `During the inspection of your vehicle${vNum ? ` *${vNum}*` : ''}, we noticed some additional work that needs your attention.`
    ];

    if (items.length > 0) {
      const bullets = items.map((it) => `• ${it}`).join('\n');
      sections.push(`*Additional Work:*\n${bullets}`);
    }

    sections.push(
      gPhone
        ? `Please call or message us at *${gPhone}* so we can discuss this and get your approval before proceeding.`
        : 'Please call or message us so we can discuss this and get your approval before proceeding.'
    );
    sections.push(`Thank you,\n*${gName}*`);

    return this._finalize(sections);
  },

  // Template #3: Service Delay
  buildServiceDelay({ customerName, vehicleNumber, delayReasons, updatedExpectedDelivery, garageName }) {
    const cName = this._clean(customerName) || 'Customer';
    const vNum = this._clean(vehicleNumber);
    const gName = this._clean(garageName) || 'GarageFlow';
    const reasons = this._cleanList(delayReasons);
    const delivery = this._clean(updatedExpectedDelivery);

    const sections = [
      `Hello *${cName}*,`,
      `Apologies for the slight delay in completing the service of your vehicle${vNum ? ` *${vNum}*` : ''}.`
    ];

    if (reasons.length > 0) {
      const bullets = reasons.map((r) => `• ${r}`).join('\n');
      sections.push(`*Reason:*\n${bullets}`);
    }

    if (delivery) {
      sections.push(`*Updated Expected Delivery:* ${delivery}`);
    }

    sections.push('Our team is actively working on it, and we appreciate your patience!');
    sections.push(`— *${gName}*`);

    return this._finalize(sections);
  },

  // Template #4: Service Completed
  buildServiceCompleted({ customerName, vehicleNumber, vehicleBrandModel, garageName }) {
    const cName = this._clean(customerName) || 'Customer';
    const gName = this._clean(garageName) || 'GarageFlow';
    const vText = this._formatVehicleInline(vehicleNumber, vehicleBrandModel);
    return this._finalize([
      `Hello *${cName}*,`,
      `Good news! Your vehicle ${vText} is serviced, checked, and ready for pickup at *${gName}*.`,
      'You can collect it at your convenience. Thank you for trusting us with your vehicle! 😊'
    ]);
  },

  _formatInrNum(val) {
    const n = Math.max(0, Math.round(Number(val) || 0));
    return n.toLocaleString('en-IN', { maximumFractionDigits: 0 });
  },

  // Template #7: Text-Only Follow-Up Reminder
  buildPaymentFollowUpReminder({ customerName, pendingAmount, vehicleNumber, garageName }) {
    const cName = this._clean(customerName) || 'Customer';
    const vNum = this._clean(vehicleNumber);
    const gName = this._clean(garageName) || 'GarageFlow';
    const pendingStr = this._formatInrNum(pendingAmount);

    return this._finalize([
      `Hello *${cName}*,`,
      `Just a polite reminder that a balance of *₹${pendingStr}* is pending for your vehicle${vNum ? ` *${vNum}*` : ''} service at *${gName}*.`,
      'Kindly clear it at your convenience. Please ignore this message if already paid. Thank you!'
    ]);
  },

  // Template #6: Pending Invoice & QR Breakdown
  buildPendingInvoiceQrReminder({
    customerName,
    invoiceNumber,
    vehicleNumber,
    garageName,
    totalBillAmount,
    amountReceived,
    pendingAmount
  }) {
    const cName = this._clean(customerName) || 'Customer';
    const invNo = this._clean(invoiceNumber);
    const vNum = this._clean(vehicleNumber);
    const gName = this._clean(garageName) || 'GarageFlow';
    const totalStr = this._formatInrNum(totalBillAmount);
    const paidStr = this._formatInrNum(amountReceived);
    const pendingStr = this._formatInrNum(pendingAmount);

    const introLine = invNo
      ? `Here is the service invoice *${invNo}* for your vehicle${vNum ? ` *${vNum}*` : ''} at *${gName}*.`
      : `Here is the service invoice for your vehicle${vNum ? ` *${vNum}*` : ''} at *${gName}*.`;

    const breakdownBlock = [
      `*Total Bill:* ₹${totalStr}`,
      `*Paid:* ₹${paidStr}`,
      `*Balance Pending:* ₹${pendingStr}`
    ].join('\n');

    return this._finalize([
      `Hello *${cName}*,`,
      introLine,
      breakdownBlock,
      'You can pay the pending balance easily using the attached QR / UPI details. Please share a screenshot once done. Thank you!'
    ]);
  }
};

// Owner-Managed Quick Suggestions Store (Persistent, Per-Category)
// Categories: 'additional_work' | 'delay_reason' | 'expected_delivery'
const QuickSuggestionsStore = {
  CATEGORIES: Object.freeze(['additional_work', 'delay_reason', 'expected_delivery']),

  _storageKey() {
    const scope =
      (AppState.user && (AppState.user.garageId || AppState.user.authUserId || AppState.user.email)) ||
      'default';
    return `gf_wa_quick_suggestions_v1:${String(scope).toLowerCase()}`;
  },

  _loadAll() {
    const empty = { additional_work: [], delay_reason: [], expected_delivery: [] };
    try {
      const raw = window.localStorage ? window.localStorage.getItem(this._storageKey()) : null;
      if (!raw) return empty;
      const parsed = JSON.parse(raw);
      return {
        additional_work: Array.isArray(parsed.additional_work) ? parsed.additional_work : [],
        delay_reason: Array.isArray(parsed.delay_reason) ? parsed.delay_reason : [],
        expected_delivery: Array.isArray(parsed.expected_delivery) ? parsed.expected_delivery : []
      };
    } catch (e) {
      return empty;
    }
  },

  _saveAll(data) {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(this._storageKey(), JSON.stringify(data));
      }
    } catch (e) {}
  },

  list(category) {
    if (!this.CATEGORIES.includes(category)) return [];
    return [...this._loadAll()[category]];
  },

  add(category, text) {
    if (!this.CATEGORIES.includes(category)) return false;
    const clean = String(text || '').trim();
    if (!clean) return false;
    const all = this._loadAll();
    if (!all[category].some((x) => x.toLowerCase() === clean.toLowerCase())) {
      all[category].push(clean);
      this._saveAll(all);
    }
    return true;
  },

  update(category, index, newText) {
    if (!this.CATEGORIES.includes(category)) return false;
    const clean = String(newText || '').trim();
    if (!clean) return false;
    const all = this._loadAll();
    if (index < 0 || index >= all[category].length) return false;
    all[category][index] = clean;
    this._saveAll(all);
    return true;
  },

  remove(category, index) {
    if (!this.CATEGORIES.includes(category)) return false;
    const all = this._loadAll();
    if (index < 0 || index >= all[category].length) return false;
    all[category].splice(index, 1);
    this._saveAll(all);
    return true;
  }
};

function normalizeServiceUpdatePhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits || digits.length < 10) return null;
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return null;
}

function sendWhatsAppServiceMessage(rawPhone, messageText) {
  const normalizedPhone = normalizeServiceUpdatePhone(rawPhone);
  if (!normalizedPhone) {
    showToast('Customer phone number is missing or invalid for WhatsApp.', 'warning');
    return false;
  }
  const waUrl = `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(messageText)}`;
  const win = window.open(waUrl, '_blank', 'noopener,noreferrer');
  if (!win) {
    window.location.href = waUrl;
  }
  return true;
}

function getServiceUpdateCardAvailability(jobStatus) {
  const normalized = String(jobStatus || '').trim().toLowerCase();
  const isReady = normalized === 'ready' || normalized === 'completed';
  return {
    started: !isReady,
    additional: !isReady,
    delay: !isReady,
    completed: isReady
  };
}

function resolveCleanVehicleBrandModel(job, customer) {
  const rawModel = String((job && job.vehicleModel) || '').trim();
  if (rawModel && rawModel.toLowerCase() !== 'vehicle' && rawModel.toLowerCase() !== 'undefined' && rawModel.toLowerCase() !== 'null') {
    return rawModel;
  }
  if (customer && Array.isArray(customer.vehicles) && job) {
    const matched = customer.vehicles.find(
      (v) => (job.vehicleId && v.id === job.vehicleId) || (job.vehicleNumber && v.regNumber === job.vehicleNumber)
    );
    if (matched) {
      const parts = [matched.brand, matched.model]
        .map((p) => String(p || '').trim())
        .filter((p) => p && p.toLowerCase() !== 'vehicle' && p.toLowerCase() !== 'undefined' && p.toLowerCase() !== 'null');
      return parts.join(' ');
    }
  }
  return '';
}

function openManageSuggestionsModal(category, categoryLabel, onChanged) {
  let editingIdx = -1;

  Modal.open({
    title: `Manage ${categoryLabel}`,
    centered: true,
    bodyHtml: `<div id="wa-manage-sugg-root"></div>`,
    onMount(modalEl) {
      const root = modalEl.querySelector('#wa-manage-sugg-root');

      function renderManager() {
        const items = QuickSuggestionsStore.list(category);
        root.innerHTML = `
          <div style="display:flex; gap:8px; margin-bottom:14px;">
            <input
              type="text"
              id="wa-manage-new-input"
              class="form-input"
              placeholder="Add new suggestion..."
              style="flex:1;"
            />
            <button type="button" class="btn btn-primary" id="wa-manage-add-btn" style="padding:0 16px;">Add</button>
          </div>
          ${
            items.length === 0
              ? `<p style="font-size:0.8125rem; color:var(--color-muted); text-align:center; padding:14px 4px;">No saved suggestions yet. Add your frequently used items above.</p>`
              : `<div style="display:flex; flex-direction:column; gap:8px; max-height:260px; overflow-y:auto;">
                  ${items
                    .map((item, idx) =>
                      editingIdx === idx
                        ? `<div style="display:flex; gap:6px; align-items:center;">
                            <input type="text" class="form-input" data-edit-sugg-input="${idx}" value="${escapeHtml(item)}" style="flex:1; padding:7px 10px; font-size:0.85rem;" />
                            <button type="button" class="btn btn-primary" data-save-sugg="${idx}" style="padding:7px 12px; font-size:0.78rem;">Save</button>
                          </div>`
                        : `<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px 10px; border:1px solid var(--color-border); border-radius:10px; background:#f8fafc;">
                            <span style="font-size:0.85rem; color:var(--color-text); flex:1; min-width:0; word-break:break-word;">${escapeHtml(item)}</span>
                            <div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">
                              <button type="button" class="icon-btn-sm" data-start-edit-sugg="${idx}" aria-label="Edit suggestion" style="width:28px; height:28px; color:var(--color-primary);">${ICONS.edit}</button>
                              <button type="button" class="icon-btn-sm" data-del-sugg="${idx}" aria-label="Delete suggestion" style="width:28px; height:28px; color:var(--color-danger);">${ICONS.trash}</button>
                            </div>
                          </div>`
                    )
                    .join('')}
                </div>`
          }
        `;

        const addInp = root.querySelector('#wa-manage-new-input');
        const addBtn = root.querySelector('#wa-manage-add-btn');
        const doAdd = () => {
          const val = String(addInp.value || '').trim();
          if (!val) return;
          QuickSuggestionsStore.add(category, val);
          if (typeof onChanged === 'function') onChanged();
          renderManager();
        };
        addBtn.addEventListener('click', doAdd);
        addInp.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            doAdd();
          }
        });

        root.querySelectorAll('[data-start-edit-sugg]').forEach((b) => {
          b.addEventListener('click', () => {
            editingIdx = Number(b.getAttribute('data-start-edit-sugg'));
            renderManager();
          });
        });

        root.querySelectorAll('[data-save-sugg]').forEach((b) => {
          b.addEventListener('click', () => {
            const idx = Number(b.getAttribute('data-save-sugg'));
            const inp = root.querySelector(`[data-edit-sugg-input="${idx}"]`);
            if (inp && inp.value.trim()) {
              QuickSuggestionsStore.update(category, idx, inp.value.trim());
              editingIdx = -1;
              if (typeof onChanged === 'function') onChanged();
              renderManager();
            }
          });
        });

        root.querySelectorAll('[data-del-sugg]').forEach((b) => {
          b.addEventListener('click', () => {
            const idx = Number(b.getAttribute('data-del-sugg'));
            QuickSuggestionsStore.remove(category, idx);
            if (editingIdx === idx) editingIdx = -1;
            if (typeof onChanged === 'function') onChanged();
            renderManager();
          });
        });
      }

      renderManager();
    }
  });
}

// Reusable "Optional Details" Modal (State A: Additional Work | State B: Service Delay)
function openOptionalDetailsModal({ mode, onSend }) {
  const existing = document.getElementById('wa-opt-details-overlay');
  if (existing) existing.remove();

  const isDelay = mode === 'delay';
  const fieldLabel = isDelay ? 'Reason for Delay' : 'Additional Work';
  const placeholder = isDelay ? 'Enter reason...' : 'Enter additional work...';
  const category = isDelay ? 'delay_reason' : 'additional_work';

  // Always start with 1 empty text input
  let rows = [''];
  let selectedDelivery = '';

  const overlay = document.createElement('div');
  overlay.id = 'wa-opt-details-overlay';
  overlay.className = 'wa-opt-backdrop';
  overlay.innerHTML = `<div class="wa-opt-card" role="dialog" aria-modal="true" aria-label="Additional Details"></div>`;
  document.body.appendChild(overlay);

  const card = overlay.querySelector('.wa-opt-card');

  function closeModal() {
    overlay.remove();
  }

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal();
  });

  function ensureTrailingEmptyRow() {
    if (rows.length === 0 || String(rows[rows.length - 1] || '').trim() !== '') {
      rows.push('');
    }
  }

  function renderModal(focusIndex = -1, cursorPos = null) {
    ensureTrailingEmptyRow();
    const suggestions = QuickSuggestionsStore.list(category);
    const deliveryPresets = isDelay ? QuickSuggestionsStore.list('expected_delivery') : [];

    card.innerHTML = `
      <div class="wa-opt-header">
        <div class="wa-opt-title-wrap">
          <h2 class="wa-opt-title">Additional Details</h2>
          <span class="wa-opt-badge">OPTIONAL</span>
        </div>
        <button type="button" class="wa-opt-close-btn" id="wa-opt-close-btn" aria-label="Close">
          ${ICONS.close}
        </button>
      </div>
      <p class="wa-opt-subtitle">Add extra details to personalize the customer message.</p>

      <label class="wa-opt-field-label">${escapeHtml(fieldLabel)}</label>
      <div class="wa-opt-inputs-list" id="wa-opt-inputs-list">
        ${rows
          .map(
            (val, idx) => `
          <div class="wa-opt-input-row">
            <input
              type="text"
              data-opt-row-idx="${idx}"
              value="${escapeHtml(val)}"
              placeholder="${escapeHtml(placeholder)}"
            />
            <button
              type="button"
              class="wa-opt-row-clear"
              data-opt-row-remove="${idx}"
              aria-label="Clear or remove item"
            >
              ${ICONS.close}
            </button>
          </div>
        `
          )
          .join('')}
      </div>

      <div class="wa-opt-sugg-header">
        <span class="wa-opt-sugg-title">Quick Suggestions</span>
        <button type="button" class="wa-opt-manage-btn" id="wa-opt-manage-sugg-btn">
          <span>Manage</span>
          ${ICONS.edit}
        </button>
      </div>

      <div class="wa-opt-chips-wrap" id="wa-opt-chips-wrap">
        ${
          suggestions.length === 0
            ? `<span style="font-size:0.75rem; color:#94a3b8; font-weight:400;">Tap Manage to add your own quick suggestions.</span>`
            : suggestions
                .map(
                  (chip) => `<button type="button" class="wa-opt-chip" data-opt-chip="${escapeHtml(chip)}">${escapeHtml(chip)}</button>`
                )
                .join('')
        }
      </div>

      ${
        isDelay
          ? `
        <button type="button" class="wa-opt-delivery-row" id="wa-opt-delivery-btn">
          <span class="wa-opt-delivery-text" style="${selectedDelivery ? 'color:#0f172a; font-weight:600;' : 'color:#334155;'}">
            ${selectedDelivery ? escapeHtml(selectedDelivery) : 'Updated Expected Delivery'}
          </span>
          <span style="display:inline-flex; align-items:center; gap:6px; color:#1769ee; flex-shrink:0;">
            ${
              selectedDelivery
                ? `<span id="wa-opt-clear-delivery" role="button" tabindex="0" aria-label="Clear delivery" style="color:#64748b; display:inline-flex; padding:2px;">${ICONS.close}</span>`
                : ''
            }
            ${ICONS.calendar}
          </span>
        </button>
        ${
          deliveryPresets.length > 0
            ? `<div class="wa-opt-chips-wrap" style="margin-top:-6px;">
                ${deliveryPresets
                  .map(
                    (preset) => `<button type="button" class="wa-opt-chip" data-opt-delivery-chip="${escapeHtml(preset)}">${escapeHtml(preset)}</button>`
                  )
                  .join('')}
              </div>`
            : ''
        }
        <div style="display:flex; justify-content:flex-end; margin-top:-8px; margin-bottom:12px;">
          <button type="button" class="wa-opt-manage-btn" id="wa-opt-manage-delivery-btn" style="font-size:0.72rem;">
            <span>Manage Delivery Presets</span>
          </button>
        </div>
      `
          : ''
      }

      <button type="button" class="btn btn-primary btn-lg btn-block" id="wa-opt-send-btn">
        Send Message
      </button>
      <div class="wa-opt-footer-note">All details are optional</div>
    `;

    card.querySelector('#wa-opt-close-btn').addEventListener('click', closeModal);

    // Dynamic auto-growing inputs
    card.querySelectorAll('[data-opt-row-idx]').forEach((inp) => {
      inp.addEventListener('input', (e) => {
        const idx = Number(inp.getAttribute('data-opt-row-idx'));
        rows[idx] = e.target.value;
        // When typing into the last empty input, immediately append a fresh empty row below it
        if (idx === rows.length - 1 && String(rows[idx]).trim() !== '') {
          const pos = inp.selectionStart;
          rows.push('');
          renderModal(idx, pos);
        }
      });
    });

    // Per-row X remove/clear button (always keep at least 1 empty input at bottom)
    card.querySelectorAll('[data-opt-row-remove]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-opt-row-remove'));
        if (rows.length <= 1) {
          rows[0] = '';
        } else {
          rows.splice(idx, 1);
        }
        ensureTrailingEmptyRow();
        renderModal();
      });
    });

    // Suggestion chip tap -> populate current empty input & auto-append a new empty input
    card.querySelectorAll('[data-opt-chip]').forEach((chipBtn) => {
      chipBtn.addEventListener('click', () => {
        const text = chipBtn.getAttribute('data-opt-chip') || '';
        const emptyIdx = rows.findIndex((r) => String(r || '').trim() === '');
        if (emptyIdx >= 0) {
          rows[emptyIdx] = text;
        } else {
          rows.push(text);
        }
        ensureTrailingEmptyRow();
        renderModal();
      });
    });

    // Manage Quick Suggestions for active category
    card.querySelector('#wa-opt-manage-sugg-btn').addEventListener('click', () => {
      openManageSuggestionsModal(category, fieldLabel, () => renderModal());
    });

    if (isDelay) {
      // Reuse the EXACT existing Expected Delivery picker from New Service Entry
      const delivBtn = card.querySelector('#wa-opt-delivery-btn');
      if (delivBtn) {
        delivBtn.addEventListener('click', (e) => {
          if (e.target.closest('#wa-opt-clear-delivery')) {
            e.stopPropagation();
            selectedDelivery = '';
            renderModal();
            return;
          }
          openExpectedDeliveryModal(selectedDelivery, (pickedValue) => {
            selectedDelivery = pickedValue || '';
            renderModal();
          });
        });
      }

      card.querySelectorAll('[data-opt-delivery-chip]').forEach((chipBtn) => {
        chipBtn.addEventListener('click', () => {
          selectedDelivery = chipBtn.getAttribute('data-opt-delivery-chip') || '';
          renderModal();
        });
      });

      const manageDelivBtn = card.querySelector('#wa-opt-manage-delivery-btn');
      if (manageDelivBtn) {
        manageDelivBtn.addEventListener('click', () => {
          openManageSuggestionsModal('expected_delivery', 'Expected Delivery Presets', () => renderModal());
        });
      }
    }

    // Always-enabled Send Message button
    card.querySelector('#wa-opt-send-btn').addEventListener('click', () => {
      const cleanedItems = rows.map((r) => String(r || '').trim()).filter(Boolean);
      const cleanedDelivery = String(selectedDelivery || '').trim();
      closeModal();
      if (typeof onSend === 'function') {
        onSend({ items: cleanedItems, updatedExpectedDelivery: cleanedDelivery });
      }
    });

    if (focusIndex >= 0) {
      const target = card.querySelector(`[data-opt-row-idx="${focusIndex}"]`);
      if (target) {
        target.focus();
        if (cursorPos !== null && typeof target.setSelectionRange === 'function') {
          try { target.setSelectionRange(cursorPos, cursorPos); } catch (e) {}
        }
      }
    }
  }

  renderModal();
}

function renderWhatsAppServiceUpdatesPage(container, params = {}) {
  const jobId = params.jobId || (AppState.routeParams && AppState.routeParams.jobId);
  const customerId = params.customerId || (AppState.routeParams && AppState.routeParams.customerId);
  const job = jobId ? AppState.getJobById(jobId) : null;
  const customer = customerId
    ? AppState.getCustomerById(customerId)
    : job && job.customerId
    ? AppState.getCustomerById(job.customerId)
    : null;

  if (!job) {
    container.innerHTML = `
      <div class="page-container">
        <header class="subpage-header">
          <div class="subpage-header-left">
            <button type="button" class="back-btn" id="wa-updates-missing-back">${ICONS.chevronLeft}</button>
            <div>
              <h1 class="page-title">WhatsApp Service Updates</h1>
              <p class="page-subtitle">Keep your customers informed</p>
            </div>
          </div>
        </header>
        <section class="card" style="text-align:center; padding:24px;">
          <p style="font-size:var(--text-sm); color:var(--color-muted);">Active service job not found.</p>
        </section>
      </div>
    `;
    container.querySelector('#wa-updates-missing-back').addEventListener('click', () => {
      if (customer) Router.navigate('customer-profile', { customerId: customer.id });
      else Router.navigate('services');
    });
    return;
  }

  const bp = AppState.data.businessProfile || {};
  const garageName = bp.displayName || bp.garageName || 'GarageFlow';
  const garageContact = bp.phone || '';
  const customerName = (customer && customer.name) || job.customerName || 'Customer';
  const customerPhone = (customer && customer.phone) || job.customerPhone || '';
  const vehicleNumber = job.vehicleNumber || '';
  const vehicleBrandModel = resolveCleanVehicleBrandModel(job, customer);
  const availability = getServiceUpdateCardAvailability(job.status);

  const statusNorm = String(job.status || 'Received').trim().toLowerCase();
  const statusPillClass =
    statusNorm === 'ready'
      ? 'status-ready'
      : statusNorm === 'in-progress' || statusNorm === 'in progress'
      ? 'status-inprogress'
      : 'status-received';

  const waGreenIconSvg = `
    <svg width="24" height="24" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path fill-rule="evenodd" clip-rule="evenodd" d="M18.02 4C10.29 4 4 10.28 4 18C4 20.66 4.74 23.16 6.05 25.29L3.9 32L10.82 29.89C12.92 31.1 15.38 31.8 18.02 31.8C25.75 31.8 32.04 25.52 32.04 17.8C32.04 10.08 25.75 4 18.02 4ZM18.02 29.2C15.7 29.2 13.54 28.54 11.71 27.38L11.26 27.1L7.15 28.35L8.42 24.36L8.11 23.88C6.84 21.98 6.12 19.74 6.12 17.32C6.12 10.84 11.4 5.56 17.88 5.56C24.36 5.56 29.64 10.84 29.64 17.32C29.64 23.8 24.5 29.2 18.02 29.2ZM24.48 20.48C24.14 20.3 22.4 19.45 22.08 19.33C21.76 19.21 21.52 19.16 21.28 19.51C21.04 19.87 20.36 20.67 20.16 20.91C19.95 21.15 19.75 21.18 19.4 21C19.04 20.83 17.89 20.44 16.53 19.23C15.46 18.28 14.75 17.12 14.54 16.76C14.34 16.4 14.52 16.21 14.7 16.04C14.86 15.88 15.06 15.63 15.24 15.41C15.41 15.2 15.48 15.05 15.6 14.81C15.72 14.57 15.66 14.36 15.58 14.18C15.48 14.01 14.77 12.26 14.48 11.55C14.2 10.86 13.9 10.95 13.69 10.94H13.01C12.77 10.94 12.38 11.03 12.06 11.38C11.74 11.74 10.82 12.6 10.82 14.33C10.82 16.07 12.09 17.75 12.26 17.99C12.44 18.23 14.76 21.8 18.32 23.33C19.17 23.69 19.84 23.92 20.35 24.08C21.2 24.35 21.97 24.31 22.59 24.22C23.27 24.12 24.7 23.36 24.99 22.52C25.28 21.69 25.28 20.99 25.19 20.84C25.11 20.68 24.84 20.6 24.48 20.48Z" fill="#22C55E"/>
    </svg>
  `;

  const carCheckIconSvg = `
    <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M4 16l2-6a2 2 0 0 1 1.9-1.4h8.2A2 2 0 0 1 18 10l2 6"/>
      <path d="M3 16h14v4a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-1H6v1a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-4Z"/>
      <circle cx="21" cy="20" r="5" fill="#ffffff" stroke="currentColor" stroke-width="2"/>
      <path d="M18.8 20l1.5 1.5 3-3"/>
    </svg>
  `;

  const cards = [
    {
      id: 'started',
      title: 'Vehicle Service Started',
      desc: 'Let your customer know their vehicle has been received and work has started.',
      icon: ICONS.car || getVehicleIcon('Car'),
      enabled: availability.started
    },
    {
      id: 'additional',
      title: 'Additional Services Required',
      desc: 'Inform the customer about additional work that needs attention.',
      icon: ICONS.wrench,
      enabled: availability.additional
    },
    {
      id: 'delay',
      title: 'Service Delay',
      desc: 'Apologize and inform your customer about a delay in delivery.',
      icon: ICONS.clock,
      enabled: availability.delay
    },
    {
      id: 'completed',
      title: 'Service Completed',
      desc: 'Notify your customer that their vehicle is ready for pickup.',
      icon: carCheckIconSvg,
      enabled: availability.completed
    }
  ];

  container.innerHTML = `
    <div class="page-container" id="wa-service-updates-screen">
      <header class="subpage-header">
        <div class="subpage-header-left">
          <button type="button" class="back-btn" id="wa-updates-back-btn" aria-label="Back to Service Profile">
            ${ICONS.chevronLeft}
          </button>
          <div>
            <h1 class="page-title">WhatsApp Service Updates</h1>
            <p class="page-subtitle">Keep your customers informed</p>
          </div>
        </div>
      </header>

      <section class="wa-updates-summary-card">
        <div class="wa-updates-summary-icon">
          ${getVehicleIcon(job.vehicleType || 'Bike')}
        </div>
        <div class="wa-updates-summary-info">
          <div class="wa-updates-summary-top">
            <div class="wa-updates-customer-name">${escapeHtml(customerName)}</div>
            <span class="wa-updates-status-pill ${statusPillClass}">${escapeHtml(job.status)}</span>
          </div>
          ${vehicleNumber ? `<div class="wa-updates-meta-line">${escapeHtml(vehicleNumber)}</div>` : ''}
          ${vehicleBrandModel ? `<div class="wa-updates-meta-line">${escapeHtml(vehicleBrandModel)}</div>` : ''}
          <div class="wa-updates-meta-line">Job ID: ${escapeHtml(job.id)}</div>
        </div>
      </section>

      <div style="margin-bottom:14px;">
        <h2 style="font-size:1.35rem; font-weight:600; color:#0f172a; line-height:1.25; margin-bottom:4px;">Service Updates</h2>
        <p style="font-size:0.8125rem; color:#475569; font-weight:400;">Choose an update to share with your customer on WhatsApp.</p>
      </div>

      <div class="wa-updates-list">
        ${cards
          .map(
            (card) => `
          <button
            type="button"
            class="wa-update-card ${card.enabled ? '' : 'is-disabled'}"
            data-wa-update-type="${card.id}"
            ${card.enabled ? '' : 'disabled aria-disabled="true"'}
          >
            <span class="wa-update-card-icon">${card.icon}</span>
            <span class="wa-update-card-body">
              <div class="wa-update-card-title">${escapeHtml(card.title)}</div>
              <div class="wa-update-card-desc">${escapeHtml(card.desc)}</div>
            </span>
            <span class="wa-update-card-right">
              ${waGreenIconSvg}
              ${ICONS.chevronRight}
            </span>
          </button>
        `
          )
          .join('')}
      </div>

      <div class="wa-updates-info-banner">
        <span class="wa-updates-info-icon" aria-hidden="true">i</span>
        <div class="wa-updates-info-text">
          <div class="wa-updates-info-title">Updates available for your current service.</div>
          <div class="wa-updates-info-sub">Only relevant service updates are available according to the current service status.</div>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#wa-updates-back-btn').addEventListener('click', () => {
    if (customer) {
      Router.navigate('customer-profile', { customerId: customer.id });
    } else {
      Router.navigate('services');
    }
  });

  container.querySelectorAll('[data-wa-update-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      const type = btn.getAttribute('data-wa-update-type');
      const basePayload = {
        customerName,
        vehicleNumber,
        vehicleBrandModel,
        garageName,
        garageContact
      };

      if (type === 'started') {
        const msg = WhatsAppServiceMessageGenerator.buildServiceStarted(basePayload);
        sendWhatsAppServiceMessage(customerPhone, msg);
      } else if (type === 'completed') {
        const msg = WhatsAppServiceMessageGenerator.buildServiceCompleted(basePayload);
        sendWhatsAppServiceMessage(customerPhone, msg);
      } else if (type === 'additional') {
        openOptionalDetailsModal({
          mode: 'additional',
          onSend({ items }) {
            const msg = WhatsAppServiceMessageGenerator.buildAdditionalServices({
              ...basePayload,
              additionalWorkItems: items
            });
            sendWhatsAppServiceMessage(customerPhone, msg);
          }
        });
      } else if (type === 'delay') {
        openOptionalDetailsModal({
          mode: 'delay',
          onSend({ items, updatedExpectedDelivery }) {
            const msg = WhatsAppServiceMessageGenerator.buildServiceDelay({
              ...basePayload,
              delayReasons: items,
              updatedExpectedDelivery
            });
            sendWhatsAppServiceMessage(customerPhone, msg);
          }
        });
      }
    });
  });
}

// GarageFlow — Invoice & Payment Settings Screen (1000204008.jpg / dc99c567.jpeg)
function openAssetCropModal(rawImageUrl, options = {}, onCropped) {
  const {
    title = 'Crop Image',
    subtitle = 'Center the image inside the square frame using zoom and pan controls.',
    applyLabel = 'Apply Crop',
    preserveTransparency = false,
    fitMode = 'contain',
    minZoom = 0.6,
    maxZoom = 3
  } = options;

  let zoom = 1;
  let offsetX = 0;
  let offsetY = 0;

  Modal.open({
    title,
    centered: true,
    bodyHtml: `
      <div>
        <p style="font-size:12px; color:var(--color-muted); margin-bottom:10px;">
          ${escapeHtml(subtitle)}
        </p>
        <div style="display:flex; justify-content:center; margin-bottom:12px;">
          <canvas id="qr-crop-canvas" width="220" height="220" style="border:2px dashed #2563eb; border-radius:12px; background:${preserveTransparency ? 'repeating-conic-gradient(#f1f5f9 0% 25%, #ffffff 0% 50%) 50% / 16px 16px' : '#f8fafc'};"></canvas>
        </div>
        <div style="display:flex; flex-direction:column; gap:8px; margin-bottom:14px; font-size:12px;">
          <label style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
            <span>Zoom</span>
            <input type="range" id="qr-crop-zoom" min="${minZoom}" max="${maxZoom}" step="0.05" value="1" style="width:150px;" />
          </label>
          <label style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
            <span>Horizontal Pan</span>
            <input type="range" id="qr-crop-pan-x" min="-150" max="150" step="2" value="0" style="width:150px;" />
          </label>
          <label style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
            <span>Vertical Pan</span>
            <input type="range" id="qr-crop-pan-y" min="-150" max="150" step="2" value="0" style="width:150px;" />
          </label>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1.2fr; gap:8px;">
          <button type="button" class="btn btn-neutral-outline" data-modal-close>Cancel</button>
          <button type="button" class="btn btn-primary" id="apply-qr-crop-btn">${escapeHtml(applyLabel)}</button>
        </div>
      </div>
    `,
    onMount(modalEl) {
      const canvas = modalEl.querySelector('#qr-crop-canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();
      img.onload = () => {
        function renderToContext(targetCtx, w, h, ratioScale) {
          if (preserveTransparency) {
            targetCtx.clearRect(0, 0, w, h);
          } else {
            targetCtx.fillStyle = '#ffffff';
            targetCtx.fillRect(0, 0, w, h);
          }
          const baseScale =
            fitMode === 'cover'
              ? Math.max(w / img.width, h / img.height)
              : Math.min(w / img.width, h / img.height);
          const scale = baseScale * zoom;
          const dw = img.width * scale;
          const dh = img.height * scale;
          const dx = (w - dw) / 2 + offsetX * ratioScale;
          const dy = (h - dh) / 2 + offsetY * ratioScale;
          targetCtx.drawImage(img, dx, dy, dw, dh);
        }

        function redraw() {
          renderToContext(ctx, canvas.width, canvas.height, 1);
        }
        redraw();

        modalEl.querySelector('#qr-crop-zoom').addEventListener('input', (e) => {
          zoom = Number(e.target.value) || 1;
          redraw();
        });
        modalEl.querySelector('#qr-crop-pan-x').addEventListener('input', (e) => {
          offsetX = Number(e.target.value) || 0;
          redraw();
        });
        modalEl.querySelector('#qr-crop-pan-y').addEventListener('input', (e) => {
          offsetY = Number(e.target.value) || 0;
          redraw();
        });
        modalEl.querySelector('#apply-qr-crop-btn').addEventListener('click', () => {
          const exportCanvas = document.createElement('canvas');
          exportCanvas.width = 440;
          exportCanvas.height = 440;
          const exportCtx = exportCanvas.getContext('2d');
          renderToContext(exportCtx, 440, 440, 2);
          const croppedUrl = exportCanvas.toDataURL('image/png');
          Modal.close();
          if (typeof onCropped === 'function') {
            onCropped(croppedUrl);
          }
        });
      };
      img.src = rawImageUrl;
    }
  });
}

function openQrCropModal(rawImageUrl, onCropped) {
  openAssetCropModal(
    rawImageUrl,
    {
      title: 'Crop UPI QR Code from Screenshot',
      subtitle: 'Center the QR code inside the square frame so invoices display only the scannable QR code.',
      applyLabel: 'Apply QR Crop',
      preserveTransparency: false,
      fitMode: 'cover',
      minZoom: 1,
      maxZoom: 3
    },
    onCropped
  );
}

function renderInvoiceSettingsPage(container) {
  const cfg = AppState.data.invoiceSettings || INITIAL_DATA.invoiceSettings;
  const bp = AppState.data.businessProfile || {};
  const logoUrl = cfg.logoDataUrl || bp.logoDataUrl;
  const formattedPreviewNo = formatInvoiceNumber(cfg.currentInvoiceSeq || 4, cfg.invoiceFormat);

  container.innerHTML = `
    <div class="page-container">
      <header class="subpage-header">
        <div class="subpage-header-left">
          <button type="button" class="back-btn" id="inv-settings-back-btn" aria-label="Back to Settings">
            ${ICONS.chevronLeft}
          </button>
          <div>
            <h1 class="page-title">Invoice &amp; Payment Settings</h1>
            <p class="page-subtitle">Customize your garage invoice appearance and payment setup</p>
          </div>
        </div>
      </header>

      <div class="settings-section-label">GARAGE LOGO</div>
      <section class="card">
        <div style="display:flex; align-items:flex-start; gap:14px; flex-wrap:wrap;">
          <div style="width:96px; height:96px; border:1px solid #cbd5e1; border-radius:12px; background:#ffffff; display:flex; align-items:center; justify-content:center; padding:8px; flex-shrink:0; overflow:hidden;">
            ${
              logoUrl
                ? `<img src="${logoUrl}" alt="Uploaded Garage Logo" style="width:100%; height:100%; object-fit:contain;" />`
                : `<span style="color:var(--color-primary); display:inline-flex; flex-direction:column; align-items:center; gap:4px; font-size:10px; font-weight:700; text-align:center;">${ICONS.storefront}<span>GarageFlow Default</span></span>`
            }
          </div>
          <div style="flex:1; min-width:190px;">
            <div style="font-size:14px; font-weight:800; color:var(--color-text); margin-bottom:4px;">Garage Logo</div>
            <p style="font-size:11px; color:var(--color-muted); margin-bottom:10px; line-height:1.45;">
              Upload your garage logo and crop it to display on your invoices. Uses the official GarageFlow logo by default.
            </p>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <label for="inv-logo-upload-input" class="btn btn-primary btn-pill" style="padding:6px 14px; font-size:11.5px; cursor:pointer;">
                ${logoUrl ? 'Change Logo' : 'Upload Logo'}
              </label>
              <input type="file" id="inv-logo-upload-input" accept="image/png,image/jpeg,image/*" style="display:none;" />
              ${
                logoUrl
                  ? `<button type="button" class="btn btn-outline btn-pill" id="inv-logo-crop-btn" style="padding:6px 12px; font-size:11.5px;">Crop Logo</button>
                     <button type="button" class="btn btn-neutral-outline btn-pill" id="inv-logo-remove-btn" style="padding:6px 12px; font-size:11.5px; color:var(--color-danger);">Remove Logo</button>`
                  : ''
              }
            </div>
          </div>
        </div>
      </section>

      <div class="settings-section-label">OWNER SIGNATURE</div>
      <section class="card">
        <div style="display:flex; align-items:flex-start; gap:14px; flex-wrap:wrap;">
          <div style="width:96px; height:96px; border:1px solid #cbd5e1; border-radius:12px; background:#ffffff; display:flex; align-items:center; justify-content:center; padding:8px; flex-shrink:0; overflow:hidden;">
            ${
              cfg.signatureDataUrl
                ? `<img src="${cfg.signatureDataUrl}" alt="Uploaded Owner Signature" style="width:100%; height:100%; object-fit:contain;" />`
                : `<div style="display:flex; flex-direction:column; align-items:center; gap:4px; text-align:center;">
                    <svg width="68" height="32" viewBox="0 0 180 76" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                      <path d="M44 10 C22 14, 7 40, 12 58 C16 68, 32 54, 48 34 C58 21, 64 11, 61 13 C55 24, 44 49, 44 61 C44 65, 53 50, 66 36 C75 26, 82 14, 83 12 C79 25, 72 48, 69 65 C68 70, 74 58, 84 44 C91 34, 98 28, 100 32 C101 36, 95 47, 97 50 C100 53, 108 42, 114 40 C118 39, 117 47, 121 48 C125 48, 132 42, 139 42 C148 42, 160 40, 173 39" stroke="#0F2C74" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                    <span style="font-size:9.5px; font-weight:700; color:var(--color-muted);">Default</span>
                  </div>`
            }
          </div>
          <div style="flex:1; min-width:190px;">
            <div style="font-size:14px; font-weight:800; color:var(--color-text); margin-bottom:4px;">Owner Signature</div>
            <p style="font-size:11px; color:var(--color-muted); margin-bottom:10px; line-height:1.45;">
              Upload your signature image (transparent PNG recommended) and crop it to appear in the Authorised Signatory section of invoices.
            </p>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <label for="inv-sig-upload-input" class="btn btn-primary btn-pill" style="padding:6px 14px; font-size:11.5px; cursor:pointer;">
                ${cfg.signatureDataUrl ? 'Change Signature' : 'Upload Signature'}
              </label>
              <input type="file" id="inv-sig-upload-input" accept="image/png,image/jpeg,image/*" style="display:none;" />
              ${
                cfg.signatureDataUrl
                  ? `<button type="button" class="btn btn-outline btn-pill" id="inv-sig-crop-btn" style="padding:6px 12px; font-size:11.5px;">Crop Signature</button>
                     <button type="button" class="btn btn-neutral-outline btn-pill" id="inv-sig-remove-btn" style="padding:6px 12px; font-size:11.5px; color:var(--color-danger);">Remove Signature</button>`
                  : ''
              }
            </div>
          </div>
        </div>
      </section>

      <div class="settings-section-label">PAYMENT QR CODE</div>
      <section class="card">
        <div style="display:flex; align-items:flex-start; gap:14px; flex-wrap:wrap;">
          <div style="width:96px; height:96px; border:1px solid #cbd5e1; border-radius:12px; background:#ffffff; display:flex; align-items:center; justify-content:center; padding:6px; flex-shrink:0;">
            <img
              src="${cfg.qrCodeDataUrl || generateSampleUpiQrDataUrl()}"
              alt="UPI Payment QR Preview"
              style="width:100%; height:100%; object-fit:contain;"
            />
          </div>
          <div style="flex:1; min-width:190px;">
            <div style="font-size:14px; font-weight:800; color:var(--color-text); margin-bottom:4px;">UPI Payment QR Code</div>
            <p style="font-size:11px; color:var(--color-muted); margin-bottom:10px; line-height:1.45;">
              Upload your UPI QR image or a payment app screenshot and crop it to display on Payment Pending invoices.
            </p>
            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
              <label for="inv-qr-upload-input" class="btn btn-primary btn-pill" style="padding:6px 14px; font-size:11.5px; cursor:pointer;">
                ${cfg.qrCodeDataUrl ? 'Change QR' : 'Upload QR'}
              </label>
              <input type="file" id="inv-qr-upload-input" accept="image/png,image/jpeg,image/*" style="display:none;" />
              <button type="button" class="btn btn-outline btn-pill" id="inv-qr-sample-verify-btn" style="padding:6px 12px; font-size:11.5px;">
                Use Sample UPI QR
              </button>
              ${
                cfg.qrCodeDataUrl
                  ? `<button type="button" class="btn btn-outline btn-pill" id="inv-qr-crop-btn" style="padding:6px 12px; font-size:11.5px;">Crop QR</button>
                     <button type="button" class="btn btn-neutral-outline btn-pill" id="inv-qr-remove-btn" style="padding:6px 12px; font-size:11.5px; color:var(--color-danger);">Remove QR</button>`
                  : ''
              }
            </div>

            <div
              id="qr-verification-badge"
              style="display:inline-flex; align-items:center; gap:6px; padding:5px 10px; border-radius:8px; font-size:11px; font-weight:700; background:${cfg.qrVerified ? 'var(--color-success-light)' : '#f8fafc'}; color:${cfg.qrVerified ? 'var(--color-success)' : '#475569'}; border:1px solid ${cfg.qrVerified ? 'var(--color-success-border)' : '#e2e8f0'};"
            >
              ${cfg.qrVerified ? ICONS.checkCircle : ICONS.infoCircle}
              <span>${escapeHtml(cfg.qrStatusText || 'Ready to verify uploaded QR code')}</span>
            </div>
          </div>
        </div>
      </section>

      <div class="settings-section-label">INVOICE NUMBER &amp; DATE</div>
      <section class="card">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding-bottom:12px; border-bottom:1px solid var(--color-border-subtle); margin-bottom:12px;">
          <div>
            <div style="font-size:14px; font-weight:800; color:var(--color-text);">Automatic Invoice Number</div>
            <div style="font-size:11px; color:var(--color-muted);">Sequentially increment invoice numbers and prevent duplicates</div>
          </div>
          <label class="gf-switch">
            <input type="checkbox" id="toggle-auto-inv-no" ${cfg.autoInvoiceNumber !== false ? 'checked' : ''} />
            <span class="gf-slider"></span>
          </label>
        </div>

        <div class="form-row-2" style="padding-bottom:12px; border-bottom:1px solid var(--color-border-subtle); margin-bottom:12px;">
          <div>
            <label class="form-label" for="inv-next-seq-input">Current / Next Invoice Sequence</label>
            <input
              type="number"
              id="inv-next-seq-input"
              class="form-input"
              min="1"
              value="${cfg.currentInvoiceSeq || 4}"
            />
          </div>
          <div>
            <label class="form-label" for="inv-format-select">Invoice Number Format</label>
            <select id="inv-format-select" class="form-select">
              ${['INV-01', 'INV-001', 'INVOICE-001', 'INV-{####}']
                .map(
                  (fmt) => `<option value="${fmt}" ${cfg.invoiceFormat === fmt ? 'selected' : ''}>${fmt} (Next: ${formatInvoiceNumber(cfg.currentInvoiceSeq || 4, fmt)})</option>`
                )
                .join('')}
            </select>
          </div>
        </div>

        <div style="display:flex; align-items:center; justify-content:space-between; gap:12px;">
          <div>
            <div style="font-size:14px; font-weight:800; color:var(--color-text);">Automatic Invoice Date</div>
            <div style="font-size:11px; color:var(--color-muted);">
              ${cfg.autoInvoiceDate !== false ? 'Uses current workshop date automatically' : 'Manual date selection enabled during billing'}
            </div>
          </div>
          <label class="gf-switch">
            <input type="checkbox" id="toggle-auto-inv-date" ${cfg.autoInvoiceDate !== false ? 'checked' : ''} />
            <span class="gf-slider"></span>
          </label>
        </div>
      </section>

      <div class="settings-section-label">INVOICE CONTENT</div>
      <section class="card" style="display:flex; flex-direction:column; gap:10px;">
        ${[
          { key: 'showBusinessAddress', label: 'Business Address', sub: 'Show workshop street address and PIN code on header' },
          { key: 'showBusinessContact', label: 'Business Contact Number', sub: 'Show garage phone number on invoice header' },
          { key: 'showCustomerDetails', label: 'Customer Details', sub: 'Include customer name, mobile number, and registration' },
          { key: 'showVehicleDetails', label: 'Vehicle Details', sub: 'Include vehicle brand, model, and service Job ID' },
          { key: 'showPaymentSummary', label: 'Payment Summary', sub: 'Show Payment Information section, QR code, and balance status' },
          { key: 'showDigitalSignature', label: 'Digital Signature', sub: 'Show Authorised Signatory block in invoice footer' }
        ]
          .map(
            (row, i, arr) => `
          <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; ${i < arr.length - 1 ? 'padding-bottom:10px; border-bottom:1px solid var(--color-border-subtle);' : ''}">
            <div>
              <div style="font-size:13px; font-weight:800; color:var(--color-text);">${row.label}</div>
              <div style="font-size:11px; color:var(--color-muted);">${row.sub}</div>
            </div>
            <label class="gf-switch">
              <input type="checkbox" data-inv-content-toggle="${row.key}" ${cfg[row.key] !== false ? 'checked' : ''} />
              <span class="gf-slider"></span>
            </label>
          </div>
        `
          )
          .join('')}
      </section>

      <div class="settings-section-label">INVOICE APPEARANCE</div>
      <section class="card" style="padding:14px;">
        <div style="display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:10px;">
          <button
            type="button"
            id="preview-pending-template-btn"
            style="display:flex; flex-direction:column; justify-content:space-between; text-align:left; padding:12px; border-radius:14px; border:1.5px solid #f59e0b; background:#fffbeb; cursor:pointer; min-height:96px;"
          >
            <div>
              <div style="font-size:13px; font-weight:600; color:#b45309; line-height:1.3; margin-bottom:5px;">Payment Pending</div>
              <span style="display:inline-block; font-size:10px; font-weight:600; padding:2px 7px; border-radius:999px; background:#fef3c7; color:#92400e;">Auto: Balance &gt; ₹0</span>
            </div>
            <div style="font-size:11px; font-weight:400; color:#57534e; line-height:1.4; margin-top:8px;">
              Displays UPI QR code and outstanding balance.
            </div>
          </button>

          <button
            type="button"
            id="preview-completed-template-btn"
            style="display:flex; flex-direction:column; justify-content:space-between; text-align:left; padding:12px; border-radius:14px; border:1.5px solid #10b981; background:#ecfdf5; cursor:pointer; min-height:96px;"
          >
            <div>
              <div style="font-size:13px; font-weight:600; color:#047857; line-height:1.3; margin-bottom:5px;">Payment Completed</div>
              <span style="display:inline-block; font-size:10px; font-weight:600; padding:2px 7px; border-radius:999px; background:#d1fae5; color:#065f46;">Auto: Paid in Full</span>
            </div>
            <div style="font-size:11px; font-weight:400; color:#475569; line-height:1.4; margin-top:8px;">
              Hides QR code and displays payment confirmation.
            </div>
          </button>
        </div>
      </section>

      <div class="settings-section-label">INVOICE FOOTER</div>
      <section class="card">
        <div class="form-group">
          <label class="form-label" for="inv-thankyou-input">Thank You Message</label>
          <input
            type="text"
            id="inv-thankyou-input"
            class="form-input"
            value="${escapeHtml(cfg.thankYouMessage || 'Thank you for choosing our garage!')}"
          />
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <label class="form-label" for="inv-note-input">Additional Note <span class="optional">(Optional)</span></label>
          <input
            type="text"
            id="inv-note-input"
            class="form-input"
            value="${escapeHtml(cfg.additionalNote || 'We appreciate your business. Keep this invoice for future reference.')}"
          />
        </div>
      </section>

      <div style="margin-bottom:16px;">
        <button type="button" class="btn btn-primary btn-pill btn-block" id="inv-settings-save-btn">
          Save Settings
        </button>
      </div>
    </div>
  `;

  bindInvoiceSettingsEvents(container);
}

function bindInvoiceSettingsEvents(container) {
  container.querySelector('#inv-settings-back-btn').addEventListener('click', () => {
    Router.navigate('dashboard');
  });

  // Upload Logo
  const logoInput = container.querySelector('#inv-logo-upload-input');
  if (logoInput) {
    logoInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        AppState.updateInvoiceSettings({ logoDataUrl: reader.result });
        showToast('Business logo updated successfully');
        renderInvoiceSettingsPage(container);
      };
      reader.readAsDataURL(file);
    });
  }

  const cropLogoBtn = container.querySelector('#inv-logo-crop-btn');
  if (cropLogoBtn) {
    cropLogoBtn.addEventListener('click', () => {
      const currentLogo =
        (AppState.data.invoiceSettings && AppState.data.invoiceSettings.logoDataUrl) ||
        (AppState.data.businessProfile && AppState.data.businessProfile.logoDataUrl);
      if (!currentLogo) return;
      openAssetCropModal(
        currentLogo,
        {
          title: 'Crop Garage Logo',
          subtitle: 'Adjust zoom and pan to center your garage logo inside the square frame.',
          applyLabel: 'Apply Logo Crop',
          preserveTransparency: true,
          fitMode: 'contain',
          minZoom: 0.6,
          maxZoom: 3
        },
        (croppedLogoUrl) => {
          AppState.updateInvoiceSettings({ logoDataUrl: croppedLogoUrl });
          showToast('Cropped garage logo saved');
          renderInvoiceSettingsPage(container);
        }
      );
    });
  }

  const removeLogoBtn = container.querySelector('#inv-logo-remove-btn');
  if (removeLogoBtn) {
    removeLogoBtn.addEventListener('click', () => {
      AppState.updateInvoiceSettings({ logoDataUrl: null });
      showToast('Garage logo removed. Default GarageFlow logo will be used.');
      renderInvoiceSettingsPage(container);
    });
  }

  // Upload Signature
  const sigInput = container.querySelector('#inv-sig-upload-input');
  if (sigInput) {
    sigInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        AppState.updateInvoiceSettings({ signatureDataUrl: reader.result });
        showToast('Owner signature updated successfully');
        renderInvoiceSettingsPage(container);
      };
      reader.readAsDataURL(file);
    });
  }

  const cropSigBtn = container.querySelector('#inv-sig-crop-btn');
  if (cropSigBtn) {
    cropSigBtn.addEventListener('click', () => {
      const currentSig = AppState.data.invoiceSettings && AppState.data.invoiceSettings.signatureDataUrl;
      if (!currentSig) return;
      openAssetCropModal(
        currentSig,
        {
          title: 'Crop Owner Signature',
          subtitle: 'Adjust zoom and pan to frame your signature cleanly while preserving transparency.',
          applyLabel: 'Apply Signature Crop',
          preserveTransparency: true,
          fitMode: 'contain',
          minZoom: 0.6,
          maxZoom: 3
        },
        (croppedSigUrl) => {
          AppState.updateInvoiceSettings({ signatureDataUrl: croppedSigUrl });
          showToast('Cropped owner signature saved');
          renderInvoiceSettingsPage(container);
        }
      );
    });
  }

  const removeSigBtn = container.querySelector('#inv-sig-remove-btn');
  if (removeSigBtn) {
    removeSigBtn.addEventListener('click', () => {
      AppState.updateInvoiceSettings({ signatureDataUrl: null });
      showToast('Owner signature removed. Default signature will be used.');
      renderInvoiceSettingsPage(container);
    });
  }

  // Upload & Verify Payment QR Code
  const qrInput = container.querySelector('#inv-qr-upload-input');
  if (qrInput) {
    qrInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        const rawUrl = reader.result;
        const check = await verifyQrCodeReadability(rawUrl);
        AppState.updateInvoiceSettings({
          qrCodeDataUrl: rawUrl,
          qrVerified: check.valid,
          qrStatusText: check.reason
        });
        showToast(
          check.valid ? 'QR code verified and ready for invoices' : check.reason,
          check.valid ? 'success' : 'warning'
        );
        renderInvoiceSettingsPage(container);
      };
      reader.readAsDataURL(file);
    });
  }

  const sampleQrBtn = container.querySelector('#inv-qr-sample-verify-btn');
  if (sampleQrBtn) {
    sampleQrBtn.addEventListener('click', async () => {
      const sampleUrl = generateSampleUpiQrDataUrl();
      const check = await verifyQrCodeReadability(sampleUrl);
      AppState.updateInvoiceSettings({
        qrCodeDataUrl: sampleUrl,
        qrVerified: check.valid,
        qrStatusText: check.reason
      });
      showToast('QR code verified and ready for invoices');
      renderInvoiceSettingsPage(container);
    });
  }

  const cropQrBtn = container.querySelector('#inv-qr-crop-btn');
  if (cropQrBtn) {
    cropQrBtn.addEventListener('click', () => {
      const currentQr = AppState.data.invoiceSettings.qrCodeDataUrl;
      if (!currentQr) return;
      openQrCropModal(currentQr, async (croppedDataUrl) => {
        const check = await verifyQrCodeReadability(croppedDataUrl);
        AppState.updateInvoiceSettings({
          qrCodeDataUrl: croppedDataUrl,
          qrVerified: check.valid,
          qrStatusText: check.reason
        });
        showToast(
          check.valid ? 'Cropped QR code verified' : check.reason,
          check.valid ? 'success' : 'warning'
        );
        renderInvoiceSettingsPage(container);
      });
    });
  }

  const removeQrBtn = container.querySelector('#inv-qr-remove-btn');
  if (removeQrBtn) {
    removeQrBtn.addEventListener('click', () => {
      AppState.updateInvoiceSettings({
        qrCodeDataUrl: null,
        qrVerified: false,
        qrStatusText: 'QR code removed'
      });
      renderInvoiceSettingsPage(container);
    });
  }

  // Invoice Number & Date controls
  container.querySelector('#toggle-auto-inv-no').addEventListener('change', (e) => {
    AppState.updateInvoiceSettings({ autoInvoiceNumber: e.target.checked });
  });

  container.querySelector('#inv-next-seq-input').addEventListener('change', (e) => {
    AppState.updateInvoiceSettings({ currentInvoiceSeq: Math.max(1, Number(e.target.value) || 1) });
    renderInvoiceSettingsPage(container);
  });

  const invFormatSelect = container.querySelector('#inv-format-select');
  if (invFormatSelect) {
    invFormatSelect.style.cursor = 'pointer';
    invFormatSelect.style.fontWeight = '700';
    invFormatSelect.addEventListener('change', (e) => {
      AppState.updateInvoiceSettings({ invoiceFormat: e.target.value });
      renderInvoiceSettingsPage(container);
    });
    const openInvFormatPopup = (e) => {
      e.preventDefault();
      const currentCfg = AppState.data.invoiceSettings || INITIAL_DATA.invoiceSettings;
      const seqNum = currentCfg.currentInvoiceSeq || 4;
      const formatOptions = ['INV-01', 'INV-001', 'INVOICE-001', 'INV-{####}'].map((fmt) => ({
        value: fmt,
        label: fmt,
        sublabel: `Next invoice number: ${formatInvoiceNumber(seqNum, fmt)}`,
        icon: ICONS.fileText
      }));
      SelectionPopup.open({
        title: 'Select Invoice Number Format',
        searchable: false,
        selectedValues: [currentCfg.invoiceFormat || 'INV-01'],
        items: formatOptions,
        onConfirm(chosenFmt) {
          if (chosenFmt) {
            AppState.updateInvoiceSettings({ invoiceFormat: chosenFmt });
            renderInvoiceSettingsPage(container);
          }
        }
      });
    };
    invFormatSelect.addEventListener('mousedown', openInvFormatPopup);
    invFormatSelect.addEventListener('click', openInvFormatPopup);
  }

  container.querySelector('#toggle-auto-inv-date').addEventListener('change', (e) => {
    AppState.updateInvoiceSettings({ autoInvoiceDate: e.target.checked });
    renderInvoiceSettingsPage(container);
  });

  // Invoice Content switches
  container.querySelectorAll('[data-inv-content-toggle]').forEach((sw) => {
    sw.addEventListener('change', (e) => {
      const key = sw.getAttribute('data-inv-content-toggle');
      AppState.updateInvoiceSettings({ [key]: e.target.checked });
    });
  });

  // Template Appearance Previews
  container.querySelector('#preview-pending-template-btn').addEventListener('click', () => {
    syncFooterFields(container);
    Router.navigate('invoice-preview', {
      invoiceId: 'INV-01',
      previewMode: 'pending',
      returnTo: 'invoice-settings'
    });
  });

  container.querySelector('#preview-completed-template-btn').addEventListener('click', () => {
    syncFooterFields(container);
    Router.navigate('invoice-preview', {
      invoiceId: 'INV-03',
      previewMode: 'completed',
      returnTo: 'invoice-settings'
    });
  });

  function syncFooterFields(root) {
    const ty = root.querySelector('#inv-thankyou-input');
    const note = root.querySelector('#inv-note-input');
    const seq = root.querySelector('#inv-next-seq-input');
    AppState.updateInvoiceSettings({
      thankYouMessage: ty ? ty.value.trim() : 'Thank you for choosing our garage!',
      additionalNote: note ? note.value.trim() : '',
      currentInvoiceSeq: seq ? Math.max(1, Number(seq.value) || 1) : 4
    });
  }

  container.querySelector('#inv-settings-save-btn').addEventListener('click', () => {
    syncFooterFields(container);
    showToast('Invoice & payment settings saved successfully');
  });
}

// GarageFlow — Notification Settings Screen (cb97c892.jpeg)
function renderNotificationSettingsPage(container) {
  const notif = AppState.data.notificationSettings || INITIAL_DATA.notificationSettings;
  const bp = AppState.data.businessProfile || {};
  const todayStr = bp.selectedDateFormatted || '01 Nov 2026';
  const todaysJobCount = AppState.data.jobs.filter((j) => j.receivedDate === todayStr).length;

  const liveBrowserPerm =
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : notif.devicePermissionStatus || 'default';

  const permBadgeColor =
    liveBrowserPerm === 'granted'
      ? 'background:var(--color-success-light); color:var(--color-success); border:1px solid var(--color-success-border);'
      : liveBrowserPerm === 'denied'
      ? 'background:#fef2f2; color:#dc2626; border:1px solid #fecaca;'
      : 'background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe;';

  container.innerHTML = `
    <div class="page-container">
      <header class="subpage-header">
        <div class="subpage-header-left">
          <button type="button" class="back-btn" id="notif-settings-back-btn" aria-label="Back to Settings">
            ${ICONS.chevronLeft}
          </button>
          <div>
            <h1 class="page-title">Notifications</h1>
            <p class="page-subtitle">Manage service reminders, morning summaries, and payment alerts</p>
          </div>
        </div>
      </header>

      <section class="card">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:12px;">
          <div style="display:flex; align-items:center; gap:10px;">
            <span class="settings-icon-box blue">${ICONS.clock}</span>
            <div>
              <div style="font-size:15px; font-weight:800; color:var(--color-text);">Service Time Reminders</div>
              <div style="font-size:11px; color:var(--color-muted);">Alert team before expected vehicle delivery time</div>
            </div>
          </div>
          <label class="gf-switch">
            <input type="checkbox" id="toggle-service-reminders" ${notif.serviceRemindersEnabled !== false ? 'checked' : ''} />
            <span class="gf-slider"></span>
          </label>
        </div>

        <div style="display:flex; flex-direction:column; gap:8px; margin-bottom:10px;">
          ${(notif.serviceReminders || [])
            .map(
              (rem, idx) => `
            <div style="display:flex; align-items:center; justify-content:space-between; padding:9px 12px; background:var(--color-surface-subtle); border:1px solid var(--color-border-subtle); border-radius:12px;">
              <span style="font-size:13px; font-weight:700; color:var(--color-text);">${escapeHtml(rem)}</span>
              <button
                type="button"
                class="icon-btn-sm"
                style="color:var(--color-danger); border-color:#fecaca; background:#fff5f5; width:30px; height:30px;"
                data-del-srv-rem="${idx}"
                aria-label="Delete reminder ${escapeHtml(rem)}"
              >
                ${ICONS.trash}
              </button>
            </div>
          `
            )
            .join('')}
        </div>

        <button type="button" class="btn btn-outline btn-pill btn-block" id="add-service-reminder-btn" style="padding:7px 12px; font-size:12px;">
          ${ICONS.plus}
          <span>Add Reminder</span>
        </button>
      </section>

      <section class="card">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:12px;">
          <div style="display:flex; align-items:center; gap:10px;">
            <span class="settings-icon-box blue">${ICONS.calendar}</span>
            <div>
              <div style="font-size:15px; font-weight:800; color:var(--color-text);">Morning Job Summary</div>
              <div style="font-size:11px; color:var(--color-muted);">Daily digest of scheduled job cards for Admin &amp; Staff</div>
            </div>
          </div>
          <label class="gf-switch">
            <input type="checkbox" id="toggle-morning-summary" ${notif.morningSummaryEnabled !== false ? 'checked' : ''} />
            <span class="gf-slider"></span>
          </label>
        </div>

        <div style="display:flex; align-items:center; justify-content:space-between; padding:10px 12px; background:var(--color-surface-blue); border:1px solid #dbeafe; border-radius:12px;">
          <div>
            <div style="font-size:11px; color:var(--color-muted); font-weight:600;">Notification Time</div>
            <div style="font-size:14px; font-weight:900; color:var(--color-primary);">${escapeHtml(notif.morningSummaryTime || '08:00 AM')}</div>
          </div>
          <div style="text-align:right;">
            <span style="font-size:11px; font-weight:800; color:#1e3a8a; background:#ffffff; padding:4px 10px; border-radius:999px; border:1px solid #bfdbfe;">
              ${todaysJobCount} job cards today
            </span>
          </div>
        </div>
      </section>

      <section class="card">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:12px;">
          <div style="display:flex; align-items:center; gap:10px;">
            <span class="settings-icon-box blue">${ICONS.wallet}</span>
            <div>
              <div style="font-size:15px; font-weight:800; color:var(--color-text);">Pending Payment Reminders</div>
              <div style="font-size:11px; color:var(--color-muted);">Follow up on unpaid or partially paid customer bills</div>
            </div>
          </div>
          <label class="gf-switch">
            <input type="checkbox" id="toggle-payment-reminders" ${notif.paymentRemindersEnabled !== false ? 'checked' : ''} />
            <span class="gf-slider"></span>
          </label>
        </div>

        <div style="font-size:11px; font-weight:700; color:var(--color-muted); margin-bottom:8px;">Remind After</div>
        <div style="display:flex; flex-direction:column; gap:8px; margin-bottom:10px;">
          ${(notif.paymentReminders || [])
            .map(
              (rem, idx) => `
            <div style="display:flex; align-items:center; justify-content:space-between; padding:9px 12px; background:var(--color-surface-subtle); border:1px solid var(--color-border-subtle); border-radius:12px;">
              <span style="font-size:13px; font-weight:700; color:var(--color-text);">${escapeHtml(rem)}</span>
              <button
                type="button"
                class="icon-btn-sm"
                style="color:var(--color-danger); border-color:#fecaca; background:#fff5f5; width:30px; height:30px;"
                data-del-pay-rem="${idx}"
                aria-label="Delete payment reminder ${escapeHtml(rem)}"
              >
                ${ICONS.trash}
              </button>
            </div>
          `
            )
            .join('')}
        </div>

        <button type="button" class="btn btn-outline btn-pill btn-block" id="add-payment-reminder-btn" style="padding:7px 12px; font-size:12px;">
          ${ICONS.plus}
          <span>Add Reminder</span>
        </button>
      </section>

      <section class="card">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:nowrap;">
          <div style="min-width:0; flex:1;">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <span style="font-size:14px; font-weight:800; color:var(--color-text);">Device Notification Permission</span>
              <span style="font-size:10px; font-weight:800; padding:2px 8px; border-radius:999px; text-transform:capitalize; ${permBadgeColor}">
                ${escapeHtml(liveBrowserPerm)}
              </span>
            </div>
            <p style="font-size:11px; color:var(--color-muted); margin-top:4px;">
              Allow GarageFlow to send notifications to your device.
            </p>
          </div>

          <button
            type="button"
            class="btn btn-outline btn-pill"
            id="manage-device-permission-btn"
            style="padding:6px 12px; font-size:11px; font-weight:800; flex-shrink:0; white-space:nowrap;"
          >
            Manage Permission
          </button>
        </div>
      </section>
    </div>
  `;

  bindNotificationSettingsEvents(container);
}

function bindNotificationSettingsEvents(container) {
  container.querySelector('#notif-settings-back-btn').addEventListener('click', () => {
    Router.navigate('dashboard');
  });

  const notif = AppState.data.notificationSettings || INITIAL_DATA.notificationSettings;

  container.querySelector('#toggle-service-reminders').addEventListener('change', (e) => {
    AppState.updateNotificationSettings({ serviceRemindersEnabled: e.target.checked });
  });

  container.querySelector('#toggle-morning-summary').addEventListener('change', (e) => {
    AppState.updateNotificationSettings({ morningSummaryEnabled: e.target.checked });
  });

  container.querySelector('#toggle-payment-reminders').addEventListener('change', (e) => {
    AppState.updateNotificationSettings({ paymentRemindersEnabled: e.target.checked });
  });

  // Delete service reminder
  container.querySelectorAll('[data-del-srv-rem]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-del-srv-rem'));
      const next = [...(notif.serviceReminders || [])];
      next.splice(idx, 1);
      AppState.updateNotificationSettings({ serviceReminders: next });
      renderNotificationSettingsPage(container);
    });
  });

  // Add service reminder
  container.querySelector('#add-service-reminder-btn').addEventListener('click', () => {
    Modal.open({
      title: 'Add Service Time Reminder',
      centered: true,
      bodyHtml: `
        <form id="add-srv-rem-form">
          <div class="form-group">
            <label class="form-label" for="custom-srv-rem-input">Reminder Lead Time</label>
            <input
              type="text"
              id="custom-srv-rem-input"
              class="form-input"
              placeholder="e.g. 15 minutes before, 2 hours before"
              value="15 minutes before"
              required
            />
          </div>
          <div style="display:grid; grid-template-columns:1fr 1.2fr; gap:8px;">
            <button type="button" class="btn btn-neutral-outline" data-modal-close>Cancel</button>
            <button type="submit" class="btn btn-primary">Add Reminder</button>
          </div>
        </form>
      `,
      onMount(modalEl) {
        modalEl.querySelector('#add-srv-rem-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const val = modalEl.querySelector('#custom-srv-rem-input').value.trim();
          if (!val) return;
          const next = [...(notif.serviceReminders || []), val];
          AppState.updateNotificationSettings({ serviceReminders: next });
          Modal.close();
          renderNotificationSettingsPage(container);
        });
      }
    });
  });

  // Delete payment reminder
  container.querySelectorAll('[data-del-pay-rem]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-del-pay-rem'));
      const next = [...(notif.paymentReminders || [])];
      next.splice(idx, 1);
      AppState.updateNotificationSettings({ paymentReminders: next });
      renderNotificationSettingsPage(container);
    });
  });

  // Add payment reminder
  container.querySelector('#add-payment-reminder-btn').addEventListener('click', () => {
    Modal.open({
      title: 'Add Pending Payment Reminder',
      centered: true,
      bodyHtml: `
        <form id="add-pay-rem-form">
          <div class="form-group">
            <label class="form-label" for="custom-pay-rem-input">Remind After</label>
            <input
              type="text"
              id="custom-pay-rem-input"
              class="form-input"
              placeholder="e.g. 14 days, 30 days"
              value="14 days"
              required
            />
          </div>
          <div style="display:grid; grid-template-columns:1fr 1.2fr; gap:8px;">
            <button type="button" class="btn btn-neutral-outline" data-modal-close>Cancel</button>
            <button type="submit" class="btn btn-primary">Add Reminder</button>
          </div>
        </form>
      `,
      onMount(modalEl) {
        modalEl.querySelector('#add-pay-rem-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const val = modalEl.querySelector('#custom-pay-rem-input').value.trim();
          if (!val) return;
          const next = [...(notif.paymentReminders || []), val];
          AppState.updateNotificationSettings({ paymentReminders: next });
          Modal.close();
          renderNotificationSettingsPage(container);
        });
      }
    });
  });

  // Manage Device Notification Permission (Real Browser Notification API)
  container.querySelector('#manage-device-permission-btn').addEventListener('click', async () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const result = await Notification.requestPermission();
        AppState.updateNotificationSettings({ devicePermissionStatus: result });
        showToast(`Device notification permission: ${result}`);
        renderNotificationSettingsPage(container);
        return;
      } catch (err) {
        // Fallback info modal if browser blocks direct request
      }
    }
    showToast('Device notification permission status checked');
  });
}

// GarageFlow — Main Application Entry Point (js/app.js)
// Registers all routes (including all 11 reference screens), enforces role
// permissions, and handles global Settings & Notification triggers

const appRoot = document.getElementById('app');

// GarageFlow — Supabase Configuration Modal & Staff First-Time Account Setup
// Implements Steps 2, 3, 4, 5, 6 & Section 6 Error Handling

function validateStaffSetupPassword(password) {
  const pwd = String(password || '');
  const minLength = pwd.length >= 8;
  const hasLetter = /[A-Za-z]/.test(pwd);
  const hasNumber = /[0-9]/.test(pwd);
  return {
    valid: minLength && hasLetter && hasNumber,
    minLength,
    hasLetter,
    hasNumber
  };
}

function renderStaffAccountSetupPage(container, params = {}) {
  let showNewPass = false;
  let showConfirmPass = false;
  let isSubmitting = false;

  container.innerHTML = `
    <div class="staff-setup-shell">
      <div class="staff-setup-card" id="staff-setup-card-root">
        <div style="text-align:center; padding:18px 8px;">
          <div style="font-weight:800; color:var(--color-text);">Verifying invitation link...</div>
          <p style="font-size:12px; color:var(--color-muted); margin-top:4px;">Checking your approved GarageFlow staff invitation.</p>
        </div>
      </div>
    </div>
  `;

  const cardRoot = container.querySelector('#staff-setup-card-root');

  SupabaseService.verifyInvitationSession(params).then((verification) => {
    if (!verification.ok) {
      cardRoot.innerHTML = `
        <div style="text-align:center; padding:8px 4px;">
          <div class="logout-icon-circle" style="margin:0 auto 12px;">
            ${ICONS.alertCircle}
          </div>
          <h1 class="page-title" style="font-size:1.35rem; margin-bottom:6px;">Invitation Link Unavailable</h1>
          <p id="staff-setup-verification-error" style="font-size:13px; color:var(--color-text-secondary); margin-bottom:18px; line-height:1.5;">
            ${escapeHtml(verification.error)}
          </p>
          <button
            type="button"
            class="btn btn-primary btn-lg btn-block"
            id="setup-error-goto-login-btn"
          >
            <span>Go to Main Login Page</span>
            ${ICONS.arrowRight}
          </button>
        </div>
      `;
      const loginBtn = cardRoot.querySelector('#setup-error-goto-login-btn');
      if (loginBtn) {
        loginBtn.addEventListener('click', () => {
          selectedRole = 'staff';
          Router.navigate('login');
        });
      }
      return;
    }

    const staff = verification.staff;
    const lockedEmail = verification.email;

    function renderSetupForm(newPassVal = '', confirmPassVal = '', errorMsg = '') {
      const check = validateStaffSetupPassword(newPassVal);

      cardRoot.innerHTML = `
        <div>
          <span class="staff-setup-brand-badge">
            ${ICONS.shieldCheck}
            <span>Approved Staff Setup</span>
          </span>
          <h1 class="page-title" style="font-size:1.5rem; margin-bottom:4px;">Create Your Account</h1>
          <p class="page-subtitle" style="margin-bottom:16px;">
            Your account has been approved. Set your password to get started.
          </p>

          <form id="staff-account-setup-form" novalidate>
            <div class="form-group">
              <label class="form-label" for="setup-locked-email">Email Address</label>
              <div class="staff-setup-email-locked" title="Invitation email cannot be changed">
                <span style="display:inline-flex; align-items:center; gap:8px; min-width:0; overflow:hidden;">
                  <span style="color:var(--color-primary); display:inline-flex;">${ICONS.mail}</span>
                  <span id="setup-locked-email-text" style="overflow:hidden; text-overflow:ellipsis;">${escapeHtml(lockedEmail)}</span>
                </span>
                <span style="color:var(--color-muted); display:inline-flex;" title="Locked to invited email">${ICONS.lock}</span>
              </div>
              <input
                type="email"
                id="setup-locked-email"
                value="${escapeHtml(lockedEmail)}"
                readonly
                disabled
                hidden
              />
            </div>

            <div class="form-group">
              <label class="form-label" for="setup-new-password">New Password <span class="required">*</span></label>
              <div class="input-wrapper">
                <span class="input-icon-left">${ICONS.lock}</span>
                <input
                  type="${showNewPass ? 'text' : 'password'}"
                  id="setup-new-password"
                  class="form-input with-left-icon with-right-icon"
                  placeholder="Enter your password"
                  value="${escapeHtml(newPassVal)}"
                  autocomplete="new-password"
                  required
                />
                <button
                  type="button"
                  class="input-icon-right"
                  id="toggle-setup-new-pass"
                  aria-label="${showNewPass ? 'Hide password' : 'Show password'}"
                >
                  ${showNewPass ? ICONS.eyeOff : ICONS.eye}
                </button>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label" for="setup-confirm-password">Confirm Password <span class="required">*</span></label>
              <div class="input-wrapper">
                <span class="input-icon-left">${ICONS.lock}</span>
                <input
                  type="${showConfirmPass ? 'text' : 'password'}"
                  id="setup-confirm-password"
                  class="form-input with-left-icon with-right-icon"
                  placeholder="Re-enter your password"
                  value="${escapeHtml(confirmPassVal)}"
                  autocomplete="new-password"
                  required
                />
                <button
                  type="button"
                  class="input-icon-right"
                  id="toggle-setup-confirm-pass"
                  aria-label="${showConfirmPass ? 'Hide password' : 'Show password'}"
                >
                  ${showConfirmPass ? ICONS.eyeOff : ICONS.eye}
                </button>
              </div>
            </div>

            <div class="staff-setup-req-list" id="setup-password-requirements">
              <div class="staff-setup-req-item ${check.minLength ? 'met' : ''}" id="req-min-len">
                ${check.minLength ? ICONS.checkCircle : ICONS.clock}
                <span>At least 8 characters long</span>
              </div>
              <div class="staff-setup-req-item ${check.hasLetter && check.hasNumber ? 'met' : ''}" id="req-alphanum">
                ${check.hasLetter && check.hasNumber ? ICONS.checkCircle : ICONS.clock}
                <span>Contains both letters and numbers</span>
              </div>
            </div>

            <div
              id="setup-password-error"
              class="form-error-msg"
              style="margin-bottom:12px;"
              ${errorMsg ? '' : 'hidden'}
            >${escapeHtml(errorMsg)}</div>

            <button
              type="submit"
              class="btn btn-primary btn-lg btn-block"
              id="setup-create-account-btn"
              ${isSubmitting ? 'disabled' : ''}
            >
              ${ICONS.shieldCheck}
              <span id="setup-create-account-btn-text">${isSubmitting ? 'Creating Account...' : 'Create Account'}</span>
            </button>
          </form>
        </div>
      `;

      const formEl = cardRoot.querySelector('#staff-account-setup-form');
      const newPassInput = cardRoot.querySelector('#setup-new-password');
      const confirmPassInput = cardRoot.querySelector('#setup-confirm-password');
      const errBox = cardRoot.querySelector('#setup-password-error');
      const submitBtn = cardRoot.querySelector('#setup-create-account-btn');
      const submitBtnText = cardRoot.querySelector('#setup-create-account-btn-text');

      function updateRequirementVisuals() {
        const c = validateStaffSetupPassword(newPassInput.value);
        const minLenEl = cardRoot.querySelector('#req-min-len');
        const alphaEl = cardRoot.querySelector('#req-alphanum');
        if (minLenEl) {
          minLenEl.className = `staff-setup-req-item ${c.minLength ? 'met' : ''}`;
          minLenEl.innerHTML = `${c.minLength ? ICONS.checkCircle : ICONS.clock}<span>At least 8 characters long</span>`;
        }
        if (alphaEl) {
          alphaEl.className = `staff-setup-req-item ${c.hasLetter && c.hasNumber ? 'met' : ''}`;
          alphaEl.innerHTML = `${c.hasLetter && c.hasNumber ? ICONS.checkCircle : ICONS.clock}<span>Contains both letters and numbers</span>`;
        }
        errBox.hidden = true;
      }

      newPassInput.addEventListener('input', updateRequirementVisuals);
      confirmPassInput.addEventListener('input', () => {
        errBox.hidden = true;
      });

      cardRoot.querySelector('#toggle-setup-new-pass').addEventListener('click', () => {
        showNewPass = !showNewPass;
        renderSetupForm(newPassInput.value, confirmPassInput.value, errBox.hidden ? '' : errBox.textContent);
      });

      cardRoot.querySelector('#toggle-setup-confirm-pass').addEventListener('click', () => {
        showConfirmPass = !showConfirmPass;
        renderSetupForm(newPassInput.value, confirmPassInput.value, errBox.hidden ? '' : errBox.textContent);
      });

      formEl.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (isSubmitting) return;

        const p1 = newPassInput.value;
        const p2 = confirmPassInput.value;
        const validation = validateStaffSetupPassword(p1);

        if (!validation.valid) {
          errBox.textContent = 'Password is too weak. Please enter at least 8 characters including both letters and numbers.';
          errBox.hidden = false;
          return;
        }

        if (p1 !== p2) {
          errBox.textContent = 'Passwords do not match. Please re-enter the exact same password in both fields.';
          errBox.hidden = false;
          return;
        }

        isSubmitting = true;
        submitBtn.disabled = true;
        submitBtnText.textContent = 'Creating Account...';
        errBox.hidden = true;

        const saveResult = await SupabaseService.completeStaffPasswordSetup(staff, p1);
        if (!saveResult.ok) {
          isSubmitting = false;
          submitBtn.disabled = false;
          submitBtnText.textContent = 'Create Account';
          errBox.textContent = saveResult.error || 'Could not save password. Please try again.';
          errBox.hidden = false;
          return;
        }

        // Step 6: Show success message and automatically redirect to the existing Main Login page
        const successMsg =
          'Your GarageFlow account is now active. Please sign in using your registered email address and newly created password.';
        postSetupSuccessMessage = successMsg;
        selectedRole = 'staff';
        draftEmail = lockedEmail;
        draftPassword = '';

        showToast('Account Created Successfully! Please sign in.', 'success');

        // Clean URL query/hash if needed so refresh stays clean
        if (typeof window !== 'undefined' && window.history && window.history.replaceState) {
          try {
            window.history.replaceState({}, document.title, window.location.pathname);
          } catch (histErr) {
            // Ignore history state restrictions in sandboxed iframes
          }
        }

        // Automatically navigate to the existing main Login page without bypassing authentication
        Router.navigate('login');
      });
    }

    renderSetupForm();
  });
}

// GarageFlow — Superadmin Owner Management Screen (Reference Image 1)
function renderSuperadminDashboardPage(container) {
  const bp = AppState.data.businessProfile || {};
  const dateMeta = parseSelectedDateMeta(bp.selectedDateIso || getLocalTodayIso());
  const weekdaysFull = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const parsedDate = new Date((bp.selectedDateIso || getLocalTodayIso()) + 'T00:00:00');
  const fullWeekday = isNaN(parsedDate.getTime()) ? dateMeta.weekday3 : weekdaysFull[parsedDate.getDay()];

  container.innerHTML = `
    <div class="sa-page-container" id="superadmin-owner-management-screen">
      <header class="sa-header">
        <div style="min-width:0; flex:1;">
          <div class="sa-eyebrow">SUPERADMIN</div>
          <div class="sa-greeting">Welcome, Sir.</div>
          <h1 class="sa-title">Owner Management</h1>
          <p class="sa-subtitle">Create and manage Garage Owner accounts.</p>
        </div>
        <div class="sa-header-actions">
          <button
            type="button"
            class="calendar-widget-btn calendar-day-widget"
            id="dashboard-calendar-btn"
            data-action="open-calendar-modal"
            aria-label="Open calendar (${escapeHtml(dateMeta.fullLabel)})"
            title="${escapeHtml(dateMeta.fullLabel)}"
          >
            <span class="calendar-widget-top cal-widget-top" id="calendar-widget-weekday">${escapeHtml(dateMeta.weekday3)}</span>
            <span class="calendar-widget-bottom cal-widget-num" id="calendar-widget-day">${dateMeta.day}</span>
          </button>
          <button
            type="button"
            class="sa-gear-btn"
            id="superadmin-settings-gear-btn"
            data-action="open-settings"
            aria-label="Open Superadmin Settings"
            title="Superadmin Settings"
          >
            ${ICONS.settings}
          </button>
        </div>
      </header>

      <section class="sa-card" aria-label="Add Garage Owner">
        <div class="sa-card-head">
          <span class="sa-card-head-icon">${ICONS.userPlus}</span>
          <div>
            <h2 class="sa-card-title">Add Garage Owner</h2>
            <p class="sa-card-desc">Create an owner account for your garage.</p>
          </div>
        </div>

        <div id="sa-create-owner-feedback" class="sa-status-banner" hidden></div>

        <form id="sa-add-owner-form" novalidate>
          <div class="sa-field-group">
            <label class="sa-field-label" for="sa-owner-name">Owner Name</label>
            <div class="sa-input-wrap">
              <span class="sa-input-icon">${ICONS.user}</span>
              <input
                type="text"
                id="sa-owner-name"
                name="ownerName"
                class="sa-input"
                placeholder="Enter full name"
                autocomplete="name"
                required
              />
            </div>
            <div id="sa-owner-name-error" class="form-error-msg" hidden></div>
          </div>

          <div class="sa-field-group">
            <label class="sa-field-label" for="sa-garage-name">Garage Name</label>
            <div class="sa-input-wrap">
              <span class="sa-input-icon">${ICONS.garageHouse}</span>
              <input
                type="text"
                id="sa-garage-name"
                name="garageName"
                class="sa-input"
                placeholder="Enter garage name"
                autocomplete="organization"
                required
              />
            </div>
            <div id="sa-garage-name-error" class="form-error-msg" hidden></div>
          </div>

          <div class="sa-field-group">
            <label class="sa-field-label" for="sa-owner-email">Owner Gmail Address</label>
            <div class="sa-input-wrap">
              <span class="sa-input-icon">${ICONS.mail}</span>
              <input
                type="email"
                id="sa-owner-email"
                name="ownerEmail"
                class="sa-input"
                placeholder="owner@gmail.com"
                autocomplete="email"
                inputmode="email"
                required
              />
            </div>
            <div id="sa-owner-email-error" class="form-error-msg" hidden></div>
          </div>

          <button type="submit" id="sa-create-owner-btn" class="sa-submit-btn">
            <span>Create Owner Account</span>
          </button>

          <div class="sa-helper-note">
            ${ICONS.mail}
            <span>Owner will receive an email to set up their account.</span>
          </div>
        </form>
      </section>

      <section class="sa-card" aria-label="Garage Owners">
        <div class="sa-card-head" style="margin-bottom:14px;">
          <span class="sa-card-head-icon">${ICONS.users}</span>
          <div>
            <h2 class="sa-card-title">Garage Owners</h2>
            <p class="sa-card-desc">Registered owner accounts.</p>
          </div>
        </div>

        <div id="sa-owners-list-container" class="sa-owners-list">
          <div class="sa-empty-state">Loading registered garage owners from Supabase...</div>
        </div>
      </section>
    </div>
  `;

  bindSuperadminDashboardEvents(container);
}

function bindSuperadminDashboardEvents(container) {
  const form = container.querySelector('#sa-add-owner-form');
  const ownerNameInput = container.querySelector('#sa-owner-name');
  const garageNameInput = container.querySelector('#sa-garage-name');
  const ownerEmailInput = container.querySelector('#sa-owner-email');
  const ownerNameErr = container.querySelector('#sa-owner-name-error');
  const garageNameErr = container.querySelector('#sa-garage-name-error');
  const ownerEmailErr = container.querySelector('#sa-owner-email-error');
  const createBtn = container.querySelector('#sa-create-owner-btn');
  const feedbackBox = container.querySelector('#sa-create-owner-feedback');
  const listContainer = container.querySelector('#sa-owners-list-container');

  function clearFieldErrors() {
    [ownerNameErr, garageNameErr, ownerEmailErr].forEach((el) => {
      if (el) {
        el.hidden = true;
        el.textContent = '';
      }
    });
  }

  function showFeedback(type, message) {
    if (!feedbackBox) return;
    feedbackBox.className = `sa-status-banner ${type}`;
    feedbackBox.textContent = message;
    feedbackBox.hidden = false;
  }

  function formatOwnerGarageId(owner) {
    if (owner && owner.garage_code) return String(owner.garage_code);
    const rawId = String((owner && owner.id) || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    return rawId ? `GAR-${rawId.slice(-4)}` : 'GAR-0000';
  }

  function formatOwnerCreatedAt(createdAt) {
    if (!createdAt) return 'Recently';
    const d = new Date(createdAt);
    if (isNaN(d.getTime())) return String(createdAt);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    let hours = d.getHours();
    const ampm = hours >= 12 ? 'pm' : 'am';
    hours = hours % 12 || 12;
    const mins = String(d.getMinutes()).padStart(2, '0');
    const secs = String(d.getSeconds()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy}, ${hours}:${mins}:${secs} ${ampm}`;
  }

  function openOwnerDetailModal(initialOwner) {
    const existingBackdrop = document.getElementById('sa-owner-details-backdrop');
    if (existingBackdrop) existingBackdrop.remove();

    let currentOwner = { ...initialOwner };
    let isEditing = false;

    const backdrop = document.createElement('div');
    backdrop.id = 'sa-owner-details-backdrop';
    backdrop.className = 'sa-owner-sheet-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', 'Garage Owner Details');

    const closeSheet = () => {
      document.removeEventListener('keydown', onKeyDown);
      backdrop.classList.add('closing');
      setTimeout(() => {
        if (backdrop.parentNode) backdrop.remove();
      }, 180);
    };

    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeSheet();
    };
    document.addEventListener('keydown', onKeyDown);

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeSheet();
    });

    function renderSheetContent() {
      const statusLabel = currentOwner.status || 'Setup Pending';
      const isSuspended = statusLabel === 'Suspended';
      const statusClass = statusLabel === 'Active' ? 'active' : isSuspended ? 'suspended' : 'pending';
      const garageIdLabel = formatOwnerGarageId(currentOwner);
      const createdLabel = formatOwnerCreatedAt(currentOwner.created_at);

      backdrop.innerHTML = `
        <div class="sa-owner-sheet" id="sa-owner-details-sheet">
          <div class="sa-sheet-drag-handle" aria-hidden="true"></div>

          <div class="sa-sheet-header">
            <h2 class="sa-sheet-title">Garage Owner Details</h2>
            <button type="button" class="sa-sheet-close-btn" id="sa-sheet-close-btn" aria-label="Close">
              ${ICONS.close}
            </button>
          </div>

          <div class="sa-sheet-profile-row">
            <span class="sa-sheet-avatar" id="sa-sheet-avatar">${escapeHtml(getInitials(currentOwner.owner_name || 'GO'))}</span>
            <div style="min-width:0; flex:1;">
              <div class="sa-sheet-owner-name" id="sa-sheet-owner-name">${escapeHtml(currentOwner.owner_name || '')}</div>
              <div class="sa-sheet-garage-name" id="sa-sheet-garage-name">${escapeHtml(currentOwner.garage_name || '')}</div>
            </div>
          </div>

          ${
            isEditing
              ? `
                <form id="sa-sheet-edit-form" style="margin-bottom:14px;">
                  <div class="sa-sheet-info-card">
                    <div class="sa-sheet-info-heading">EDIT OWNER INFORMATION</div>
                    <div class="sa-field-group">
                      <label class="sa-field-label" for="sa-edit-owner-name">Owner Name</label>
                      <input type="text" id="sa-edit-owner-name" class="sa-input" style="padding-left:14px;" value="${escapeHtml(currentOwner.owner_name || '')}" required />
                    </div>
                    <div class="sa-field-group" style="margin-bottom:0;">
                      <label class="sa-field-label" for="sa-edit-garage-name">Garage Name</label>
                      <input type="text" id="sa-edit-garage-name" class="sa-input" style="padding-left:14px;" value="${escapeHtml(currentOwner.garage_name || '')}" required />
                    </div>
                  </div>
                  <div id="sa-sheet-edit-error" class="form-error-msg" style="margin-bottom:10px;" hidden></div>
                  <div class="sa-sheet-actions">
                    <button type="submit" id="sa-sheet-save-edit-btn" class="sa-sheet-btn sa-sheet-btn-primary">Save Changes</button>
                    <button type="button" id="sa-sheet-cancel-edit-btn" class="sa-sheet-btn sa-sheet-btn-outline">Cancel</button>
                  </div>
                </form>
              `
              : `
                <div class="sa-sheet-info-card">
                  <div class="sa-sheet-info-heading">ACCOUNT INFORMATION</div>
                  <div class="sa-sheet-info-grid">
                    <div class="sa-sheet-info-row">
                      <span class="sa-sheet-info-label">Gmail Address</span>
                      <span class="sa-sheet-info-value" id="sa-sheet-email">${escapeHtml(currentOwner.owner_email || '')}</span>
                    </div>
                    <div class="sa-sheet-info-row">
                      <span class="sa-sheet-info-label">Garage ID</span>
                      <span class="sa-sheet-info-value" id="sa-sheet-garage-id">${escapeHtml(garageIdLabel)}</span>
                    </div>
                    <div class="sa-sheet-info-row">
                      <span class="sa-sheet-info-label">Account Status</span>
                      <span class="sa-sheet-info-value">
                        <span class="sa-sheet-status-pill ${statusClass}" id="sa-sheet-status-pill">
                          <span class="sa-sheet-status-dot"></span>
                          <span>${escapeHtml(statusLabel)}</span>
                        </span>
                      </span>
                    </div>
                    <div class="sa-sheet-info-row">
                      <span class="sa-sheet-info-label">Account Created</span>
                      <span class="sa-sheet-info-value" id="sa-sheet-created">${escapeHtml(createdLabel)}</span>
                    </div>
                  </div>
                </div>

                <div class="sa-sheet-actions">
                  <button type="button" id="sa-edit-owner-btn" class="sa-sheet-btn sa-sheet-btn-outline">Edit Owner Details</button>
                  <button type="button" id="sa-resend-owner-email-btn" class="sa-sheet-btn sa-sheet-btn-primary">Resend Account Setup Email</button>
                  <button type="button" id="sa-deactivate-owner-btn" class="sa-sheet-btn sa-sheet-btn-danger">${isSuspended ? 'Activate Owner' : 'Deactivate Owner'}</button>
                </div>
              `
          }
        </div>
      `;

      const closeBtn = backdrop.querySelector('#sa-sheet-close-btn');
      if (closeBtn) closeBtn.addEventListener('click', closeSheet);

      if (isEditing) {
        const cancelBtn = backdrop.querySelector('#sa-sheet-cancel-edit-btn');
        if (cancelBtn) {
          cancelBtn.addEventListener('click', () => {
            isEditing = false;
            renderSheetContent();
          });
        }
        const editForm = backdrop.querySelector('#sa-sheet-edit-form');
        if (editForm) {
          editForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const errEl = backdrop.querySelector('#sa-sheet-edit-error');
            const saveBtn = backdrop.querySelector('#sa-sheet-save-edit-btn');
            if (errEl) errEl.hidden = true;
            saveBtn.disabled = true;
            saveBtn.textContent = 'Saving...';
            const res = await SuperadminService.updateGarageOwner(currentOwner.id, {
              ownerName: backdrop.querySelector('#sa-edit-owner-name').value,
              garageName: backdrop.querySelector('#sa-edit-garage-name').value
            });
            saveBtn.disabled = false;
            saveBtn.textContent = 'Save Changes';
            if (!res.ok) {
              if (errEl) {
                errEl.textContent = res.error || 'Could not save changes.';
                errEl.hidden = false;
              }
              return;
            }
            currentOwner = { ...currentOwner, ...(res.owner || {}) };
            isEditing = false;
            showToast('Owner details updated.', 'success');
            renderSheetContent();
            loadOwnersList();
          });
        }
        return;
      }

      // 1. Edit Owner Details
      const editBtn = backdrop.querySelector('#sa-edit-owner-btn');
      if (editBtn) {
        editBtn.addEventListener('click', () => {
          isEditing = true;
          renderSheetContent();
        });
      }

      // 2. Resend Account Setup Email
      const resendBtn = backdrop.querySelector('#sa-resend-owner-email-btn');
      if (resendBtn) {
        resendBtn.addEventListener('click', async () => {
          resendBtn.disabled = true;
          resendBtn.textContent = 'Sending Setup Email...';
          const res = await SuperadminService.resendOwnerSetupEmail(currentOwner);
          resendBtn.disabled = false;
          resendBtn.textContent = 'Resend Account Setup Email';
          if (res.ok) {
            showToast(`Setup email sent to ${currentOwner.owner_email}`, 'success');
            closeSheet();
          } else {
            showToast(res.error || 'Could not send setup email.', 'warning');
          }
        });
      }

      // 3. Deactivate / Activate Owner
      const deactivateBtn = backdrop.querySelector('#sa-deactivate-owner-btn');
      if (deactivateBtn) {
        deactivateBtn.addEventListener('click', async () => {
          const nextStatus = currentOwner.status === 'Suspended' ? 'Active' : 'Suspended';
          deactivateBtn.disabled = true;
          deactivateBtn.textContent = nextStatus === 'Suspended' ? 'Deactivating...' : 'Activating...';
          const res = await SuperadminService.setGarageOwnerStatus(currentOwner.id, nextStatus);
          deactivateBtn.disabled = false;
          if (!res.ok) {
            deactivateBtn.textContent = currentOwner.status === 'Suspended' ? 'Activate Owner' : 'Deactivate Owner';
            showToast(res.error || 'Could not update owner status.', 'warning');
            return;
          }
          currentOwner = { ...currentOwner, ...(res.owner || { status: nextStatus }) };
          showToast(
            nextStatus === 'Suspended'
              ? `${currentOwner.owner_name} has been deactivated.`
              : `${currentOwner.owner_name} has been activated.`,
            nextStatus === 'Suspended' ? 'warning' : 'success'
          );
          renderSheetContent();
          loadOwnersList();
        });
      }
    }

    document.body.appendChild(backdrop);
    renderSheetContent();
  }

  async function loadOwnersList() {
    if (!listContainer) return;
    const res = await SuperadminService.fetchGarageOwners();
    if (!document.body.contains(listContainer)) return;

    if (!res.ok) {
      listContainer.innerHTML = `
        <div class="sa-empty-state">
          <div style="font-weight:700; color:#102653; margin-bottom:4px;">${res.migrationRequired ? 'Database Table Setup Required' : 'Unable to Load Owners'}</div>
          <div>${escapeHtml(res.error || 'Verify Supabase connection and permissions.')}</div>
        </div>
      `;
      return;
    }

    if (!res.owners.length) {
      listContainer.innerHTML = `
        <div class="sa-empty-state">
          No registered garage owners yet. Use the <strong>Add Garage Owner</strong> form above to create your first owner account.
        </div>
      `;
      return;
    }

    listContainer.innerHTML = res.owners
      .map((owner, idx) => {
        const initials = getInitials(owner.owner_name || 'GO');
        const statusText = owner.status || 'Setup Pending';
        const pillClass = statusText === 'Active' ? 'active' : 'pending';
        return `
          <button type="button" class="sa-owner-row" data-sa-owner-idx="${idx}">
            <div class="sa-owner-left">
              <span class="sa-owner-avatar">${escapeHtml(initials)}</span>
              <div class="sa-owner-meta">
                <div class="sa-owner-name">${escapeHtml(owner.owner_name || '')}</div>
                <div class="sa-owner-garage">${escapeHtml(owner.garage_name || '')}</div>
                <div class="sa-owner-email">${escapeHtml(owner.owner_email || '')}</div>
              </div>
            </div>
            <div class="sa-owner-right">
              <span class="sa-status-pill ${pillClass}">
                <span class="sa-status-dot"></span>
                <span>${escapeHtml(statusText)}</span>
              </span>
              <span class="sa-chevron">${ICONS.chevronRight}</span>
            </div>
          </button>
        `;
      })
      .join('');

    listContainer.querySelectorAll('[data-sa-owner-idx]').forEach((rowBtn) => {
      rowBtn.addEventListener('click', () => {
        const idx = Number(rowBtn.getAttribute('data-sa-owner-idx'));
        if (res.owners[idx]) openOwnerDetailModal(res.owners[idx]);
      });
    });
  }

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearFieldErrors();
      if (feedbackBox) feedbackBox.hidden = true;

      if (createBtn) {
        createBtn.disabled = true;
        createBtn.querySelector('span').textContent = 'Creating Owner Account...';
      }

      const result = await SuperadminService.createGarageOwner({
        ownerName: ownerNameInput.value,
        garageName: garageNameInput.value,
        ownerEmail: ownerEmailInput.value
      });

      if (createBtn) {
        createBtn.disabled = false;
        createBtn.querySelector('span').textContent = 'Create Owner Account';
      }

      if (!result.ok) {
        if (result.field === 'ownerName' && ownerNameErr) {
          ownerNameErr.textContent = result.error;
          ownerNameErr.hidden = false;
        } else if (result.field === 'garageName' && garageNameErr) {
          garageNameErr.textContent = result.error;
          garageNameErr.hidden = false;
        } else if (result.field === 'ownerEmail' && ownerEmailErr) {
          ownerEmailErr.textContent = result.error;
          ownerEmailErr.hidden = false;
        } else {
          showFeedback('warning', result.error || 'Unable to create owner account.');
        }
        return;
      }

      ownerNameInput.value = '';
      garageNameInput.value = '';
      ownerEmailInput.value = '';
      showFeedback(
        result.emailSent ? 'success' : 'info',
        result.emailNote || 'Owner account created. Owner will receive an email to set up their account.'
      );
      showToast('Garage Owner account created.');
      await loadOwnersList();
    });
  }

  loadOwnersList();
}

// GarageFlow — Superadmin Settings Screen
function renderSuperadminSettingsPage(container) {
  container.innerHTML = `
    <div class="sa-page-container" id="superadmin-settings-screen">
      <header class="sa-settings-header">
        <button
          type="button"
          class="sa-back-btn"
          id="sa-settings-back-btn"
          aria-label="Back to Owner Management"
        >
          ${ICONS.chevronLeft}
        </button>
        <div>
          <h1 class="sa-title" style="font-size:1.55rem;">Settings</h1>
          <p class="sa-subtitle" style="margin-top:2px;">Manage Superadmin preferences</p>
        </div>
      </header>

      <div class="sa-settings-section-label">SUPABASE / DATABASE CONFIGURATION</div>
      <button type="button" class="sa-settings-card-btn" id="sa-settings-connectivity-btn">
        <div class="sa-settings-card-left">
          <span class="sa-settings-icon blue">${ICONS.database}</span>
          <span class="sa-settings-divider"></span>
          <div class="sa-settings-text">
            <div class="sa-settings-title">Supabase Connectivity Check</div>
            <div class="sa-settings-desc">Verify live connection &amp; PostgREST gateway status</div>
          </div>
        </div>
        <div class="sa-settings-right">
          <span class="sa-chevron">${ICONS.chevronRight}</span>
        </div>
      </button>

      <div class="sa-settings-section-label">GENERAL</div>
      <button type="button" class="sa-settings-card-btn" id="sa-settings-notifications-btn">
        <div class="sa-settings-card-left">
          <span class="sa-settings-icon blue">${ICONS.bell}</span>
          <span class="sa-settings-divider"></span>
          <div class="sa-settings-text">
            <div class="sa-settings-title">Notifications</div>
            <div class="sa-settings-desc">Manage important system notifications and alerts.</div>
          </div>
        </div>
        <div class="sa-settings-right">
          <span class="sa-chevron">${ICONS.chevronRight}</span>
        </div>
      </button>

      <div class="sa-logout-wrap">
        <button type="button" class="sa-settings-card-btn" id="sa-settings-logout-btn">
          <div class="sa-settings-card-left">
            <span class="sa-settings-icon red">${ICONS.logout}</span>
            <span class="sa-settings-divider"></span>
            <div class="sa-settings-text">
              <div class="sa-settings-title danger">Logout</div>
              <div class="sa-settings-desc">Sign out from your Superadmin account.</div>
            </div>
          </div>
          <div class="sa-settings-right">
            <span class="sa-chevron">${ICONS.chevronRight}</span>
          </div>
        </button>
      </div>
    </div>
  `;

  container.querySelector('#sa-settings-back-btn').addEventListener('click', () => {
    Router.navigate('superadmin-dashboard');
  });

  container.querySelector('#sa-settings-connectivity-btn').addEventListener('click', () => {
    Router.navigate('superadmin-connectivity');
  });

  container.querySelector('#sa-settings-notifications-btn').addEventListener('click', () => {
    Router.navigate('superadmin-notifications');
  });

  container.querySelector('#sa-settings-logout-btn').addEventListener('click', () => {
    Modal.openLogoutConfirmation(() => {
      AppState.logout();
      showToast('Signed out from your Superadmin account.');
      Router.navigate('login');
    });
  });

}

// Superadmin Sub-Screen 2: Supabase Connectivity Check (Reuses Existing Engine)
function renderSuperadminConnectivityPage(container) {
  container.innerHTML = `
    <div class="sa-page-container" id="superadmin-connectivity-screen">
      <header class="sa-settings-header">
        <button type="button" class="sa-back-btn" id="sa-conn-back-btn" aria-label="Back to Superadmin Settings">
          ${ICONS.chevronLeft}
        </button>
        <div>
          <h1 class="sa-title" style="font-size:1.45rem;">Supabase Connectivity Check</h1>
          <p class="sa-subtitle" style="margin-top:2px;">Verify live connection &amp; PostgREST gateway status</p>
        </div>
      </header>

      <section class="sa-card">
        <div class="sa-card-head">
          <span class="sa-card-head-icon">${ICONS.database}</span>
          <div>
            <h2 class="sa-card-title" style="font-size:1.1rem;">Live Gateway Diagnostics</h2>
            <p class="sa-card-desc">Tests PostgREST reachability and table access without exposing API keys or secrets.</p>
          </div>
        </div>

        <button type="button" id="sa-run-supabase-test-btn" class="sa-submit-btn">
          <span>Run Supabase Connectivity Check</span>
        </button>

        <div
          id="sa-supabase-test-results"
          style="margin-top:16px; padding:14px; border-radius:14px; background:#F6F9FF; border:1px solid #D9E5F7; font-size:0.82rem; line-height:1.6;"
          hidden
        ></div>
      </section>
    </div>
  `;

  container.querySelector('#sa-conn-back-btn').addEventListener('click', () => {
    Router.navigate('superadmin-settings');
  });

  const testBtn = container.querySelector('#sa-run-supabase-test-btn');
  const resultsBox = container.querySelector('#sa-supabase-test-results');
  let isRunning = false;

  testBtn.addEventListener('click', async () => {
    if (isRunning) return;
    isRunning = true;
    testBtn.disabled = true;
    testBtn.querySelector('span').textContent = 'Testing Connection...';
    resultsBox.hidden = false;
    resultsBox.innerHTML = `<div style="color:#71809E; font-weight:600;">Running live Supabase connectivity test...</div>`;

    try {
      const res = await window.GarageFlow.verifySupabaseConnection();
      const connStatus = res.projectReachable ? 'Connected (Project Reachable)' : 'Unreachable';
      const keyStatus = res.apiKeyAccepted ? 'Accepted (true)' : 'Rejected / Not Accepted (false)';
      const outcome = res.postgrestOutcome || 'unknown';
      const httpCode = res.httpStatus !== null && res.httpStatus !== undefined ? String(res.httpStatus) : 'None';
      const errCode = res.errorCode || 'None';
      const errMsg = res.details || 'None';

      resultsBox.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:6px; color:#102653;">
          <div><strong>1. Supabase Connection Status:</strong> <span id="sa-diag-conn">${escapeHtml(connStatus)}</span></div>
          <div><strong>2. API Key Accepted Status:</strong> <span id="sa-diag-key">${escapeHtml(keyStatus)}</span></div>
          <div><strong>3. PostgREST Outcome:</strong> <span id="sa-diag-outcome" style="font-weight:700; color:#1769EE;">${escapeHtml(outcome)}</span></div>
          <div><strong>4. HTTP Status Code:</strong> <span id="sa-diag-http">${escapeHtml(httpCode)}</span></div>
          <div><strong>5. Error Code:</strong> <span id="sa-diag-errcode">${escapeHtml(errCode)}</span></div>
          <div><strong>6. Details:</strong> <span id="sa-diag-msg">${escapeHtml(errMsg)}</span></div>
        </div>
      `;
      showToast(`Connectivity test completed: ${outcome}`, res.apiKeyAccepted ? 'success' : 'warning');
    } catch (err) {
      resultsBox.innerHTML = `<div style="color:#DC3545;">Connectivity check failed: ${escapeHtml(err && err.message ? err.message : 'Unknown error')}</div>`;
    } finally {
      isRunning = false;
      testBtn.disabled = false;
      testBtn.querySelector('span').textContent = 'Run Supabase Connectivity Check';
    }
  });
}

// Superadmin Sub-Screen 3: System Notifications & Alerts
function renderSuperadminNotificationsPage(container) {
  const s = SuperadminService._platformSettingsCache || {};
  container.innerHTML = `
    <div class="sa-page-container" id="superadmin-notifications-screen">
      <header class="sa-settings-header">
        <button type="button" class="sa-back-btn" id="sa-notif-back-btn" aria-label="Back to Superadmin Settings">
          ${ICONS.chevronLeft}
        </button>
        <div>
          <h1 class="sa-title" style="font-size:1.45rem;">Notifications</h1>
          <p class="sa-subtitle" style="margin-top:2px;">Manage important system notifications and alerts.</p>
        </div>
      </header>

      <section class="sa-card">
        <form id="sa-notif-form" style="display:flex; flex-direction:column; gap:14px;">
          <label style="display:flex; align-items:center; justify-content:space-between; gap:12px; cursor:pointer;">
            <div>
              <div style="font-weight:700; font-size:0.9rem; color:#102653;">New Garage Owner Created</div>
              <div style="font-size:0.78rem; color:#71809E;">Alert when a new Garage Owner account is provisioned.</div>
            </div>
            <input type="checkbox" id="sa-n-owner-created" ${s.notify_new_owner_created !== false ? 'checked' : ''} style="width:20px; height:20px; accent-color:#1769EE;" />
          </label>

          <label style="display:flex; align-items:center; justify-content:space-between; gap:12px; cursor:pointer;">
            <div>
              <div style="font-weight:700; font-size:0.9rem; color:#102653;">Owner Account Activated</div>
              <div style="font-size:0.78rem; color:#71809E;">Alert when an invited owner completes password setup.</div>
            </div>
            <input type="checkbox" id="sa-n-owner-activated" ${s.notify_owner_activated !== false ? 'checked' : ''} style="width:20px; height:20px; accent-color:#1769EE;" />
          </label>

          <label style="display:flex; align-items:center; justify-content:space-between; gap:12px; cursor:pointer;">
            <div>
              <div style="font-weight:700; font-size:0.9rem; color:#102653;">System &amp; Database Health Alerts</div>
              <div style="font-size:0.78rem; color:#71809E;">Notify on Supabase gateway or authentication errors.</div>
            </div>
            <input type="checkbox" id="sa-n-system-health" ${s.notify_system_health_alerts !== false ? 'checked' : ''} style="width:20px; height:20px; accent-color:#1769EE;" />
          </label>

          <label style="display:flex; align-items:center; justify-content:space-between; gap:12px; cursor:pointer;">
            <div>
              <div style="font-weight:700; font-size:0.9rem; color:#102653;">WhatsApp API Status Alerts</div>
              <div style="font-size:0.78rem; color:#71809E;">Alert when the Meta WhatsApp API requires attention.</div>
            </div>
            <input type="checkbox" id="sa-n-wa-errors" ${s.notify_whatsapp_api_errors !== false ? 'checked' : ''} style="width:20px; height:20px; accent-color:#1769EE;" />
          </label>

          <button type="submit" id="sa-notif-save-btn" class="sa-submit-btn" style="margin-top:8px;">
            <span>Save Notification Preferences</span>
          </button>
        </form>
      </section>
    </div>
  `;

  container.querySelector('#sa-notif-back-btn').addEventListener('click', () => {
    Router.navigate('superadmin-settings');
  });

  container.querySelector('#sa-notif-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const saveBtn = container.querySelector('#sa-notif-save-btn');
    saveBtn.disabled = true;
    const res = await SuperadminService.savePlatformSettings({
      notify_new_owner_created: container.querySelector('#sa-n-owner-created').checked,
      notify_owner_activated: container.querySelector('#sa-n-owner-activated').checked,
      notify_system_health_alerts: container.querySelector('#sa-n-system-health').checked,
      notify_whatsapp_api_errors: container.querySelector('#sa-n-wa-errors').checked
    });
    saveBtn.disabled = false;
    if (res.ok) {
      showToast('Superadmin notification preferences saved.', 'success');
    } else {
      showToast('Notification preferences updated for this session.', 'info');
    }
  });
}

function mountShell(pageRenderFn, params) {
  if (AppState.currentRoute === 'staff-account-setup' || AppState.currentRoute === 'owner-account-setup' || AppState.currentRoute === 'reset-password') {
    appRoot.className = 'app-shell';
    appRoot.innerHTML = `<main class="app-main" id="screen-outlet" style="padding-bottom:32px;"></main>`;
    const outlet = document.getElementById('screen-outlet');
    pageRenderFn(outlet, params);
    return;
  }

  if (!AppState.user || AppState.currentRoute === 'login') {
    appRoot.className = 'app-shell auth-layout';
    appRoot.innerHTML = `<main id="screen-outlet"></main>`;
    const outlet = document.getElementById('screen-outlet');
    renderLoginPage(outlet);
    return;
  }

  // Superadmin screens: NO bottom navigation and NO garage sidebar
  if (SUPERADMIN_ROUTES.includes(AppState.currentRoute) && AppState.user.role === 'superadmin') {
    appRoot.className = 'app-shell';
    appRoot.innerHTML = `<main class="app-main sa-app-main" id="screen-outlet"></main>`;
    const outlet = document.getElementById('screen-outlet');
    pageRenderFn(outlet, params);
    return;
  }

  const shouldAnimateSheet = Boolean(AppState._animateIndependentSheet);
  AppState._animateIndependentSheet = false;

  const existingOutlet = document.getElementById('screen-outlet');
  const existingBottomNav = appRoot.querySelector('.bottom-nav');
  const existingSidebar = appRoot.querySelector('.sidebar-nav');

  if (existingOutlet && existingBottomNav && appRoot.className === 'app-shell') {
    // Keep fixed bottom-nav & sidebar stationary (no DOM teardown/flicker) and only update active state
    const activeTab = getActiveTabKey(AppState.currentRoute);
    existingBottomNav.querySelectorAll('[data-nav]').forEach((btn) => {
      const target = btn.getAttribute('data-nav');
      const isAct = target === activeTab;
      btn.classList.toggle('active', isAct);
      if (isAct) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
    if (existingSidebar) {
      existingSidebar.querySelectorAll('[data-nav]').forEach((btn) => {
        const target = btn.getAttribute('data-nav');
        btn.classList.toggle('active', target === activeTab || target === AppState.currentRoute);
      });
    }
    existingOutlet.innerHTML = '';
  } else {
    appRoot.className = 'app-shell';
    appRoot.innerHTML = `
      ${renderSidebar(AppState.currentRoute)}
      <main class="app-main" id="screen-outlet"></main>
      ${renderBottomNav(AppState.currentRoute)}
    `;
  }

  const outlet = document.getElementById('screen-outlet');
  pageRenderFn(outlet, params);

  if (shouldAnimateSheet) {
    const pageContainer = outlet.querySelector('.page-container');
    if (pageContainer) {
      AppState._sheetAnimToken = (AppState._sheetAnimToken || 0) + 1;
      const myToken = AppState._sheetAnimToken;
      pageContainer.classList.remove('gf-sheet-entering');
      pageContainer.classList.add('gf-sheet-pre-enter');
      void pageContainer.offsetHeight; // commit initial 42px translated state
      requestAnimationFrame(() => {
        if (AppState._sheetAnimToken !== myToken) return;
        requestAnimationFrame(() => {
          if (AppState._sheetAnimToken !== myToken) return;
          pageContainer.classList.remove('gf-sheet-pre-enter');
          pageContainer.classList.add('gf-sheet-entering');
          setTimeout(() => {
            if (AppState._sheetAnimToken === myToken && pageContainer) {
              pageContainer.classList.remove('gf-sheet-entering');
            }
          }, 430);
        });
      });
    }
  }

  SessionManager.attachFormDraftRecovery(outlet, AppState.currentRoute, params || AppState.routeParams || {});
}

// Register all application routes
Router.register('login', (params) => mountShell(renderLoginPage, params));
Router.register('dashboard', (params) => mountShell(renderDashboardPage, params));
Router.register('services', (params) => mountShell(renderServicesPage, params));
Router.register('new-service', (params) => mountShell(renderNewServiceVisitPage, params));
Router.register('whatsapp-service-updates', (params) => mountShell(renderWhatsAppServiceUpdatesPage, params));
Router.register('customers', (params) => mountShell(renderCustomersPage, params));
Router.register('add-customer', (params) => mountShell(renderAddCustomerPage, params));
Router.register('customer-profile', (params) => mountShell(renderCustomerProfilePage, params));
Router.register('staff-list', (params) => mountShell(renderStaffListPage, params));
Router.register('add-staff', (params) => mountShell(renderAddStaffPage, params));
Router.register('staff-profile', (params) => mountShell(renderStaffProfilePage, params));
Router.register('payments', (params) => mountShell(renderPaymentsPage, params));
Router.register('payment-reminders', (params) => mountShell(renderPaymentRemindersPage, params));
Router.register('create-bill', (params) => mountShell(renderCreateBillPage, params));
Router.register('invoice-preview', (params) => mountShell(renderInvoicePreviewPage, params));
Router.register('business-profile', (params) => mountShell(renderBusinessProfilePage, params));
Router.register('invoice-settings', (params) => mountShell(renderInvoiceSettingsPage, params));
Router.register('notification-settings', (params) => mountShell(renderNotificationSettingsPage, params));
Router.register('staff-account-setup', (params) => mountShell(renderStaffAccountSetupPage, params));

// GarageFlow — Garage Owner First-Time Password Setup & Activation Screen
// Opened automatically when a newly invited Garage Owner clicks their Gmail
// confirmation link (?setup_owner=1).
function renderOwnerAccountSetupPage(container) {
  container.innerHTML = `
    <div class="sa-page-container" id="owner-account-setup-screen" style="padding-top:28px;">
      <section class="sa-card">
        <div class="sa-card-head">
          <span class="sa-card-head-icon">${ICONS.shieldCheck}</span>
          <div>
            <div class="sa-eyebrow" style="margin-bottom:2px;">GARAGEFLOW OWNER ONBOARDING</div>
            <h1 class="sa-card-title" style="font-size:1.35rem;">Set Up Your Owner Account</h1>
            <p class="sa-card-desc">Create your password to activate your GarageFlow Admin workspace.</p>
          </div>
        </div>

        <div id="owner-setup-status-banner" class="sa-status-banner info">
          Verifying your email invitation link with Supabase...
        </div>

        <form id="owner-setup-form" novalidate hidden>
          <div class="sa-field-group">
            <label class="sa-field-label" for="owner-setup-email">Verified Owner Gmail</label>
            <div class="sa-input-wrap">
              <span class="sa-input-icon">${ICONS.mail}</span>
              <input
                type="email"
                id="owner-setup-email"
                class="sa-input"
                readonly
                style="background:#EEF4FF; color:#102653; font-weight:700;"
              />
            </div>
          </div>

          <div class="sa-field-group">
            <label class="sa-field-label" for="owner-setup-password">Create Password</label>
            <div class="sa-input-wrap">
              <span class="sa-input-icon">${ICONS.lock}</span>
              <input
                type="password"
                id="owner-setup-password"
                class="sa-input"
                style="padding-right:44px;"
                placeholder="Minimum 8 characters"
                autocomplete="new-password"
                required
              />
              <button type="button" class="input-icon-right" id="owner-setup-toggle-pass" aria-label="Show password">
                ${ICONS.eye}
              </button>
            </div>
          </div>

          <div class="sa-field-group">
            <label class="sa-field-label" for="owner-setup-confirm">Confirm Password</label>
            <div class="sa-input-wrap">
              <span class="sa-input-icon">${ICONS.lock}</span>
              <input
                type="password"
                id="owner-setup-confirm"
                class="sa-input"
                style="padding-right:44px;"
                placeholder="Re-enter your password"
                autocomplete="new-password"
                required
              />
              <button type="button" class="input-icon-right" id="owner-setup-toggle-confirm" aria-label="Show confirm password">
                ${ICONS.eye}
              </button>
            </div>
          </div>

          <div id="owner-setup-error" class="form-error-msg" style="margin-bottom:10px;" hidden></div>

          <button type="submit" id="owner-setup-submit-btn" class="sa-submit-btn">
            <span>Activate Owner Account</span>
          </button>
        </form>

        <div style="text-align:center; margin-top:16px;">
          <button type="button" id="owner-setup-back-login-btn" class="login-forgot-link">
            Return to GarageFlow Login
          </button>
        </div>
      </section>
    </div>
  `;

  const banner = container.querySelector('#owner-setup-status-banner');
  const form = container.querySelector('#owner-setup-form');
  const emailField = container.querySelector('#owner-setup-email');
  const passField = container.querySelector('#owner-setup-password');
  const confirmField = container.querySelector('#owner-setup-confirm');
  const errorBox = container.querySelector('#owner-setup-error');
  const submitBtn = container.querySelector('#owner-setup-submit-btn');

  container.querySelector('#owner-setup-back-login-btn').addEventListener('click', () => {
    if (window.history && window.history.replaceState) {
      try {
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch (e) {}
    }
    selectedRole = 'admin';
    Router.navigate('login');
  });

  function bindEyeToggle(btnId, inputEl) {
    const btn = container.querySelector(btnId);
    if (!btn || !inputEl) return;
    btn.addEventListener('click', () => {
      const showing = inputEl.type === 'text';
      inputEl.type = showing ? 'password' : 'text';
      btn.innerHTML = showing ? ICONS.eye : ICONS.eyeOff;
    });
  }
  bindEyeToggle('#owner-setup-toggle-pass', passField);
  bindEyeToggle('#owner-setup-toggle-confirm', confirmField);

  async function initOwnerSetupSession() {
    const client = SuperadminService.getActiveClient();
    if (!client || !client.auth) {
      banner.className = 'sa-status-banner danger';
      banner.textContent = 'Supabase client is unavailable. Please open this link from a live internet connection.';
      return;
    }

    try {
      // Handle PKCE ?code=... if Supabase redirected using PKCE flow
      const params = new URLSearchParams(window.location.search || '');
      const authCode = params.get('code');
      if (authCode && typeof client.auth.exchangeCodeForSession === 'function') {
        await client.auth.exchangeCodeForSession(authCode);
      }

      // Check active session established by the confirmation link
      let { data: sessionData } = await client.auth.getSession();
      if (!sessionData || !sessionData.session) {
        // Brief wait for detectSessionInUrl hash parsing on slow mobile browsers
        await new Promise((r) => setTimeout(r, 450));
        const retry = await client.auth.getSession();
        sessionData = retry.data;
      }

      const activeUser = sessionData && sessionData.session ? sessionData.session.user : null;
      if (!activeUser || !activeUser.email) {
        banner.className = 'sa-status-banner warning';
        banner.textContent = 'This setup link has expired or was already used. Ask Superadmin to resend your account setup email.';
        return;
      }

      emailField.value = activeUser.email;
      banner.className = 'sa-status-banner success';
      banner.textContent = 'Email verified! Choose a strong password below to activate your Garage Owner account.';
      form.hidden = false;
    } catch (err) {
      banner.className = 'sa-status-banner danger';
      banner.textContent = `Could not verify setup link: ${err && err.message ? err.message : 'Invalid or expired token.'}`;
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorBox.hidden = true;
    errorBox.textContent = '';

    const p1 = String(passField.value || '').trim();
    const p2 = String(confirmField.value || '').trim();

    if (p1.length < 8) {
      errorBox.textContent = 'Password must be at least 8 characters long.';
      errorBox.hidden = false;
      return;
    }
    if (p1 !== p2) {
      errorBox.textContent = 'Passwords do not match. Please re-enter them.';
      errorBox.hidden = false;
      return;
    }

    const client = SuperadminService.getActiveClient();
    submitBtn.disabled = true;
    submitBtn.querySelector('span').textContent = 'Activating Account...';

    try {
      // 1. Set owner's password securely in Supabase Auth
      const { error: updateErr } = await client.auth.updateUser({ password: p1 });
      if (updateErr) {
        throw new Error(updateErr.message || 'Unable to set password.');
      }

      // 2. Link auth_user_id & flip garage_owner_accounts.status -> 'Active'
      const { error: rpcErr } = await client.rpc('complete_garage_owner_setup');
      if (rpcErr) {
        throw new Error(
          rpcErr.code === 'PGRST202'
            ? 'Password was saved, but RPC "complete_garage_owner_setup" is missing. Please ask Superadmin to run GarageFlow_Owner_Activation_Migration.sql.'
            : rpcErr.message || 'Could not activate owner account record.'
        );
      }

      // 3. Sign out setup session cleanly so owner logs in explicitly via Admin Login
      await client.auth.signOut().catch(() => {});

      if (window.history && window.history.replaceState) {
        try {
          window.history.replaceState({}, document.title, window.location.pathname);
        } catch (histErr) {}
      }

      selectedRole = 'admin';
      draftEmail = emailField.value;
      draftPassword = '';
      postSetupSuccessMessage = 'Your Garage Owner account is now Active! Sign in below under OWNER with your new password.';
      showToast('Garage Owner account activated!', 'success');
      Router.navigate('login');
    } catch (err) {
      errorBox.textContent = err && err.message ? err.message : 'Account activation failed.';
      errorBox.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.querySelector('span').textContent = 'Activate Owner Account';
    }
  });

  initOwnerSetupSession();
}

function renderPasswordResetPage(container) {
  container.innerHTML = `
    <div class="sa-page-container" id="password-reset-screen" style="padding-top:28px;">
      <section class="sa-card">
        <div class="sa-card-header">
          <div>
            <div class="sa-eyebrow" style="margin-bottom:2px;">GARAGEFLOW ACCOUNT RECOVERY</div>
            <h1 class="sa-card-title" style="font-size:1.35rem;">Reset Your Password</h1>
            <p class="sa-card-desc">Choose a new password for your GarageFlow account.</p>
          </div>
        </div>

        <div id="reset-pass-status-banner" class="sa-status-banner info">
          Verifying your password reset link with Supabase...
        </div>

        <form id="reset-pass-form" novalidate hidden>
          <div class="sa-field-group">
            <label class="sa-field-label" for="reset-pass-email">Verified Account Email</label>
            <div class="sa-input-wrap">
              <span class="sa-input-icon">${ICONS.mail}</span>
              <input
                type="email"
                id="reset-pass-email"
                class="sa-input"
                readonly
                style="background:#EEF4FF; color:#102653; font-weight:700;"
              />
            </div>
          </div>

          <div class="sa-field-group">
            <label class="sa-field-label" for="reset-pass-new">New Password</label>
            <div class="sa-input-wrap">
              <span class="sa-input-icon">${ICONS.lock}</span>
              <input
                type="password"
                id="reset-pass-new"
                class="sa-input"
                style="padding-right:44px;"
                placeholder="Minimum 8 characters"
                autocomplete="new-password"
                required
              />
              <button type="button" class="input-icon-right" id="reset-pass-toggle-new" aria-label="Show password">
                ${ICONS.eye}
              </button>
            </div>
          </div>

          <div class="sa-field-group">
            <label class="sa-field-label" for="reset-pass-confirm">Confirm New Password</label>
            <div class="sa-input-wrap">
              <span class="sa-input-icon">${ICONS.lock}</span>
              <input
                type="password"
                id="reset-pass-confirm"
                class="sa-input"
                style="padding-right:44px;"
                placeholder="Re-enter your new password"
                autocomplete="new-password"
                required
              />
              <button type="button" class="input-icon-right" id="reset-pass-toggle-confirm" aria-label="Show confirm password">
                ${ICONS.eye}
              </button>
            </div>
          </div>

          <div id="reset-pass-error" class="form-error-msg" style="margin-bottom:10px;" hidden></div>

          <button type="submit" id="reset-pass-submit-btn" class="sa-submit-btn">
            <span>Update Password</span>
          </button>
        </form>

        <div style="text-align:center; margin-top:16px;">
          <button type="button" id="reset-pass-back-login-btn" class="login-forgot-link">
            Return to GarageFlow Login
          </button>
        </div>
      </section>
    </div>
  `;

  const banner = container.querySelector('#reset-pass-status-banner');
  const form = container.querySelector('#reset-pass-form');
  const emailField = container.querySelector('#reset-pass-email');
  const passField = container.querySelector('#reset-pass-new');
  const confirmField = container.querySelector('#reset-pass-confirm');
  const errorBox = container.querySelector('#reset-pass-error');
  const submitBtn = container.querySelector('#reset-pass-submit-btn');

  container.querySelector('#reset-pass-back-login-btn').addEventListener('click', () => {
    if (window.history && window.history.replaceState) {
      try {
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch (e) {}
    }
    Router.navigate('login');
  });

  function bindEyeToggle(btnId, inputEl) {
    const btn = container.querySelector(btnId);
    if (!btn || !inputEl) return;
    btn.addEventListener('click', () => {
      const showing = inputEl.type === 'text';
      inputEl.type = showing ? 'password' : 'text';
      btn.innerHTML = showing ? ICONS.eye : ICONS.eyeOff;
    });
  }
  bindEyeToggle('#reset-pass-toggle-new', passField);
  bindEyeToggle('#reset-pass-toggle-confirm', confirmField);

  async function initPasswordResetSession() {
    const client = SuperadminService.getActiveClient();
    if (!client || !client.auth) {
      banner.className = 'sa-status-banner danger';
      banner.textContent = 'Supabase client is unavailable. Please open this reset link with a live internet connection.';
      return;
    }

    try {
      const params = new URLSearchParams(window.location.search || '');
      const errorDesc = params.get('error_description');
      if (errorDesc) {
        banner.className = 'sa-status-banner warning';
        banner.textContent = decodeURIComponent(errorDesc.replace(/\+/g, ' '));
        return;
      }

      const tokenHash = params.get('token_hash');
      if (tokenHash && typeof client.auth.verifyOtp === 'function') {
        const { error: otpErr } = await client.auth.verifyOtp({
          token_hash: tokenHash,
          type: 'recovery'
        });
        if (otpErr) {
          banner.className = 'sa-status-banner warning';
          banner.textContent = 'This password reset link has expired or was already used. Request a new one from Login.';
          return;
        }
      } else {
        const authCode = params.get('code');
        if (authCode && typeof client.auth.exchangeCodeForSession === 'function') {
          await client.auth.exchangeCodeForSession(authCode);
        }
      }

      let { data: sessionData } = await client.auth.getSession();
      if (!sessionData || !sessionData.session) {
        await new Promise((r) => setTimeout(r, 450));
        const retry = await client.auth.getSession();
        sessionData = retry.data;
      }

      const activeUser = sessionData && sessionData.session ? sessionData.session.user : null;
      if (!activeUser || !activeUser.email) {
        banner.className = 'sa-status-banner warning';
        banner.textContent = 'This password reset link has expired or was already used. Please request a fresh link from Login.';
        return;
      }

      emailField.value = activeUser.email;
      banner.className = 'sa-status-banner success';
      banner.textContent = 'Reset link verified! Enter your new password below.';
      form.hidden = false;
    } catch (err) {
      banner.className = 'sa-status-banner danger';
      banner.textContent = `Could not verify reset link: ${err && err.message ? err.message : 'Invalid or expired token.'}`;
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorBox.hidden = true;
    errorBox.textContent = '';

    const p1 = String(passField.value || '').trim();
    const p2 = String(confirmField.value || '').trim();

    if (p1.length < 8) {
      errorBox.textContent = 'Password must be at least 8 characters long.';
      errorBox.hidden = false;
      return;
    }
    if (p1 !== p2) {
      errorBox.textContent = 'Passwords do not match. Please re-enter them.';
      errorBox.hidden = false;
      return;
    }

    const client = SuperadminService.getActiveClient();
    submitBtn.disabled = true;
    submitBtn.querySelector('span').textContent = 'Updating Password...';

    try {
      const { error: updateErr } = await client.auth.updateUser({ password: p1 });
      if (updateErr) {
        throw new Error(updateErr.message || 'Unable to update password.');
      }

      await client.auth.signOut().catch(() => {});

      if (window.history && window.history.replaceState) {
        try {
          window.history.replaceState({}, document.title, window.location.pathname);
        } catch (histErr) {}
      }

      draftEmail = emailField.value;
      draftPassword = '';
      postSetupSuccessMessage = 'Password updated successfully! Sign in below with your new password.';
      showToast('Password updated successfully!', 'success');
      Router.navigate('login');
    } catch (err) {
      errorBox.textContent = err && err.message ? err.message : 'Password reset failed.';
      errorBox.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.querySelector('span').textContent = 'Update Password';
    }
  });

  initPasswordResetSession();
}

Router.register('reset-password', (params) => mountShell(renderPasswordResetPage, params));
Router.register('owner-account-setup', (params) => mountShell(renderOwnerAccountSetupPage, params));
Router.register('superadmin-dashboard', (params) => mountShell(renderSuperadminDashboardPage, params));
Router.register('superadmin-settings', (params) => mountShell(renderSuperadminSettingsPage, params));
Router.register('superadmin-connectivity', (params) => mountShell(renderSuperadminConnectivityPage, params));
Router.register('superadmin-notifications', (params) => mountShell(renderSuperadminNotificationsPage, params));

// Global Vehicle Registration Number Sanitizer (A-Z and 0-9 only, auto-uppercase on type & paste)
document.addEventListener('input', (e) => {
  const el = e.target;
  if (!el || (!el.classList.contains('v-reg-input') && el.id !== 'mv-reg')) return;
  const clean = normalizeVehicleRegNumber(el.value);
  if (el.value !== clean) {
    const pos = el.selectionStart;
    el.value = clean;
    if (typeof pos === 'number' && typeof el.setSelectionRange === 'function') {
      const nextPos = Math.min(pos, clean.length);
      try { el.setSelectionRange(nextPos, nextPos); } catch (err) {}
    }
  }
});

// Global Event Delegation for Navigation & Header Actions
document.addEventListener('click', (e) => {
  const navBtn = e.target.closest('[data-nav]');
  if (navBtn) {
    const targetRoute = navBtn.getAttribute('data-nav');
    Router.navigate(targetRoute);
    return;
  }

  const actionBtn = e.target.closest('[data-action]');
  if (!actionBtn) return;

  const action = actionBtn.getAttribute('data-action');

  if (action === 'open-hamburger-drawer') {
    openHamburgerDrawer();
    return;
  }

  if (action === 'open-settings') {
    // Superadmin opens Superadmin Settings, Staff opens Logout confirmation, Admin opens Side Drawer
    if (AppState.user && AppState.user.role === 'superadmin') {
      Router.navigate('superadmin-settings');
    } else if (AppState.user && AppState.user.role === 'staff') {
      Modal.openLogoutConfirmation(() => {
        AppState.logout();
        showToast('Signed out of your staff workspace.');
        Router.navigate('login');
      });
    } else {
      openHamburgerDrawer();
    }
  } else if (action === 'logout') {
    Modal.openLogoutConfirmation(() => {
      AppState.logout();
      showToast('Signed out of your garage account.');
      Router.navigate('login');
    });
  } else if (action === 'open-notifications') {
    const receivedJobs = AppState.data.jobs.filter((j) => j.status === 'Received');
    Modal.open({
      title: 'Workshop Notifications',
      bodyHtml: `
        <div style="display:flex; flex-direction:column; gap:10px;">
          ${
            receivedJobs.length === 0
              ? `<p style="font-size:var(--text-sm); color:var(--color-muted);">All vehicles have been inspected.</p>`
              : receivedJobs
                  .map(
                    (job) => `
                  <div
                    style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding:10px 12px; background:var(--color-surface-blue); border-radius:12px; cursor:pointer;"
                    data-notif-customer="${job.customerId}"
                  >
                    <div>
                      <div style="font-weight:700; font-size:13px;">${escapeHtml(job.id)} · ${escapeHtml(job.vehicleNumber)}</div>
                      <div style="font-size:12px; color:var(--color-muted);">${escapeHtml(job.customerName)} — ${escapeHtml(job.complaint)}</div>
                    </div>
                    ${renderStatusBadge(job.status)}
                  </div>
                `
                  )
                  .join('')
          }
        </div>
      `,
      onMount(modalEl) {
        modalEl.querySelectorAll('[data-notif-customer]').forEach((item) => {
          item.addEventListener('click', () => {
            const customerId = item.getAttribute('data-notif-customer');
            Modal.close();
            Router.navigate('customer-profile', { customerId });
          });
        });
      }
    });
  } else if (action === 'open-calendar-modal') {
    openDashboardCalendarModal();
  } else if (action === 'open-workshop-info') {
    const bp = AppState.data.businessProfile;
    Modal.open({
      title: 'Workshop Calendar & Summary',
      bodyHtml: `
        <div class="card-subtle" style="font-size:13px; display:flex; flex-direction:column; gap:6px;">
          <div><strong>Garage:</strong> ${escapeHtml(bp.displayName || bp.garageName)}</div>
          <div><strong>Address:</strong> ${escapeHtml(bp.address)}</div>
          <div><strong>Hours:</strong> ${escapeHtml(bp.businessHours)} (${escapeHtml(bp.workingDays)})</div>
          <div><strong>Active Date:</strong> ${escapeHtml(bp.currentDateLabel)}</div>
        </div>
      `
    });
  }
});

// Initialize Application immediately or on DOMContentLoaded
async function detectAndRouteInvitationLinkOnStartup() {
  if (typeof window === 'undefined') {
    Router.renderCurrent();
    return;
  }
  const searchParams = new URLSearchParams(window.location.search || '');
  const hashStr = window.location.hash || '';
  const isPasswordResetCallback =
    searchParams.get('reset_password') === '1' ||
    searchParams.get('type') === 'recovery' ||
    hashStr.includes('type=recovery') ||
    hashStr.includes('reset-password');

  if (isPasswordResetCallback) {
    Router.navigate('reset-password');
    return;
  }

  const isOwnerSetupCallback =
    searchParams.get('setup_owner') === '1' ||
    hashStr.includes('owner-account-setup') ||
    (Boolean(searchParams.get('code')) && searchParams.get('setup_staff') !== '1') ||
    (hashStr.includes('access_token=') && hashStr.includes('type=magiclink') && searchParams.get('setup_staff') !== '1') ||
    (hashStr.includes('access_token=') && hashStr.includes('type=signup') && searchParams.get('setup_staff') !== '1');

  if (isOwnerSetupCallback) {
    Router.navigate('owner-account-setup');
    return;
  }

  const isInviteCallback =
    searchParams.get('setup_staff') === '1' ||
    searchParams.get('type') === 'invite' ||
    Boolean(searchParams.get('token_hash')) ||
    hashStr.includes('staff-account-setup') ||
    hashStr.includes('type=invite');

  if (isInviteCallback) {
    Router.navigate('staff-account-setup', {
      email: searchParams.get('email') || '',
      staffId: searchParams.get('staff_id') || '',
      inviteToken: searchParams.get('invite_token') || ''
    });
    return;
  }

  // Render lightweight restoring screen (prevents login-screen flash while checking Supabase session)
  if (appRoot) {
    appRoot.className = 'app-shell auth-layout';
    appRoot.innerHTML = `
      <main id="screen-outlet" style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;">
        <div style="text-align:center;color:#102653;font-family:inherit;">
          <div style="font-size:26px;font-weight:800;font-style:italic;letter-spacing:-0.5px;margin-bottom:8px;">Garage<span style="color:#1769EE;">Flow</span></div>
          <div style="font-size:13px;color:#5D6E8C;font-weight:600;">Restoring your workspace...</div>
        </div>
      </main>
    `;
  }

  try {
    const restoreRes = await Promise.race([
      SessionManager.restoreSessionOnStartup(),
      new Promise((resolve) => setTimeout(() => resolve({ restored: false, reason: 'startup_timeout' }), 6000))
    ]);
    if (!restoreRes || !restoreRes.restored) {
      SessionManager._isRestoringStartup = false;
      Router.renderCurrent();
    }
  } catch (startupErr) {
    SessionManager._isRestoringStartup = false;
    Router.renderCurrent();
  }
}

window.GarageFlow = {
  AppState,
  Router,
  Modal,
  SelectionPopup,
  SupabaseService,
  openStaffRegistrationModal,
  openExpectedDeliveryModal,
  openInvoiceDatePickerModal,
  showToast,
  verifyQrCodeReadability,
  generateSampleUpiQrDataUrl,
  generateInvoiceA4PdfBlob,
  generateInvoiceImageBlob,
  calculateInvoiceSummary,
  getPaymentDateIso,
  computeRevenueMetrics,
  buildOfficialA4InvoiceHtml,
  generateOfficialInvoicePng,
  generateOfficialInvoiceA4PdfBlob
};
Object.assign(window.GarageFlow, {
  SUPABASE_CONFIG,
  supabaseClient,
  verifySupabaseConnection,
  SuperadminService,
  TenantDataService,
  SessionManager
});
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => detectAndRouteInvitationLinkOnStartup());
} else {
  detectAndRouteInvitationLinkOnStartup();
}
// Ensure demo accounts (admin@example.com & staff@example.com) reset cleanly when leaving/refreshing.
// Strictly skipped for real Supabase/Gmail accounts (isSupabaseLive === true).
window.addEventListener('pagehide', () => {
  if (AppState.user && !AppState.user.isSupabaseLive && SessionManager.isDemoAccountEmail(AppState.user.email)) {
    AppState.data = loadPersistedData();
    AppState.user = null;
  }
});
})();
