import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  Check,
  Copy,
  Download,
  ExternalLink,
  Github,
  Linkedin,
  Mail,
  Sparkles,
  X,
} from 'lucide-react';
import { PROFILE } from '../../data/portfolioData';

interface VipRecruiterModalProps {
  open: boolean;
  unlockReason: 'coaster' | 'stars';
  score: number;
  starsCollected: number;
  ridesCount: number;
  onKeepRiding: () => void;
  onExitPark: () => void;
  onClose: () => void;
}

export function VipRecruiterModal({
  open,
  unlockReason,
  score,
  starsCollected,
  ridesCount,
  onKeepRiding,
  onExitPark,
  onClose,
}: VipRecruiterModalProps) {
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(PROFILE.email);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      setCopiedEmail(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="vip-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/35 p-2.5 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-[95vw] sm:w-full max-w-lg max-h-[85vh] flex flex-col rounded-3xl bg-[#FCFBF7]/98 border border-stone-200 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 p-4 md:p-5 border-b border-stone-200/80 bg-white/80 shrink-0">
              <div className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-teal-700 min-w-0 truncate">
                <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
                <span className="truncate">AI Safari & Theme Park · Unlocked</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-stone-200 text-slate-600 hover:bg-stone-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 md:p-5 space-y-4">
              <div className="p-3.5 md:p-4 rounded-xl bg-gradient-to-br from-amber-50 via-teal-50 to-white border-2 border-amber-400/70">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-sm shrink-0">
                    <Award className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-mono font-semibold text-amber-700">
                      {unlockReason === 'coaster'
                        ? 'Roller Coaster Loop Complete'
                        : '10/10 Safari Prompt Stars Collected'}
                    </p>
                    <h3 className="text-lg md:text-xl font-display font-bold text-slate-900">
                      VIP Safari Explorer Pass
                    </h3>
                  </div>
                </div>
                <p className="mt-2.5 text-xs md:text-sm leading-relaxed text-slate-600">
                  {unlockReason === 'coaster'
                    ? `You completed a full high-speed loop on ${PROFILE.name}'s Voxel Roller Coaster! Ready to build multi-agent LLMs, RAG pipelines, or enterprise AI workflows together?`
                    : `You collected all 10 AI Prompt Stars across ${PROFILE.name}'s Theme Park! Say hello below for AI Engineer roles or collaborations.`}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-xl bg-white border border-stone-200">
                  <div className="text-xs font-mono text-slate-400">Park Score</div>
                  <div className="mt-0.5 text-lg font-display font-bold text-teal-700 tabular-nums">
                    {score}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white border border-stone-200">
                  <div className="text-xs font-mono text-slate-400">Safari Stars</div>
                  <div className="mt-0.5 text-lg font-display font-bold text-amber-600 tabular-nums">
                    {starsCollected}/10
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white border border-stone-200">
                  <div className="text-xs font-mono text-slate-400">Attractions</div>
                  <div className="mt-0.5 text-lg font-display font-bold text-slate-900 tabular-nums">
                    {ridesCount}
                  </div>
                </div>
              </div>

              {/* One-Click Hire / Say Hello Shortcut */}
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center gap-2">
                  <a
                    href={`mailto:${PROFILE.email}?subject=Hello%20Allah%20Bukhsh%20-%20AI%20Engineer%20Role`}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 text-white font-semibold text-sm hover:bg-teal-700 transition-colors"
                  >
                    <Mail className="w-4 h-4" aria-hidden="true" />
                    <span>Hire / Say Hello</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white text-xs font-medium text-slate-700 hover:bg-stone-50 cursor-pointer"
                  >
                    {copiedEmail ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-teal-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Email</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <a
                    href={PROFILE.githubUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-medium text-slate-700 hover:bg-stone-50"
                  >
                    <Github className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>GitHub</span>
                  </a>
                  <a
                    href={PROFILE.linkedinUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-medium text-slate-700 hover:bg-stone-50"
                  >
                    <Linkedin className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>LinkedIn</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                  <a
                    href={PROFILE.resumePdfPath}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-medium text-slate-700 hover:bg-stone-50"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Resume</span>
                  </a>
                </div>
              </div>

              <div className="pt-3 border-t border-stone-200 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onExitPark}
                  className="px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-slate-700 text-xs font-semibold hover:bg-stone-100 cursor-pointer"
                >
                  Exit Park Mode
                </button>
                <button
                  type="button"
                  onClick={onKeepRiding}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 text-white text-xs font-semibold hover:bg-amber-600 cursor-pointer"
                >
                  <span>Keep Exploring Park</span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
