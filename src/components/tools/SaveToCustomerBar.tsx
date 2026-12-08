import React, { useState } from 'react';
import { Check, FolderPlus } from 'lucide-react';
import { Customer, WorkCategory, WorkOutput } from '../../types/cshop';

export interface ToolSavePayload {
  toolKey: string;
  category: WorkCategory;
  title: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes: number;
  previewDataUrl?: string;
  textPayload?: string;
  metadata?: Record<string, unknown>;
}

interface SaveToCustomerBarProps {
  customers: Customer[];
  selectedCustomerId: string;
  onChangeCustomerId: (id: string) => void;
  disabled?: boolean;
  label?: string;
  onSave: (customerId: string | undefined) => Promise<void>;
}

export const SaveToCustomerBar: React.FC<SaveToCustomerBarProps> = ({
  customers,
  selectedCustomerId,
  onChangeCustomerId,
  disabled,
  label = 'Save to Customer Workspace',
  onSave,
}) => {
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    setSavedNotice(false);
    try {
      await onSave(selectedCustomerId || undefined);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2600);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-3.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] flex flex-wrap items-center gap-2.5">
      <select
        value={selectedCustomerId}
        onChange={(e) => onChangeCustomerId(e.target.value)}
        className="flex-1 min-w-[200px] px-3 py-2 min-h-[42px] rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] text-sm"
      >
        <option value="">Save Unfiled (Attach to customer later)</option>
        {customers.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name} ({c.mobile})
          </option>
        ))}
      </select>

      <button
        type="button"
        disabled={disabled || saving}
        onClick={() => void handleSave()}
        className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-xl bg-[var(--cshop-blue)] text-white text-sm font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer whitespace-nowrap"
      >
        {savedNotice ? <Check size={16} /> : <FolderPlus size={16} />}
        <span>{saving ? 'Saving...' : savedNotice ? 'Saved to Workspace' : label}</span>
      </button>
    </div>
  );
};

export function createThumbnailDataUrl(
  canvas: HTMLCanvasElement,
  maxDim = 640,
  mime: 'image/jpeg' | 'image/png' = 'image/jpeg'
): string {
  const scale = Math.min(1, maxDim / Math.max(canvas.width, canvas.height));
  const thumb = document.createElement('canvas');
  thumb.width = Math.max(1, Math.round(canvas.width * scale));
  thumb.height = Math.max(1, Math.round(canvas.height * scale));
  const ctx = thumb.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, thumb.width, thumb.height);
    ctx.drawImage(canvas, 0, 0, thumb.width, thumb.height);
  }
  return thumb.toDataURL(mime, 0.8);
}

export type SaveOutputFn = (
  payload: ToolSavePayload & { customerId?: string },
  countTrialUse?: boolean
) => Promise<WorkOutput>;
