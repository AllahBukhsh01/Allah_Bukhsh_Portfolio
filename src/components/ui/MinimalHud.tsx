import {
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
  const isOverview = cameraMode === 'overview';
  const currentTrivia = SAFARI_TRIVIA[safariTriviaIdx % SAFARI_TRIVIA.length];
  const visibleLandmarks = worldConfig.enableThemePark
    ? LANDMARKS
    : LANDMARKS.filter((l) => l.id !== 'minigame');

  return (
    <>
      {/* Top Bar: Identity Left + Google Maps Camera Controls Right */}
      <div className="fixed top-3 sm:top-4 left-3 sm:left-4 right-3 sm:right-4 z-40 pointer-events-none flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="pointer-events-auto inline-flex items-center gap-2 sm:gap-3.5 max-w-[calc(100vw-116px)] sm:max-w-none px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-2xl bg-white/90 border border-stone-200/90 shadow-sm min-w-0">
            <div className="min-w-0 flex items-center max-w-[52vw] sm:max-w-none truncate">
              <span className="text-xs sm:text-base font-display font-bold text-slate-900 whitespace-nowrap truncate">
                {profile.name}
              </span>
              <span className="hidden sm:inline mx-1.5 sm:mx-2 text-stone-300 shrink-0" aria-hidden="true">
                ·
              </span>
              <span
                className="hidden sm:inline text-[11px] sm:text-sm font-semibold whitespace-nowrap truncate"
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
                className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-2 sm:px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200/80 text-xs font-medium text-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                <span className="hidden md:inline">Resume</span>
              </a>
            )}

            <button
              type="button"
              onClick={onOpenAdmin}
              title="Portfolio Admin Studio (/admin)"
              aria-label="Open Portfolio Admin Studio"
              className="inline-flex items-center justify-center w-8 h-8 sm:w-8 sm:h-8 rounded-lg bg-stone-100 hover:bg-stone-200/80 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer shrink-0"
            >
              <Settings className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {!parkActive && worldConfig.welcomeMessage && (
            <div className="hidden 2xl:inline-flex pointer-events-none px-3.5 py-2 rounded-xl bg-white/80 border border-stone-200/70 text-xs text-slate-700 shadow-sm whitespace-nowrap">
              {worldConfig.welcomeMessage}
            </div>
          )}
        </div>

        {/* Top-Right Google Maps Camera Controls */}
        <div className="pointer-events-auto inline-flex items-center gap-1 p-1 sm:p-1.5 rounded-2xl bg-white/92 border border-stone-200/90 shadow-sm shrink-0">
          <button
            type="button"
            onClick={onToggleOverview}
            aria-pressed={isOverview}
            title={isOverview ? 'Exit Map View' : 'Full Map View'}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              isOverview
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-slate-700 hover:text-slate-900 hover:bg-stone-100'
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
            className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium text-slate-700 hover:text-slate-900 bg-stone-100/80 hover:bg-stone-200/80 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Reset Camera</span>
          </button>
        </div>
      </div>

      {/* Compact Left-Edge "Park Attractions" Sidebar (Leaves room for MobileJoystick on mobile) */}
      {parkActive && worldConfig.enableThemePark && (
        <aside
          aria-label="Park Attractions"
          className="fixed left-3 sm:left-4 top-16 sm:top-24 z-40 w-40 sm:w-48 max-h-[calc(100dvh-18rem)] md:max-h-[calc(100vh-11.5rem)] overflow-y-auto no-scrollbar pointer-events-auto"
        >
          <div className="flex flex-col gap-1.5 p-2 rounded-2xl bg-white/94 border border-amber-400/50 shadow-lg">
            <div className="flex items-center justify-between px-1.5 pb-1 border-b border-stone-200/80 text-[11px] font-bold tabular-nums">
              <span className="inline-flex items-center gap-1 text-amber-600">
                <Star className="w-3.5 h-3.5 fill-amber-400" aria-hidden="true" />
                {starsCollected}/10
              </span>
              <span className="inline-flex items-center gap-1 text-teal-700">
                <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                {score}
              </span>
            </div>

            <div className="flex flex-col gap-1">
              {PARK_ATTRACTIONS.map((attr) => {
                const selected = parkAttraction === attr.id;
                return (
                  <button
                    key={attr.id}
                    type="button"
                    onClick={() => onSelectAttraction(attr.id)}
                    className={`w-full min-h-[34px] text-left px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap truncate cursor-pointer ${
                      selected
                        ? 'bg-amber-500 text-white shadow-sm'
                        : 'text-slate-700 hover:bg-stone-100'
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
              className="mt-0.5 w-full min-h-[36px] inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] sm:text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Exit Park Mode</span>
            </button>
          </div>
        </aside>
      )}

      {/* Guided Safari Tour Floating Trivia Pop-Up */}
      {parkActive && parkAttraction === 'safari-auto' && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 w-[92vw] max-w-md pointer-events-none">
          <div className="p-3.5 rounded-2xl bg-white/94 border border-teal-500/40 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-teal-700">
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                Safari Stop · {currentTrivia.landmark}
              </span>
              <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                {safariTriviaIdx + 1}/{SAFARI_TRIVIA.length}
              </span>
            </div>
            <h4 className="mt-1 text-sm font-display font-bold text-slate-900">
              {currentTrivia.title}
            </h4>
            <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
              {currentTrivia.fact}
            </p>
          </div>
        </div>
      )}

      {/* Compact Floating Bottom Teleport Dock */}
      <nav
        aria-label="Landmark Quick Teleport"
        className="fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-[95vw] pointer-events-auto"
      >
        <div className="flex items-center gap-1 p-1.5 rounded-2xl bg-white/92 border border-stone-200/90 shadow-lg overflow-x-auto no-scrollbar">
          {visibleLandmarks.map((landmark) => {
            const isActive = activeLandmark === landmark.id;
            return (
              <button
                key={landmark.id}
                type="button"
                onClick={() => onTeleportToLandmark(landmark.id)}
                className={`min-h-[40px] px-3 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-stone-100/90'
                }`}
              >
                {landmark.label}
              </button>
            );
          })}

          <div className="w-px h-5 bg-stone-200 mx-0.5 shrink-0" aria-hidden="true" />

          <button
            type="button"
            onClick={onOpenAllProjects}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderKanban className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>All Projects</span>
          </button>

          {worldConfig.enableThemePark && (
            <button
              type="button"
              onClick={onToggleParkMode}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                parkActive
                  ? 'bg-rose-600 text-white hover:bg-rose-700'
                  : 'bg-amber-500 text-white hover:bg-amber-600'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{parkActive ? 'Exit Park Mode' : '🎢 Enter Theme Park'}</span>
            </button>
          )}
        </div>
      </nav>
    </>
  );
}
