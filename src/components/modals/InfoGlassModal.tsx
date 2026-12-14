import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Github,
  Linkedin,
  Mail,
  MapPin,
  Phone,
  X,
} from 'lucide-react';
import type {
  EducationEntry,
  ExperienceItem,
  ProfileSettings,
  SkillEntry,
  SkillGroup,
} from '../../data/portfolioData';

export type InfoModalType = 'skills' | 'experience' | 'contact' | null;

interface InfoGlassModalProps {
  type: InfoModalType;
  profile: ProfileSettings;
  skillGroups: Array<SkillGroup & { entries?: SkillEntry[] }>;
  education: EducationEntry[];
  experience: ExperienceItem[];
  onClose: () => void;
}

export function InfoGlassModal({
  type,
  profile,
  skillGroups,
  education,
  experience,
  onClose,
}: InfoGlassModalProps) {
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    if (!type) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [type, onClose]);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      setCopiedEmail(false);
    }
  };

  return (
    <AnimatePresence>
      {type && (
        <motion.div
          key="info-glass-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/30 p-2.5 sm:p-6"
        >
          <motion.div
            key={type}
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-[95vw] sm:w-full max-w-3xl max-h-[85vh] flex flex-col rounded-3xl bg-[#FCFBF7]/96 border border-stone-200 shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 p-4 md:p-5 border-b border-stone-200/80 bg-white/80">
              <div className="min-w-0">
                <p className="text-xs font-mono text-teal-700 truncate">
                  {type === 'skills'
                    ? 'AI Lab & Tech Tower'
                    : type === 'experience'
                      ? 'Career Bridge'
                      : 'Scenic Overlook Mailbox'}
                </p>
                <h3 className="text-lg md:text-xl font-display font-bold text-slate-900 truncate">
                  {type === 'skills'
                    ? 'Technical Stack & Education'
                    : type === 'experience'
                      ? 'Industry Experience'
                      : `Connect with ${profile.name}`}
                </h3>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-stone-200 text-slate-600 hover:text-slate-900 hover:bg-stone-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4 md:p-5 space-y-4">
              {type === 'skills' && (
                <>
                  <p className="text-xs md:text-sm leading-relaxed text-slate-600">
                    {profile.summary}
                  </p>

                  <div className="space-y-3">
                    {education.map((edu) => (
                      <div
                        key={edu.id}
                        className="p-3.5 rounded-xl bg-white border border-stone-200/90 flex flex-wrap items-center justify-between gap-2.5"
                      >
                        <div>
                          <h4 className="text-sm font-semibold text-slate-900">
                            {edu.degree}
                          </h4>
                          <p className="text-xs md:text-sm leading-relaxed text-slate-600">
                            {edu.institution}
                          </p>
                          {edu.details && (
                            <p className="mt-0.5 text-xs text-slate-500">
                              {edu.details}
                            </p>
                          )}
                        </div>
                        <div className="text-right font-mono text-xs text-teal-700 tabular-nums">
                          <div>{edu.period}</div>
                          {edu.cgpa && (
                            <div className="text-slate-500 mt-0.5">{edu.cgpa}</div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="columns-1 md:columns-2 gap-3.5 space-y-3.5">
                    {skillGroups.map((group) => (
                      <div
                        key={group.category}
                        className="break-inside-avoid h-fit p-3.5 rounded-xl bg-white border border-stone-200/90"
                      >
                        <h4 className="text-sm font-semibold text-teal-700 mb-2.5">
                          {group.category}
                        </h4>
                        <div className="flex flex-wrap gap-1.5">
                          {group.items.map((item) => (
                            <span
                              key={item}
                              className="text-xs px-2.5 py-1 rounded-full font-medium bg-stone-100 text-slate-700 border border-stone-200/70"
                            >
                              {item}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {type === 'experience' && (
                <div className="space-y-3.5">
                  {experience.map((exp) => (
                    <div
                      key={exp.id}
                      className="p-3.5 md:p-4 rounded-xl bg-white border border-stone-200/90 shadow-sm"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-semibold text-slate-900">
                            {exp.role}
                          </h4>
                          <p className="text-xs md:text-sm font-medium text-teal-700">
                            {exp.company} · {exp.location}
                          </p>
                        </div>
                        <span className="text-xs font-mono text-slate-500 tabular-nums">
                          {exp.period}
                        </span>
                      </div>
                      <ul className="mt-2.5 space-y-1.5">
                        {exp.highlights.map((h, i) => (
                          <li
                            key={i}
                            className="text-xs md:text-sm leading-relaxed text-slate-600 flex gap-2"
                          >
                            <span className="text-teal-600 shrink-0">›</span>
                            <span>{h}</span>
                          </li>
                        ))}
                      </ul>
                      {exp.techUsed && exp.techUsed.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-stone-200/70 flex flex-wrap gap-1.5">
                          {exp.techUsed.map((tech) => (
                            <span
                              key={tech}
                              className="text-xs px-2.5 py-1 rounded-full font-medium bg-stone-100 text-slate-700 border border-stone-200/70"
                            >
                              {tech}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {type === 'contact' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs md:text-sm leading-relaxed text-slate-600">
                      {profile.headline}
                    </p>
                    {profile.availabilityStatus && (
                      <span className="text-xs font-semibold text-teal-700">
                        {profile.availabilityStatus}
                      </span>
                    )}
                  </div>

                  <div className="columns-1 md:columns-2 gap-3.5 space-y-3.5">
                    <div className="break-inside-avoid h-fit p-3.5 rounded-xl bg-white border border-stone-200 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-mono text-slate-400">
                          <Mail className="w-3.5 h-3.5 text-teal-600" aria-hidden="true" />
                          <span>Email</span>
                        </div>
                        <a
                          href={`mailto:${profile.email}`}
                          className="mt-1 block text-sm font-semibold text-slate-800 hover:text-teal-700 truncate"
                        >
                          {profile.email}
                        </a>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyEmail}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-stone-100 hover:bg-stone-200 text-xs font-medium text-slate-700 cursor-pointer shrink-0"
                      >
                        {copiedEmail ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-teal-600" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="break-inside-avoid h-fit p-3.5 rounded-xl bg-white border border-stone-200">
                      <div className="flex items-center gap-1.5 text-xs font-mono text-slate-400">
                        <Phone className="w-3.5 h-3.5 text-teal-600" aria-hidden="true" />
                        <span>Phone</span>
                      </div>
                      <a
                        href={`tel:${profile.phone.replace(/\s+/g, '')}`}
                        className="mt-1 block text-sm font-semibold text-slate-800 hover:text-teal-700 tabular-nums"
                      >
                        {profile.phone}
                      </a>
                    </div>

                    <a
                      href={profile.githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="break-inside-avoid h-fit p-3.5 rounded-xl bg-white border border-stone-200 hover:border-teal-500/60 transition-colors flex items-center justify-between"
                    >
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-mono text-slate-400">
                          <Github className="w-3.5 h-3.5 text-teal-600" aria-hidden="true" />
                          <span>GitHub</span>
                        </div>
                        <div className="mt-1 text-sm font-semibold text-slate-800">
                          github.com/{profile.githubHandle}
                        </div>
                      </div>
                      <ExternalLink className="w-4 h-4 text-slate-400" aria-hidden="true" />
                    </a>

                    <a
                      href={profile.linkedinUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="break-inside-avoid h-fit p-3.5 rounded-xl bg-white border border-stone-200 hover:border-teal-500/60 transition-colors flex items-center justify-between"
                    >
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-mono text-slate-400">
                          <Linkedin className="w-3.5 h-3.5 text-teal-600" aria-hidden="true" />
                          <span>LinkedIn</span>
                        </div>
                        <div className="mt-1 text-sm font-semibold text-slate-800">
                          LinkedIn Profile
                        </div>
                      </div>
                      <ExternalLink className="w-4 h-4 text-slate-400" aria-hidden="true" />
                    </a>
                  </div>

                  <div className="pt-3 border-t border-stone-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-teal-600" aria-hidden="true" />
                      <span>{profile.location}</span>
                    </div>
                    {profile.resumePdfPath && (
                      <a
                        href={profile.resumePdfPath}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-teal-700 hover:text-teal-900"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Download Resume PDF</span>
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
