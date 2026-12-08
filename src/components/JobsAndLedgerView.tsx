import React, { useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Printer,
  Receipt,
  Search,
  Trash2,
} from 'lucide-react';
import {
  Customer,
  Job,
  JobLineItem,
  JobStatus,
  Language,
  ServiceItem,
  Shop,
} from '../types/cshop';
import { t } from '../lib/i18n';

interface JobsAndLedgerViewProps {
  mode: 'jobs' | 'services' | 'ledger';
  language: Language;
  currency: string;
  shop: Shop;
  customers: Customer[];
  services: ServiceItem[];
  jobs: Job[];
  isLocked: boolean;
  canViewMoney: boolean;
  preselectedCustomer: Customer | null;
  onCreateJob: (
    job: Omit<Job, 'id' | 'shopId' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => Promise<Job>;
  onUpdateJobStatus: (job: Job, status: JobStatus, paid?: number) => Promise<void>;
  onSaveService: (
    svc: Partial<ServiceItem> & { name: string; unit: string; defaultPrice: number; active: boolean }
  ) => Promise<ServiceItem>;
  onEmailReceipt?: (job: Job) => void;
}

export const JobsAndLedgerView: React.FC<JobsAndLedgerViewProps> = ({
  mode,
  language,
  currency,
  shop,
  customers,
  services,
  jobs,
  isLocked,
  canViewMoney,
  preselectedCustomer,
  onCreateJob,
  onUpdateJobStatus,
  onSaveService,
  onEmailReceipt,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | JobStatus>('all');
  const [search, setSearch] = useState('');
  const [showNewJob, setShowNewJob] = useState(Boolean(preselectedCustomer));
  const [selectedCustId, setSelectedCustId] = useState(preselectedCustomer?.id || customers[0]?.id || '');
  const [lineItems, setLineItems] = useState<JobLineItem[]>(() => {
    const first = services[0];
    return first
      ? [{ serviceId: first.id, name: first.name, unit: first.unit, qty: 1, unitPrice: first.defaultPrice, subtotal: first.defaultPrice }]
      : [{ name: 'Passport Photo Sheet', unit: 'sheet', qty: 1, unitPrice: 60, subtotal: 60 }];
  });
  const [paidAmount, setPaidAmount] = useState<string>('0');
  const [deliveryNote, setDeliveryNote] = useState('');
  const [savingJob, setSavingJob] = useState(false);

  // Receipt modal
  const [receiptJob, setReceiptJob] = useState<Job | null>(null);
  const [receiptQr, setReceiptQr] = useState<string>('');

  // Service editor state
  const [svcName, setSvcName] = useState('');
  const [svcUnit, setSvcUnit] = useState('page');
  const [svcPrice, setSvcPrice] = useState('10');

  const totalJobAmount = useMemo(
    () => lineItems.reduce((sum, item) => sum + item.qty * item.unitPrice, 0),
    [lineItems]
  );

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((j) => {
      if (statusFilter !== 'all' && j.status !== statusFilter) return false;
      if (!q) return true;
      return (
        j.jobNumber.toLowerCase().includes(q) ||
        j.customerName.toLowerCase().includes(q) ||
        j.items.some((it) => it.name.toLowerCase().includes(q))
      );
    });
  }, [jobs, statusFilter, search]);

  const handleOpenReceipt = async (job: Job) => {
    setReceiptJob(job);
    try {
      const qr = await QRCode.toDataURL(`${shop.name} | ${job.jobNumber} | ${currency}${job.total}`);
      setReceiptQr(qr);
    } catch {
      setReceiptQr('');
    }
  };

  const handleDownloadReceiptPdf = (job: Job) => {
    const doc = new jsPDF({ unit: 'mm', format: [80, 140] });
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, 80, 140, 'F');
    doc.setTextColor(11, 15, 25);
    doc.setFontSize(12);
    doc.text(shop.name, 6, 10);
    doc.setFontSize(8);
    doc.text(`Job #${job.jobNumber} · ${job.customerName}`, 6, 16);
    doc.line(6, 19, 74, 19);
    let y = 25;
    job.items.forEach((it) => {
      doc.text(`${it.name.slice(0, 24)} x${it.qty}`, 6, y);
      doc.text(`${currency}${it.subtotal}`, 74, y, { align: 'right' });
      y += 6;
    });
    doc.line(6, y, 74, y);
    y += 6;
    doc.setFontSize(9);
    doc.text(`Total: ${currency}${job.total}`, 6, y);
    y += 5;
    doc.text(`Paid: ${currency}${job.paid}`, 6, y);
    y += 5;
    doc.text(`Due: ${currency}${job.due}`, 6, y);
    if (receiptQr) {
      doc.addImage(receiptQr, 'PNG', 50, y - 10, 22, 22);
    }
    doc.save(`receipt-${job.jobNumber}.pdf`);
  };

  const handleAddLineItem = () => {
    const svc = services[0];
    setLineItems((prev) => [
      ...prev,
      svc
        ? { serviceId: svc.id, name: svc.name, unit: svc.unit, qty: 1, unitPrice: svc.defaultPrice, subtotal: svc.defaultPrice }
        : { name: 'Custom Service', unit: 'unit', qty: 1, unitPrice: 20, subtotal: 20 },
    ]);
  };

  const handleSubmitJob = async (e: React.FormEvent) => {
    e.preventDefault();
    const cust = customers.find((c) => c.id === selectedCustId);
    if (!cust || lineItems.length === 0) return;
    setSavingJob(true);
    try {
      const paid = Math.max(0, Number(paidAmount) || 0);
      const due = Math.max(0, totalJobAmount - paid);
      const jobNumber = `CS-${1001 + jobs.length}`;
      await onCreateJob({
        jobNumber,
        customerId: cust.id,
        customerName: cust.name,
        items: lineItems.map((it) => ({ ...it, subtotal: it.qty * it.unitPrice })),
        total: totalJobAmount,
        paid,
        due,
        deliveryNote: deliveryNote.trim(),
        status: 'pending',
      });
      setShowNewJob(false);
      setDeliveryNote('');
    } finally {
      setSavingJob(false);
    }
  };

  if (mode === 'services') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">{t(language, 'services')}</h1>
          <p className="text-sm text-[var(--cshop-text-muted)]">
            Manage your shop&apos;s own counter pricing list (separate from C.shop platform plans).
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!svcName.trim()) return;
            await onSaveService({
              name: svcName.trim(),
              unit: svcUnit.trim() || 'unit',
              defaultPrice: Math.max(0, Number(svcPrice) || 0),
              active: true,
            });
            setSvcName('');
          }}
          className="p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium mb-1">Service Name</label>
            <input
              type="text"
              required
              value={svcName}
              onChange={(e) => setSvcName(e.target.value)}
              placeholder="e.g. Lamination Legal Size"
              className="w-full px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Unit &amp; Price ({currency})</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={svcUnit}
                onChange={(e) => setSvcUnit(e.target.value)}
                className="w-1/2 px-2.5 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
              />
              <input
                type="number"
                min={0}
                value={svcPrice}
                onChange={(e) => setSvcPrice(e.target.value)}
                className="w-1/2 px-2.5 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm font-mono-num"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={isLocked}
            className="px-4 py-2.5 min-h-[42px] rounded-xl bg-[var(--cshop-orange)] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            Add Service
          </button>
        </form>

        <div className="overflow-x-auto rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
          <table className="w-full text-sm">
            <thead className="border-b border-[var(--cshop-border)] text-xs text-[var(--cshop-text-muted)]">
              <tr>
                <th className="text-left p-3.5">Service</th>
                <th className="text-left p-3.5">Unit</th>
                <th className="text-right p-3.5">Default Price</th>
                <th className="text-right p-3.5">State</th>
              </tr>
            </thead>
            <tbody>
              {services.map((s) => (
                <tr key={s.id} className="border-b last:border-b-0 border-[var(--cshop-border)]">
                  <td className="p-3.5 font-medium">{s.name}</td>
                  <td className="p-3.5 text-[var(--cshop-text-muted)]">{s.unit}</td>
                  <td className="p-3.5 text-right font-mono-num font-semibold">
                    {currency}
                    {s.defaultPrice}
                  </td>
                  <td className="p-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => void onSaveService({ ...s, active: !s.active })}
                      className="text-xs font-medium text-[var(--cshop-blue)] hover:underline cursor-pointer"
                    >
                      {s.active ? 'Active' : 'Disabled'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (mode === 'ledger') {
    if (!canViewMoney) {
      return (
        <div className="p-8 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] text-center">
          <p className="text-sm font-semibold">Permission Restricted</p>
          <p className="text-xs text-[var(--cshop-text-muted)] mt-1">
            Staff access to shop money reports is currently disabled in Admin Role Settings.
          </p>
        </div>
      );
    }

    const totalRevenue = jobs.reduce((acc, j) => acc + j.total, 0);
    const totalCollected = jobs.reduce((acc, j) => acc + j.paid, 0);
    const totalDue = jobs.reduce((acc, j) => acc + j.due, 0);

    const exportCsv = () => {
      const rows = [
        ['JobNumber', 'Customer', 'Status', 'Total', 'Paid', 'Due'].join(','),
        ...jobs.map((j) =>
          [j.jobNumber, `"${j.customerName}"`, j.status, j.total, j.paid, j.due].join(',')
        ),
      ].join('\n');
      const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cshop-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    };

    const exportPdfReport = () => {
      const doc = new jsPDF();
      doc.setFontSize(16);
      doc.text(`${shop.name} — Counter Ledger Report`, 14, 18);
      doc.setFontSize(10);
      doc.text(`Total Billed: ${currency}${totalRevenue} | Collected: ${currency}${totalCollected} | Outstanding Due: ${currency}${totalDue}`, 14, 26);
      let y = 36;
      jobs.slice(0, 30).forEach((j) => {
        doc.text(`${j.jobNumber}  |  ${j.customerName}  |  ${j.status}  |  Total: ${currency}${j.total}  |  Due: ${currency}${j.due}`, 14, y);
        y += 7;
      });
      doc.save('cshop-ledger-report.pdf');
    };

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{t(language, 'ledger')}</h1>
            <p className="text-sm text-[var(--cshop-text-muted)]">
              Internal counter billing summary, customer dues, and downloadable reports.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[42px] rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] text-xs font-semibold hover:border-[var(--cshop-blue)] cursor-pointer"
            >
              <FileSpreadsheet size={16} /> Export CSV
            </button>
            <button
              type="button"
              onClick={exportPdfReport}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[42px] rounded-xl bg-[var(--cshop-blue)] text-white text-xs font-semibold cursor-pointer"
            >
              <Download size={16} /> Export PDF
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
            <p className="text-xs text-[var(--cshop-text-muted)]">Total Charged</p>
            <p className="text-2xl font-bold font-mono-num mt-1">
              {currency}
              {totalRevenue}
            </p>
          </div>
          <div className="p-5 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
            <p className="text-xs text-[var(--cshop-text-muted)]">Cash Collected</p>
            <p className="text-2xl font-bold font-mono-num text-[var(--cshop-blue)] mt-1">
              {currency}
              {totalCollected}
            </p>
          </div>
          <div className="p-5 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
            <p className="text-xs text-[var(--cshop-text-muted)]">Dues Outstanding</p>
            <p className="text-2xl font-bold font-mono-num text-[var(--cshop-orange)] mt-1">
              {currency}
              {totalDue}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
          <table className="w-full text-sm">
            <thead className="border-b border-[var(--cshop-border)] text-xs text-[var(--cshop-text-muted)]">
              <tr>
                <th className="text-left p-3">Job #</th>
                <th className="text-left p-3">Customer</th>
                <th className="text-right p-3">Total</th>
                <th className="text-right p-3">Paid</th>
                <th className="text-right p-3">Due</th>
                <th className="text-right p-3">Collect</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((j) => (
                <tr key={j.id} className="border-b last:border-b-0 border-[var(--cshop-border)]">
                  <td className="p-3 font-mono-num font-medium">{j.jobNumber}</td>
                  <td className="p-3">{j.customerName}</td>
                  <td className="p-3 text-right font-mono-num">
                    {currency}
                    {j.total}
                  </td>
                  <td className="p-3 text-right font-mono-num">
                    {currency}
                    {j.paid}
                  </td>
                  <td className="p-3 text-right font-mono-num text-[var(--cshop-orange)]">
                    {currency}
                    {j.due}
                  </td>
                  <td className="p-3 text-right">
                    {j.due > 0 && j.status !== 'delivered' && j.status !== 'cancelled' ? (
                      <button
                        type="button"
                        onClick={() => void onUpdateJobStatus(j, j.status, j.total)}
                        className="text-xs font-semibold text-[var(--cshop-blue)] hover:underline cursor-pointer"
                      >
                        Mark Paid
                      </button>
                    ) : (
                      <span className="text-xs text-[var(--cshop-text-muted)]">Settled</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t(language, 'jobs')}</h1>
          <p className="text-sm text-[var(--cshop-text-muted)]">
            Track counter jobs with one-tap status transitions and printable receipts.
          </p>
        </div>
        <button
          type="button"
          disabled={isLocked || customers.length === 0}
          onClick={() => setShowNewJob(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[var(--cshop-orange)] hover:bg-[var(--cshop-orange-hover)] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer shrink-0"
        >
          <Plus size={16} />
          <span>{t(language, 'newJob')}</span>
        </button>
      </div>

      {customers.length === 0 && (
        <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 text-sm">
          Add a customer first in the Customers tab before creating a counter job.
        </div>
      )}

      {/* Filter Tabs + Search */}
      <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <div className="flex flex-wrap gap-1 p-1 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
          {(['all', 'pending', 'in_progress', 'ready', 'delivered', 'cancelled'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg capitalize cursor-pointer transition-colors ${
                statusFilter === st
                  ? 'bg-[var(--cshop-blue)] text-white'
                  : 'text-[var(--cshop-text-muted)] hover:text-[var(--cshop-text)]'
              }`}
            >
              {st.replace('_', ' ')}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cshop-text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Job # or customer..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] text-sm"
          />
        </div>
      </div>

      {/* Job Queue */}
      <div className="space-y-3">
        {filteredJobs.length === 0 ? (
          <div className="p-8 rounded-2xl border border-dashed border-[var(--cshop-border)] text-center text-sm text-[var(--cshop-text-muted)]">
            No jobs match the current filter.
          </div>
        ) : (
          filteredJobs.map((job) => (
            <div
              key={job.id}
              className="p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--cshop-text-muted)]">
                  <span className="font-mono-num font-bold text-[var(--cshop-text)]">{job.jobNumber}</span>
                  <span>·</span>
                  <span className="font-semibold text-[var(--cshop-blue)]">{job.customerName}</span>
                  <span>·</span>
                  <span className="capitalize font-medium">{job.status.replace('_', ' ')}</span>
                </div>
                <p className="text-sm font-medium">
                  {job.items.map((it) => `${it.name} × ${it.qty}`).join(', ')}
                </p>
                {job.deliveryNote && (
                  <p className="text-xs text-[var(--cshop-text-muted)]">{job.deliveryNote}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-num text-sm font-bold mr-2">
                  {currency}
                  {job.total}
                  {job.due > 0 && (
                    <span className="text-xs font-normal text-[var(--cshop-orange)] ml-1.5">
                      (Due {currency}
                      {job.due})
                    </span>
                  )}
                </span>

                {/* One-tap status progression */}
                {job.status === 'pending' && (
                  <button
                    type="button"
                    onClick={() => void onUpdateJobStatus(job, 'in_progress')}
                    className="px-3 py-1.5 min-h-[38px] rounded-xl bg-[var(--cshop-blue-soft)] text-[var(--cshop-blue)] text-xs font-semibold cursor-pointer"
                  >
                    Start Progress
                  </button>
                )}
                {(job.status === 'pending' || job.status === 'in_progress') && (
                  <button
                    type="button"
                    onClick={() => void onUpdateJobStatus(job, 'ready')}
                    className="px-3 py-1.5 min-h-[38px] rounded-xl bg-[var(--cshop-blue)] text-white text-xs font-semibold cursor-pointer"
                  >
                    Mark Ready
                  </button>
                )}
                {job.status !== 'delivered' && job.status !== 'cancelled' && (
                  <button
                    type="button"
                    onClick={() => void onUpdateJobStatus(job, 'delivered')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[38px] rounded-xl bg-[var(--cshop-orange)] text-white text-xs font-semibold cursor-pointer"
                  >
                    <CheckCircle2 size={14} /> Deliver
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void handleOpenReceipt(job)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[38px] rounded-xl border border-[var(--cshop-border)] text-xs font-medium hover:border-[var(--cshop-blue)] cursor-pointer"
                >
                  <Receipt size={14} /> Receipt
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create Job Modal */}
      {showNewJob && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSubmitJob}
            className="max-w-lg w-full p-6 rounded-2xl bg-[var(--cshop-surface)] border border-[var(--cshop-border)] space-y-4"
          >
            <h3 className="text-lg font-bold">Create Counter Job</h3>

            <div>
              <label className="block text-xs font-medium mb-1">Customer *</label>
              <select
                required
                value={selectedCustId}
                onChange={(e) => setSelectedCustId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.mobile})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium">Service Items</label>
                <button
                  type="button"
                  onClick={handleAddLineItem}
                  className="text-xs font-semibold text-[var(--cshop-blue)] cursor-pointer"
                >
                  + Add Item
                </button>
              </div>
              {lineItems.map((it, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <select
                    value={it.serviceId || ''}
                    onChange={(e) => {
                      const found = services.find((s) => s.id === e.target.value);
                      if (!found) return;
                      setLineItems((prev) =>
                        prev.map((row, i) =>
                          i === idx
                            ? {
                                ...row,
                                serviceId: found.id,
                                name: found.name,
                                unit: found.unit,
                                unitPrice: found.defaultPrice,
                                subtotal: row.qty * found.defaultPrice,
                              }
                            : row
                        )
                      );
                    }}
                    className="col-span-6 px-2.5 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs"
                  >
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({currency}
                        {s.defaultPrice})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={it.qty}
                    onChange={(e) => {
                      const qty = Math.max(1, Number(e.target.value) || 1);
                      setLineItems((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, qty, subtotal: qty * row.unitPrice } : row
                        )
                      );
                    }}
                    className="col-span-2 px-2 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs font-mono-num"
                  />
                  <input
                    type="number"
                    min={0}
                    value={it.unitPrice}
                    onChange={(e) => {
                      const unitPrice = Math.max(0, Number(e.target.value) || 0);
                      setLineItems((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, unitPrice, subtotal: row.qty * unitPrice } : row
                        )
                      );
                    }}
                    className="col-span-3 px-2 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs font-mono-num"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setLineItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev))
                    }
                    className="col-span-1 text-red-500 flex justify-center cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--cshop-border)]">
              <div>
                <p className="text-xs text-[var(--cshop-text-muted)]">Total Charge</p>
                <p className="text-xl font-bold font-mono-num">
                  {currency}
                  {totalJobAmount}
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Paid Now ({currency})</label>
                <input
                  type="number"
                  min={0}
                  max={totalJobAmount}
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm font-mono-num"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Delivery Note</label>
              <input
                type="text"
                value={deliveryNote}
                onChange={(e) => setDeliveryNote(e.target.value)}
                placeholder="e.g. Glossy paper, urgent by 5 PM"
                className="w-full px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewJob(false)}
                className="px-4 py-2 rounded-xl border border-[var(--cshop-border)] text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingJob}
                className="px-4 py-2 rounded-xl bg-[var(--cshop-orange)] text-white text-sm font-semibold cursor-pointer"
              >
                {savingJob ? 'Creating...' : 'Create Job'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable White-Background Receipt Modal (FR-THEME-04) */}
      {receiptJob && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="max-w-sm w-full rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] p-4 space-y-4">
            <div className="print-sheet-white p-5 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="font-bold text-base">{shop.name}</h4>
                  <p className="text-xs text-slate-500">
                    Job #{receiptJob.jobNumber} · {receiptJob.customerName}
                  </p>
                </div>
                {receiptQr && <img src={receiptQr} alt="Receipt QR" className="w-14 h-14" />}
              </div>
              <div className="border-t border-b border-slate-200 py-2 space-y-1 text-xs">
                {receiptJob.items.map((it, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span>
                      {it.name} ×{it.qty}
                    </span>
                    <span className="font-mono-num">
                      {currency}
                      {it.subtotal}
                    </span>
                  </div>
                ))}
              </div>
              <div className="space-y-1 text-xs font-mono-num">
                <div className="flex justify-between font-bold">
                  <span>Total</span>
                  <span>
                    {currency}
                    {receiptJob.total}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Paid</span>
                  <span>
                    {currency}
                    {receiptJob.paid}
                  </span>
                </div>
                <div className="flex justify-between text-orange-600 font-semibold">
                  <span>Due</span>
                  <span>
                    {currency}
                    {receiptJob.due}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 justify-end no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--cshop-border)] text-xs font-medium cursor-pointer"
              >
                <Printer size={14} /> Print
              </button>
              <button
                type="button"
                onClick={() => handleDownloadReceiptPdf(receiptJob)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--cshop-blue)] text-white text-xs font-semibold cursor-pointer"
              >
                <Download size={14} /> PDF
              </button>
              {onEmailReceipt && (
                <button
                  type="button"
                  onClick={() => onEmailReceipt(receiptJob)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--cshop-orange)] text-white text-xs font-semibold cursor-pointer"
                >
                  Email Receipt
                </button>
              )}
              <button
                type="button"
                onClick={() => setReceiptJob(null)}
                className="px-3 py-2 rounded-xl text-xs text-[var(--cshop-text-muted)] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
