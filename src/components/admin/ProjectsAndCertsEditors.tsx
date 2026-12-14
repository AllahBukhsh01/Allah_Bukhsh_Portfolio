import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  ExternalLink,
  FolderKanban,
  Loader2,
  Pencil,
  Plus,
  Save,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import type {
  CertificationItem,
  ProjectItem,
} from '../../data/portfolioData';
import {
  deleteCertification,
  deleteProject,
  makeSafeDocId,
  persistCollectionOrder,
  upsertCertification,
  upsertProject,
} from '../../data/portfolioService';
import { AdminModal } from './AdminModal';
import { FileDropzone } from './FileDropzone';
import { SmartDemoPreview } from './SmartDemoPreview';

type ToastFn = (
  kind: 'success' | 'error' | 'info',
  title: string,
  detail?: string,
) => void;

interface ProjectsEditorProps {
  projects: ProjectItem[];
  onSynced: () => Promise<void>;
  onToast: ToastFn;
}

export function ProjectsEditor({
  projects,
  onSynced,
  onToast,
}: ProjectsEditorProps) {
  const [items, setItems] = useState<ProjectItem[]>(projects);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<ProjectItem | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [highlightsText, setHighlightsText] = useState('');
  const [techText, setTechText] = useState('');
  const [saving, setSaving] = useState(false);
  const [rowBusy, setRowBusy] = useState<{
    id: string;
    action: 'toggle' | 'up' | 'down' | 'delete';
  } | null>(null);

  useEffect(() => {
    if (saving || rowBusy || isDirty) return;
    setItems(projects);
  }, [projects, saving, rowBusy, isDirty]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.techStack.some((t) => t.toLowerCase().includes(q)),
    );
  }, [items, search]);

  const openEditor = (proj: ProjectItem) => {
    setIsDirty(false);
    setEditing({
      ...proj,
      demoDisplayMode: proj.demoDisplayMode ?? (proj.liveDemoUrl ? 'iframe' : 'card'),
      thumbnailUrl: proj.thumbnailUrl ?? '',
      liveDemoUrl: proj.liveDemoUrl ?? '',
      featured: Boolean(proj.featured),
    });
    setHighlightsText(proj.highlights.join('\n'));
    setTechText(proj.techStack.join(', '));
  };

  const closeEditor = () => {
    if (saving) return;
    setIsDirty(false);
    setEditing(null);
  };

  const updateDraft = (patch: Partial<ProjectItem>) => {
    setIsDirty(true);
    setEditing((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const startNew = () => {
    openEditor({
      id: '',
      title: '',
      subtitle: '',
      category: 'Agentic AI & RAG',
      description: '',
      highlights: [''],
      techStack: ['Python', 'LangGraph'],
      githubUrl: 'https://github.com/AllahBukhsh01',
      liveDemoUrl: '',
      thumbnailUrl: '',
      demoDisplayMode: 'card',
      featured: false,
      source: 'Portfolio Project',
      accentColor: '#0D9488',
      updatedLabel: '2026',
      order: items.length,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || saving) return;

    const resolvedId = editing.id || makeSafeDocId('proj', editing.title);
    const savedProject: ProjectItem = {
      ...editing,
      id: resolvedId,
      highlights: highlightsText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
      techStack: techText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    };

    const prevItems = items;
    const exists = prevItems.some((p) => p.id === resolvedId);
    const optimistic = exists
      ? prevItems.map((p) => (p.id === resolvedId ? savedProject : p))
      : [...prevItems, savedProject];

    setItems(optimistic);
    setSaving(true);
    try {
      await upsertProject(savedProject);
      setIsDirty(false);
      setEditing(null);
      onToast('success', 'Project saved', savedProject.title);
      await onSynced();
    } catch (err) {
      setItems(prevItems);
      onToast(
        'error',
        'Failed to save project',
        err instanceof Error ? err.message : 'Unknown error',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleFeatured = async (proj: ProjectItem) => {
    if (rowBusy || saving) return;
    const nextFeatured = !proj.featured;
    const prevItems = items;
    setItems(
      prevItems.map((p) =>
        p.id === proj.id ? { ...p, featured: nextFeatured } : p,
      ),
    );
    setRowBusy({ id: proj.id, action: 'toggle' });
    try {
      await upsertProject({ ...proj, featured: nextFeatured });
      onToast(
        'success',
        nextFeatured ? 'Featured in 3D Arcade' : 'Removed from 3D Arcade kiosks',
        proj.title,
      );
      await onSynced();
    } catch (err) {
      setItems(prevItems);
      onToast(
        'error',
        'Update failed',
        err instanceof Error ? err.message : 'Unknown error',
      );
    } finally {
      setRowBusy(null);
    }
  };

  const handleDelete = async (proj: ProjectItem) => {
    if (rowBusy || saving) return;
    const prevItems = items;
    setItems(prevItems.filter((p) => p.id !== proj.id));
    setRowBusy({ id: proj.id, action: 'delete' });
    try {
      await deleteProject(proj.id);
      if (editing?.id === proj.id) {
        setIsDirty(false);
        setEditing(null);
      }
      onToast('success', 'Project deleted', proj.title);
      await onSynced();
    } catch (err) {
      setItems(prevItems);
      onToast(
        'error',
        'Delete failed',
        err instanceof Error ? err.message : 'Unknown error',
      );
    } finally {
      setRowBusy(null);
    }
  };

  const moveProject = async (idx: number, dir: -1 | 1) => {
    if (rowBusy || saving) return;
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    const prevItems = items;
    const copy = [...items];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    const reindexed = copy.map((p, i) => ({ ...p, order: i }));

    setItems(reindexed);
    setRowBusy({ id: moved.id, action: dir === -1 ? 'up' : 'down' });
    try {
      await persistCollectionOrder('projects', reindexed, (p) => ({
        title: p.title,
        subtitle: p.subtitle,
        category: p.category,
        description: p.description,
        highlights: p.highlights,
        techStack: p.techStack,
        githubUrl: p.githubUrl,
        liveDemoUrl: p.liveDemoUrl ?? '',
        thumbnailUrl: p.thumbnailUrl ?? '',
        demoDisplayMode: p.demoDisplayMode ?? 'card',
        featured: Boolean(p.featured),
        source: p.source,
        accentColor: p.accentColor,
        updatedLabel: p.updatedLabel,
      }));
      onToast('success', 'Project order updated');
      await onSynced();
    } catch (err) {
      setItems(prevItems);
      onToast(
        'error',
        'Reorder failed',
        err instanceof Error ? err.message : 'Unknown error',
      );
    } finally {
      setRowBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-bold text-slate-900">
            Projects & Live Demos
          </h2>
          <p className="text-sm text-slate-600">
            Up to 6 featured projects render on the 3D Projects Arcade kiosks. All projects appear in the modal selector.
          </p>
        </div>

        <button
          type="button"
          onClick={startNew}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add Project
        </button>
      </div>

      <AdminModal
        open={Boolean(editing)}
        title={
          editing?.id
            ? `Edit: ${editing.title || 'Project'}`
            : 'New Portfolio Project'
        }
        subtitle="Changes sync directly to the 3D Projects Arcade kiosks and project lightbox."
        busy={saving}
        maxWidthClass="max-w-3xl"
        onClose={closeEditor}
      >
        {editing && (
          <form onSubmit={(e) => void handleSave(e)} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Project Title
                </label>
                <input
                  type="text"
                  required
                  value={editing.title}
                  onChange={(e) => updateDraft({ title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Subtitle
                </label>
                <input
                  type="text"
                  value={editing.subtitle}
                  onChange={(e) => updateDraft({ subtitle: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category
                </label>
                <input
                  type="text"
                  required
                  value={editing.category}
                  onChange={(e) => updateDraft({ category: e.target.value })}
                  placeholder="Agentic AI & RAG"
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Badge Label
                  </label>
                  <input
                    type="text"
                    value={editing.updatedLabel}
                    onChange={(e) =>
                      updateDraft({ updatedLabel: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Accent Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={editing.accentColor}
                      onChange={(e) =>
                        updateDraft({ accentColor: e.target.value })
                      }
                      className="w-9 h-9 rounded-lg border border-stone-200 cursor-pointer shrink-0"
                    />
                    <input
                      type="text"
                      pattern="^#[0-9A-Fa-f]{6}$"
                      value={editing.accentColor}
                      onChange={(e) =>
                        updateDraft({ accentColor: e.target.value })
                      }
                      className="w-full px-2.5 py-2 rounded-xl border border-stone-200 text-xs font-mono"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  GitHub Repository URL
                </label>
                <input
                  type="url"
                  value={editing.githubUrl}
                  onChange={(e) => updateDraft({ githubUrl: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tech Stack (comma-separated)
                </label>
                <input
                  type="text"
                  value={techText}
                  onChange={(e) => {
                    setIsDirty(true);
                    setTechText(e.target.value);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Description
              </label>
              <textarea
                rows={3}
                value={editing.description}
                onChange={(e) => updateDraft({ description: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm leading-relaxed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Module Highlights (one bullet per line)
              </label>
              <textarea
                rows={3}
                value={highlightsText}
                onChange={(e) => {
                  setIsDirty(true);
                  setHighlightsText(e.target.value);
                }}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm leading-relaxed"
              />
            </div>

            <FileDropzone
              label="Project Thumbnail Image"
              folder="thumbnails"
              accept="image/png,image/jpeg,image/webp"
              hint="Displayed on 3D Projects Arcade kiosks and preview cards (PNG, JPG, WebP)."
              value={editing.thumbnailUrl ?? ''}
              onChange={(url) => updateDraft({ thumbnailUrl: url })}
              onToast={onToast}
            />

            <SmartDemoPreview
              liveDemoUrl={editing.liveDemoUrl ?? ''}
              demoDisplayMode={editing.demoDisplayMode ?? 'card'}
              title={editing.title}
              subtitle={editing.subtitle}
              thumbnailUrl={editing.thumbnailUrl ?? ''}
              accentColor={editing.accentColor}
              onChangeUrl={(url) => updateDraft({ liveDemoUrl: url })}
              onChangeMode={(mode) => updateDraft({ demoDisplayMode: mode })}
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-200">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editing.featured)}
                  onChange={(e) => updateDraft({ featured: e.target.checked })}
                  className="w-4 h-4 accent-teal-600"
                />
                Featured on 3D Projects Arcade Kiosks
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={closeEditor}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-slate-700 hover:bg-stone-50 disabled:opacity-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  {saving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{saving ? 'Saving...' : 'Save Project'}</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </AdminModal>

      {/* Search bar */}
      <div className="relative max-w-sm">
        <Search
          className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
          aria-hidden="true"
        />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter projects by name or stack..."
          className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 bg-white text-sm text-slate-800"
        />
      </div>

      {/* Project List */}
      <div className="space-y-2.5">
        {filtered.map((proj) => {
          const fullIdx = items.findIndex((p) => p.id === proj.id);
          const isRowBusy = rowBusy?.id === proj.id;
          return (
            <div
              key={proj.id}
              className="p-4 rounded-2xl bg-white border border-stone-200 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                {proj.thumbnailUrl ? (
                  <img
                    src={proj.thumbnailUrl}
                    alt={proj.title}
                    className="w-14 h-11 rounded-xl object-cover border border-stone-200 shrink-0"
                  />
                ) : (
                  <div
                    className="w-14 h-11 rounded-xl flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: proj.accentColor }}
                  >
                    <FolderKanban className="w-4 h-4" aria-hidden="true" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-display font-bold text-slate-900 truncate">
                      {proj.title}
                    </h4>
                    {proj.featured && (
                      <span className="text-[11px] font-mono font-semibold text-amber-700">
                        · 3D Kiosk Featured
                      </span>
                    )}
                    {proj.liveDemoUrl && (
                      <a
                        href={proj.liveDemoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-mono text-teal-700 hover:underline"
                      >
                        Live Demo
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 truncate">
                    {proj.category} · {proj.techStack.slice(0, 4).join(', ')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={Boolean(rowBusy)}
                  onClick={() => void handleToggleFeatured(proj)}
                  title="Toggle 3D Arcade Featured"
                  className={`p-1.5 rounded-lg border disabled:opacity-50 cursor-pointer ${
                    proj.featured
                      ? 'border-amber-300 bg-amber-50 text-amber-600'
                      : 'border-stone-200 text-slate-400 hover:text-slate-700'
                  }`}
                >
                  {isRowBusy && rowBusy?.action === 'toggle' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Star
                      className={`w-3.5 h-3.5 ${proj.featured ? 'fill-amber-400' : ''}`}
                    />
                  )}
                </button>
                {!search && (
                  <>
                    <button
                      type="button"
                      disabled={fullIdx <= 0 || Boolean(rowBusy)}
                      onClick={() => void moveProject(fullIdx, -1)}
                      aria-label="Move up"
                      className="p-1.5 rounded-lg border border-stone-200 text-slate-600 hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
                    >
                      {isRowBusy && rowBusy?.action === 'up' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ArrowUp className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={fullIdx === items.length - 1 || Boolean(rowBusy)}
                      onClick={() => void moveProject(fullIdx, 1)}
                      aria-label="Move down"
                      className="p-1.5 rounded-lg border border-stone-200 text-slate-600 hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
                    >
                      {isRowBusy && rowBusy?.action === 'down' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ArrowDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => openEditor(proj)}
                  aria-label="Edit project"
                  className="p-1.5 rounded-lg border border-stone-200 text-slate-600 hover:bg-stone-100 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={Boolean(rowBusy)}
                  onClick={() => void handleDelete(proj)}
                  aria-label="Delete project"
                  className="p-1.5 rounded-lg border border-stone-200 text-rose-600 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                >
                  {isRowBusy && rowBusy?.action === 'delete' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface CertificationsEditorProps {
  certifications: CertificationItem[];
  onSynced: () => Promise<void>;
  onToast: ToastFn;
}

export function CertificationsEditor({
  certifications,
  onSynced,
  onToast,
}: CertificationsEditorProps) {
  const [items, setItems] = useState<CertificationItem[]>(certifications);
  const [editing, setEditing] = useState<CertificationItem | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rowBusy, setRowBusy] = useState<{
    id: string;
    action: 'up' | 'down' | 'delete';
  } | null>(null);

  useEffect(() => {
    if (saving || rowBusy || isDirty) return;
    setItems(certifications);
  }, [certifications, saving, rowBusy, isDirty]);

  const openEditor = (cert: CertificationItem) => {
    setIsDirty(false);
    setEditing({
      ...cert,
      credentialUrl: cert.credentialUrl ?? '',
      imageUrl: cert.imageUrl ?? '',
    });
  };

  const closeEditor = () => {
    if (saving) return;
    setIsDirty(false);
    setEditing(null);
  };

  const updateDraft = (patch: Partial<CertificationItem>) => {
    setIsDirty(true);
    setEditing((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const startNew = () => {
    openEditor({
      id: '',
      title: '',
      issuer: 'IBM SkillsBuild',
      date: '2026',
      credentialScope: '',
      credentialUrl: '',
      accentColor: '#0D9488',
      serialCode: `CRED-${Date.now().toString().slice(-4)}`,
      imageUrl: '',
      order: items.length,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || saving) return;

    const resolvedId = editing.id || makeSafeDocId('cert', editing.title);
    const savedCert: CertificationItem = { ...editing, id: resolvedId };
    const prevItems = items;
    const exists = prevItems.some((c) => c.id === resolvedId);
    const optimistic = exists
      ? prevItems.map((c) => (c.id === resolvedId ? savedCert : c))
      : [...prevItems, savedCert];

    setItems(optimistic);
    setSaving(true);
    try {
      await upsertCertification(savedCert);
      setIsDirty(false);
      setEditing(null);
      onToast(
        'success',
        'Certification saved',
        'Updated inside 3D Hall of Fame Pavilion.',
      );
      await onSynced();
    } catch (err) {
      setItems(prevItems);
      onToast(
        'error',
        'Failed to save certification',
        err instanceof Error ? err.message : 'Unknown error',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cert: CertificationItem) => {
    if (rowBusy || saving) return;
    const prevItems = items;
    setItems(prevItems.filter((c) => c.id !== cert.id));
    setRowBusy({ id: cert.id, action: 'delete' });
    try {
      await deleteCertification(cert.id);
      if (editing?.id === cert.id) {
        setIsDirty(false);
        setEditing(null);
      }
      onToast('success', 'Certification removed', cert.title);
      await onSynced();
    } catch (err) {
      setItems(prevItems);
      onToast(
        'error',
        'Delete failed',
        err instanceof Error ? err.message : 'Unknown error',
      );
    } finally {
      setRowBusy(null);
    }
  };

  const moveCert = async (idx: number, dir: -1 | 1) => {
    if (rowBusy || saving) return;
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    const prevItems = items;
    const copy = [...items];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    const reindexed = copy.map((c, i) => ({ ...c, order: i }));

    setItems(reindexed);
    setRowBusy({ id: moved.id, action: dir === -1 ? 'up' : 'down' });
    try {
      await persistCollectionOrder('certifications', reindexed, (c) => ({
        title: c.title,
        issuer: c.issuer,
        date: c.date,
        credentialScope: c.credentialScope,
        credentialUrl: c.credentialUrl ?? '',
        accentColor: c.accentColor,
        serialCode: c.serialCode,
        imageUrl: c.imageUrl ?? '',
      }));
      onToast('success', 'Certification order updated');
      await onSynced();
    } catch (err) {
      setItems(prevItems);
      onToast(
        'error',
        'Reorder failed',
        err instanceof Error ? err.message : 'Unknown error',
      );
    } finally {
      setRowBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-bold text-slate-900">
            Certifications Pavilion
          </h2>
          <p className="text-sm text-slate-600">
            Upload certificate PNG/JPG/WebP scans to display directly on the 3D Pavilion frames and lightbox modal.
          </p>
        </div>

        <button
          type="button"
          onClick={startNew}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add Certificate
        </button>
      </div>

      <AdminModal
        open={Boolean(editing)}
        title={
          editing?.id
            ? `Edit: ${editing.title || 'Certification'}`
            : 'New Certification'
        }
        subtitle="Displayed on the 3D Certifications Pavilion frames and credential lightbox."
        busy={saving}
        maxWidthClass="max-w-2xl"
        onClose={closeEditor}
      >
        {editing && (
          <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Certificate Title
                </label>
                <input
                  type="text"
                  required
                  value={editing.title}
                  onChange={(e) => updateDraft({ title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Issuer
                </label>
                <input
                  type="text"
                  required
                  value={editing.issuer}
                  onChange={(e) => updateDraft({ issuer: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Issue Date
                </label>
                <input
                  type="text"
                  required
                  value={editing.date}
                  onChange={(e) => updateDraft({ date: e.target.value })}
                  placeholder="e.g. Jun 2026"
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Credential ID / Serial
                  </label>
                  <input
                    type="text"
                    value={editing.serialCode}
                    onChange={(e) =>
                      updateDraft({ serialCode: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Frame Color
                  </label>
                  <input
                    type="color"
                    value={editing.accentColor}
                    onChange={(e) =>
                      updateDraft({ accentColor: e.target.value })
                    }
                    className="w-full h-9 rounded-xl border border-stone-200 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Skills / Credential Scope
                </label>
                <input
                  type="text"
                  value={editing.credentialScope}
                  onChange={(e) =>
                    updateDraft({ credentialScope: e.target.value })
                  }
                  placeholder="Agent Architecture · Tool Use · Reasoning Loops"
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Credential Verification URL
                </label>
                <input
                  type="url"
                  value={editing.credentialUrl ?? ''}
                  onChange={(e) =>
                    updateDraft({ credentialUrl: e.target.value })
                  }
                  placeholder="https://www.coursera.org/verify/..."
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-mono"
                />
              </div>
            </div>

            <FileDropzone
              label="Certificate Image (PNG / JPG / WebP)"
              folder="certificates"
              accept="image/png,image/jpeg,image/webp"
              hint="Renders directly on the 3D Certifications Pavilion frame and full lightbox view."
              value={editing.imageUrl ?? ''}
              onChange={(url) => updateDraft({ imageUrl: url })}
              onToast={onToast}
            />

            <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
              <button
                type="button"
                disabled={saving}
                onClick={closeEditor}
                className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-slate-700 hover:bg-stone-50 disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{saving ? 'Saving...' : 'Save Certificate'}</span>
              </button>
            </div>
          </form>
        )}
      </AdminModal>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map((cert, idx) => {
          const isRowBusy = rowBusy?.id === cert.id;
          return (
            <div
              key={cert.id}
              className="p-4 rounded-2xl bg-white border border-stone-200 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start gap-3.5">
                {cert.imageUrl ? (
                  <img
                    src={cert.imageUrl}
                    alt={cert.title}
                    className="w-20 h-14 rounded-xl object-cover border border-stone-200 shrink-0"
                  />
                ) : (
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: cert.accentColor }}
                  >
                    <Award className="w-5 h-5" aria-hidden="true" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-mono text-teal-700">
                    {cert.issuer} · {cert.date}
                  </p>
                  <h4 className="mt-0.5 text-sm font-display font-bold text-slate-900 leading-snug">
                    {cert.title}
                  </h4>
                  <p className="mt-1 text-xs text-slate-500 font-mono">
                    {cert.serialCode}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-stone-200/80">
                <div className="text-xs text-slate-500 truncate max-w-[55%]">
                  {cert.credentialScope}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0 || Boolean(rowBusy)}
                    onClick={() => void moveCert(idx, -1)}
                    aria-label="Move up"
                    className="p-1.5 rounded-lg border border-stone-200 text-slate-600 hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
                  >
                    {isRowBusy && rowBusy?.action === 'up' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ArrowUp className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={idx === items.length - 1 || Boolean(rowBusy)}
                    onClick={() => void moveCert(idx, 1)}
                    aria-label="Move down"
                    className="p-1.5 rounded-lg border border-stone-200 text-slate-600 hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
                  >
                    {isRowBusy && rowBusy?.action === 'down' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ArrowDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditor(cert)}
                    aria-label="Edit certificate"
                    className="p-1.5 rounded-lg border border-stone-200 text-slate-600 hover:bg-stone-100 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(rowBusy)}
                    onClick={() => void handleDelete(cert)}
                    aria-label="Delete certificate"
                    className="p-1.5 rounded-lg border border-stone-200 text-rose-600 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                  >
                    {isRowBusy && rowBusy?.action === 'delete' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
