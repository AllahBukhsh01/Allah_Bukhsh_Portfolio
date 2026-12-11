import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Briefcase,
  GraduationCap,
  Pencil,
  Plus,
  Save,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import type {
  EducationEntry,
  ExperienceItem,
  SkillEntry,
} from '../../data/portfolioData';
import {
  deleteExperience,
  deleteSkillEducation,
  persistCollectionOrder,
  upsertExperience,
  upsertSkillEducation,
} from '../../data/portfolioService';

type ToastFn = (
  kind: 'success' | 'error' | 'info',
  title: string,
  detail?: string,
) => void;

interface SkillsEducationEditorProps {
  skills: SkillEntry[];
  education: EducationEntry[];
  onToast: ToastFn;
}

export function SkillsEducationEditor({
  skills,
  education,
  onToast,
}: SkillsEducationEditorProps) {
  const [subTab, setSubTab] = useState<'skills' | 'education'>('skills');
  const [editingSkill, setEditingSkill] = useState<SkillEntry | null>(null);
  const [editingEdu, setEditingEdu] = useState<EducationEntry | null>(null);
  const [busy, setBusy] = useState(false);

  const startNewSkill = () => {
    setEditingSkill({
      id: '',
      entryType: 'skill',
      name: '',
      category: 'AI & Machine Learning',
      proficiency: 90,
      icon: 'brain',
      order: skills.length,
    });
  };

  const startNewEdu = () => {
    setEditingEdu({
      id: '',
      entryType: 'education',
      degree: '',
      institution: '',
      period: '',
      cgpa: '',
      details: '',
      order: education.length,
    });
  };

  const saveSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSkill) return;
    setBusy(true);
    try {
      await upsertSkillEducation(editingSkill);
      onToast('success', 'Skill saved', editingSkill.name);
      setEditingSkill(null);
    } catch (err) {
      onToast(
        'error',
        'Failed to save skill',
        err instanceof Error ? err.message : 'Unknown error',
      );
    } finally {
      setBusy(false);
    }
  };

  const saveEdu = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEdu) return;
    setBusy(true);
    try {
      await upsertSkillEducation(editingEdu);
      onToast('success', 'Education saved', editingEdu.degree);
      setEditingEdu(null);
    } catch (err) {
      onToast(
        'error',
        'Failed to save education',
        err instanceof Error ? err.message : 'Unknown error',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string, label: string) => {
    setBusy(true);
    try {
      await deleteSkillEducation(id);
      onToast('success', 'Entry removed', label);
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

  const moveSkill = async (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= skills.length) return;
    const copy = [...skills];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    try {
      await persistCollectionOrder('skills_education', copy, (sk) => ({
        entryType: 'skill',
        name: sk.name,
        category: sk.category,
        proficiency: sk.proficiency,
        icon: sk.icon,
      }));
      onToast('success', 'Skill order updated');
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
            Skills & Education
          </h2>
          <p className="text-sm text-slate-600">
            Powering the 3D AI Lab & Tech Tower modal.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex p-1 rounded-xl bg-white border border-stone-200">
            <button
              type="button"
              onClick={() => setSubTab('skills')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                subTab === 'skills'
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
              Skills ({skills.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('education')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                subTab === 'education'
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
              Education ({education.length})
            </button>
          </div>

          <button
            type="button"
            onClick={subTab === 'skills' ? startNewSkill : startNewEdu}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{subTab === 'skills' ? 'Add Skill' : 'Add Education'}</span>
          </button>
        </div>
      </div>

      {editingSkill && subTab === 'skills' && (
        <form
          onSubmit={(e) => void saveSkill(e)}
          className="p-5 rounded-2xl bg-white border border-teal-500/40 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-display font-bold text-slate-900">
              {editingSkill.id ? 'Edit Skill' : 'New Technical Skill'}
            </h3>
            <button
              type="button"
              onClick={() => setEditingSkill(null)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Skill Name
              </label>
              <input
                type="text"
                required
                value={editingSkill.name}
                onChange={(e) =>
                  setEditingSkill({ ...editingSkill, name: e.target.value })
                }
                placeholder="e.g. LangGraph"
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
                value={editingSkill.category}
                onChange={(e) =>
                  setEditingSkill({ ...editingSkill, category: e.target.value })
                }
                placeholder="e.g. AI & Machine Learning"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Proficiency ({editingSkill.proficiency}%)
              </label>
              <input
                type="range"
                min={20}
                max={100}
                value={editingSkill.proficiency}
                onChange={(e) =>
                  setEditingSkill({
                    ...editingSkill,
                    proficiency: Number(e.target.value),
                  })
                }
                className="w-full mt-2 accent-teal-600 cursor-pointer"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingSkill(null)}
              className="px-3.5 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Save Skill
            </button>
          </div>
        </form>
      )}

      {editingEdu && subTab === 'education' && (
        <form
          onSubmit={(e) => void saveEdu(e)}
          className="p-5 rounded-2xl bg-white border border-teal-500/40 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-display font-bold text-slate-900">
              {editingEdu.id ? 'Edit Education Entry' : 'New Education Entry'}
            </h3>
            <button
              type="button"
              onClick={() => setEditingEdu(null)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Degree
              </label>
              <input
                type="text"
                required
                value={editingEdu.degree}
                onChange={(e) =>
                  setEditingEdu({ ...editingEdu, degree: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Institution
              </label>
              <input
                type="text"
                required
                value={editingEdu.institution}
                onChange={(e) =>
                  setEditingEdu({ ...editingEdu, institution: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Graduation Year / Period
              </label>
              <input
                type="text"
                value={editingEdu.period}
                onChange={(e) =>
                  setEditingEdu({ ...editingEdu, period: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                CGPA / Honors
              </label>
              <input
                type="text"
                value={editingEdu.cgpa}
                onChange={(e) =>
                  setEditingEdu({ ...editingEdu, cgpa: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Details / Focus Areas
            </label>
            <textarea
              rows={2}
              value={editingEdu.details}
              onChange={(e) =>
                setEditingEdu({ ...editingEdu, details: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingEdu(null)}
              className="px-3.5 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Save Education
            </button>
          </div>
        </form>
      )}

      {subTab === 'skills' ? (
        <div className="rounded-2xl bg-white border border-stone-200 overflow-hidden">
          <div className="divide-y divide-stone-200">
            {skills.map((sk, idx) => (
              <div
                key={sk.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-stone-50/70"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-semibold text-slate-900">
                      {sk.name}
                    </span>
                    <span className="text-xs font-mono text-teal-700">
                      {sk.category}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="w-28 h-1.5 rounded-full bg-stone-200 overflow-hidden">
                      <div
                        className="h-full bg-teal-600 rounded-full"
                        style={{ width: `${sk.proficiency}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                      {sk.proficiency}%
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => void moveSkill(idx, -1)}
                    aria-label="Move up"
                    className="p-1.5 rounded-lg border border-stone-200 text-slate-600 hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === skills.length - 1}
                    onClick={() => void moveSkill(idx, 1)}
                    aria-label="Move down"
                    className="p-1.5 rounded-lg border border-stone-200 text-slate-600 hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingSkill(sk)}
                    aria-label="Edit skill"
                    className="p-1.5 rounded-lg border border-stone-200 text-slate-600 hover:bg-stone-100 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(sk.id, sk.name)}
                    aria-label="Delete skill"
                    className="p-1.5 rounded-lg border border-stone-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {education.map((edu) => (
            <div
              key={edu.id}
              className="p-5 rounded-2xl bg-white border border-stone-200 flex flex-wrap items-start justify-between gap-4"
            >
              <div className="space-y-1">
                <h4 className="text-base font-display font-bold text-slate-900">
                  {edu.degree}
                </h4>
                <p className="text-sm font-medium text-teal-700">
                  {edu.institution}
                </p>
                <p className="text-xs font-mono text-slate-500 tabular-nums">
                  {edu.period} {edu.cgpa ? `· ${edu.cgpa}` : ''}
                </p>
                {edu.details && (
                  <p className="text-xs text-slate-600 pt-1">{edu.details}</p>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditingEdu(edu)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-stone-200 text-xs font-medium text-slate-700 hover:bg-stone-50 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(edu.id, edu.degree)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-stone-200 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface ExperienceEditorProps {
  experience: ExperienceItem[];
  onToast: ToastFn;
}

export function ExperienceEditor({
  experience,
  onToast,
}: ExperienceEditorProps) {
  const [editing, setEditing] = useState<ExperienceItem | null>(null);
  const [highlightsText, setHighlightsText] = useState('');
  const [techText, setTechText] = useState('');
  const [busy, setBusy] = useState(false);

  const openEditor = (item: ExperienceItem) => {
    setEditing(item);
    setHighlightsText(item.highlights.join('\n'));
    setTechText((item.techUsed ?? []).join(', '));
  };

  const startNew = () => {
    openEditor({
      id: '',
      role: '',
      company: '',
      period: '',
      location: 'Karachi, Pakistan',
      highlights: [''],
      techUsed: [],
      order: experience.length,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    try {
      await upsertExperience({
        ...editing,
        highlights: highlightsText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
        techUsed: techText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      });
      onToast('success', 'Experience saved', `${editing.role} · ${editing.company}`);
      setEditing(null);
    } catch (err) {
      onToast(
        'error',
        'Failed to save experience',
        err instanceof Error ? err.message : 'Unknown error',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (item: ExperienceItem) => {
    setBusy(true);
    try {
      await deleteExperience(item.id);
      onToast('success', 'Experience deleted', item.company);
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

  const moveItem = async (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= experience.length) return;
    const copy = [...experience];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    try {
      await persistCollectionOrder('experience', copy, (exp) => ({
        role: exp.role,
        company: exp.company,
        period: exp.period,
        location: exp.location,
        highlights: exp.highlights,
        techUsed: exp.techUsed ?? [],
      }));
      onToast('success', 'Experience order updated');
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
            Experience Timeline
          </h2>
          <p className="text-sm text-slate-600">
            Synced to the 3D Experience Trail & Career Bridge modal.
          </p>
        </div>
        <button
          type="button"
          onClick={startNew}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add Role
        </button>
      </div>

      {editing && (
        <form
          onSubmit={(e) => void handleSave(e)}
          className="p-5 rounded-2xl bg-white border border-teal-500/40 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-display font-bold text-slate-900">
              {editing.id ? 'Edit Experience' : 'Add Experience Role'}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Role Title
              </label>
              <input
                type="text"
                required
                value={editing.role}
                onChange={(e) => setEditing({ ...editing, role: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Company
              </label>
              <input
                type="text"
                required
                value={editing.company}
                onChange={(e) =>
                  setEditing({ ...editing, company: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Date Range
              </label>
              <input
                type="text"
                required
                value={editing.period}
                onChange={(e) =>
                  setEditing({ ...editing, period: e.target.value })
                }
                placeholder="e.g. March 2026 – Present"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Location
              </label>
              <input
                type="text"
                value={editing.location}
                onChange={(e) =>
                  setEditing({ ...editing, location: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Highlights (one bullet per line)
            </label>
            <textarea
              rows={4}
              value={highlightsText}
              onChange={(e) => setHighlightsText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm leading-relaxed"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tech Used (comma-separated)
            </label>
            <input
              type="text"
              value={techText}
              onChange={(e) => setTechText(e.target.value)}
              placeholder="LangGraph, LangChain, FastAPI, PostgreSQL"
              className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm font-mono"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-3.5 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Save Experience
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3.5">
        {experience.map((exp, idx) => (
          <div
            key={exp.id}
            className="p-5 rounded-2xl bg-white border border-stone-200 space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 shrink-0 mt-0.5">
                  <Briefcase className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h4 className="text-base font-display font-bold text-slate-900">
                    {exp.role}
                  </h4>
                  <p className="text-sm font-medium text-teal-700">
                    {exp.company} · {exp.location}
                  </p>
                  <p className="text-xs font-mono text-slate-500 tabular-nums mt-0.5">
                    {exp.period}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => void moveItem(idx, -1)}
                  className="p-1.5 rounded-lg border border-stone-200 text-slate-600 hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === experience.length - 1}
                  onClick={() => void moveItem(idx, 1)}
                  className="p-1.5 rounded-lg border border-stone-200 text-slate-600 hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => openEditor(exp)}
                  className="p-1.5 rounded-lg border border-stone-200 text-slate-600 hover:bg-stone-100 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(exp)}
                  className="p-1.5 rounded-lg border border-stone-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <ul className="space-y-1.5 pl-1">
              {exp.highlights.map((h, i) => (
                <li key={i} className="text-xs sm:text-sm text-slate-600 flex gap-2">
                  <span className="text-teal-600">›</span>
                  <span>{h}</span>
                </li>
              ))}
            </ul>

            {exp.techUsed && exp.techUsed.length > 0 && (
              <div className="pt-1 text-xs font-mono text-slate-500">
                Stack: {exp.techUsed.join(' · ')}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
