import { useRef, useState } from 'react';
import { FileText, Image as ImageIcon, Loader2, Trash2, UploadCloud } from 'lucide-react';
import { uploadPortfolioAsset } from '../../lib/firebase';

interface FileDropzoneProps {
  label: string;
  folder: 'certificates' | 'thumbnails' | 'resumes' | 'avatars' | 'status';
  accept: string;
  hint: string;
  value: string;
  onChange: (url: string) => void;
  onToast: (kind: 'success' | 'error' | 'info', title: string, detail?: string) => void;
  previewKind?: 'image' | 'file';
}

export function FileDropzone({
  label,
  folder,
  accept,
  hint,
  value,
  onChange,
  onToast,
  previewKind = 'image',
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);

  const handleFiles = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      onToast('error', 'File too large', 'Please upload a file smaller than 15 MB.');
      return;
    }

    setUploading(true);
    try {
      const result = await uploadPortfolioAsset(file, folder);
      onChange(result.url);
      if (result.usedInlineFallback && result.notice) {
        onToast('info', `${label} attached`, result.notice);
      } else {
        onToast('success', `${label} uploaded`, file.name);
      }
    } catch (err) {
      onToast(
        'error',
        'Upload failed',
        err instanceof Error ? err.message : 'Unable to upload asset.',
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-slate-700">{label}</label>
        {value && (
          <button
            type="button"
            disabled={uploading}
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
            className="inline-flex items-center gap-1 text-xs text-rose-600 hover:text-rose-700 disabled:opacity-50 font-medium cursor-pointer"
          >
            <Trash2 className="w-3 h-3" aria-hidden="true" />
            Clear
          </button>
        )}
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!uploading) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!uploading) void handleFiles(e.dataTransfer.files);
        }}
        onClick={() => {
          if (!uploading) inputRef.current?.click();
        }}
        className={`relative rounded-xl border border-dashed p-4 transition-colors cursor-pointer flex items-center gap-4 ${
          dragging
            ? 'border-teal-500 bg-teal-50/70'
            : 'border-stone-300 bg-stone-50/70 hover:border-teal-500/70 hover:bg-stone-50'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => {
            void handleFiles(e.target.files);
            e.target.value = '';
          }}
        />

        {previewKind === 'image' && value ? (
          <img
            src={value}
            alt={label}
            className="w-16 h-12 rounded-lg object-cover border border-stone-200 bg-white shrink-0"
          />
        ) : (
          <div className="w-12 h-12 rounded-xl bg-white border border-stone-200 flex items-center justify-center shrink-0 text-teal-700">
            {uploading ? (
              <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
            ) : previewKind === 'image' ? (
              <ImageIcon className="w-5 h-5" aria-hidden="true" />
            ) : (
              <FileText className="w-5 h-5" aria-hidden="true" />
            )}
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
            <UploadCloud className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
            <span>{uploading ? 'Uploading to portfolio-assets...' : 'Drop file here or click to upload'}</span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">{hint}</p>
        </div>
      </div>

      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Or paste hosted HTTPS URL..."
        className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-mono text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
      />
    </div>
  );
}
