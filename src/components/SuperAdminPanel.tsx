import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  Activity,
  AlertTriangle,
  Check,
  CreditCard,
  Mail,
  Plus,
  Send,
  Settings,
  Shield,
  Store,
  Wrench,
  X,
} from 'lucide-react';
import { db } from '../lib/firebase';
import {
  ActivityLog,
  GlobalSettings,
  PaymentMethod,
  PaymentSubmission,
  Plan,
  Shop,
  ToolRegistryEntry,
  UserAccount,
} from '../types/cshop';
import { makeId, writeActivityLog } from '../lib/cshopStore';
import { IconResolver } from './IconResolver';

interface SuperAdminPanelProps {
  account: UserAccount;
  plans: Plan[];
  paymentMethods: PaymentMethod[];
  tools: ToolRegistryEntry[];
  settings: GlobalSettings;
  onRefreshPlatformData: () => Promise<void>;
}

type AdminTab = 'overview' | 'payments' | 'shops' | 'plans' | 'tools' | 'mail' | 'settings';

export const SuperAdminPanel: React.FC<SuperAdminPanelProps> = ({
  account,
  plans,
  paymentMethods,
  tools,
  settings,
  onRefreshPlatformData,
}) => {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [shops, setShops] = useState<Shop[]>([]);
  const [payments, setPayments] = useState<PaymentSubmission[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Payment reject modal
  const [rejectTarget, setRejectTarget] = useState<PaymentSubmission | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Shop moderation modal
  const [modShop, setModShop] = useState<{
    shop: Shop;
    action: 'suspend' | 'ban' | 'pending_delete' | 'delete';
  } | null>(null);
  const [modReason, setModReason] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  // Editable Plans & PaymentMethods state
  const [editPlans, setEditPlans] = useState<Plan[]>(plans);
  const [editMethods, setEditMethods] = useState<PaymentMethod[]>(paymentMethods);
  const [editSettings, setEditSettings] = useState<GlobalSettings>(settings);

  // New Link Tool form
  const [newToolNameEn, setNewToolNameEn] = useState('');
  const [newToolNameBn, setNewToolNameBn] = useState('');
  const [newToolUrl, setNewToolUrl] = useState('');
  const [newToolIconLib, setNewToolIconLib] = useState<'lucide' | 'fontawesome'>('fontawesome');
  const [newToolIconName, setNewToolIconName] = useState('fa-solid fa-passport');

  // Announcement broadcast
  const [announceTitle, setAnnounceTitle] = useState('');
  const [announceReason, setAnnounceReason] = useState('');

  // Admin Mailer state
  const [mailTo, setMailTo] = useState('');
  const [mailSubject, setMailSubject] = useState('');
  const [mailBody, setMailBody] = useState('');
  const [mailShopId, setMailShopId] = useState('');
  const [mailSending, setMailSending] = useState(false);
  const [mailStatus, setMailStatus] = useState<string | null>(null);
  const [showMailtoFallback, setShowMailtoFallback] = useState(false);
  const [shopUsersMap, setShopUsersMap] = useState<Record<string, UserAccount>>({});

  useEffect(() => {
    setEditPlans(plans);
  }, [plans]);

  useEffect(() => {
    setEditMethods(paymentMethods);
  }, [paymentMethods]);

  useEffect(() => {
    setEditSettings(settings);
  }, [settings]);

  const loadAdminRecords = async () => {
    setLoading(true);
    try {
      const [sSnap, pSnap, lSnap, uSnap] = await Promise.all([
        getDocs(query(collection(db, 'shops'), limit(200))),
        getDocs(query(collection(db, 'payments'), limit(200))),
        getDocs(query(collection(db, 'activityLogs'), orderBy('createdAt', 'desc'), limit(60))),
        getDocs(query(collection(db, 'users'), limit(200))),
      ]);
      setShops(sSnap.docs.map((d) => d.data() as Shop));
      setPayments(pSnap.docs.map((d) => d.data() as PaymentSubmission));
      setLogs(lSnap.docs.map((d) => d.data() as ActivityLog));
      const uMap: Record<string, UserAccount> = {};
      uSnap.docs.forEach((d) => {
        const u = d.data() as UserAccount;
        uMap[u.uid] = u;
      });
      setShopUsersMap(uMap);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAdminRecords();
  }, []);

  // Duplicate TrxID detection map
  const trxCounts = useMemo(() => {
    const map = new Map<string, number>();
    payments.forEach((p) => {
      const k = p.transactionId.trim().toUpperCase();
      map.set(k, (map.get(k) || 0) + 1);
    });
    return map;
  }, [payments]);

  const stats = useMemo(() => {
    const pendingPayments = payments.filter((p) => p.status === 'pending').length;
    const confirmedRevenue = payments
      .filter((p) => p.status === 'confirmed')
      .reduce((acc, p) => acc + p.amount, 0);
    return {
      totalShops: shops.length,
      trialShops: shops.filter((s) => s.subscriptionStatus === 'trial').length,
      activeShops: shops.filter((s) => s.subscriptionStatus === 'active').length,
      expiredShops: shops.filter((s) => s.subscriptionStatus === 'expired').length,
      pendingPayments,
      confirmedRevenue,
    };
  }, [shops, payments]);

  const handleConfirmPayment = async (pay: PaymentSubmission) => {
    const months = pay.duration === '1y' ? 12 : 6;
    const endDate = new Date();
    endDate.setMonth(endDate.getMonth() + months);

    await updateDoc(doc(db, 'payments', pay.id), {
      status: 'confirmed',
      verifiedBy: account.uid,
      updatedAt: serverTimestamp(),
    });

    await updateDoc(doc(db, 'shops', pay.shopId), {
      planId: pay.planId,
      subscriptionStatus: 'active',
      status: 'active',
      subscriptionEndsAt: Timestamp.fromDate(endDate),
      updatedAt: serverTimestamp(),
    });

    const noticeId = makeId('ntc');
    await setDoc(doc(db, 'notices', noticeId), {
      id: noticeId,
      shopId: pay.shopId,
      type: 'payment',
      title: `Subscription Activated (${pay.planName})`,
      reason: `Payment ${pay.transactionId} confirmed for ${pay.duration}.`,
      active: true,
      createdAt: serverTimestamp(),
    });

    await writeActivityLog(
      account.uid,
      account.email,
      'PAYMENT_CONFIRMED',
      pay.shopName,
      `TrxID ${pay.transactionId} (${pay.amount})`
    );
    setActionMsg(`Confirmed ${pay.transactionId} and activated ${pay.shopName}.`);
    await loadAdminRecords();
  };

  const handleRejectPayment = async () => {
    if (!rejectTarget || !rejectReason.trim()) return;
    await updateDoc(doc(db, 'payments', rejectTarget.id), {
      status: 'rejected',
      rejectionReason: rejectReason.trim(),
      verifiedBy: account.uid,
      updatedAt: serverTimestamp(),
    });

    const noticeId = makeId('ntc');
    await setDoc(doc(db, 'notices', noticeId), {
      id: noticeId,
      shopId: rejectTarget.shopId,
      type: 'payment',
      title: 'Payment Rejected',
      reason: rejectReason.trim(),
      active: true,
      createdAt: serverTimestamp(),
    });

    await writeActivityLog(
      account.uid,
      account.email,
      'PAYMENT_REJECTED',
      rejectTarget.shopName,
      rejectReason.trim()
    );
    setRejectTarget(null);
    setRejectReason('');
    await loadAdminRecords();
  };

  const handleExtendShop = async (shop: Shop, days: number) => {
    const newEnd = Timestamp.fromDate(new Date(Date.now() + days * 86400000));
    if (shop.subscriptionStatus === 'active') {
      await updateDoc(doc(db, 'shops', shop.id), {
        subscriptionEndsAt: newEnd,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'shops', shop.id), {
        subscriptionStatus: 'trial',
        trialEndsAt: newEnd,
        updatedAt: serverTimestamp(),
      });
    }
    await writeActivityLog(
      account.uid,
      account.email,
      'SHOP_EXTENDED',
      shop.name,
      `Extended +${days} days`
    );
    setActionMsg(`Extended ${shop.name} by ${days} days.`);
    await loadAdminRecords();
  };

  const handleModerateShop = async () => {
    if (!modShop) return;
    if (modShop.action === 'delete') {
      if (deleteConfirmText !== 'DELETE') return;
      await deleteDoc(doc(db, 'shops', modShop.shop.id));
      await writeActivityLog(account.uid, account.email, 'SHOP_DELETED', modShop.shop.name, modReason);
    } else {
      if (!modReason.trim()) return;
      await updateDoc(doc(db, 'shops', modShop.shop.id), {
        status: modShop.action,
        updatedAt: serverTimestamp(),
      });
      const nid = makeId('ntc');
      await setDoc(doc(db, 'notices', nid), {
        id: nid,
        shopId: modShop.shop.id,
        type: modShop.action === 'pending_delete' ? 'delete' : modShop.action,
        title: `Account Notice: ${modShop.action.replace('_', ' ').toUpperCase()}`,
        reason: modReason.trim(),
        effectiveDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
        active: true,
        createdAt: serverTimestamp(),
      });
      await writeActivityLog(
        account.uid,
        account.email,
        `SHOP_${modShop.action.toUpperCase()}`,
        modShop.shop.name,
        modReason.trim()
      );
    }
    setModShop(null);
    setModReason('');
    setDeleteConfirmText('');
    await loadAdminRecords();
  };

  const saveAllPlansAndMethods = async () => {
    for (const p of editPlans) {
      await setDoc(doc(db, 'plans', p.id), {
        id: p.id,
        name: p.name,
        targetAudience: p.targetAudience || '',
        price6m: Number(p.price6m),
        price1y: Number(p.price1y),
        discountPercent: Number(p.discountPercent),
        maxStaff: Math.round(Number(p.maxStaff)),
        maxStorageMb: Math.round(Number(p.maxStorageMb)),
        maxJobsPerMonth: Math.round(Number(p.maxJobsPerMonth)),
        maxCustomers: Math.round(Number(p.maxCustomers)),
        supportLevel: p.supportLevel || '',
        active: p.active,
        displayOrder: Math.round(Number(p.displayOrder)),
        updatedAt: serverTimestamp(),
      });
    }
    for (const m of editMethods) {
      await setDoc(doc(db, 'paymentMethods', m.id), {
        id: m.id,
        name: m.name,
        receivingNumber: m.receivingNumber,
        instructions: m.instructions || '',
        enabled: m.enabled,
        displayOrder: Math.round(Number(m.displayOrder)),
        updatedAt: serverTimestamp(),
      });
    }
    await writeActivityLog(account.uid, account.email, 'PLANS_METHODS_UPDATED', 'platform', 'Updated pricing & payment numbers');
    await onRefreshPlatformData();
    setActionMsg('Saved plans & payment methods live to Firestore.');
  };

  const toggleToolField = async (tool: ToolRegistryEntry, patch: Partial<ToolRegistryEntry>) => {
    const next = { ...tool, ...patch };
    await setDoc(doc(db, 'tools', tool.key), {
      key: next.key,
      nameEn: next.nameEn,
      nameBn: next.nameBn,
      descriptionEn: next.descriptionEn || '',
      descriptionBn: next.descriptionBn || '',
      iconLibrary: next.iconLibrary,
      iconName: next.iconName,
      route: next.route,
      type: next.type,
      linkUrl: next.linkUrl || '',
      openInNewTab: next.openInNewTab ?? true,
      displayOrder: Math.round(Number(next.displayOrder)),
      published: next.published,
      plansIncluded: next.plansIncluded,
      availableInTrial: next.availableInTrial,
      updatedAt: serverTimestamp(),
    });
    await onRefreshPlatformData();
  };

  const handleAddLinkTool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newToolNameEn.trim() || !newToolUrl.trim()) return;
    const key = makeId('linktool');
    await setDoc(doc(db, 'tools', key), {
      key,
      nameEn: newToolNameEn.trim(),
      nameBn: newToolNameBn.trim() || newToolNameEn.trim(),
      descriptionEn: 'Admin-published external studio resource',
      descriptionBn: 'অ্যাডমিন প্রকাশিত সহায়ক টুল',
      iconLibrary: newToolIconLib,
      iconName: newToolIconName.trim() || 'external-link',
      route: key,
      type: 'link',
      linkUrl: newToolUrl.trim(),
      openInNewTab: true,
      displayOrder: tools.length + 1,
      published: true,
      plansIncluded: ['starter', 'pro', 'business'],
      availableInTrial: true,
      updatedAt: serverTimestamp(),
    });
    setNewToolNameEn('');
    setNewToolNameBn('');
    setNewToolUrl('');
    await onRefreshPlatformData();
    setActionMsg('Published new link tool to Shop Panel.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Shield size={22} className="text-[var(--cshop-orange)]" />
            Super Admin Control Center
          </h1>
          <p className="text-xs text-[var(--cshop-text-muted)]">
            Manage shops, verify manual payments, edit live pricing/methods, and publish studio tools.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAdminRecords()}
          className="px-3.5 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] text-xs font-semibold cursor-pointer"
        >
          {loading ? 'Refreshing...' : 'Refresh All'}
        </button>
      </div>

      {actionMsg && (
        <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-600 dark:text-emerald-300">
          {actionMsg}
        </div>
      )}

      {/* Admin Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[var(--cshop-border)] pb-3">
        {(
          [
            ['overview', 'Overview', Activity],
            ['payments', `Payments (${stats.pendingPayments})`, CreditCard],
            ['shops', `Shops (${shops.length})`, Store],
            ['plans', 'Plans & Methods', CreditCard],
            ['tools', 'Tools Registry', Wrench],
            ['mail', 'Send Mail', Mail],
            ['settings', 'Settings & Logs', Settings],
          ] as const
        ).map(([k, label, Icon]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              tab === k
                ? 'bg-[var(--cshop-blue)] text-white'
                : 'border border-[var(--cshop-border)] bg-[var(--cshop-surface)]'
            }`}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          <div className="p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
            <p className="text-xs text-[var(--cshop-text-muted)]">Total Shops</p>
            <p className="text-2xl font-bold font-mono-num mt-1">{stats.totalShops}</p>
          </div>
          <div className="p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
            <p className="text-xs text-[var(--cshop-text-muted)]">Trial</p>
            <p className="text-2xl font-bold font-mono-num mt-1 text-[var(--cshop-blue)]">{stats.trialShops}</p>
          </div>
          <div className="p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
            <p className="text-xs text-[var(--cshop-text-muted)]">Active Paid</p>
            <p className="text-2xl font-bold font-mono-num mt-1 text-emerald-600">{stats.activeShops}</p>
          </div>
          <div className="p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
            <p className="text-xs text-[var(--cshop-text-muted)]">Expired</p>
            <p className="text-2xl font-bold font-mono-num mt-1 text-[var(--cshop-orange)]">{stats.expiredShops}</p>
          </div>
          <div className="p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
            <p className="text-xs text-[var(--cshop-text-muted)]">Pending Queue</p>
            <p className="text-2xl font-bold font-mono-num mt-1">{stats.pendingPayments}</p>
          </div>
          <div className="p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
            <p className="text-xs text-[var(--cshop-text-muted)]">Revenue</p>
            <p className="text-2xl font-bold font-mono-num mt-1">
              {settings.currency}
              {stats.confirmedRevenue}
            </p>
          </div>
        </div>
      )}

      {tab === 'payments' && (
        <div className="overflow-x-auto rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
          <table className="w-full text-sm">
            <thead className="border-b border-[var(--cshop-border)] text-xs text-[var(--cshop-text-muted)]">
              <tr>
                <th className="text-left p-3.5">Shop</th>
                <th className="text-left p-3.5">Plan</th>
                <th className="text-left p-3.5">Method / Sender</th>
                <th className="text-left p-3.5">TrxID</th>
                <th className="text-right p-3.5">Amount</th>
                <th className="text-right p-3.5">Action</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => {
                const isDup = (trxCounts.get(p.transactionId.trim().toUpperCase()) || 0) > 1;
                return (
                  <tr key={p.id} className="border-b last:border-b-0 border-[var(--cshop-border)]">
                    <td className="p-3.5 font-medium">{p.shopName}</td>
                    <td className="p-3.5 text-xs">
                      {p.planName} ({p.duration})
                    </td>
                    <td className="p-3.5 text-xs font-mono-num">
                      {p.method} · {p.senderNumber}
                    </td>
                    <td className="p-3.5 text-xs font-mono-num">
                      {p.transactionId}
                      {isDup && (
                        <span className="ml-2 text-red-500 font-semibold">
                          <AlertTriangle size={12} className="inline mr-0.5" /> Duplicate TrxID
                        </span>
                      )}
                    </td>
                    <td className="p-3.5 text-right font-mono-num font-bold">
                      {settings.currency}
                      {p.amount}
                    </td>
                    <td className="p-3.5 text-right">
                      {p.status === 'pending' ? (
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleConfirmPayment(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            <Check size={13} /> Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectTarget(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            <X size={13} /> Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs capitalize font-semibold">{p.status}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'shops' && (
        <div className="overflow-x-auto rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
          <table className="w-full text-sm">
            <thead className="border-b border-[var(--cshop-border)] text-xs text-[var(--cshop-text-muted)]">
              <tr>
                <th className="text-left p-3.5">Shop Name</th>
                <th className="text-left p-3.5">Plan / Sub</th>
                <th className="text-left p-3.5">Account State</th>
                <th className="text-right p-3.5">Actions</th>
              </tr>
            </thead>
            <tbody>
              {shops.map((s) => (
                <tr key={s.id} className="border-b last:border-b-0 border-[var(--cshop-border)]">
                  <td className="p-3.5 font-medium">{s.name}</td>
                  <td className="p-3.5 text-xs uppercase">
                    {s.planId} · {s.subscriptionStatus}
                  </td>
                  <td className="p-3.5 text-xs capitalize font-semibold">{s.status}</td>
                  <td className="p-3.5 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => void handleExtendShop(s, 30)}
                      className="text-xs font-semibold text-[var(--cshop-blue)] hover:underline cursor-pointer"
                    >
                      +30d
                    </button>
                    {s.status !== 'active' ? (
                      <button
                        type="button"
                        onClick={async () => {
                          await updateDoc(doc(db, 'shops', s.id), {
                            status: 'active',
                            updatedAt: serverTimestamp(),
                          });
                          await loadAdminRecords();
                        }}
                        className="text-xs font-semibold text-emerald-600 hover:underline cursor-pointer"
                      >
                        Reactivate
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setModShop({ shop: s, action: 'suspend' })}
                        className="text-xs font-semibold text-amber-600 hover:underline cursor-pointer"
                      >
                        Suspend
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setModShop({ shop: s, action: 'ban' })}
                      className="text-xs font-semibold text-red-500 hover:underline cursor-pointer"
                    >
                      Ban
                    </button>
                    <button
                      type="button"
                      onClick={() => setModShop({ shop: s, action: 'delete' })}
                      className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'plans' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {editPlans.map((p, idx) => (
              <div key={p.id} className="p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-2.5">
                <h3 className="font-bold">{p.name}</h3>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <label>
                    6M Price
                    <input
                      type="number"
                      value={p.price6m}
                      onChange={(e) =>
                        setEditPlans((arr) =>
                          arr.map((row, i) => (i === idx ? { ...row, price6m: Number(e.target.value) } : row))
                        )
                      }
                      className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] font-mono-num"
                    />
                  </label>
                  <label>
                    1Y Price
                    <input
                      type="number"
                      value={p.price1y}
                      onChange={(e) =>
                        setEditPlans((arr) =>
                          arr.map((row, i) => (i === idx ? { ...row, price1y: Number(e.target.value) } : row))
                        )
                      }
                      className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] font-mono-num"
                    />
                  </label>
                  <label>
                    Max Staff
                    <input
                      type="number"
                      value={p.maxStaff}
                      onChange={(e) =>
                        setEditPlans((arr) =>
                          arr.map((row, i) => (i === idx ? { ...row, maxStaff: Number(e.target.value) } : row))
                        )
                      }
                      className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] font-mono-num"
                    />
                  </label>
                  <label>
                    Storage MB
                    <input
                      type="number"
                      value={p.maxStorageMb}
                      onChange={(e) =>
                        setEditPlans((arr) =>
                          arr.map((row, i) => (i === idx ? { ...row, maxStorageMb: Number(e.target.value) } : row))
                        )
                      }
                      className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] font-mono-num"
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {editMethods.map((m, idx) => (
              <div key={m.id} className="p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm">{m.name}</span>
                  <label className="text-xs flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={m.enabled}
                      onChange={(e) =>
                        setEditMethods((arr) =>
                          arr.map((row, i) => (i === idx ? { ...row, enabled: e.target.checked } : row))
                        )
                      }
                    />
                    Enabled
                  </label>
                </div>
                <input
                  type="text"
                  value={m.receivingNumber}
                  onChange={(e) =>
                    setEditMethods((arr) =>
                      arr.map((row, i) => (i === idx ? { ...row, receivingNumber: e.target.value } : row))
                    )
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm font-mono-num"
                />
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void saveAllPlansAndMethods()}
            className="px-5 py-2.5 rounded-xl bg-[var(--cshop-orange)] text-white text-sm font-semibold cursor-pointer"
          >
            Publish Plans &amp; Payment Methods Live
          </button>
        </div>
      )}

      {tab === 'tools' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => void handleAddLinkTool(e)}
            className="p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] grid grid-cols-1 md:grid-cols-5 gap-3 items-end"
          >
            <input
              type="text"
              required
              value={newToolNameEn}
              onChange={(e) => setNewToolNameEn(e.target.value)}
              placeholder="New Tool Title (EN)"
              className="px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs"
            />
            <input
              type="text"
              value={newToolNameBn}
              onChange={(e) => setNewToolNameBn(e.target.value)}
              placeholder="Title (Bangla)"
              className="px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs"
            />
            <input
              type="url"
              required
              value={newToolUrl}
              onChange={(e) => setNewToolUrl(e.target.value)}
              placeholder="https://portal.example.gov.bd"
              className="px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs"
            />
            <div className="flex gap-1.5">
              <select
                value={newToolIconLib}
                onChange={(e) => setNewToolIconLib(e.target.value as 'lucide' | 'fontawesome')}
                className="px-2 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs"
              >
                <option value="fontawesome">Font Awesome</option>
                <option value="lucide">Lucide</option>
              </select>
              <input
                type="text"
                value={newToolIconName}
                onChange={(e) => setNewToolIconName(e.target.value)}
                placeholder="Icon name"
                className="w-full px-2 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--cshop-orange)] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus size={14} /> Add Link Tool
            </button>
          </form>

          <div className="overflow-x-auto rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
            <table className="w-full text-xs">
              <thead className="border-b border-[var(--cshop-border)] text-[var(--cshop-text-muted)]">
                <tr>
                  <th className="text-left p-3">Icon</th>
                  <th className="text-left p-3">Tool Name</th>
                  <th className="text-left p-3">Published</th>
                  <th className="text-left p-3">In Trial</th>
                  <th className="text-left p-3">Order</th>
                </tr>
              </thead>
              <tbody>
                {tools.map((tool) => (
                  <tr key={tool.key} className="border-b last:border-b-0 border-[var(--cshop-border)]">
                    <td className="p-3">
                      <IconResolver library={tool.iconLibrary} name={tool.iconName} size={16} />
                    </td>
                    <td className="p-3 font-medium">
                      {tool.nameEn} · <span className="text-[var(--cshop-text-muted)]">{tool.nameBn}</span>
                    </td>
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={tool.published}
                        onChange={(e) => void toggleToolField(tool, { published: e.target.checked })}
                      />
                    </td>
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={tool.availableInTrial}
                        onChange={(e) => void toggleToolField(tool, { availableInTrial: e.target.checked })}
                      />
                    </td>
                    <td className="p-3 font-mono-num">{tool.displayOrder}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'mail' && (
        <div className="p-5 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-4 max-w-2xl">
          <div>
            <h3 className="font-bold text-base flex items-center gap-2">
              <Mail size={18} className="text-[var(--cshop-blue)]" /> Send Email from Admin
            </h3>
            <p className="text-xs text-[var(--cshop-text-muted)]">
              Send billing confirmations, notices, or support emails directly to any shop owner without requiring shop-side Gmail OAuth scopes.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium mb-1">Select Shop Owner (Optional)</label>
              <select
                value={mailShopId}
                onChange={(e) => {
                  const sid = e.target.value;
                  setMailShopId(sid);
                  const foundShop = shops.find((s) => s.id === sid);
                  const ownerEmail = foundShop ? shopUsersMap[foundShop.ownerId]?.email : '';
                  if (ownerEmail) setMailTo(ownerEmail);
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
              >
                <option value="">Custom email address...</option>
                {shops.map((s) => {
                  const ownerEmail = shopUsersMap[s.ownerId]?.email;
                  return (
                    <option key={s.id} value={s.id}>
                      {s.name} {ownerEmail ? `(${ownerEmail})` : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Recipient Email *</label>
              <input
                type="email"
                value={mailTo}
                onChange={(e) => setMailTo(e.target.value)}
                placeholder="shop.owner@gmail.com"
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Subject *</label>
              <input
                type="text"
                value={mailSubject}
                onChange={(e) => setMailSubject(e.target.value)}
                placeholder="C.shop Subscription Update"
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Message *</label>
              <textarea
                rows={6}
                value={mailBody}
                onChange={(e) => setMailBody(e.target.value)}
                placeholder="Write email content..."
                className="w-full p-3 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
              />
            </div>

            {mailStatus && (
              <div className="p-3 rounded-xl border border-[var(--cshop-blue)] bg-[var(--cshop-blue-soft)] text-xs">
                {mailStatus}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={mailSending || !mailTo.trim() || !mailSubject.trim() || !mailBody.trim()}
                onClick={async () => {
                  setMailSending(true);
                  setMailStatus(null);
                  setShowMailtoFallback(false);
                  try {
                    const res = await fetch('/api/admin/send-email', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        to: mailTo.trim(),
                        subject: mailSubject.trim(),
                        body: mailBody.trim(),
                        actorEmail: account.email,
                      }),
                    });
                    const data = (await res.json()) as {
                      ok?: boolean;
                      error?: string;
                      fallbackMailto?: boolean;
                    };
                    if (!res.ok) {
                      if (data.fallbackMailto) setShowMailtoFallback(true);
                      setMailStatus(data.error || 'Failed to dispatch email.');
                    } else {
                      await writeActivityLog(
                        account.uid,
                        account.email,
                        'ADMIN_EMAIL_SENT',
                        mailTo.trim(),
                        mailSubject.trim()
                      );
                      setMailStatus(`Email sent to ${mailTo.trim()}.`);
                      setMailSubject('');
                      setMailBody('');
                    }
                  } finally {
                    setMailSending(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-[var(--cshop-orange)] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Send size={14} /> {mailSending ? 'Sending...' : 'Send Email'}
              </button>

              {(showMailtoFallback || (mailTo.trim() && mailSubject.trim())) && (
                <a
                  href={`mailto:${encodeURIComponent(mailTo.trim())}?subject=${encodeURIComponent(
                    mailSubject.trim()
                  )}&body=${encodeURIComponent(mailBody.trim())}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs font-semibold hover:border-[var(--cshop-blue)]"
                >
                  Open Mail Client
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-4">
            <h3 className="font-bold text-base">Global Platform &amp; Staff Permission Controls</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <label>
                Trial Days
                <input
                  type="number"
                  value={editSettings.trialDays}
                  onChange={(e) =>
                    setEditSettings((s) => ({ ...s, trialDays: Math.max(0, Number(e.target.value)) }))
                  }
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] font-mono-num"
                />
              </label>
              <label>
                Trial Feature Cap
                <input
                  type="number"
                  value={editSettings.trialFeatureCap}
                  onChange={(e) =>
                    setEditSettings((s) => ({ ...s, trialFeatureCap: Math.max(1, Number(e.target.value)) }))
                  }
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] font-mono-num"
                />
              </label>
              <label className="flex items-center gap-2 pt-5">
                <input
                  type="checkbox"
                  checked={editSettings.staffCanViewMoney ?? true}
                  onChange={(e) =>
                    setEditSettings((s) => ({ ...s, staffCanViewMoney: e.target.checked }))
                  }
                />
                Staff Can View Money
              </label>
              <label className="flex items-center gap-2 pt-5">
                <input
                  type="checkbox"
                  checked={editSettings.staffCanDelete ?? false}
                  onChange={(e) =>
                    setEditSettings((s) => ({ ...s, staffCanDelete: e.target.checked }))
                  }
                />
                Staff Can Delete Records
              </label>
            </div>
            <button
              type="button"
              onClick={async () => {
                await setDoc(doc(db, 'settings', 'global'), {
                  ...editSettings,
                  id: 'global',
                  updatedAt: serverTimestamp(),
                });
                await onRefreshPlatformData();
                setActionMsg('Global platform settings updated.');
              }}
              className="px-4 py-2 rounded-xl bg-[var(--cshop-blue)] text-white text-xs font-semibold cursor-pointer"
            >
              Save Platform Settings
            </button>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!announceTitle.trim() || !announceReason.trim()) return;
              const nid = makeId('ann');
              await setDoc(doc(db, 'notices', nid), {
                id: nid,
                shopId: 'all',
                type: 'announcement',
                title: announceTitle.trim(),
                reason: announceReason.trim(),
                active: true,
                createdAt: serverTimestamp(),
              });
              setAnnounceTitle('');
              setAnnounceReason('');
              setActionMsg('Broadcast announcement sent to all shops.');
            }}
            className="p-5 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-3"
          >
            <h3 className="font-bold text-sm">Broadcast Global Announcement</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={announceTitle}
                onChange={(e) => setAnnounceTitle(e.target.value)}
                placeholder="Announcement Title"
                className="px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs"
              />
              <input
                type="text"
                required
                value={announceReason}
                onChange={(e) => setAnnounceReason(e.target.value)}
                placeholder="Announcement Message"
                className="px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[var(--cshop-orange)] text-white text-xs font-semibold cursor-pointer"
              >
                Publish Announcement
              </button>
            </div>
          </form>

          {/* Activity Logs */}
          <div className="p-5 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-3">
            <h3 className="font-bold text-sm">Recent Platform Activity Logs</h3>
            <div className="space-y-1.5 text-xs">
              {logs.map((log) => (
                <div key={log.id} className="flex justify-between py-1.5 border-b last:border-b-0 border-[var(--cshop-border)]">
                  <span>
                    <strong className="font-mono-num">{log.action}</strong> · {log.target}
                  </span>
                  <span className="text-[var(--cshop-text-muted)]">{log.detail}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Payment Reject Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="max-w-sm w-full p-5 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-3">
            <h3 className="font-bold">Reject Payment {rejectTarget.transactionId}</h3>
            <input
              type="text"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Reason shown to shop owner (required)"
              className="w-full px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-3 py-1.5 rounded-lg border border-[var(--cshop-border)] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!rejectReason.trim()}
                onClick={() => void handleRejectPayment()}
                className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shop Moderation Modal */}
      {modShop && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="max-w-sm w-full p-5 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-3">
            <h3 className="font-bold capitalize">
              {modShop.action} Shop: {modShop.shop.name}
            </h3>
            <input
              type="text"
              value={modReason}
              onChange={(e) => setModReason(e.target.value)}
              placeholder="Notice / reason for shop owner"
              className="w-full px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
            />
            {modShop.action === 'delete' && (
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder='Type "DELETE" to permanently purge shop'
                className="w-full px-3 py-2 rounded-xl border border-red-500/40 bg-[var(--cshop-canvas)] text-sm font-mono-num"
              />
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModShop(null)}
                className="px-3 py-1.5 rounded-lg border border-[var(--cshop-border)] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleModerateShop()}
                className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
