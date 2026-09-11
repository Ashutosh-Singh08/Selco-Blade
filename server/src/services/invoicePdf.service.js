import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const M = 24;

function esc(value = '') {
  return String(value).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)').replace(/[\r\n]+/g, ' ');
}
function money(v) { return Number(v || 0).toFixed(2); }
function date(v) { if (!v) return ''; const d = new Date(v); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN'); }
function labelType(type) { return type === 'PROFORMA_INVOICE' ? 'PROFORMA INVOICE' : 'TAX INVOICE'; }
function customerName(c = {}) { return c.companyName || c.name || 'Customer'; }

// Approximate Helvetica metrics are enough for deterministic fitting/wrapping in this
// small invoice renderer. The important rule is that text must never escape its cell.
function textWidth(value, size = 8, bold = false) {
  let units = 0;
  for (const ch of String(value ?? '')) {
    if (ch === ' ') units += 0.28;
    else if ('ilI1.,:;|!'.includes(ch)) units += 0.26;
    else if ('MW@%&QO0'.includes(ch)) units += 0.82;
    else if ('ABCDEFGHJKLNPRSTUVXYZ'.includes(ch)) units += bold ? 0.67 : 0.63;
    else if ('23456789'.includes(ch)) units += 0.56;
    else units += bold ? 0.56 : 0.52;
  }
  return units * size;
}

function fitSize(value, maxWidth, preferred = 8, min = 5.2, bold = false) {
  const width = textWidth(value, preferred, bold);
  if (!width || width <= maxWidth) return preferred;
  return Math.max(min, preferred * (maxWidth / width));
}

function clipToWidth(value, maxWidth, size, bold = false) {
  const source = String(value ?? '');
  if (textWidth(source, size, bold) <= maxWidth) return source;
  const suffix = '...';
  let out = source;
  while (out && textWidth(`${out}${suffix}`, size, bold) > maxWidth) out = out.slice(0, -1);
  return `${out}${suffix}`;
}

function breakLongToken(token, maxWidth, size, bold = false) {
  const chunks = [];
  let part = '';
  for (const ch of String(token)) {
    const next = `${part}${ch}`;
    if (part && textWidth(next, size, bold) > maxWidth) {
      chunks.push(part);
      part = ch;
    } else part = next;
  }
  if (part) chunks.push(part);
  return chunks;
}

function wrapText(value, maxWidth, size = 7.5, bold = false) {
  const paragraphs = String(value ?? '').split(/\r?\n/);
  const lines = [];
  for (const paragraph of paragraphs) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (!words.length) { lines.push(''); continue; }
    let current = '';
    for (const originalWord of words) {
      const parts = textWidth(originalWord, size, bold) > maxWidth
        ? breakLongToken(originalWord, maxWidth, size, bold)
        : [originalWord];
      for (const word of parts) {
        const next = current ? `${current} ${word}` : word;
        if (current && textWidth(next, size, bold) > maxWidth) {
          lines.push(current);
          current = word;
        } else current = next;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function jpegSize(buffer) {
  let i = 2;
  while (i < buffer.length) {
    if (buffer[i] !== 0xff) { i += 1; continue; }
    const marker = buffer[i + 1];
    if ([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)) {
      return { height: buffer.readUInt16BE(i + 5), width: buffer.readUInt16BE(i + 7) };
    }
    const length = buffer.readUInt16BE(i + 2);
    if (!length) break;
    i += 2 + length;
  }
  return { width: 400, height: 120 };
}

function pageContent(invoice, items, pageIndex, pageCount, hasImage) {
  const c = [];
  const y = (top) => PAGE_H - top;
  const line = (x1, top1, x2, top2, width = 0.6) => c.push(`${width} w ${x1} ${y(top1)} m ${x2} ${y(top2)} l S`);
  const rect = (x, top, w, h, fill = false) => c.push(`${x} ${y(top + h)} ${w} ${h} re ${fill ? 'f' : 'S'}`);
  const text = (value, x, top, size = 8, bold = false) => c.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x} ${y(top)} Td (${esc(value)}) Tj ET`);
  const textRight = (value, rightX, top, size = 8, bold = false) => {
    const v = String(value ?? '');
    text(v, Math.max(M, rightX - textWidth(v, size, bold)), top, size, bold);
  };
  const textCenter = (value, leftX, rightX, top, size = 8, bold = false) => {
    const v = String(value ?? '');
    const width = textWidth(v, size, bold);
    const x = leftX + Math.max(0, (rightX - leftX - width) / 2);
    text(v, x, top, size, bold);
  };
  const textRightInCell = (value, leftX, rightX, top, size = 8, bold = false, padding = 10) => {
    const v = String(value ?? '');
    const maxWidth = Math.max(1, rightX - leftX - padding * 2);
    const fitted = fitSize(v, maxWidth, size, 5.5, bold);
    const clipped = clipToWidth(v, maxWidth, fitted, bold);
    // Extra inner padding keeps values visually away from the vertical rule even
    // when our lightweight Helvetica width approximation is a little optimistic.
    textRight(clipped, rightX - padding, top, fitted, bold);
  };
  const textFit = (value, x, top, maxWidth, size = 8, bold = false, minSize = 5.2) => {
    const v = String(value ?? '');
    const fitted = fitSize(v, maxWidth, size, minSize, bold);
    text(clipToWidth(v, maxWidth, fitted, bold), x, top, fitted, bold);
  };
  const multiline = (value, x, top, maxWidth = 200, size = 7.5, bold = false, leading = size + 2, maxLines = 6) => {
    const all = wrapText(value, maxWidth, size, bold);
    const lines = all.slice(0, maxLines);
    if (all.length > maxLines && lines.length) {
      lines[lines.length - 1] = clipToWidth(`${lines[lines.length - 1]}...`, maxWidth, size, bold);
    }
    lines.forEach((v, idx) => text(v, x, top + idx * leading, size, bold));
  };

  // Header — client-approved Selco layout.
  // Keep the rest of the invoice unchanged; only the branding/header block is
  // arranged like the supplied reference: standalone emblem on the left,
  // horizontal Selco logo centred above the company details, business details
  // below it, and web/email/contact details in the right column.
  rect(M, 20, PAGE_W - M * 2, 105);
  const company = invoice.companySnapshot || {};
  const address = [
    ...(company.addressLines || []),
    [company.city, company.state, company.postalCode].filter(Boolean).join(' ')
  ].filter(Boolean);

  if (hasImage) {
    // The existing asset contains both the emblem and the full horizontal logo.
    // Draw it once as the full mark in the centre.
    c.push(`q 194 0 0 35 ${M + 184} ${y(24 + 35)} cm /Im1 Do Q`);

    // Draw the same source much larger but clip to the left side so only the
    // standalone Selco emblem is visible. This avoids needing a second asset.
    const emblemX = M + 30;
    const emblemTop = 32;
    const emblemW = 66;
    const emblemH = 68;
    c.push(`q ${emblemX} ${y(emblemTop + emblemH)} ${emblemW} ${emblemH} re W n 244 0 0 78 ${emblemX} ${y(emblemTop + 78)} cm /Im1 Do Q`);
  } else {
    // Sensible fallback if the logo asset is ever missing.
    textFit(company.companyName || 'Selco Blade Industries', M + 185, 46, 205, 16, true, 11);
  }

  const leftX = M + 130;
  const rightX = M + 334;
  const leftW = 188;
  const rightW = PAGE_W - M - rightX - 8;

  address.slice(0, 3).forEach((v, i) => textFit(v, leftX, 67 + i * 9, leftW, 7.1, false, 5.8));
  textFit(`GSTIN: ${company.gstin || '-'}`, leftX, 95, leftW, 7.2, true, 5.8);
  textFit(`UDYAM: ${company.udyamNumber || '-'}`, leftX, 105, leftW, 7.0, false, 5.7);

  textFit(`Web: ${company.website || '-'}`, rightX, 69, rightW, 7.0, false, 5.7);
  textFit(`Email: ${company.email || '-'}`, rightX, 79, rightW, 7.0, false, 5.7);
  textFit(`Contact: ${(company.phoneNumbers || []).join(', ') || '-'}`, rightX, 89, rightW, 7.0, false, 5.6);

  rect(M, 128, PAGE_W - M * 2, 22);
  text(labelType(invoice.documentType), PAGE_W / 2 - 45, 143, 10, true);
  textRight(pageCount > 1 ? `Page ${pageIndex + 1}/${pageCount}` : 'Original for Recipient', PAGE_W - M - 8, 143, 7.3);

  let tableTop;
  if (pageIndex === 0) {
    rect(M, 150, PAGE_W - M * 2, 76);
    line(M + 180, 150, M + 180, 226);
    line(M + 360, 150, M + 360, 226);

    const left = [
      ['Inv. No.', invoice.invoiceNumber || 'DRAFT'], ['Date', date(invoice.invoiceDate)],
      ['Order No.', invoice.orderNumber || '-'], ['Order Date', date(invoice.orderDate) || '-'], ['Payment Term', invoice.paymentTerm || '-']
    ];
    left.forEach(([k,v], i) => {
      const top = 164 + i * 12;
      text(k, M + 6, top, 7, true);
      textFit(`: ${v}`, M + 70, top, 103, 7, false, 5.5);
    });

    const middle = [['Challan No.', invoice.challanNumber || '-'], ['Due On', date(invoice.dueDate) || '-'], ['Payment Ref.', invoice.paymentReference || '-']];
    middle.forEach(([k,v], i) => {
      const top = 164 + i * 12;
      text(k, M + 187, top, 7, true);
      textFit(`: ${v}`, M + 247, top, 105, 7, false, 5.5);
    });

    const right = [['Transporter', invoice.transporter || '-'], ['L.R.No.', invoice.lrNumber || '-'], ['Vehicle No.', invoice.vehicleNumber || '-']];
    right.forEach(([k,v], i) => {
      const top = 164 + i * 12;
      text(k, M + 367, top, 7, true);
      textFit(`: ${v}`, M + 430, top, PAGE_W - M - (M + 430) - 6, 7, false, 5.4);
    });
    text('Place of Supply', M + 367, 200, 7, true);
    const supply = invoice.placeOfSupply || invoice.customerSnapshot?.state || '-';
    text(':', M + 430, 200, 6.5);
    multiline(supply, M + 438, 200, PAGE_W - M - (M + 438) - 6, 6.5, false, 8, 2);

    rect(M, 226, PAGE_W - M * 2, 100);
    line(PAGE_W / 2, 226, PAGE_W / 2, 326);
    text('Billed To :', M + 6, 241, 8.3, true);
    textFit(customerName(invoice.customerSnapshot), M + 62, 241, PAGE_W / 2 - (M + 62) - 8, 8.3, true, 6.4);
    multiline(invoice.customerSnapshot?.billingAddress || '', M + 6, 254, PAGE_W / 2 - M - 16, 7.3, false, 9, 5);
    textFit(`GSTIN : ${invoice.customerSnapshot?.gstin || '-'}`, M + 6, 310, PAGE_W / 2 - M - 16, 7.4, true, 5.8);
    text('Shipped To :', PAGE_W / 2 + 6, 241, 8.3, true);
    multiline(invoice.customerSnapshot?.shippingAddress || invoice.customerSnapshot?.billingAddress || '', PAGE_W / 2 + 6, 255, PAGE_W / 2 - M - 16, 7.3, false, 9, 5);
    textFit(`State : ${invoice.customerSnapshot?.state || '-'}`, PAGE_W / 2 + 6, 300, PAGE_W / 2 - M - 16, 7.3, true, 5.8);
    textFit(`GSTIN : ${invoice.customerSnapshot?.gstin || '-'}`, PAGE_W / 2 + 6, 312, PAGE_W / 2 - M - 16, 7.3, false, 5.8);
    tableTop = 326;
  } else {
    text('Continuation of invoice', M + 5, 170, 8, true);
    textFit(invoice.invoiceNumber || 'DRAFT', M + 120, 170, 180, 8, false, 6);
    tableTop = 185;
  }

  const tableH = pageIndex === pageCount - 1 ? 235 : 510;
  rect(M, tableTop, PAGE_W - M * 2, tableH);
  const cols = [M, M + 25, M + 245, M + 305, M + 370, M + 430, M + 470, PAGE_W - M];
  cols.slice(1, -1).forEach((x) => line(x, tableTop, x, tableTop + tableH));
  line(M, tableTop + 26, PAGE_W - M, tableTop + 26);
  // Keep every heading visually aligned with the column below it.
  const heads = ['Sno', 'Description of Goods', 'HSN/SAC', 'Quantity', 'Rate', 'Per', 'Amount'];
  heads.forEach((h, idx) => textCenter(h, cols[idx], cols[idx + 1], tableTop + 17, 7.1, true));
  const rowH = Math.min(34, Math.max(22, (tableH - 26 - (pageIndex === pageCount - 1 ? 102 : 5)) / Math.max(items.length, 1)));
  items.forEach((item, idx) => {
    const top = tableTop + 26 + idx * rowH;
    if (idx > 0) line(M, top, PAGE_W - M, top, 0.35);
    textCenter(String(pageIndex * 8 + idx + 1), cols[0], cols[1], top + 13, 7.2);
    multiline(item.description, cols[1] + 6, top + 12, cols[2] - cols[1] - 12, 7.2, false, 8, 2);
    if (item.detail) multiline(item.detail, cols[1] + 6, top + 28, cols[2] - cols[1] - 12, 6.2, false, 7, 1);
    textFit(item.hsnSac || '-', cols[2] + 6, top + 13, cols[3] - cols[2] - 12, 7, false, 5.5);
    textCenter(`${item.quantity}`, cols[3], cols[4], top + 13, 7, false);
    textRightInCell(money(item.rate), cols[4], cols[5], top + 13, 7, false, 9);
    textCenter(item.unit || 'pcs', cols[5], cols[6], top + 13, 7, false);
    textRightInCell(money(item.amount), cols[6], cols[7], top + 13, 7, false, 9);
  });

  if (pageIndex === pageCount - 1) {
    const rows = [
      ['Net Amount', invoice.totals.subtotal],
      ...(invoice.totals.discount ? [['Discount', -invoice.totals.discount]] : []),
      ...(invoice.totals.shippingCharge ? [['Shipping', invoice.totals.shippingCharge]] : []),
      ...(invoice.totals.structure === 'IGST'
        ? [[`IGST @ ${invoice.totals.gstRate}%`, invoice.totals.igst]]
        : [[`CGST @ ${invoice.totals.gstRate / 2}%`, invoice.totals.cgst], [`SGST @ ${invoice.totals.gstRate / 2}%`, invoice.totals.sgst]]),
      ['+/- Rounding', invoice.totals.rounding],
      ['Gross Amount', invoice.totals.grandTotal]
    ];
    const totalsHeight = Math.max(91, rows.length * 11 + 14);
    const totalsTop = tableTop + tableH - totalsHeight;
    line(M, totalsTop, PAGE_W - M, totalsTop, 0.6);

    // The client's layout starts the total labels inside the Description column
    // (not inside the S.No. column). Keep the figures aligned to the same inner
    // right edge used by normal Amount values so the whole numeric column is clean.
    const labelX = cols[1] + 6;
    const labelMaxWidth = cols[2] - labelX - 8;
    rows.forEach(([k,v], i) => {
      const top = totalsTop + 15 + i * 12;
      const bold = k === 'Net Amount' || k.startsWith('IGST') || k.startsWith('CGST') || k.startsWith('SGST') || k === 'Gross Amount';
      textFit(k, labelX, top, labelMaxWidth, 7.2, bold, 6);
      textRightInCell(money(v), cols[6], cols[7], top, 7.2, true, 9);
    });

    const footerTop = tableTop + tableH;
    rect(M, footerTop, PAGE_W - M * 2, 36);
    textFit(`Bank Details: ${company.bank?.bankName || '-'}`, M + 5, footerTop + 13, 260, 7.2, true, 5.7);
    textFit(`A/C.No: ${company.bank?.accountNumber || '-'}`, M + 5, footerTop + 26, 260, 7.2, true, 5.7);
    textFit(`Branch: ${company.bank?.branch || '-'}`, M + 300, footerTop + 13, PAGE_W - M - (M + 300) - 5, 7.2, true, 5.4);
    textFit(`RTGS/NEFT/IFSC Code: ${company.bank?.ifsc || '-'}`, M + 300, footerTop + 26, PAGE_W - M - (M + 300) - 5, 7.2, true, 5.4);
    rect(M, footerTop + 36, PAGE_W - M * 2, 22);
    textFit(`Rupees : ${invoice.totals.amountInWords}`, M + 5, footerTop + 51, PAGE_W - M * 2 - 10, 7.2, true, 5.6);
    rect(M, footerTop + 58, PAGE_W - M * 2, 106);
    line(PAGE_W / 2, footerTop + 58, PAGE_W / 2, footerTop + 164);
    textFit(`GSTIN No. : ${company.gstin || '-'}`, M + 5, footerTop + 72, PAGE_W / 2 - M - 12, 7.1, false, 5.8);
    text('Terms & Conditions :', M + 5, footerTop + 92, 7.1, true);
    const terms = [...(invoice.termsSnapshot || []), company.jurisdiction].filter(Boolean);
    terms.slice(0, 4).forEach((term, i) => multiline(`* ${term}`, M + 5, footerTop + 104 + i * 13, PAGE_W / 2 - M - 12, 6.5, false, 7, 2));
    textFit(company.industrialUseText || 'FOR INDUSTRIAL USE ONLY', PAGE_W / 2 + 55, footerTop + 79, PAGE_W / 2 - M - 61, 8.2, true, 6.4);
    multiline(company.certificationText || '', PAGE_W / 2 + 6, footerTop + 99, PAGE_W / 2 - M - 16, 6.2, false, 7, 2);
    textFit(`For ${String(company.companyName || 'SELCO BLADE INDUSTRIES').toUpperCase()}`, PAGE_W / 2 + 88, footerTop + 126, PAGE_W - M - (PAGE_W / 2 + 88), 7.7, true, 5.8);
    textFit(company.authorizedSignatoryLabel || 'Manager / Partner', PAGE_W - M - 105, footerTop + 156, 100, 7.4, true, 5.8);
    text('E. & O. E.', PAGE_W / 2 + 6, footerTop + 156, 6.7);
  }
  return c.join('\n');
}

function pdfObject(id, body) {
  const header = Buffer.from(`${id} 0 obj\n`, 'binary');
  const footer = Buffer.from('\nendobj\n', 'binary');
  return Buffer.concat([header, Buffer.isBuffer(body) ? body : Buffer.from(body, 'binary'), footer]);
}

export function generateInvoicePdf(invoice) {
  const allItems = invoice.items || [];
  const chunks = [];
  for (let i = 0; i < Math.max(allItems.length, 1); i += 8) chunks.push(allItems.slice(i, i + 8));
  if (!chunks.length) chunks.push([]);

  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const logoPath = path.resolve(__dirname, '../assets/selco-logo.jpeg');
  let image = null;
  try { image = fs.readFileSync(logoPath); } catch { image = null; }
  const dims = image ? jpegSize(image) : null;

  const pageIds = chunks.map((_, i) => 6 + i * 2);
  const contentIds = chunks.map((_, i) => 7 + i * 2);
  const objects = new Map();
  objects.set(1, '<< /Type /Catalog /Pages 2 0 R >>');
  objects.set(2, `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`);
  objects.set(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  objects.set(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  if (image) {
    const dict = Buffer.from(`<< /Type /XObject /Subtype /Image /Width ${dims.width} /Height ${dims.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>\nstream\n`, 'binary');
    objects.set(5, Buffer.concat([dict, image, Buffer.from('\nendstream', 'binary')]));
  } else objects.set(5, '<< >>');

  chunks.forEach((items, i) => {
    const resources = image
      ? '<< /Font << /F1 3 0 R /F2 4 0 R >> /XObject << /Im1 5 0 R >> >>'
      : '<< /Font << /F1 3 0 R /F2 4 0 R >> >>';
    objects.set(pageIds[i], `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources ${resources} /Contents ${contentIds[i]} 0 R >>`);
    const content = Buffer.from(pageContent(invoice, items, i, chunks.length, Boolean(image)), 'binary');
    objects.set(contentIds[i], Buffer.concat([Buffer.from(`<< /Length ${content.length} >>\nstream\n`, 'binary'), content, Buffer.from('\nendstream', 'binary')]));
  });

  const maxId = Math.max(...objects.keys());
  const parts = [Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', 'binary')];
  const offsets = new Array(maxId + 1).fill(0);
  let offset = parts[0].length;
  for (let id = 1; id <= maxId; id += 1) {
    offsets[id] = offset;
    const obj = pdfObject(id, objects.get(id) || '<< >>');
    parts.push(obj); offset += obj.length;
  }
  const xrefOffset = offset;
  let xref = `xref\n0 ${maxId + 1}\n0000000000 65535 f \n`;
  for (let id = 1; id <= maxId; id += 1) xref += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  xref += `trailer\n<< /Size ${maxId + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  parts.push(Buffer.from(xref, 'binary'));
  return Buffer.concat(parts);
}
