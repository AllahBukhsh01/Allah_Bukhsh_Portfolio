import { useEffect, useState } from 'react';
import {
  BadgeCheck,
  Briefcase,
  Building2,
  DatabaseBackup,
  EyeOff,
  Loader2,
  RotateCcw,
  Save,
  Sparkles,
  Sun,
  UserCheck,
} from 'lucide-react';
import type {
  ProfileSettings,
  StatusBadgeMode,
  WorldConfig,
} from '../../data/portfolioData';
import {
  saveProfileSettings,
  saveWorldConfig,
  seedDefaultPortfolioIfEmpty,
} from '../../data/portfolioService';
import { FileDropzone } from './FileDropzone';

type ToastFn = (
  kind: 'success' | 'error' | 'info',
  title: string,
  detail?: string,
) => void;

interface ProfileEditorProps {
  profile: ProfileSettings;
  onSynced: () => Promise<void>;
  onToast: ToastFn;
}

function toProfileFormState(
  profile: ProfileSettings,
): Omit<ProfileSettings, 'education'> {
  return {
    name: profile.name,
    role: profile.role,
    headline: profile.headline,
    summary: profile.summary,
    availabilityStatus: profile.availabilityStatus,
    statusBadgeMode: profile.statusBadgeMode ?? 'company',
    statusBadgeLabel: profile.statusBadgeLabel ?? 'Currently at',
    companyLogoUrl: profile.companyLogoUrl ?? '',
    openToWorkBadgeUrl: profile.openToWorkBadgeUrl ?? '',
    email: profile.email,
    phone: profile.phone,
    location: profile.location,
    githubHandle: profile.githubHandle,
    githubUrl: profile.githubUrl,
    linkedinUrl: profile.linkedinUrl,
    resumePdfPath: profile.resumePdfPath,
    avatarGlbUrl: profile.avatarGlbUrl ?? '',
    githubBio: profile.githubBio,
  };
}

export function ProfileEditor({
  profile,
  onSynced,
  onToast,
}: ProfileEditorProps) {
  const [form, setForm] = useState<Omit<ProfileSettings, 'education'>>(() =>
    toProfileFormState(profile),
  );
  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  // Sync incoming Firestore snapshot ONLY when user does not have unsaved local edits
  useEffect(() => {
    if (isDirty || saving) return;
    setForm(toProfileFormState(profile));
  }, [profile, isDirty, saving]);

  const updateForm = (patch: Partial<Omit<ProfileSettings, 'education'>>) => {
    setIsDirty(true);
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveProfileSettings(form);
      setIsDirty(false);
      onToast(
        'success',
        'Profile & 3D Avatar saved',
        'Live portfolio identity and avatar updated.',
      );
      await onSynced();
    } catch (err) {
      onToast(
        'error',
        'Failed to save profile',
        err instanceof Error ? err.message : 'Unknown error',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-bold text-slate-900">
            Profile & 3D Avatar
          </h2>
          <p className="text-sm text-slate-600">
            Controls your top HUD badge, 3D Spawn Plaza signage, Contact Hub, Resume PDF, and custom `.glb` avatar.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {isDirty && !saving && (
            <span className="text-xs font-mono text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
              Unsaved edits
            </span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{saving ? 'Saving...' : 'Save Profile'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-5 rounded-2xl bg-white border border-stone-200 space-y-4">
          <h3 className="text-sm font-display font-bold text-slate-900 flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-teal-700" aria-hidden="true" />
            Identity & Headline
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => updateForm({ name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Primary Title
              </label>
              <input
                type="text"
                required
                value={form.role}
                onChange={(e) => updateForm({ role: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Headline
            </label>
            <input
              type="text"
              value={form.headline}
              onChange={(e) => updateForm({ headline: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Availability Status Badge
            </label>
            <input
              type="text"
              value={form.availabilityStatus}
              onChange={(e) => updateForm({ availabilityStatus: e.target.value })}
              placeholder="e.g. Open to AI Engineering Roles"
              className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Professional Bio / Summary
            </label>
            <textarea
              rows={5}
              value={form.summary}
              onChange={(e) => updateForm({ summary: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm text-slate-800 leading-relaxed"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Short Tagline
            </label>
            <input
              type="text"
              value={form.githubBio}
              onChange={(e) => updateForm({ githubBio: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm text-slate-900"
            />
          </div>
        </div>

        <div className="space-y-5">
          <div className="p-5 rounded-2xl bg-white border border-stone-200 space-y-4">
            <h3 className="text-sm font-display font-bold text-slate-900">
              Contact & Social Links
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => updateForm({ email: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone
                </label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => updateForm({ phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Location
                </label>
                <input
                  type="text"
                  value={form.location}
                  onChange={(e) => updateForm({ location: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  GitHub Handle
                </label>
                <input
                  type="text"
                  value={form.githubHandle}
                  onChange={(e) => updateForm({ githubHandle: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm font-mono text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                GitHub URL
              </label>
              <input
                type="url"
                value={form.githubUrl}
                onChange={(e) => updateForm({ githubUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-mono text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                LinkedIn URL
              </label>
              <input
                type="url"
                value={form.linkedinUrl}
                onChange={(e) => updateForm({ linkedinUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-mono text-slate-800"
              />
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-stone-200 space-y-5">
            <FileDropzone
              label="Resume PDF"
              folder="resumes"
              accept=".pdf,application/pdf"
              hint="Upload a PDF resume or keep /assets/aistudio/Allah_Bukhsh_84dba20c.pdf"
              value={form.resumePdfPath}
              onChange={(url) => updateForm({ resumePdfPath: url })}
              onToast={onToast}
              previewKind="file"
            />

            <FileDropzone
              label="Custom 3D Avatar (.glb)"
              folder="avatars"
              accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
              hint="Optional Ready Player Me / Meshy .glb URL. Leave empty to use built-in stylized avatar."
              value={form.avatarGlbUrl ?? ''}
              onChange={(url) => updateForm({ avatarGlbUrl: url })}
              onToast={onToast}
              previewKind="file"
            />
          </div>
        </div>
      </div>

      {/* Work Status Badge Section (3D Spawn Plaza Plaque) */}
      <div className="p-5 rounded-2xl bg-white border border-stone-200 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-display font-bold text-slate-900 flex items-center gap-2">
              <BadgeCheck className="w-4 h-4 text-teal-700" aria-hidden="true" />
              Work Status Badge (Above 3D Name Wall)
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              Upload your Current Company Logo and Open to Work Badge, then toggle which one floats above your 3D name on Spawn Plaza.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3" role="radiogroup" aria-label="Active 3D Status Badge">
          {(
            [
              {
                id: 'company' as StatusBadgeMode,
                title: 'Current Company Logo',
                desc: 'Displays company logo & label above your 3D name',
                icon: Building2,
              },
              {
                id: 'open_to_work' as StatusBadgeMode,
                title: 'Open to Work Badge',
                desc: 'Displays hiring / open-to-work badge on Spawn Plaza',
                icon: Briefcase,
              },
              {
                id: 'hidden' as StatusBadgeMode,
                title: 'Hide Status Badge',
                desc: 'Shows only 3D name & role lettering on the wall',
                icon: EyeOff,
              },
            ] as const
          ).map((opt) => {
            const Icon = opt.icon;
            const checked = (form.statusBadgeMode ?? 'company') === opt.id;
            return (
              <label
                key={opt.id}
                className={`flex items-start gap-3 p-3.5 rounded-xl border transition-colors cursor-pointer ${
                  checked
                    ? 'border-teal-600 bg-teal-50/70'
                    : 'border-stone-200 bg-stone-50/60 hover:border-stone-300'
                }`}
              >
                <input
                  type="radio"
                  name="statusBadgeMode"
                  value={opt.id}
                  checked={checked}
                  onChange={() => updateForm({ statusBadgeMode: opt.id })}
                  className="mt-1 accent-teal-600 cursor-pointer shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    <Icon className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                    <span>{opt.title}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                    {opt.desc}
                  </p>
                </div>
              </label>
            );
          })}
        </div>

        <div className="max-w-md">
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Optional Short Status Label
          </label>
          <input
            type="text"
            maxLength={60}
            value={form.statusBadgeLabel ?? ''}
            onChange={(e) => updateForm({ statusBadgeLabel: e.target.value })}
            placeholder='e.g. "Currently at" or "Status"'
            className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm text-slate-900"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
          <FileDropzone
            label="Current Company Logo"
            folder="status"
            accept="image/png,image/jpeg,image/webp"
            hint="Upload PNG/JPG/WebP logo (e.g., Arcana Info) or paste HTTPS URL"
            value={form.companyLogoUrl ?? ''}
            onChange={(url) => updateForm({ companyLogoUrl: url })}
            onToast={onToast}
            previewKind="image"
          />

          <FileDropzone
            label="Open to Work Badge"
            folder="status"
            accept="image/png,image/jpeg,image/webp"
            hint="Upload PNG/JPG/WebP Open to Work graphic or paste HTTPS URL"
            value={form.openToWorkBadgeUrl ?? ''}
            onChange={(url) => updateForm({ openToWorkBadgeUrl: url })}
            onToast={onToast}
            previewKind="image"
          />
        </div>
      </div>
    </form>
  );
}

interface WorldSettingsEditorProps {
  worldConfig: WorldConfig;
  onSynced: () => Promise<void>;
  onToast: ToastFn;
}

const ACCENT_PRESETS = [
  { label: 'Emerald Teal', color: '#0D9488' },
  { label: 'Ocean Cobalt', color: '#2563EB' },
  { label: 'Warm Terracotta', color: '#C95B42' },
  { label: 'Amber Gold', color: '#D97706' },
  { label: 'Royal Violet', color: '#7C3AED' },
];

export function WorldSettingsEditor({
  worldConfig,
  onSynced,
  onToast,
}: WorldSettingsEditorProps) {
  const [form, setForm] = useState<WorldConfig>(worldConfig);
  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reseeding, setReseeding] = useState(false);

  useEffect(() => {
    if (isDirty || saving || reseeding) return;
    setForm(worldConfig);
  }, [worldConfig, isDirty, saving, reseeding]);

  const updateForm = (patch: Partial<WorldConfig>) => {
    setIsDirty(true);
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveWorldConfig(form);
      setIsDirty(false);
      onToast(
        'success',
        '3D World settings updated',
        'Theme, lighting, and Park Mode toggle synced live.',
      );
      await onSynced();
    } catch (err) {
      onToast(
        'error',
        'Failed to save world settings',
        err instanceof Error ? err.message : 'Unknown error',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReseed = async () => {
    setReseeding(true);
    try {
      await seedDefaultPortfolioIfEmpty(true);
      setIsDirty(false);
      await onSynced();
      onToast(
        'success',
        'Portfolio defaults restored',
        'All Phase 1 projects, certificates, skills, experience, and profile records refreshed.',
      );
    } catch (err) {
      onToast(
        'error',
        'Re-seed failed',
        err instanceof Error ? err.message : 'Unknown error',
      );
    } finally {
      setReseeding(false);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-display font-bold text-slate-900">
              3D World & Theme Park Settings
            </h2>
            <p className="text-sm text-slate-600">
              Adjust lighting, primary accent styling, welcome hint text, and Theme Park Mode availability.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            {isDirty && !saving && (
              <span className="text-xs font-mono text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
                Unsaved edits
              </span>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{saving ? 'Saving...' : 'Save World Settings'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="p-5 rounded-2xl bg-white border border-stone-200 space-y-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Primary 3D World Accent Color
              </label>
              <div className="flex flex-wrap items-center gap-2.5">
                {ACCENT_PRESETS.map((p) => (
                  <button
                    key={p.color}
                    type="button"
                    onClick={() => updateForm({ accentColor: p.color })}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer ${
                      form.accentColor.toLowerCase() === p.color.toLowerCase()
                        ? 'border-slate-900 bg-stone-100 text-slate-900'
                        : 'border-stone-200 bg-white text-slate-700 hover:bg-stone-50'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/10"
                      style={{ backgroundColor: p.color }}
                    />
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-2.5">
                <input
                  type="color"
                  value={form.accentColor}
                  onChange={(e) => updateForm({ accentColor: e.target.value })}
                  className="w-10 h-9 rounded-lg border border-stone-200 cursor-pointer"
                />
                <input
                  type="text"
                  pattern="^#[0-9A-Fa-f]{6}$"
                  value={form.accentColor}
                  onChange={(e) => updateForm({ accentColor: e.target.value })}
                  className="w-32 px-3 py-1.5 rounded-xl border border-stone-200 text-xs font-mono text-slate-800"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Sun className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                  Golden-Hour Sunlight Intensity
                </label>
                <span className="text-xs font-mono font-semibold text-teal-700 tabular-nums">
                  {form.sunlightIntensity.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0.6}
                max={3.0}
                step={0.05}
                value={form.sunlightIntensity}
                onChange={(e) =>
                  updateForm({
                    sunlightIntensity: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-teal-600 cursor-pointer"
              />
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-stone-200 space-y-5">
            <div className="flex items-center justify-between gap-4 p-4 rounded-xl bg-stone-50 border border-stone-200">
              <div>
                <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                  <Sparkles className="w-4 h-4 text-amber-500" aria-hidden="true" />
                  Enable Theme Park Mode
                </div>
                <p className="mt-0.5 text-xs text-slate-600">
                  Shows the Theme Park button & interactive Arena rides for visitors.
                </p>
              </div>
              <input
                type="checkbox"
                checked={form.enableThemePark}
                onChange={(e) =>
                  updateForm({ enableThemePark: e.target.checked })
                }
                className="w-5 h-5 accent-teal-600 cursor-pointer shrink-0"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Welcome / Controls Banner Message
              </label>
              <input
                type="text"
                maxLength={300}
                value={form.welcomeMessage}
                onChange={(e) => updateForm({ welcomeMessage: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm text-slate-900"
              />
            </div>
          </div>
        </div>
      </form>

      <div className="p-5 rounded-2xl bg-white border border-stone-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-center text-slate-700 shrink-0">
            <DatabaseBackup className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-display font-bold text-slate-900">
              Restore Default Portfolio Seed Data
            </h3>
            <p className="text-xs text-slate-600">
              Re-populates default resume & GitHub records if you want to reset back to the Phase 1 baseline.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={reseeding}
          onClick={() => void handleReseed()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 disabled:opacity-60 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
        >
          {reseeding ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{reseeding ? 'Restoring...' : 'Re-seed Defaults'}</span>
        </button>
      </div>
    </div>
  );
}
