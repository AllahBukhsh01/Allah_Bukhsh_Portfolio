import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  ExternalLink,
  FolderKanban,
  Pencil,
  Plus,
  Save,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CertificationItem,
  ProjectItem,
} from '../../data/portfolioData';
import {
  deleteCertification,
  deleteProject,
  persistCollectionOrder,
  upsertCertification,
  upsertProject,
} from '../../data/portfolioService';
import { FileDropzone } from './FileDropzone';
import { SmartDemoPreview } from './SmartDemoPreview';

type ToastFn = (
  kind: 'success' | 'error' | 'info',
  title: string,
  detail?: string,
) => void;

interface ProjectsEditorProps {
  projects: ProjectItem[];
  onToast: ToastFn;
}

export function ProjectsEditor({ projects, onToast }: ProjectsEditorProps) {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<ProjectItem | null>(null);
  const [highlightsText, setHighlightsText] = useState('');
  const [techText, setTechText] = useState('');
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.techStack.some((t) => t.toLowerCase().includes(q)),
    );
  }, [projects, search]);

  const openEditor = (proj: ProjectItem) => {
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
      order: projects.length,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    try {
      await upsertProject({
        ...editing,
        highlights: highlightsText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
        techStack: techText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      });
      onToast('success', 'Project saved', editing.title);
      setEditing(null);
    } catch (err) {
      onToast(
        'error',
        'Failed to save project',
        err instanceof Error ? err.message : 'Unknown error',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleToggleFeatured = async (proj: ProjectItem) => {
    try {
      await upsertProject({ ...proj, featured: !proj.featured });
      onToast(
        'success',
        proj.featured ? 'Removed from 3D Arcade kiosks' : 'Featured in 3D Arcade',
        proj.title,
      );
    } catch (err) {
      onToast(
        'error',
        'Update failed',
        err instanceof Error ? err.message : 'Unknown error',
      );
    }
  };

  const handleDelete = async (proj: ProjectItem) => {
    setBusy(true);
    try {
      await deleteProject(proj.id);
      onToast('success', 'Project deleted', proj.title);
      if (editing?.id === proj.id) setEditing(null);
    } catch (err) {
      onToast(
        'error',
        'Delete failed',
        err instanceof Error ? err.message : 'Unknown error',
      );
    } finally {
      setBusy(false);
    }
  };

  const moveProject = async (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= projects.length) return;
    const copy = [...projects];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    try {
      await persistCollectionOrder('projects', copy, (p) => ({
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
    } catch (err) {
      onToast(
        'error',
        'Reorder failed',
        err instanceof Error ? err.message : 'Unknown error',
      );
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

      {editing && (
        <form
          onSubmit={(e) => void handleSave(e)}
          className="p-5 sm:p-6 rounded-2xl bg-white border border-teal-500/40 shadow-sm space-y-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-display font-bold text-slate-900">
              {editing.id ? `Edit: ${editing.title}` : 'New Portfolio Project'}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Project Title
              </label>
              <input
                type="text"
                required
                value={editing.title}
                onChange={(e) =>
                  setEditing({ ...editing, title: e.target.value })
                }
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
                onChange={(e) =>
                  setEditing({ ...editing, subtitle: e.target.value })
                }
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
                onChange={(e) =>
                  setEditing({ ...editing, category: e.target.value })
                }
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
                    setEditing({ ...editing, updatedLabel: e.target.value })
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
                      setEditing({ ...editing, accentColor: e.target.value })
                    }
                    className="w-9 h-9 rounded-lg border border-stone-200 cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    pattern="^#[0-9A-Fa-f]{6}$"
                    value={editing.accentColor}
                    onChange={(e) =>
                      setEditing({ ...editing, accentColor: e.target.value })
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
                onChange={(e) =>
                  setEditing({ ...editing, githubUrl: e.target.value })
                }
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
                onChange={(e) => setTechText(e.target.value)}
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
              onChange={(e) =>
                setEditing({ ...editing, description: e.target.value })
              }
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
              onChange={(e) => setHighlightsText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm leading-relaxed"
            />
          </div>

          <FileDropzone
            label="Project Thumbnail Image"
            folder="thumbnails"
            accept="image/png,image/jpeg,image/webp"
            hint="Displayed on 3D Projects Arcade kiosks and preview cards (PNG, JPG, WebP)."
            value={editing.thumbnailUrl ?? ''}
            onChange={(url) => setEditing({ ...editing, thumbnailUrl: url })}
            onToast={onToast}
          />

          <SmartDemoPreview
            liveDemoUrl={editing.liveDemoUrl ?? ''}
            demoDisplayMode={editing.demoDisplayMode ?? 'card'}
            title={editing.title}
            subtitle={editing.subtitle}
            thumbnailUrl={editing.thumbnailUrl ?? ''}
            accentColor={editing.accentColor}
            onChangeUrl={(url) => setEditing({ ...editing, liveDemoUrl: url })}
            onChangeMode={(mode) =>
              setEditing({ ...editing, demoDisplayMode: mode })
            }
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-200">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editing.featured)}
                onChange={(e) =>
                  setEditing({ ...editing, featured: e.target.checked })
                }
                className="w-4 h-4 accent-teal-600"
              />
              Featured on 3D Projects Arcade Kiosks
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {busy ? 'Saving...' : 'Save Project'}
              </button>
            </div>
          </div>
        </form>
      )}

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
          const fullIdx = projects.findIndex((p) => p.id === proj.id);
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
                  onClick={() => void handleToggleFeatured(proj)}
                  title="Toggle 3D Arcade Featured"
                  className={`p-1.5 rounded-lg border cursor-pointer ${
                    proj.featured
                      ? 'border-amber-300 bg-amber-50 text-amber-600'
                      : 'border-stone-200 text-slate-400 hover:text-slate-700'
                  }`}
                >
                  <Star
                    className={`w-3.5 h-3.5 ${proj.featured ? 'fill-amber-400' : ''}`}
                  />
                </button>
                {!search && (
                  <>
                    <button
                      type="button"
                      disabled={fullIdx <= 0}
                      onClick={() => void moveProject(fullIdx, -1)}
                      aria-label="Move up"
                      className="p-1.5 rounded-lg border border-stone-200 text-slate-600 hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={fullIdx === projects.length - 1}
                      onClick={() => void moveProject(fullIdx, 1)}
                      aria-label="Move down"
                      className="p-1.5 rounded-lg border border-stone-200 text-slate-600 hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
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
                  onClick={() => void handleDelete(proj)}
                  aria-label="Delete project"
                  className="p-1.5 rounded-lg border border-stone-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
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
  onToast: ToastFn;
}

export function CertificationsEditor({
  certifications,
  onToast,
}: CertificationsEditorProps) {
  const [editing, setEditing] = useState<CertificationItem | null>(null);
  const [busy, setBusy] = useState(false);

  const openEditor = (cert: CertificationItem) => {
    setEditing({
      ...cert,
      credentialUrl: cert.credentialUrl ?? '',
      imageUrl: cert.imageUrl ?? '',
    });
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
      order: certifications.length,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    try {
      await upsertCertification(editing);
      onToast(
        'success',
        'Certification saved',
        'Updated inside 3D Hall of Fame Pavilion.',
      );
      setEditing(null);
    } catch (err) {
      onToast(
        'error',
        'Failed to save certification',
        err instanceof Error ? err.message : 'Unknown error',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (cert: CertificationItem) => {
    setBusy(true);
    try {
      await deleteCertification(cert.id);
      onToast('success', 'Certification removed', cert.title);
    } catch (err) {
      onToast(
        'error',
        'Delete failed',
        err instanceof Error ? err.message : 'Unknown error',
      );
    } finally {
      setBusy(false);
    }
  };

  const moveCert = async (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= certifications.length) return;
    const copy = [...certifications];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    try {
      await persistCollectionOrder('certifications', copy, (c) => ({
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
    } catch (err) {
      onToast(
        'error',
        'Reorder failed',
        err instanceof Error ? err.message : 'Unknown error',
      );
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

      {editing && (
        <form
          onSubmit={(e) => void handleSave(e)}
          className="p-5 sm:p-6 rounded-2xl bg-white border border-teal-500/40 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-display font-bold text-slate-900">
              {editing.id ? `Edit: ${editing.title}` : 'New Certification'}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Certificate Title
              </label>
              <input
                type="text"
                required
                value={editing.title}
                onChange={(e) =>
                  setEditing({ ...editing, title: e.target.value })
                }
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
                onChange={(e) =>
                  setEditing({ ...editing, issuer: e.target.value })
                }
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
                onChange={(e) =>
                  setEditing({ ...editing, date: e.target.value })
                }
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
                    setEditing({ ...editing, serialCode: e.target.value })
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
                    setEditing({ ...editing, accentColor: e.target.value })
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
                  setEditing({ ...editing, credentialScope: e.target.value })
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
                  setEditing({ ...editing, credentialUrl: e.target.value })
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
            onChange={(url) => setEditing({ ...editing, imageUrl: url })}
            onToast={onToast}
          />

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {busy ? 'Saving...' : 'Save Certificate'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {certifications.map((cert, idx) => (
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
                  disabled={idx === 0}
                  onClick={() => void moveCert(idx, -1)}
                  className="p-1.5 rounded-lg border border-stone-200 text-slate-600 hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === certifications.length - 1}
                  onClick={() => void moveCert(idx, 1)}
                  className="p-1.5 rounded-lg border border-stone-200 text-slate-600 hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => openEditor(cert)}
                  className="p-1.5 rounded-lg border border-stone-200 text-slate-600 hover:bg-stone-100 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(cert)}
                  className="p-1.5 rounded-lg border border-stone-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
