import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  Compass,
  Crosshair,
  Download,
  FolderKanban,
  Map,
  Settings,
  Sparkles,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import {
  LANDMARKS,
  SAFARI_TRIVIA,
  type LandmarkId,
  type ParkAttractionId,
  type ProfileSettings,
  type WorldConfig,
} from '../../data/portfolioData';
import type { CameraMode } from '../three/VoxelCharacter';

interface MinimalHudProps {
  profile: ProfileSettings;
  worldConfig: WorldConfig;
  activeLandmark: LandmarkId;
  onTeleportToLandmark: (id: LandmarkId) => void;
  onOpenAllProjects: () => void;
  onOpenAdmin: () => void;
  parkActive: boolean;
  parkAttraction: ParkAttractionId;
  onSelectAttraction: (id: ParkAttractionId) => void;
  starsCollected: number;
  score: number;
  safariTriviaIdx: number;
  onToggleParkMode: () => void;
  cameraMode: CameraMode;
  onToggleOverview: () => void;
  onResetCamera: () => void;
}

const PARK_ATTRACTIONS: { id: ParkAttractionId; label: string }[] = [
  { id: 'coaster', label: '🎢 Roller Coaster' },
  { id: 'safari-drive', label: '🚙 Drive Safari' },
  { id: 'safari-auto', label: '🧭 Auto Tour' },
  { id: 'ferris', label: '🎡 Ferris Wheel' },
  { id: 'bumper', label: '💥 Bumper Pods' },
  { id: 'explore', label: '🚶 Walk Park' },
];

export function MinimalHud({
  profile,
  worldConfig,
  activeLandmark,
  onTeleportToLandmark,
  onOpenAllProjects,
  onOpenAdmin,
  parkActive,
  parkAttraction,
  onSelectAttraction,
  starsCollected,
  score,
  safariTriviaIdx,
  onToggleParkMode,
  cameraMode,
  onToggleOverview,
  onResetCamera,
}: MinimalHudProps) {
  const [parkSidebarCollapsed, setParkSidebarCollapsed] = useState(true);

  useEffect(() => {
    if (parkActive) {
      setParkSidebarCollapsed(true);
    }
  }, [parkActive]);

  const isOverview = cameraMode === 'overview';
  const currentTrivia = SAFARI_TRIVIA[safariTriviaIdx % SAFARI_TRIVIA.length];
  const visibleLandmarks = worldConfig.enableThemePark
    ? LANDMARKS
    : LANDMARKS.filter((l) => l.id !== 'minigame');

  return (
    <>
      {/* Top Bar: Ultra-Slim Profile Pill Left + Compact Camera Pills Right */}
      <div className="fixed top-3 left-3 right-3 z-40 pointer-events-none flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="pointer-events-auto inline-flex items-center gap-2 h-9 px-3 text-xs rounded-full bg-white/85 backdrop-blur-md border border-stone-200/80 shadow-sm min-w-0 max-w-[calc(100vw-110px)] sm:max-w-none">
            <div className="min-w-0 flex items-center truncate">
              <span className="font-display font-bold text-slate-900 whitespace-nowrap truncate">
                {profile.name}
              </span>
              <span
                className="hidden sm:inline mx-1.5 text-stone-300 shrink-0"
                aria-hidden="true"
              >
                •
              </span>
              <span
                className="hidden sm:inline font-semibold whitespace-nowrap truncate"
                style={{ color: worldConfig.accentColor || '#0F766E' }}
              >
                {profile.role}
              </span>
            </div>

            {profile.resumePdfPath && (
              <a
                href={profile.resumePdfPath}
                target="_blank"
                rel="noreferrer"
                title="Download Resume"
                className="inline-flex items-center justify-center gap-1 h-6 px-2 rounded-full bg-stone-100/90 hover:bg-stone-200/80 text-[11px] font-medium text-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3 h-3 text-teal-700 shrink-0" aria-hidden="true" />
                <span className="hidden md:inline">Resume</span>
              </a>
            )}

            <button
              type="button"
              onClick={onOpenAdmin}
              title="Portfolio Admin Studio (/admin)"
              aria-label="Open Portfolio Admin Studio"
              className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-stone-100/90 hover:bg-stone-200/80 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer shrink-0"
            >
              <Settings className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>

          {!parkActive && worldConfig.welcomeMessage && (
            <div className="hidden 2xl:inline-flex items-center h-9 px-3 rounded-full bg-white/80 backdrop-blur-md border border-stone-200/70 text-xs text-slate-700 shadow-sm whitespace-nowrap">
              {worldConfig.welcomeMessage}
            </div>
          )}
        </div>

        {/* Top-Right Compact Camera Control Pills */}
        <div className="pointer-events-auto inline-flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleOverview}
            aria-pressed={isOverview}
            title={isOverview ? 'Exit Map View' : 'Full Map View'}
            className={`inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-full text-xs font-semibold backdrop-blur-md border shadow-sm transition-colors whitespace-nowrap cursor-pointer ${
              isOverview
                ? 'bg-teal-600/95 text-white border-teal-600'
                : 'bg-white/85 text-slate-700 border-stone-200/80 hover:text-slate-900 hover:bg-white'
            }`}
          >
            <Map className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">
              {isOverview ? 'Exit Map View' : 'Full Map View'}
            </span>
          </button>

          <button
            type="button"
            onClick={onResetCamera}
            title="Reset Camera to Character"
            aria-label="Reset Camera"
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-full text-xs font-medium bg-white/85 backdrop-blur-md border border-stone-200/80 shadow-sm text-slate-700 hover:text-slate-900 hover:bg-white transition-colors whitespace-nowrap cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Reset Camera</span>
          </button>
        </div>
      </div>

      {/* Slim, Collapsible Left Theme Park Toolbar */}
      {parkActive && worldConfig.enableThemePark && (
        <aside
          aria-label="Park Attractions"
          className="fixed left-3 top-14 z-40 pointer-events-auto"
        >
          {parkSidebarCollapsed ? (
            <button
              type="button"
              onClick={() => setParkSidebarCollapsed(false)}
              title="Expand Rides Toolbar"
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-white/85 backdrop-blur-md border border-amber-400/50 shadow-sm text-xs font-semibold text-slate-800 hover:bg-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>🎢 Rides</span>
              <span className="text-stone-300" aria-hidden="true">
                •
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 tabular-nums">
                <span aria-hidden="true">⭐</span>
                {starsCollected}/10
              </span>
            </button>
          ) : (
            <div className="w-44 max-w-[11rem] max-h-[calc(100dvh-13rem)] md:max-h-[calc(100vh-8rem)] overflow-y-auto no-scrollbar flex flex-col gap-1 p-1.5 rounded-2xl bg-white/85 backdrop-blur-md border border-amber-400/50 shadow-md">
              <div className="flex items-center justify-between gap-1 px-1.5 pb-1 border-b border-stone-200/80 text-[11px] font-bold tabular-nums">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex items-center gap-0.5 text-amber-600">
                    <Star className="w-3 h-3 fill-amber-400 shrink-0" aria-hidden="true" />
                    {starsCollected}/10
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-teal-700">
                    <Trophy className="w-3 h-3 shrink-0" aria-hidden="true" />
                    {score}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setParkSidebarCollapsed(true)}
                  aria-label="Collapse Rides Toolbar"
                  title="Collapse to Rides pill"
                  className="inline-flex items-center justify-center w-5 h-5 rounded-full hover:bg-stone-200/75 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer shrink-0"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-col gap-0.5">
                {PARK_ATTRACTIONS.map((attr) => {
                  const selected = parkAttraction === attr.id;
                  return (
                    <button
                      key={attr.id}
                      type="button"
                      onClick={() => {
                        onSelectAttraction(attr.id);
                        setParkSidebarCollapsed(true);
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap truncate cursor-pointer ${
                        selected
                          ? 'bg-amber-500 text-white shadow-sm'
                          : 'text-slate-700 hover:bg-stone-100/80'
                      }`}
                    >
                      {attr.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onToggleParkMode}
                className="mt-0.5 w-full inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
              >
                <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Exit Park Mode</span>
              </button>
            </div>
          )}
        </aside>
      )}

      {/* Guided Safari Tour Floating Trivia Pop-Up */}
      {parkActive && parkAttraction === 'safari-auto' && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-40 w-[90vw] max-w-sm pointer-events-none">
          <div className="p-3 rounded-2xl bg-white/88 backdrop-blur-md border border-teal-500/40 shadow-lg">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-teal-700">
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                Safari Stop · {currentTrivia.landmark}
              </span>
              <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                {safariTriviaIdx + 1}/{SAFARI_TRIVIA.length}
              </span>
            </div>
            <h4 className="mt-0.5 text-xs sm:text-sm font-display font-bold text-slate-900">
              {currentTrivia.title}
            </h4>
            <p className="mt-0.5 text-[11px] text-slate-600 leading-relaxed">
              {currentTrivia.fact}
            </p>
          </div>
        </div>
      )}

      {/* Ultra-Slim Floating Bottom Navigation Dock */}
      <nav
        aria-label="Landmark Quick Teleport"
        className="fixed bottom-3 left-1/2 -translate-x-1/2 z-50 max-w-[94vw] pointer-events-auto"
      >
        <div className="flex items-center gap-1 h-10 px-2 rounded-full bg-white/85 backdrop-blur-md border border-stone-200/80 shadow-md overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-smooth">
          {visibleLandmarks.map((landmark) => {
            const isActive = activeLandmark === landmark.id;
            return (
              <button
                key={landmark.id}
                type="button"
                onClick={() => onTeleportToLandmark(landmark.id)}
                className={`snap-start px-2.5 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-stone-100/80'
                }`}
              >
                {landmark.label}
              </button>
            );
          })}

          <div className="w-px h-4 bg-stone-300/70 mx-0.5 shrink-0" aria-hidden="true" />

          <button
            type="button"
            onClick={onOpenAllProjects}
            className="snap-start inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium text-teal-800 bg-teal-50/90 hover:bg-teal-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderKanban className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>All Projects</span>
          </button>

          {!parkActive && worldConfig.enableThemePark && (
            <button
              type="button"
              onClick={onToggleParkMode}
              className="snap-start inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500 text-white hover:bg-amber-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>🎢 Enter Theme Park</span>
            </button>
          )}
        </div>
      </nav>
    </>
  );
}
