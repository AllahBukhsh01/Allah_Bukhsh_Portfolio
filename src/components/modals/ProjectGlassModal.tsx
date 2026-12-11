import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ExternalLink,
  Github,
  Layers,
  Maximize2,
  Minimize2,
  MonitorPlay,
  X,
} from 'lucide-react';
import type { ProjectItem } from '../../data/portfolioData';
import { detectLiveDemoLink } from '../../lib/demoUrl';
import {
  getOrderedArcadeProjects,
  getPagedSlice,
  ZONE_PAGE_SIZE,
} from '../three/VoxelLandmarks';

interface ProjectGlassModalProps {
  project: ProjectItem | null;
  projects: ProjectItem[];
  githubHandle?: string;
  currentPage: number;
  onPageChange: (page: number) => void;
  onSelectProject: (project: ProjectItem) => void;
  onClose: () => void;
}

export function ProjectGlassModal({
  project,
  projects,
  githubHandle = 'AllahBukhsh01',
  currentPage,
  onPageChange,
  onSelectProject,
  onClose,
}: ProjectGlassModalProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [viewMode, setViewMode] = useState<'iframe' | 'preview'>('preview');
  const [iframeFailed, setIframeFailed] = useState(false);

  const detectedDemo = useMemo(
    () => detectLiveDemoLink(project?.liveDemoUrl),
    [project?.liveDemoUrl],
  );

  useEffect(() => {
    if (!project) return;
    const prefersIframe =
      project.demoDisplayMode !== 'card' && Boolean(detectedDemo.embedUrl);
    setViewMode(prefersIframe ? 'iframe' : 'preview');
    setIframeFailed(false);
    setIsFullscreen(false);
  }, [project, detectedDemo.embedUrl]);

  useEffect(() => {
    if (!project) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [project, onClose]);

  const orderedProjects = useMemo(
    () => getOrderedArcadeProjects(projects),
    [projects],
  );
  const {
    slice: pageProjects,
    currentPage: safePage,
    totalPages,
  } = useMemo(
    () => getPagedSlice(orderedProjects, currentPage, ZONE_PAGE_SIZE),
    [orderedProjects, currentPage],
  );

  const goToProjectPage = (nextPage: number) => {
    const wrapped = (nextPage + totalPages) % totalPages;
    onPageChange(wrapped);
    const { slice } = getPagedSlice(orderedProjects, wrapped, ZONE_PAGE_SIZE);
    if (slice[0]) onSelectProject(slice[0]);
  };

  return (
    <AnimatePresence>
      {project && (
        <motion.div
          key="project-glass-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/30 p-2.5 sm:p-6"
        >
          <motion.div
            key={project.id}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className={`relative flex flex-col overflow-hidden rounded-3xl bg-[#FCFBF7]/96 border border-stone-200/90 shadow-2xl transition-all ${
              isFullscreen
                ? 'w-full h-full max-w-none max-h-none'
                : 'w-[95vw] sm:w-full max-w-5xl max-h-[85vh]'
            }`}
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-stone-200/80 bg-white/80">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-mono text-slate-500">
                  <span style={{ color: project.accentColor }}>
                    {project.category}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{project.source}</span>
                </div>
                <h3 className="mt-0.5 text-lg sm:text-xl font-display font-bold text-slate-900 truncate">
                  {project.title}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {totalPages > 1 && (
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-stone-100 border border-stone-200">
                    <button
                      type="button"
                      onClick={() => goToProjectPage(safePage - 1)}
                      aria-label="Previous project page"
                      className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-white text-slate-700 hover:bg-teal-600 hover:text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      ◀
                    </button>
                    <span className="px-1.5 text-[11px] font-mono font-semibold text-slate-700 whitespace-nowrap tabular-nums">
                      Page {safePage + 1} / {totalPages}
                    </span>
                    <button
                      type="button"
                      onClick={() => goToProjectPage(safePage + 1)}
                      aria-label="Next project page"
                      className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-white text-slate-700 hover:bg-teal-600 hover:text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      ▶
                    </button>
                  </div>
                )}

                {project.liveDemoUrl && (
                  <div className="flex items-center p-1 rounded-xl bg-stone-100 border border-stone-200">
                    {detectedDemo.embedUrl && (
                      <button
                        type="button"
                        onClick={() => setViewMode('iframe')}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                          viewMode === 'iframe'
                            ? 'bg-teal-600 text-white shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <MonitorPlay className="w-3.5 h-3.5" aria-hidden="true" />
                        Live Demo
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setViewMode('preview')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                        viewMode === 'preview'
                          ? 'bg-teal-600 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                      Overview
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setIsFullscreen((v) => !v)}
                  aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                  className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-stone-200 text-slate-600 hover:text-slate-900 hover:bg-stone-100 cursor-pointer"
                >
                  {isFullscreen ? (
                    <Minimize2 className="w-4 h-4" />
                  ) : (
                    <Maximize2 className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close modal"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-stone-200 text-slate-600 hover:text-slate-900 hover:bg-stone-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Quick Paginated Project Selector Bar (5 per page synced with 3D Arcade) */}
            <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-2 border-b border-stone-200/70 bg-stone-50/90">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                {pageProjects.map((item) => {
                  const active = item.id === project.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectProject(item)}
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
                    onClick={() => goToProjectPage(safePage - 1)}
                    aria-label="Previous project page"
                    className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white border border-stone-200 text-slate-700 hover:bg-teal-600 hover:text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    ◀
                  </button>
                  <span className="px-1.5 text-[11px] font-mono font-semibold text-slate-600 whitespace-nowrap tabular-nums">
                    Page {safePage + 1} / {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => goToProjectPage(safePage + 1)}
                    aria-label="Next project page"
                    className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white border border-stone-200 text-slate-700 hover:bg-teal-600 hover:text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    ▶
                  </button>
                </div>
              )}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
              {/* Interactive Stage / Iframe */}
              <div className="lg:col-span-8 min-h-[320px] sm:min-h-[420px] bg-[#F4EFE4] border-b lg:border-b-0 lg:border-r border-stone-200/80 relative flex flex-col">
                {detectedDemo.embedUrl && viewMode === 'iframe' && !iframeFailed ? (
                  <div className="relative flex-1 w-full h-full min-h-[360px]">
                    <iframe
                      title={`${project.title} live demo`}
                      src={detectedDemo.embedUrl}
                      sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                      onError={() => setIframeFailed(true)}
                      className="w-full h-full min-h-[360px] bg-white"
                    />
                    <div className="absolute bottom-3 right-3">
                      <button
                        type="button"
                        onClick={() => setViewMode('preview')}
                        className="px-3 py-1.5 rounded-xl text-xs font-medium bg-white/95 border border-stone-200 text-slate-700 shadow-sm hover:text-teal-700 cursor-pointer"
                      >
                        View Overview
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 p-6 sm:p-8 flex flex-col justify-between bg-gradient-to-br from-[#FAF6EC] via-[#F5EFE3] to-[#EBF3EF]">
                    <div className="space-y-4">
                      {project.thumbnailUrl && (
                        <div className="rounded-2xl overflow-hidden border border-stone-200 bg-white max-h-56">
                          <img
                            src={project.thumbnailUrl}
                            alt={project.title}
                            className="w-full h-52 object-cover"
                          />
                        </div>
                      )}
                      <div>
                        <span className="text-xs font-mono text-teal-700">
                          {project.updatedLabel}
                        </span>
                        <h4 className="mt-1.5 text-2xl sm:text-3xl font-display font-bold text-slate-900">
                          {project.subtitle}
                        </h4>
                        <p className="mt-2.5 text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
                          {project.description}
                        </p>
                      </div>
                    </div>

                    <div className="my-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {project.highlights.map((pt, i) => (
                        <div
                          key={i}
                          className="p-4 rounded-2xl bg-white/85 border border-stone-200/90 shadow-sm"
                        >
                          <div className="text-xs font-mono text-teal-700 mb-1.5 tabular-nums">
                            0{i + 1}. Module
                          </div>
                          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                            {pt}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="pt-4 border-t border-stone-200/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
                      <span className="font-mono">github.com/{githubHandle}</span>
                      {project.liveDemoUrl && (
                        <a
                          href={project.liveDemoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 font-medium text-teal-700 hover:text-teal-900"
                        >
                          <span>Open Live URL</span>
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Right Info Sidebar */}
              <div className="lg:col-span-4 p-6 flex flex-col justify-between gap-6 bg-white/90">
                <div className="space-y-5">
                  <div>
                    <h4 className="text-xs font-mono text-slate-400 mb-2">
                      Project Summary
                    </h4>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {project.description}
                    </p>
                  </div>

                  <div>
                    <h4 className="text-xs font-mono text-slate-400 mb-2.5">
                      Tech Stack
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {project.techStack.map((tech) => (
                        <span
                          key={tech}
                          className="px-3 py-1 rounded-full text-xs font-medium bg-stone-100 border border-stone-200 text-slate-700"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-mono text-slate-400 mb-2">
                      Key Highlights
                    </h4>
                    <ul className="space-y-2">
                      {project.highlights.map((pt, idx) => (
                        <li
                          key={idx}
                          className="text-xs sm:text-sm text-slate-600 leading-relaxed flex gap-2"
                        >
                          <span className="text-teal-600 shrink-0">›</span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-4 border-t border-stone-200 flex flex-col gap-2.5">
                  {project.githubUrl && (
                    <a
                      href={project.githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl bg-teal-600 text-white font-semibold text-sm hover:bg-teal-700 transition-colors"
                    >
                      <Github className="w-4 h-4" aria-hidden="true" />
                      <span>Open on GitHub</span>
                    </a>
                  )}
                  {project.liveDemoUrl && (
                    <a
                      href={project.liveDemoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl border border-stone-300 text-slate-700 font-medium text-sm hover:bg-stone-50 transition-colors"
                    >
                      <ExternalLink className="w-4 h-4" aria-hidden="true" />
                      <span>Open Live Deployment</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
