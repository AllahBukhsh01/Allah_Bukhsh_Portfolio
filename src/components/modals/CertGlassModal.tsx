import { useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Award, ChevronLeft, ChevronRight, ExternalLink, X } from 'lucide-react';
import type { CertificationItem } from '../../data/portfolioData';
import { getPagedSlice, ZONE_PAGE_SIZE } from '../three/VoxelLandmarks';

interface CertGlassModalProps {
  cert: CertificationItem | null;
  certifications: CertificationItem[];
  recipientName: string;
  currentPage: number;
  onPageChange: (page: number) => void;
  onSelectCert: (cert: CertificationItem) => void;
  onClose: () => void;
}

export function CertGlassModal({
  cert,
  certifications,
  recipientName,
  currentPage,
  onPageChange,
  onSelectCert,
  onClose,
}: CertGlassModalProps) {
  useEffect(() => {
    if (!cert || certifications.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      const idx = certifications.findIndex((c) => c.id === cert.id);
      if (e.key === 'ArrowRight' && idx >= 0) {
        onSelectCert(certifications[(idx + 1) % certifications.length]);
      }
      if (e.key === 'ArrowLeft' && idx >= 0) {
        onSelectCert(
          certifications[
            (idx - 1 + certifications.length) % certifications.length
          ],
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cert, certifications, onClose, onSelectCert]);

  const currentIdx =
    cert && certifications.length > 0
      ? Math.max(
          0,
          certifications.findIndex((c) => c.id === cert.id),
        )
      : -1;

  const {
    slice: pageCerts,
    currentPage: safePage,
    totalPages,
  } = useMemo(
    () => getPagedSlice(certifications, currentPage, ZONE_PAGE_SIZE),
    [certifications, currentPage],
  );

  const selectCertWithSync = (nextCert: CertificationItem) => {
    const idx = certifications.findIndex((c) => c.id === nextCert.id);
    if (idx >= 0) {
      const targetPage = Math.floor(idx / ZONE_PAGE_SIZE);
      if (targetPage !== safePage) onPageChange(targetPage);
    }
    onSelectCert(nextCert);
  };

  const goToCertPage = (nextPage: number) => {
    const wrapped = (nextPage + totalPages) % totalPages;
    onPageChange(wrapped);
    const { slice } = getPagedSlice(certifications, wrapped, ZONE_PAGE_SIZE);
    if (slice[0]) onSelectCert(slice[0]);
  };

  return (
    <AnimatePresence>
      {cert && (
        <motion.div
          key="cert-glass-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/30 p-2.5 sm:p-6"
        >
          <motion.div
            key={cert.id}
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-[95vw] sm:w-full max-w-2xl max-h-[85vh] flex flex-col rounded-3xl bg-[#FCFBF7]/96 border border-stone-200 shadow-2xl overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-stone-200/80 bg-white/80">
              <div className="text-xs font-mono text-slate-500 tabular-nums">
                Hall of Fame Pavilion · {currentIdx + 1} / {Math.max(1, certifications.length)}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {totalPages > 1 && (
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-stone-100 border border-stone-200">
                    <button
                      type="button"
                      onClick={() => goToCertPage(safePage - 1)}
                      aria-label="Previous certifications page"
                      className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-white text-slate-700 hover:bg-teal-600 hover:text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      ◀
                    </button>
                    <span className="px-1.5 text-[11px] font-mono font-semibold text-slate-700 whitespace-nowrap tabular-nums">
                      Page {safePage + 1} / {totalPages}
                    </span>
                    <button
                      type="button"
                      onClick={() => goToCertPage(safePage + 1)}
                      aria-label="Next certifications page"
                      className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-white text-slate-700 hover:bg-teal-600 hover:text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      ▶
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close certificate"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-stone-200 text-slate-600 hover:text-slate-900 hover:bg-stone-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Paginated Pavilion Selector Bar (5 per page synced with 3D Stands) */}
            <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-2 border-b border-stone-200/70 bg-stone-50/90">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                {pageCerts.map((item) => {
                  const active = item.id === cert.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectCert(item)}
                      className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-teal-600 text-white'
                          : 'bg-white border border-stone-200 text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {item.title}
                    </button>
                  );
                })}
              </div>

              {totalPages > 1 && (
                <div className="inline-flex items-center gap-1 shrink-0 pl-2 border-l border-stone-200">
                  <button
                    type="button"
                    onClick={() => goToCertPage(safePage - 1)}
                    aria-label="Previous certifications page"
                    className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white border border-stone-200 text-slate-700 hover:bg-teal-600 hover:text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    ◀
                  </button>
                  <span className="px-1.5 text-[11px] font-mono font-semibold text-slate-600 whitespace-nowrap tabular-nums">
                    Page {safePage + 1} / {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => goToCertPage(safePage + 1)}
                    aria-label="Next certifications page"
                    className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white border border-stone-200 text-slate-700 hover:bg-teal-600 hover:text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    ▶
                  </button>
                </div>
              )}
            </div>

            <div className="p-4 sm:p-8 overflow-y-auto">
              {cert.imageUrl ? (
                <div
                  className="rounded-2xl border-2 bg-white overflow-hidden shadow-sm"
                  style={{ borderColor: cert.accentColor }}
                >
                  <img
                    src={cert.imageUrl}
                    alt={cert.title}
                    className="w-full max-h-[420px] object-contain bg-stone-50"
                  />
                  <div className="p-4 sm:p-5 border-t border-stone-200/80 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p
                        className="text-xs font-mono font-semibold"
                        style={{ color: cert.accentColor }}
                      >
                        {cert.issuer} · {cert.date} · {cert.serialCode}
                      </p>
                      <h3 className="mt-1 text-lg font-display font-bold text-slate-900">
                        {cert.title}
                      </h3>
                      {cert.credentialScope && (
                        <p className="mt-0.5 text-xs text-slate-500">
                          {cert.credentialScope}
                        </p>
                      )}
                    </div>
                    {cert.credentialUrl && (
                      <a
                        href={cert.credentialUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700"
                      >
                        Verify Credential
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              ) : (
                <div
                  className="relative rounded-2xl p-6 sm:p-8 border-2 bg-gradient-to-br from-[#FFFDF9] to-[#F3ECE0] overflow-hidden"
                  style={{ borderColor: cert.accentColor }}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p
                        className="text-xs sm:text-sm font-mono font-semibold"
                        style={{ color: cert.accentColor }}
                      >
                        {cert.issuer} · {cert.date}
                      </p>
                      <p className="mt-1 text-xs font-mono text-slate-400">
                        Credential Frame · {cert.serialCode}
                      </p>
                    </div>
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center bg-white border border-stone-200 shadow-sm shrink-0"
                      style={{ color: cert.accentColor }}
                    >
                      <Award className="w-5 h-5" aria-hidden="true" />
                    </div>
                  </div>

                  <h3 className="mt-6 text-2xl sm:text-3xl font-display font-bold text-slate-900 leading-tight">
                    {cert.title}
                  </h3>
                  <p className="mt-3 text-sm text-slate-600">
                    Awarded to{' '}
                    <span className="font-semibold text-slate-900">
                      {recipientName}
                    </span>
                  </p>
                  <div className="mt-5 pt-4 border-t border-stone-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>{cert.credentialScope}</span>
                    {cert.credentialUrl && (
                      <a
                        href={cert.credentialUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline"
                      >
                        Verify
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              )}

              {certifications.length > 1 && (
                <div className="mt-5 flex items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={() =>
                      selectCertWithSync(
                        certifications[
                          (currentIdx - 1 + certifications.length) %
                            certifications.length
                        ],
                      )
                    }
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl border border-stone-200 bg-white text-xs font-medium text-slate-700 hover:bg-stone-50 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      selectCertWithSync(
                        certifications[(currentIdx + 1) % certifications.length],
                      )
                    }
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl border border-stone-200 bg-white text-xs font-medium text-slate-700 hover:bg-stone-50 cursor-pointer"
                  >
                    Next
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
