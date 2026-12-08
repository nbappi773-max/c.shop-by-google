import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Briefcase,
  Download,
  FilePlus2,
  FolderOpen,
  Phone,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserPlus,
  AlertCircle,
} from 'lucide-react';
import { Customer, Job, Language, WorkOutput } from '../types/cshop';
import { t } from '../lib/i18n';

interface CustomerWorkspaceViewProps {
  language: Language;
  currency: string;
  customers: Customer[];
  jobs: Job[];
  workOutputs: WorkOutput[];
  isLocked: boolean;
  canDelete: boolean;
  onSaveCustomer: (c: Partial<Customer> & { id?: string; name: string; mobile: string }) => Promise<Customer>;
  onDeleteCustomer: (customerId: string) => Promise<void>;
  onStartJobForCustomer: (customer: Customer, reuseOutput?: WorkOutput) => void;
  onAttachOutputToCustomer: (outputId: string, customerId: string) => Promise<void>;
  onUploadFileToCustomer: (customer: Customer, file: File) => Promise<void>;
  onOpenToolWithOutput: (toolRoute: string, output: WorkOutput, customer: Customer) => void;
}

export const CustomerWorkspaceView: React.FC<CustomerWorkspaceViewProps> = ({
  language,
  currency,
  customers,
  jobs,
  workOutputs,
  isLocked,
  canDelete,
  onSaveCustomer,
  onDeleteCustomer,
  onStartJobForCustomer,
  onAttachOutputToCustomer,
  onUploadFileToCustomer,
  onOpenToolWithOutput,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [dupWarning, setDupWarning] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Smart semantic search state (gemini-embedding-2)
  const [smartMode, setSmartMode] = useState(false);
  const [smartLoading, setSmartLoading] = useState(false);
  const [smartResults, setSmartResults] = useState<Array<{ id: string; score: number }> | null>(null);
  const [smartError, setSmartError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );

  const unfiledOutputs = useMemo(
    () => workOutputs.filter((w) => !w.customerId),
    [workOutputs]
  );

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (smartMode && smartResults) {
      const scoreMap = new Map(smartResults.map((r) => [r.id, r.score]));
      return [...customers]
        .filter((c) => scoreMap.has(c.id))
        .sort((a, b) => (scoreMap.get(b.id) ?? 0) - (scoreMap.get(a.id) ?? 0));
    }
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.mobile.toLowerCase().includes(q) ||
        (c.address || '').toLowerCase().includes(q) ||
        (c.lastJobTitle || '').toLowerCase().includes(q)
    );
  }, [customers, searchQuery, smartMode, smartResults]);

  const handleRunSmartSearch = async (mediaFile?: File) => {
    if (!searchQuery.trim() && !mediaFile) return;
    setSmartLoading(true);
    setSmartError(null);
    try {
      let queryMediaBase64: string | undefined;
      let queryMediaMimeType: string | undefined;
      if (mediaFile) {
        const buf = await mediaFile.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let bin = '';
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        queryMediaBase64 = btoa(bin);
        queryMediaMimeType = mediaFile.type || 'image/png';
      }

      const items = customers.map((c) => {
        const custOutputs = workOutputs.filter((w) => w.customerId === c.id);
        return {
          id: c.id,
          type: 'customer',
          title: c.name,
          subtitle: c.mobile,
          text: `${c.address || ''} ${c.note || ''} ${c.lastJobTitle || ''} ${custOutputs
            .map((o) => `${o.title} ${o.category}`)
            .join(' ')}`,
        };
      });

      const res = await fetch('/api/gemini/smart-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          queryText: searchQuery.trim() || undefined,
          queryMediaBase64,
          queryMediaMimeType,
          items,
        }),
      });
      const data = (await res.json()) as {
        matches?: Array<{ id: string; score: number }>;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Smart search failed.');
      setSmartResults(data.matches || []);
      setSmartMode(true);
    } catch (err) {
      setSmartError(err instanceof Error ? err.message : 'Smart search failed.');
    } finally {
      setSmartLoading(false);
    }
  };

  const openNewForm = () => {
    setEditingCustomer(null);
    setName('');
    setMobile('');
    setAddress('');
    setNote('');
    setDupWarning(null);
    setShowForm(true);
  };

  const openEditForm = (c: Customer) => {
    setEditingCustomer(c);
    setName(c.name);
    setMobile(c.mobile);
    setAddress(c.address || '');
    setNote(c.note || '');
    setDupWarning(null);
    setShowForm(true);
  };

  const handleSubmitCustomer = async (e: React.FormEvent, ignoreDup = false) => {
    e.preventDefault();
    if (!name.trim() || !mobile.trim()) return;
    const duplicate = customers.find(
      (c) => c.mobile.trim() === mobile.trim() && c.id !== editingCustomer?.id
    );
    if (duplicate && !ignoreDup) {
      setDupWarning(
        `A customer named "${duplicate.name}" already uses mobile ${duplicate.mobile}. Save anyway?`
      );
      return;
    }

    setSaving(true);
    try {
      const saved = await onSaveCustomer({
        id: editingCustomer?.id,
        name: name.trim(),
        mobile: mobile.trim(),
        address: address.trim(),
        note: note.trim(),
        totalDue: editingCustomer?.totalDue ?? 0,
      });
      setShowForm(false);
      setSelectedCustomerId(saved.id);
    } finally {
      setSaving(false);
    }
  };

  if (selectedCustomer) {
    const custJobs = jobs.filter((j) => j.customerId === selectedCustomer.id);
    const custOutputs = workOutputs.filter((w) => w.customerId === selectedCustomer.id);
    const grouped = {
      photo: custOutputs.filter((w) => w.category === 'photo'),
      signature: custOutputs.filter((w) => w.category === 'signature'),
      cv: custOutputs.filter((w) => w.category === 'cv'),
      document: custOutputs.filter((w) => w.category === 'document' || w.category === 'converted'),
      pdf: custOutputs.filter((w) => w.category === 'pdf' || w.category === 'upload'),
    };

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedCustomerId(null)}
            className="inline-flex items-center gap-2 px-3 py-2 min-h-[44px] rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] text-sm font-medium hover:border-[var(--cshop-blue)] cursor-pointer"
          >
            <ArrowLeft size={16} />
            <span>{language === 'bn' ? 'সব কাস্টমার' : 'All Customers'}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isLocked}
              onClick={() => onStartJobForCustomer(selectedCustomer)}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-xl bg-[var(--cshop-orange)] hover:bg-[var(--cshop-orange-hover)] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              <Briefcase size={16} />
              <span>{t(language, 'newJob')}</span>
            </button>
            <button
              type="button"
              onClick={() => openEditForm(selectedCustomer)}
              className="px-3.5 py-2 min-h-[44px] rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] text-sm font-medium hover:border-[var(--cshop-blue)] cursor-pointer"
            >
              Edit
            </button>
            {canDelete && (
              <button
                type="button"
                onClick={() => setConfirmDeleteId(selectedCustomer.id)}
                aria-label="Delete customer"
                className="p-2.5 min-h-[44px] min-w-[44px] rounded-xl border border-red-500/30 text-red-500 hover:bg-red-500/10 cursor-pointer"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        </div>

        {/* Customer Header Card */}
        <div className="p-5 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-2 space-y-1">
            <h2 className="text-xl font-bold">{selectedCustomer.name}</h2>
            <p className="text-sm text-[var(--cshop-text-muted)] flex items-center gap-2 font-mono-num">
              <Phone size={14} /> {selectedCustomer.mobile}
            </p>
            {selectedCustomer.address && (
              <p className="text-sm text-[var(--cshop-text-muted)]">{selectedCustomer.address}</p>
            )}
            {selectedCustomer.note && (
              <p className="text-xs text-[var(--cshop-text-muted)] pt-1">Note: {selectedCustomer.note}</p>
            )}
          </div>
          <div>
            <p className="text-xs text-[var(--cshop-text-muted)]">Saved Outputs</p>
            <p className="text-2xl font-bold font-mono-num">{custOutputs.length}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--cshop-text-muted)]">Outstanding Due</p>
            <p
              className={`text-2xl font-bold font-mono-num ${
                selectedCustomer.totalDue > 0 ? 'text-[var(--cshop-orange)]' : 'text-[var(--cshop-blue)]'
              }`}
            >
              {currency}
              {selectedCustomer.totalDue.toFixed(0)}
            </p>
          </div>
        </div>

        {/* Upload file directly to customer workspace */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
          <div>
            <p className="text-sm font-semibold">
              {language === 'bn' ? 'কাস্টমারের ফাইল আপলোড করুন' : 'Upload Customer Source Photo or PDF'}
            </p>
            <p className="text-xs text-[var(--cshop-text-muted)]">
              Saved privately to {selectedCustomer.name}&apos;s workspace for future reuse.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-xl bg-[var(--cshop-blue)] text-white text-sm font-medium cursor-pointer hover:opacity-90">
            <FilePlus2 size={16} />
            <span>Upload File</span>
            <input
              type="file"
              accept="image/*,application/pdf"
              disabled={isLocked}
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void onUploadFileToCustomer(selectedCustomer, file);
                e.target.value = '';
              }}
            />
          </label>
        </div>

        {/* Grouped Saved Work Outputs */}
        <div className="space-y-4">
          <h3 className="text-base font-bold">
            {language === 'bn' ? 'সেভ করা কাজ ও ফাইলসমূহ' : 'Saved Studio Work & Files'}
          </h3>
          {custOutputs.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-[var(--cshop-border)] text-center text-sm text-[var(--cshop-text-muted)]">
              No saved outputs yet. Run any studio tool and choose &ldquo;Save to Customer Workspace&rdquo;.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Object.entries(grouped).map(([cat, list]) =>
                list.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-[var(--cshop-text-muted)]">
                        <span className="font-semibold text-[var(--cshop-blue)]">{cat.toUpperCase()}</span>
                        <span className="font-mono-num">{(item.sizeBytes / 1024).toFixed(1)} KB</span>
                      </div>
                      <p className="text-sm font-semibold truncate">{item.title}</p>
                      {item.previewDataUrl && (
                        <img
                          src={item.previewDataUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-32 object-contain rounded-lg bg-white border border-[var(--cshop-border)]"
                        />
                      )}
                      {item.textPayload && !item.previewDataUrl && (
                        <p className="text-xs text-[var(--cshop-text-muted)] line-clamp-3 bg-[var(--cshop-canvas)] p-2 rounded-lg">
                          {item.textPayload}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-[var(--cshop-border)]">
                      {item.previewDataUrl && (
                        <a
                          href={item.previewDataUrl}
                          download={item.fileName || `${item.title}.png`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border border-[var(--cshop-border)] text-xs font-medium hover:border-[var(--cshop-blue)]"
                        >
                          <Download size={14} /> Download
                        </a>
                      )}
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => onStartJobForCustomer(selectedCustomer, item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-[var(--cshop-blue-soft)] text-[var(--cshop-blue)] text-xs font-semibold hover:opacity-80 cursor-pointer"
                      >
                        Reuse in Job
                      </button>
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => onOpenToolWithOutput(item.toolKey, item, selectedCustomer)}
                        className="ml-auto text-xs font-medium text-[var(--cshop-text-muted)] hover:text-[var(--cshop-text)] cursor-pointer"
                      >
                        Open Tool
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Job History */}
        <div className="space-y-3">
          <h3 className="text-base font-bold">
            {language === 'bn' ? 'কাজের ইতিহাস' : 'Customer Job History'}
          </h3>
          {custJobs.length === 0 ? (
            <p className="text-sm text-[var(--cshop-text-muted)]">No jobs recorded for this customer yet.</p>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
              <table className="w-full text-sm">
                <thead className="border-b border-[var(--cshop-border)] text-xs text-[var(--cshop-text-muted)]">
                  <tr>
                    <th className="text-left p-3">Job #</th>
                    <th className="text-left p-3">Services</th>
                    <th className="text-right p-3">Total</th>
                    <th className="text-right p-3">Due</th>
                    <th className="text-left p-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {custJobs.map((j) => (
                    <tr key={j.id} className="border-b last:border-b-0 border-[var(--cshop-border)]">
                      <td className="p-3 font-mono-num font-medium">{j.jobNumber}</td>
                      <td className="p-3">{j.items.map((it) => `${it.name} (×${it.qty})`).join(', ')}</td>
                      <td className="p-3 text-right font-mono-num">
                        {currency}
                        {j.total}
                      </td>
                      <td className="p-3 text-right font-mono-num">
                        {currency}
                        {j.due}
                      </td>
                      <td className="p-3 capitalize">{j.status.replace('_', ' ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Delete Confirmation Modal */}
        {confirmDeleteId && (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
            <div className="max-w-sm w-full p-6 rounded-2xl bg-[var(--cshop-surface)] border border-[var(--cshop-border)] space-y-4">
              <h3 className="text-lg font-bold">Delete Customer?</h3>
              <p className="text-sm text-[var(--cshop-text-muted)]">
                Deleting {selectedCustomer.name} removes their profile. Saved outputs remain archived unless purged.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="px-4 py-2 rounded-xl border border-[var(--cshop-border)] text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onDeleteCustomer(confirmDeleteId);
                    setConfirmDeleteId(null);
                    setSelectedCustomerId(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-semibold cursor-pointer"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t(language, 'customers')}</h1>
          <p className="text-sm text-[var(--cshop-text-muted)]">
            Search returning customers by name, mobile, or semantic Smart Match to reuse their saved photos &amp; files.
          </p>
        </div>
        <button
          type="button"
          disabled={isLocked}
          onClick={openNewForm}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[var(--cshop-orange)] hover:bg-[var(--cshop-orange-hover)] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer shrink-0"
        >
          <UserPlus size={16} />
          <span>{t(language, 'addCustomer')}</span>
        </button>
      </div>

      {/* Search & Smart Match Bar */}
      <div className="p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cshop-text-muted)]"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (!e.target.value.trim()) {
                  setSmartMode(false);
                  setSmartResults(null);
                }
              }}
              placeholder={t(language, 'searchCustomer')}
              className="w-full pl-10 pr-4 py-2.5 min-h-[44px] rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm focus:outline-none focus:border-[var(--cshop-blue)]"
            />
          </div>
          <button
            type="button"
            disabled={smartLoading || !searchQuery.trim()}
            onClick={() => void handleRunSmartSearch()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[var(--cshop-blue)] text-white text-sm font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Sparkles size={16} />
            <span>{smartLoading ? 'Matching...' : 'Smart Match'}</span>
          </button>
          <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border border-[var(--cshop-border)] text-sm font-medium hover:border-[var(--cshop-blue)] cursor-pointer whitespace-nowrap">
            <FolderOpen size={16} />
            <span>Match by Image</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleRunSmartSearch(file);
                e.target.value = '';
              }}
            />
          </label>
        </div>
        {smartMode && (
          <div className="flex items-center justify-between text-xs text-[var(--cshop-blue)]">
            <span>Showing semantic similarity matches ranked by Gemini Embedding 2</span>
            <button
              type="button"
              onClick={() => {
                setSmartMode(false);
                setSmartResults(null);
              }}
              className="underline cursor-pointer"
            >
              Clear Smart Match
            </button>
          </div>
        )}
        {smartError && <p className="text-xs text-red-500">{smartError}</p>}
      </div>

      {/* Customer List */}
      {filteredCustomers.length === 0 ? (
        <div className="p-10 rounded-2xl border border-dashed border-[var(--cshop-border)] text-center space-y-3">
          <p className="text-sm text-[var(--cshop-text-muted)]">
            {customers.length === 0
              ? 'No customers yet. Add your first walk-in customer to build their workspace.'
              : 'No matching customers found.'}
          </p>
          <button
            type="button"
            disabled={isLocked}
            onClick={openNewForm}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--cshop-blue)] text-white text-sm font-semibold cursor-pointer"
          >
            <Plus size={16} /> Add First Customer
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCustomers.map((c) => {
            const count = workOutputs.filter((w) => w.customerId === c.id).length;
            const smartScore = smartMode
              ? smartResults?.find((r) => r.id === c.id)?.score
              : undefined;
            return (
              <div
                key={c.id}
                onClick={() => setSelectedCustomerId(c.id)}
                className="p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] hover:border-[var(--cshop-blue)] transition-colors cursor-pointer space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-base">{c.name}</h3>
                    <p className="text-xs text-[var(--cshop-text-muted)] font-mono-num">{c.mobile}</p>
                  </div>
                  {c.totalDue > 0 && (
                    <span className="text-xs font-semibold font-mono-num text-[var(--cshop-orange)]">
                      Due {currency}
                      {c.totalDue}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between text-xs text-[var(--cshop-text-muted)] pt-2 border-t border-[var(--cshop-border)]">
                  <span className="truncate max-w-[180px]">
                    {c.lastJobTitle ? `Last: ${c.lastJobTitle}` : c.address || 'New workspace'}
                  </span>
                  <span className="font-mono-num">
                    {smartScore !== undefined ? `${Math.round(smartScore * 100)}% match · ` : ''}
                    {count} files
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Unfiled Outputs Queue (FR-CUST-04) */}
      {unfiledOutputs.length > 0 && customers.length > 0 && (
        <div className="p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-3">
          <h3 className="text-sm font-bold">
            Unfiled Studio Outputs ({unfiledOutputs.length}) — Attach to a Customer
          </h3>
          <div className="space-y-2">
            {unfiledOutputs.slice(0, 6).map((out) => (
              <div
                key={out.id}
                className="flex flex-wrap items-center justify-between gap-2 text-sm py-2 border-b last:border-b-0 border-[var(--cshop-border)]"
              >
                <span className="font-medium truncate">{out.title}</span>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) void onAttachOutputToCustomer(out.id, e.target.value);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs"
                >
                  <option value="">Attach to customer...</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.mobile})
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add / Edit Customer Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleSubmitCustomer(e, false)}
            className="max-w-md w-full p-6 rounded-2xl bg-[var(--cshop-surface)] border border-[var(--cshop-border)] space-y-4"
          >
            <h3 className="text-lg font-bold">
              {editingCustomer ? 'Edit Customer' : 'Add New Customer'}
            </h3>
            {dupWarning && (
              <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs space-y-2">
                <div className="flex items-center gap-2 font-semibold text-amber-600 dark:text-amber-300">
                  <AlertCircle size={14} /> Duplicate Mobile Number
                </div>
                <p>{dupWarning}</p>
                <button
                  type="button"
                  onClick={(e) => void handleSubmitCustomer(e as unknown as React.FormEvent, true)}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-semibold cursor-pointer"
                >
                  Save Duplicate Anyway
                </button>
              </div>
            )}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">Customer Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Mobile Number *</label>
                <input
                  type="tel"
                  required
                  value={mobile}
                  onChange={(e) => {
                    setMobile(e.target.value);
                    setDupWarning(null);
                  }}
                  placeholder="017XXXXXXXX"
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Address</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Counter Note</label>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-xl border border-[var(--cshop-border)] text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-[var(--cshop-orange)] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Customer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
