import { Download, Printer, CheckCircle2, Truck, PackageCheck } from 'lucide-react';
import { siteInfo } from '../../data/siteInfo';

function formatMoney(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatPdfMoney(amount) {
  return `INR ${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

const FULFILLMENT_STEPS = [
  { key: 'processing', label: 'Processing', icon: PackageCheck },
  { key: 'shipped', label: 'Shipped', icon: Truck },
  { key: 'delivered', label: 'Delivered', icon: CheckCircle2 },
];

export async function downloadOrderInvoicePdf(order) {
  if (!order) return;
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  let y = 48;

  // Header
  doc.setFillColor(11, 31, 58);
  doc.rect(0, 0, pageW, 92, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('HASHAN PROJECTS', 40, 40);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(siteInfo.legalName, 40, 56);
  doc.text(`${siteInfo.address} | ${siteInfo.phone}`, 40, 70);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('TAX INVOICE / RECEIPT', pageW - 40, 42, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Invoice: ${order.invoiceNumber || order.txnid}`, pageW - 40, 58, { align: 'right' });
  doc.text(
    `Date: ${new Date(order.paidAt || order.createdAt || Date.now()).toLocaleDateString('en-IN')}`,
    pageW - 40,
    72,
    { align: 'right' }
  );

  y = 120;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Billed To:', 40, y);
  doc.text('Payment Details:', pageW / 2 + 10, y);

  y += 16;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(order.customerName || 'Customer', 40, y);
  doc.text(`Transaction ID: ${order.txnid || '-'}`, pageW / 2 + 10, y);

  y += 15;
  doc.text(order.email || '-', 40, y);
  doc.text(`PayU Payment ID: ${order.mihpayid || 'Verified'}`, pageW / 2 + 10, y);

  y += 15;
  doc.text(order.phone || '-', 40, y);
  doc.text(
    `Status: ${String(order.paymentStatus || 'paid').toUpperCase()}${
      order.paymentMode ? ` (${order.paymentMode})` : ''
    }`,
    pageW / 2 + 10,
    y
  );

  y += 28;
  // Table header
  doc.setFillColor(239, 246, 255);
  doc.rect(40, y - 14, pageW - 80, 22, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 58, 138);
  doc.text('#', 48, y);
  doc.text('Component', 70, y);
  doc.text('Qty', 340, y, { align: 'right' });
  doc.text('Unit Price', 435, y, { align: 'right' });
  doc.text('Amount', pageW - 48, y, { align: 'right' });

  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9.5);

  const items = Array.isArray(order.items) ? order.items : [];
  items.forEach((item, idx) => {
    if (y > 740) {
      doc.addPage();
      y = 50;
    }
    const nameLines = doc.splitTextToSize(
      `${item.name}${item.sku ? ` (${item.sku})` : ''}`,
      245
    );
    doc.text(String(idx + 1), 48, y);
    doc.text(nameLines, 70, y);
    doc.text(String(item.quantity), 340, y, { align: 'right' });
    doc.text(formatPdfMoney(item.unitPrice), 435, y, { align: 'right' });
    doc.text(formatPdfMoney(item.lineTotal), pageW - 48, y, { align: 'right' });

    const rowHeight = Math.max(18, nameLines.length * 13);
    y += rowHeight;
    doc.setDrawColor(226, 232, 240);
    doc.line(40, y - 8, pageW - 40, y - 8);
  });

  y += 12;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Subtotal:', 410, y, { align: 'right' });
  doc.text(formatPdfMoney(order.subtotal ?? order.totalAmount), pageW - 48, y, { align: 'right' });

  y += 18;
  doc.setFontSize(13);
  doc.setTextColor(13, 148, 136);
  doc.text('Total Paid:', 410, y, { align: 'right' });
  doc.text(formatPdfMoney(order.totalAmount), pageW - 48, y, { align: 'right' });

  y += 34;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Thank you for shopping with ${siteInfo.legalName}. Support: ${siteInfo.email} | ${siteInfo.phone}`,
    40,
    y
  );

  doc.save(`${order.invoiceNumber || order.txnid || 'hashan-invoice'}.pdf`);
}

export default function OrderInvoice({ order }) {
  if (!order) return null;

  const currentFulfillment = order.fulfillmentStatus || 'processing';
  const stepIndex =
    currentFulfillment === 'delivered'
      ? 2
      : currentFulfillment === 'shipped'
      ? 1
      : 0;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 print:border-0 print:shadow-none">
      {/* Header & Actions */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <span className="inline-flex items-center rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 ring-1 ring-teal-600/20">
            Invoice {order.invoiceNumber}
          </span>
          <h2 className="mt-2 font-display text-xl font-bold text-navy-900">
            Order Receipt &amp; Tax Invoice
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Order Date:{' '}
            {new Date(order.paidAt || order.createdAt || Date.now()).toLocaleString('en-IN', {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 transition hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print Invoice
          </button>
          <button
            type="button"
            onClick={() => downloadOrderInvoicePdf(order)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-electric-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-electric-700"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download Invoice (PDF)
          </button>
        </div>
      </div>

      {/* Processing & Delivery Status */}
      <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Order Processing &amp; Delivery Status
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {FULFILLMENT_STEPS.map((step, idx) => {
            const Icon = step.icon;
            const active = idx <= stepIndex;
            return (
              <div
                key={step.key}
                className={`flex flex-col items-center rounded-xl px-2 py-2.5 text-center text-xs font-semibold ${
                  active
                    ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                    : 'bg-white text-slate-400 ring-1 ring-slate-200'
                }`}
              >
                <Icon className="mb-1 h-4 w-4" aria-hidden="true" />
                <span>{step.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Customer & Payment Info */}
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 p-4 text-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Customer Details
          </p>
          <p className="mt-1.5 font-semibold text-navy-900">{order.customerName || 'Customer'}</p>
          {order.email && <p className="text-slate-600 break-all">{order.email}</p>}
          {order.phone && <p className="text-slate-600">{order.phone}</p>}
        </div>

        <div className="rounded-xl border border-slate-200 p-4 text-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Payment Information
          </p>
          <p className="mt-1.5 text-slate-700">
            Transaction ID: <code className="font-mono font-semibold text-navy-900">{order.txnid}</code>
          </p>
          <p className="text-slate-700">
            PayU Payment ID:{' '}
            <code className="font-mono font-semibold text-navy-900">
              {order.mihpayid || 'Verified'}
            </code>
          </p>
          <p className="text-slate-700">
            Payment Status:{' '}
            <span className="font-semibold text-emerald-700 uppercase">
              {order.paymentStatus || 'paid'}
            </span>
            {order.paymentMode ? ` (${order.paymentMode})` : ''}
          </p>
        </div>
      </div>

      {/* Itemized Products — Mobile Cards */}
      <div className="mt-5 space-y-2.5 sm:hidden">
        {(order.items || []).map((item, idx) => (
          <div key={`${item.slug}-${idx}`} className="rounded-xl border border-slate-200 p-3 text-sm">
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold text-navy-900">{item.name}</p>
              <p className="shrink-0 font-bold text-navy-900">{formatMoney(item.lineTotal)}</p>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Qty: {item.quantity} &times; {formatMoney(item.unitPrice)}
              {item.sku ? ` · SKU: ${item.sku}` : ''}
            </p>
          </div>
        ))}
      </div>

      {/* Itemized Products — Desktop Table */}
      <div className="mt-5 hidden overflow-x-auto rounded-xl border border-slate-200 sm:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Component</th>
              <th className="px-4 py-3 text-center">Qty</th>
              <th className="px-4 py-3 text-right">Unit Price</th>
              <th className="px-4 py-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {(order.items || []).map((item, idx) => (
              <tr key={`${item.slug}-${idx}`}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-navy-900">{item.name}</p>
                  {item.sku && <p className="text-xs text-slate-500">SKU: {item.sku}</p>}
                </td>
                <td className="px-4 py-3 text-center text-slate-700">{item.quantity}</td>
                <td className="px-4 py-3 text-right text-slate-700">
                  {formatMoney(item.unitPrice)}
                </td>
                <td className="px-4 py-3 text-right font-semibold text-navy-900">
                  {formatMoney(item.lineTotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Totals */}
      <div className="mt-5 flex flex-col items-end gap-1 border-t border-slate-200 pt-4 text-sm">
        <p className="text-slate-600">
          Subtotal: <span className="font-semibold text-navy-900">{formatMoney(order.subtotal ?? order.totalAmount)}</span>
        </p>
        <p className="text-base font-bold text-navy-900">
          Total Paid: <span className="text-teal-700">{formatMoney(order.totalAmount)}</span>
        </p>
      </div>
    </div>
  );
}
