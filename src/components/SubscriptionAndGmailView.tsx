import React, { useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import {
  GlobalSettings,
  Language,
  PaymentMethod,
  PaymentSubmission,
  Plan,
  Shop,
  ToolRegistryEntry,
} from '../types/cshop';
import { tsToMillis } from '../lib/cshopStore';

interface SubscriptionAndGmailViewProps {
  mode?: 'subscription';
  language: Language;
  shop: Shop;
  plans: Plan[];
  paymentMethods: PaymentMethod[];
  payments: PaymentSubmission[];
  settings: GlobalSettings;
  tools: ToolRegistryEntry[];
  featureUsage: Record<string, number>;
  onSubmitPayment: (
    input: Omit<PaymentSubmission, 'id' | 'status' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
}

export const SubscriptionAndGmailView: React.FC<SubscriptionAndGmailViewProps> = ({
  shop,
  plans,
  paymentMethods,
  payments,
  settings,
  tools,
  featureUsage,
  onSubmitPayment,
}) => {
  const activePlans = plans.filter((p) => p.active);
  const enabledMethods = paymentMethods.filter((m) => m.enabled);
  const [selectedPlanId, setSelectedPlanId] = useState(activePlans[1]?.id || activePlans[0]?.id || 'pro');
  const [duration, setDuration] = useState<'6m' | '1y'>('6m');
  const [selectedMethodId, setSelectedMethodId] = useState(enabledMethods[0]?.id || 'bkash');
  const [senderNumber, setSenderNumber] = useState('');
  const [trxId, setTrxId] = useState('');
  const [submittingPay, setSubmittingPay] = useState(false);
  const [payNotice, setPayNotice] = useState<string | null>(null);
  const [invoicePayment, setInvoicePayment] = useState<PaymentSubmission | null>(null);

  const chosenPlan = activePlans.find((p) => p.id === selectedPlanId) || activePlans[0];
  const chosenMethod = enabledMethods.find((m) => m.id === selectedMethodId) || enabledMethods[0];
  const amountDue = chosenPlan ? (duration === '6m' ? chosenPlan.price6m : chosenPlan.price1y) : 899;

  const trialEndMs = tsToMillis(shop.trialEndsAt);
  const subEndMs = tsToMillis(shop.subscriptionEndsAt);
  const nowMs = Date.now();
  const daysRemaining =
    shop.subscriptionStatus === 'active'
      ? Math.max(0, Math.ceil((subEndMs - nowMs) / 86400000))
      : Math.max(0, Math.ceil((trialEndMs - nowMs) / 86400000));

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chosenPlan || !chosenMethod || !senderNumber.trim() || !trxId.trim()) return;
    setSubmittingPay(true);
    setPayNotice(null);
    try {
      await onSubmitPayment({
        shopId: shop.id,
        shopName: shop.name,
        ownerId: shop.ownerId,
        planId: chosenPlan.id,
        planName: chosenPlan.name,
        duration,
        amount: amountDue,
        method: chosenMethod.name,
        senderNumber: senderNumber.trim(),
        transactionId: trxId.trim(),
      });
      setSenderNumber('');
      setTrxId('');
      setPayNotice(
        'Payment submitted for manual verification. Your subscription activates as soon as Admin confirms your Transaction ID.'
      );
    } finally {
      setSubmittingPay(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <CreditCard size={22} className="text-[var(--cshop-blue)]" />
          Subscription &amp; Manual Billing
        </h1>
        <p className="text-sm text-[var(--cshop-text-muted)]">
          Manage your trial or active plan, view per-tool trial limits, and submit bKash / Nagad / Upay / Rocket payments.
        </p>
      </div>

      <div className="p-5 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <p className="text-xs text-[var(--cshop-text-muted)]">Current Status</p>
          <p className="text-xl font-bold capitalize mt-0.5">{shop.subscriptionStatus}</p>
        </div>
        <div>
          <p className="text-xs text-[var(--cshop-text-muted)]">Plan</p>
          <p className="text-xl font-bold uppercase mt-0.5 text-[var(--cshop-blue)]">{shop.planId}</p>
        </div>
        <div>
          <p className="text-xs text-[var(--cshop-text-muted)]">Days Remaining</p>
          <p className="text-xl font-bold font-mono-num mt-0.5 text-[var(--cshop-orange)]">
            {daysRemaining} days
          </p>
        </div>
      </div>

      {shop.subscriptionStatus === 'trial' && (
        <div className="p-5 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-3">
          <h3 className="text-sm font-bold">
            Free Trial Per-Feature Usage ({settings.trialFeatureCap} exports max per tool)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            {tools.map((tool) => {
              const used = featureUsage[tool.key] ?? 0;
              return (
                <div
                  key={tool.key}
                  className="p-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] flex items-center justify-between"
                >
                  <span className="truncate pr-2">{tool.nameEn}</span>
                  <span className="font-mono-num font-bold">
                    {used}/{settings.trialFeatureCap}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <form
        onSubmit={(e) => void handlePaymentSubmit(e)}
        className="p-5 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-5"
      >
        <h3 className="text-base font-bold">Submit Manual Subscription Payment</h3>

        {payNotice && (
          <div className="p-3.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-600 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 size={16} />
            <span>{payNotice}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">1. Choose Plan</label>
            <select
              value={selectedPlanId}
              onChange={(e) => setSelectedPlanId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
            >
              {activePlans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {settings.currency}
                  {duration === '6m' ? p.price6m : p.price1y}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">2. Billing Duration</label>
            <select
              value={duration}
              onChange={(e) => setDuration(e.target.value as '6m' | '1y')}
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
            >
              <option value="6m">6 Months</option>
              <option value="1y">1 Year ({chosenPlan?.discountPercent ?? 15}% Off)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">3. Payment Method</label>
            <select
              value={selectedMethodId}
              onChange={(e) => setSelectedMethodId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
            >
              {enabledMethods.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {chosenMethod && (
          <div className="p-4 rounded-xl border border-[var(--cshop-blue)] bg-[var(--cshop-blue-soft)] text-sm space-y-1">
            <p className="font-bold">
              Send {settings.currency}
              {amountDue} via {chosenMethod.name} to:{' '}
              <span className="font-mono-num text-[var(--cshop-blue)]">{chosenMethod.receivingNumber}</span>
            </p>
            <p className="text-xs text-[var(--cshop-text-muted)]">{chosenMethod.instructions}</p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium mb-1">Sender Mobile Number *</label>
            <input
              type="tel"
              required
              value={senderNumber}
              onChange={(e) => setSenderNumber(e.target.value)}
              placeholder="017XXXXXXXX"
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm font-mono-num"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Transaction ID (TrxID) *</label>
            <input
              type="text"
              required
              value={trxId}
              onChange={(e) => setTrxId(e.target.value)}
              placeholder="e.g. BK9X72LM41"
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm font-mono-num uppercase"
            />
          </div>
          <button
            type="submit"
            disabled={submittingPay}
            className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[var(--cshop-orange)] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            {submittingPay ? 'Submitting...' : 'Submit Payment Verification'}
          </button>
        </div>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
        <table className="w-full text-sm">
          <thead className="border-b border-[var(--cshop-border)] text-xs text-[var(--cshop-text-muted)]">
            <tr>
              <th className="text-left p-3.5">Plan</th>
              <th className="text-left p-3.5">Method &amp; TrxID</th>
              <th className="text-right p-3.5">Amount</th>
              <th className="text-left p-3.5">Status</th>
              <th className="text-right p-3.5">Invoice</th>
            </tr>
          </thead>
          <tbody>
            {payments.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-xs text-[var(--cshop-text-muted)]">
                  No subscription payments submitted yet.
                </td>
              </tr>
            ) : (
              payments.map((p) => (
                <tr key={p.id} className="border-b last:border-b-0 border-[var(--cshop-border)]">
                  <td className="p-3.5 font-medium">
                    {p.planName} ({p.duration})
                  </td>
                  <td className="p-3.5 font-mono-num text-xs">
                    {p.method} · {p.transactionId}
                  </td>
                  <td className="p-3.5 text-right font-mono-num">
                    {settings.currency}
                    {p.amount}
                  </td>
                  <td className="p-3.5 capitalize text-xs font-semibold">
                    {p.status}
                    {p.rejectionReason && (
                      <span className="block text-[11px] font-normal text-red-500">
                        <ShieldAlert size={11} className="inline mr-1" />
                        {p.rejectionReason}
                      </span>
                    )}
                  </td>
                  <td className="p-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => setInvoicePayment(p)}
                      className="text-xs font-semibold text-[var(--cshop-blue)] hover:underline cursor-pointer"
                    >
                      View Invoice
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {invoicePayment && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-[var(--cshop-surface)] border border-[var(--cshop-border)] p-4 space-y-4">
            <div className="print-sheet-white p-6 rounded-xl border border-slate-200 space-y-3">
              <div className="flex justify-between items-start">
                <div>
                  <h4 className="font-bold text-lg">C.shop Subscription Invoice</h4>
                  <p className="text-xs text-slate-500">Presented by OpenIntelix</p>
                </div>
                <span className="text-xs font-mono-num font-semibold uppercase">{invoicePayment.status}</span>
              </div>
              <div className="border-t border-b border-slate-200 py-3 text-xs space-y-1">
                <p>Shop: {invoicePayment.shopName}</p>
                <p>Plan: {invoicePayment.planName} ({invoicePayment.duration})</p>
                <p>Method: {invoicePayment.method} ({invoicePayment.senderNumber})</p>
                <p>TrxID: {invoicePayment.transactionId}</p>
              </div>
              <div className="flex justify-between font-bold text-sm font-mono-num">
                <span>Total Paid</span>
                <span>
                  {settings.currency}
                  {invoicePayment.amount}
                </span>
              </div>
            </div>
            <div className="flex justify-end gap-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--cshop-blue)] text-white text-xs font-semibold cursor-pointer"
              >
                <Printer size={14} /> Print Invoice
              </button>
              <button
                type="button"
                onClick={() => setInvoicePayment(null)}
                className="px-3 py-2 rounded-xl border border-[var(--cshop-border)] text-xs cursor-pointer"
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
