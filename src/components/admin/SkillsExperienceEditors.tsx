import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Briefcase,
  GraduationCap,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
  Wrench,
} from 'lucide-react';
import type {
  EducationEntry,
  ExperienceItem,
  SkillEntry,
} from '../../data/portfolioData';
import {
  deleteExperience,
  deleteSkillEducation,
  makeSafeDocId,
  persistCollectionOrder,
  upsertExperience,
  upsertSkillEducation,
} from '../../data/portfolioService';
import { AdminModal } from './AdminModal';

type ToastFn = (
  kind: 'success' | 'error' | 'info',
  title: string,
  detail?: string,
) => void;

interface SkillsEducationEditorProps {
  skills: SkillEntry[];
  education: EducationEntry[];
  onSynced: () => Promise<void>;
  onToast: ToastFn;
}

export function SkillsEducationEditor({
  skills,
  education,
  onSynced,
  onToast,
}: SkillsEducationEditorProps) {
  const [subTab, setSubTab] = useState<'skills' | 'education'>('skills');
  const [skillItems, setSkillItems] = useState<SkillEntry[]>(skills);
  const [eduItems, setEduItems] = useState<EducationEntry[]>(education);
  const [editingSkill, setEditingSkill] = useState<SkillEntry | null>(null);
  const [editingEdu, setEditingEdu] = useState<EducationEntry | null>(null);
  const [isSkillDirty, setIsSkillDirty] = useState(false);
  const [isEduDirty, setIsEduDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rowBusy, setRowBusy] = useState<{
    id: string;
    action: 'up' | 'down' | 'delete';
  } | null>(null);

  useEffect(() => {
    if (saving || rowBusy || isSkillDirty) return;
    setSkillItems(skills);
  }, [skills, saving, rowBusy, isSkillDirty]);

  useEffect(() => {
    if (saving || rowBusy || isEduDirty) return;
    setEduItems(education);
  }, [education, saving, rowBusy, isEduDirty]);

  const startNewSkill = () => {
    setIsSkillDirty(false);
    setEditingSkill({
      id: '',
      entryType: 'skill',
      name: '',
      category: 'AI & Machine Learning',
      proficiency: 90,
      icon: 'brain',
      order: skillItems.length,
    });
  };

  const openSkillEditor = (sk: SkillEntry) => {
    setIsSkillDirty(false);
    setEditingSkill({ ...sk });
  };

  const closeSkillEditor = () => {
    if (saving) return;
    setIsSkillDirty(false);
    setEditingSkill(null);
  };

  const startNewEdu = () => {
    setIsEduDirty(false);
    setEditingEdu({
      id: '',
      entryType: 'education',
      degree: '',
      institution: '',
      period: '',
      cgpa: '',
      details: '',
      order: eduItems.length,
    });
  };

  const openEduEditor = (edu: EducationEntry) => {
    setIsEduDirty(false);
    setEditingEdu({ ...edu });
  };

  const closeEduEditor = () => {
    if (saving) return;
    setIsEduDirty(false);
    setEditingEdu(null);
  };

  const saveSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSkill || saving) return;

    const resolvedId =
      editingSkill.id || makeSafeDocId('skill', editingSkill.name);
    const savedSkill: SkillEntry = { ...editingSkill, id: resolvedId };
    const prev = skillItems;
    const exists = prev.some((s) => s.id === resolvedId);
    setSkillItems(
      exists
        ? prev.map((s) => (s.id === resolvedId ? savedSkill : s))
        : [...prev, savedSkill],
    );

    setSaving(true);
    try {
      await upsertSkillEducation(savedSkill);
      setIsSkillDirty(false);
      setEditingSkill(null);
      onToast('success', 'Skill saved', savedSkill.name);
      await onSynced();
    } catch (err) {
      setSkillItems(prev);
      onToast(
        'error',
        'Failed to save skill',
        err instanceof Error ? err.message : 'Unknown error',
      );
    } finally {
      setSaving(false);
    }
  };

  const saveEdu = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEdu || saving) return;

    const resolvedId =
      editingEdu.id || makeSafeDocId('edu', editingEdu.degree);
    const savedEdu: EducationEntry = { ...editingEdu, id: resolvedId };
    const prev = eduItems;
    const exists = prev.some((ed) => ed.id === resolvedId);
    setEduItems(
      exists
        ? prev.map((ed) => (ed.id === resolvedId ? savedEdu : ed))
        : [...prev, savedEdu],
    );

    setSaving(true);
    try {
      await upsertSkillEducation(savedEdu);
      setIsEduDirty(false);
      setEditingEdu(null);
      onToast('success', 'Education saved', savedEdu.degree);
      await onSynced();
    } catch (err) {
      setEduItems(prev);
      onToast(
        'error',
        'Failed to save education',
        err instanceof Error ? err.message : 'Unknown error',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (
    id: string,
    label: string,
    kind: 'skill' | 'education',
  ) => {
    if (rowBusy || saving) return;
    const prevSkills = skillItems;
    const prevEdu = eduItems;
    if (kind === 'skill') {
      setSkillItems(prevSkills.filter((s) => s.id !== id));
    } else {
      setEduItems(prevEdu.filter((ed) => ed.id !== id));
    }
    setRowBusy({ id, action: 'delete' });
    try {
      await deleteSkillEducation(id);
      onToast('success', 'Entry removed', label);
      await onSynced();
    } catch (err) {
      setSkillItems(prevSkills);
      setEduItems(prevEdu);
      onToast(
        'error',
        'Delete failed',
        err instanceof Error ? err.message : 'Unknown error',
      );
    } finally {
      setRowBusy(null);
    }
  };

  const moveSkill = async (idx: number, dir: -1 | 1) => {
    if (rowBusy || saving) return;
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= skillItems.length) return;
    const prevSkills = skillItems;
    const copy = [...skillItems];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    const reindexed = copy.map((sk, i) => ({ ...sk, order: i }));

    setSkillItems(reindexed);
    setRowBusy({ id: moved.id, action: dir === -1 ? 'up' : 'down' });
    try {
      await persistCollectionOrder('skills_education', reindexed, (sk) => ({
        entryType: 'skill',
        name: sk.name,
        category: sk.category,
        proficiency: sk.proficiency,
        icon: sk.icon,
      }));
      onToast('success', 'Skill order updated');
      await onSynced();
    } catch (err) {
      setSkillItems(prevSkills);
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
              Skills ({skillItems.length})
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
              Education ({eduItems.length})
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

      <AdminModal
        open={Boolean(editingSkill)}
        title={editingSkill?.id ? 'Edit Skill' : 'New Technical Skill'}
        subtitle="Displayed inside the 3D AI Lab & Tech Tower Skills view."
        busy={saving}
        maxWidthClass="max-w-xl"
        onClose={closeSkillEditor}
      >
        {editingSkill && (
          <form onSubmit={(e) => void saveSkill(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Skill Name
                </label>
                <input
                  type="text"
                  required
                  value={editingSkill.name}
                  onChange={(e) => {
                    setIsSkillDirty(true);
                    setEditingSkill({ ...editingSkill, name: e.target.value });
                  }}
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
                  onChange={(e) => {
                    setIsSkillDirty(true);
                    setEditingSkill({
                      ...editingSkill,
                      category: e.target.value,
                    });
                  }}
                  placeholder="e.g. AI & Machine Learning"
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
                />
              </div>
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
                onChange={(e) => {
                  setIsSkillDirty(true);
                  setEditingSkill({
                    ...editingSkill,
                    proficiency: Number(e.target.value),
                  });
                }}
                className="w-full mt-1 accent-teal-600 cursor-pointer"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
              <button
                type="button"
                disabled={saving}
                onClick={closeSkillEditor}
                className="px-3.5 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-slate-700 hover:bg-stone-50 disabled:opacity-50 cursor-pointer"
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
                <span>{saving ? 'Saving...' : 'Save Skill'}</span>
              </button>
            </div>
          </form>
        )}
      </AdminModal>

      <AdminModal
        open={Boolean(editingEdu)}
        title={editingEdu?.id ? 'Edit Education Entry' : 'New Education Entry'}
        subtitle="Displayed inside the AI Lab & Tech Tower Education view."
        busy={saving}
        maxWidthClass="max-w-xl"
        onClose={closeEduEditor}
      >
        {editingEdu && (
          <form onSubmit={(e) => void saveEdu(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Degree
                </label>
                <input
                  type="text"
                  required
                  value={editingEdu.degree}
                  onChange={(e) => {
                    setIsEduDirty(true);
                    setEditingEdu({ ...editingEdu, degree: e.target.value });
                  }}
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
                  onChange={(e) => {
                    setIsEduDirty(true);
                    setEditingEdu({
                      ...editingEdu,
                      institution: e.target.value,
                    });
                  }}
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
                  onChange={(e) => {
                    setIsEduDirty(true);
                    setEditingEdu({ ...editingEdu, period: e.target.value });
                  }}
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
                  onChange={(e) => {
                    setIsEduDirty(true);
                    setEditingEdu({ ...editingEdu, cgpa: e.target.value });
                  }}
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
                onChange={(e) => {
                  setIsEduDirty(true);
                  setEditingEdu({ ...editingEdu, details: e.target.value });
                }}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
              <button
                type="button"
                disabled={saving}
                onClick={closeEduEditor}
                className="px-3.5 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-slate-700 hover:bg-stone-50 disabled:opacity-50 cursor-pointer"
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
                <span>{saving ? 'Saving...' : 'Save Education'}</span>
              </button>
            </div>
          </form>
        )}
      </AdminModal>

      {subTab === 'skills' ? (
        <div className="rounded-2xl bg-white border border-stone-200 overflow-hidden">
          <div className="divide-y divide-stone-200">
            {skillItems.map((sk, idx) => {
              const isRowBusy = rowBusy?.id === sk.id;
              return (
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
                      disabled={idx === 0 || Boolean(rowBusy)}
                      onClick={() => void moveSkill(idx, -1)}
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
                      disabled={idx === skillItems.length - 1 || Boolean(rowBusy)}
                      onClick={() => void moveSkill(idx, 1)}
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
                      onClick={() => openSkillEditor(sk)}
                      aria-label="Edit skill"
                      className="p-1.5 rounded-lg border border-stone-200 text-slate-600 hover:bg-stone-100 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(rowBusy)}
                      onClick={() => void handleDelete(sk.id, sk.name, 'skill')}
                      aria-label="Delete skill"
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
      ) : (
        <div className="space-y-3">
          {eduItems.map((edu) => {
            const isRowBusy = rowBusy?.id === edu.id;
            return (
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
                    onClick={() => openEduEditor(edu)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-stone-200 text-xs font-medium text-slate-700 hover:bg-stone-50 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(rowBusy)}
                    onClick={() =>
                      void handleDelete(edu.id, edu.degree, 'education')
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-stone-200 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                  >
                    {isRowBusy && rowBusy?.action === 'delete' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface ExperienceEditorProps {
  experience: ExperienceItem[];
  onSynced: () => Promise<void>;
  onToast: ToastFn;
}

export function ExperienceEditor({
  experience,
  onSynced,
  onToast,
}: ExperienceEditorProps) {
  const [items, setItems] = useState<ExperienceItem[]>(experience);
  const [editing, setEditing] = useState<ExperienceItem | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [highlightsText, setHighlightsText] = useState('');
  const [techText, setTechText] = useState('');
  const [saving, setSaving] = useState(false);
  const [rowBusy, setRowBusy] = useState<{
    id: string;
    action: 'up' | 'down' | 'delete';
  } | null>(null);

  useEffect(() => {
    if (saving || rowBusy || isDirty) return;
    setItems(experience);
  }, [experience, saving, rowBusy, isDirty]);

  const openEditor = (item: ExperienceItem) => {
    setIsDirty(false);
    setEditing({ ...item });
    setHighlightsText(item.highlights.join('\n'));
    setTechText((item.techUsed ?? []).join(', '));
  };

  const closeEditor = () => {
    if (saving) return;
    setIsDirty(false);
    setEditing(null);
  };

  const updateDraft = (patch: Partial<ExperienceItem>) => {
    setIsDirty(true);
    setEditing((prev) => (prev ? { ...prev, ...patch } : prev));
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
      order: items.length,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || saving) return;

    const resolvedId =
      editing.id || makeSafeDocId('exp', `${editing.company}-${editing.role}`);
    const savedExp: ExperienceItem = {
      ...editing,
      id: resolvedId,
      highlights: highlightsText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
      techUsed: techText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    };

    const prevItems = items;
    const exists = prevItems.some((x) => x.id === resolvedId);
    setItems(
      exists
        ? prevItems.map((x) => (x.id === resolvedId ? savedExp : x))
        : [...prevItems, savedExp],
    );

    setSaving(true);
    try {
      await upsertExperience(savedExp);
      setIsDirty(false);
      setEditing(null);
      onToast('success', 'Experience saved', `${savedExp.role} · ${savedExp.company}`);
      await onSynced();
    } catch (err) {
      setItems(prevItems);
      onToast(
        'error',
        'Failed to save experience',
        err instanceof Error ? err.message : 'Unknown error',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: ExperienceItem) => {
    if (rowBusy || saving) return;
    const prevItems = items;
    setItems(prevItems.filter((x) => x.id !== item.id));
    setRowBusy({ id: item.id, action: 'delete' });
    try {
      await deleteExperience(item.id);
      if (editing?.id === item.id) {
        setIsDirty(false);
        setEditing(null);
      }
      onToast('success', 'Experience deleted', item.company);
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

  const moveItem = async (idx: number, dir: -1 | 1) => {
    if (rowBusy || saving) return;
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    const prevItems = items;
    const copy = [...items];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    const reindexed = copy.map((exp, i) => ({ ...exp, order: i }));

    setItems(reindexed);
    setRowBusy({ id: moved.id, action: dir === -1 ? 'up' : 'down' });
    try {
      await persistCollectionOrder('experience', reindexed, (exp) => ({
        role: exp.role,
        company: exp.company,
        period: exp.period,
        location: exp.location,
        highlights: exp.highlights,
        techUsed: exp.techUsed ?? [],
      }));
      onToast('success', 'Experience order updated');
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

      <AdminModal
        open={Boolean(editing)}
        title={editing?.id ? 'Edit Experience' : 'Add Experience Role'}
        subtitle="Displayed along the 3D Career Bridge monuments and Experience timeline modal."
        busy={saving}
        maxWidthClass="max-w-2xl"
        onClose={closeEditor}
      >
        {editing && (
          <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Role Title
                </label>
                <input
                  type="text"
                  required
                  value={editing.role}
                  onChange={(e) => updateDraft({ role: e.target.value })}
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
                  onChange={(e) => updateDraft({ company: e.target.value })}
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
                  onChange={(e) => updateDraft({ period: e.target.value })}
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
                  onChange={(e) => updateDraft({ location: e.target.value })}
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
                onChange={(e) => {
                  setIsDirty(true);
                  setHighlightsText(e.target.value);
                }}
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
                onChange={(e) => {
                  setIsDirty(true);
                  setTechText(e.target.value);
                }}
                placeholder="LangGraph, LangChain, FastAPI, PostgreSQL"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm font-mono"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
              <button
                type="button"
                disabled={saving}
                onClick={closeEditor}
                className="px-3.5 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-slate-700 hover:bg-stone-50 disabled:opacity-50 cursor-pointer"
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
                <span>{saving ? 'Saving...' : 'Save Experience'}</span>
              </button>
            </div>
          </form>
        )}
      </AdminModal>

      <div className="space-y-3.5">
        {items.map((exp, idx) => {
          const isRowBusy = rowBusy?.id === exp.id;
          return (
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
                    disabled={idx === 0 || Boolean(rowBusy)}
                    onClick={() => void moveItem(idx, -1)}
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
                    onClick={() => void moveItem(idx, 1)}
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
                    onClick={() => openEditor(exp)}
                    aria-label="Edit experience"
                    className="p-1.5 rounded-lg border border-stone-200 text-slate-600 hover:bg-stone-100 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(rowBusy)}
                    onClick={() => void handleDelete(exp)}
                    aria-label="Delete experience"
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
          );
        })}
      </div>
    </div>
  );
}
