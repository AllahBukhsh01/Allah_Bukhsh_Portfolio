import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LANDMARKS,
  type CertificationItem,
  type LandmarkId,
  type ParkAttractionId,
  type ProjectItem,
} from './data/portfolioData';
import { usePortfolioData } from './hooks/usePortfolioData';
import { VoxelWorldCanvas } from './components/three/VoxelWorldCanvas';
import type { CameraMode } from './components/three/VoxelCharacter';
import {
  getOrderedArcadeProjects,
  ZONE_PAGE_SIZE,
  type ActivePortfolioZone,
  type PressurePlateTarget,
  type WalkAction,
} from './components/three/VoxelLandmarks';
import {
  INITIAL_COLLECTIBLES,
  type CollectibleSpawn,
} from './components/three/MiniGameSystem';
import { MinimalHud } from './components/ui/MinimalHud';
import { MobileJoystick } from './components/ui/MobileJoystick';
import { ProjectGlassModal } from './components/modals/ProjectGlassModal';
import { CertGlassModal } from './components/modals/CertGlassModal';
import { InfoGlassModal, type InfoModalType } from './components/modals/InfoGlassModal';
import { VipRecruiterModal } from './components/modals/VipRecruiterModal';
import { AdminDashboard } from './components/admin/AdminDashboard';

function getNormalizedPath(): string {
  if (typeof window === 'undefined') return '/';
  const raw = window.location.pathname || '/';
  return raw.replace(/\/+$/, '') || '/';
}

export default function App() {
  const [routePath, setRoutePath] = useState<string>(() => getNormalizedPath());
  const isAdminRoute = routePath === '/admin';
  const portfolio = usePortfolioData({ pauseLiveSnapshots: isAdminRoute });

  useEffect(() => {
    const onPopState = () => setRoutePath(getNormalizedPath());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = useCallback((nextPath: string) => {
    const clean = nextPath.replace(/\/+$/, '') || '/';
    if (window.location.pathname !== clean) {
      window.history.pushState({}, '', clean);
    }
    setRoutePath(clean);
  }, []);

  const [walkTarget, setWalkTarget] = useState<[number, number, number] | null>(null);
  const [activeLandmark, setActiveLandmark] = useState<LandmarkId>('spawn');
  const [activePlateId, setActivePlateId] = useState<string | null>(null);
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [selectedCert, setSelectedCert] = useState<CertificationItem | null>(null);
  const [infoModal, setInfoModal] = useState<InfoModalType>(null);
  const [projectPage, setProjectPage] = useState(0);
  const [certPage, setCertPage] = useState(0);
  const [activeZone, setActiveZone] = useState<ActivePortfolioZone>(null);

  useEffect(() => {
    const maxProjPage = Math.max(0, Math.ceil(portfolio.projects.length / ZONE_PAGE_SIZE) - 1);
    setProjectPage((prev) => Math.min(prev, maxProjPage));
  }, [portfolio.projects.length]);

  useEffect(() => {
    const maxCertPage = Math.max(
      0,
      Math.ceil(portfolio.certifications.length / ZONE_PAGE_SIZE) - 1,
    );
    setCertPage((prev) => Math.min(prev, maxCertPage));
  }, [portfolio.certifications.length]);

  // AI Safari & Theme Park State
  const [parkActive, setParkActive] = useState(false);
  const [parkAttraction, setParkAttraction] = useState<ParkAttractionId>('explore');
  const [collectibles, setCollectibles] = useState<CollectibleSpawn[]>(() =>
    INITIAL_COLLECTIBLES.map((c) => ({ ...c })),
  );
  const [starsCollected, setStarsCollected] = useState(0);
  const [score, setScore] = useState(0);
  const [safariTriviaIdx, setSafariTriviaIdx] = useState(0);
  const [ridesTried, setRidesTried] = useState<ParkAttractionId[]>([]);
  const [celebrating, setCelebrating] = useState(false);
  const [vipModalOpen, setVipModalOpen] = useState(false);
  const [unlockReason, setUnlockReason] = useState<'coaster' | 'stars'>('stars');

  // Google Maps-style Camera State
  const [cameraMode, setCameraMode] = useState<CameraMode>('follow');
  const [resetCamTick, setResetCamTick] = useState(0);

  const joystickVecRef = useRef({ x: 0, y: 0 });
  const playerPosRef = useRef({ x: 0, z: 2.5 });
  const pendingActionRef = useRef<WalkAction | null>(null);
  const cameraModeRef = useRef<CameraMode>('follow');
  const rewardShownRef = useRef(false);
  const modalOriginPadRef = useRef<{
    position: [number, number];
    kind: PressurePlateTarget['kind'];
  } | null>(null);

  const handleAutoCloseModal = useCallback(() => {
    modalOriginPadRef.current = null;
    setSelectedProject(null);
    setSelectedCert(null);
    setInfoModal(null);
  }, []);

  const setMode = useCallback((mode: CameraMode) => {
    cameraModeRef.current = mode;
    setCameraMode(mode);
  }, []);

  const enterThemePark = useCallback(
    (initialAttraction: ParkAttractionId = 'explore') => {
      if (!portfolio.worldConfig.enableThemePark) return;
      setCollectibles(INITIAL_COLLECTIBLES.map((c) => ({ ...c, collected: false })));
      setStarsCollected(0);
      setScore(0);
      setSafariTriviaIdx(0);
      setRidesTried(initialAttraction === 'explore' ? [] : [initialAttraction]);
      setCelebrating(false);
      setVipModalOpen(false);
      rewardShownRef.current = false;
      setParkAttraction(initialAttraction);
      setParkActive(true);
      setMode(initialAttraction === 'explore' ? 'park-frame' : 'follow');
    },
    [portfolio.worldConfig.enableThemePark, setMode],
  );

  const exitThemePark = useCallback(() => {
    setParkActive(false);
    setParkAttraction('explore');
    setCelebrating(false);
    setVipModalOpen(false);
    setMode('follow');
    setResetCamTick((t) => t + 1);
  }, [setMode]);

  useEffect(() => {
    if (!portfolio.worldConfig.enableThemePark && parkActive) {
      exitThemePark();
    }
  }, [portfolio.worldConfig.enableThemePark, parkActive, exitThemePark]);

  const handleSelectAttraction = useCallback(
    (id: ParkAttractionId) => {
      setWalkTarget(null);
      pendingActionRef.current = null;
      setParkAttraction(id);
      if (id === 'explore' || id === 'safari-drive' || id === 'bumper') {
        setMode('free');
      } else {
        setMode('follow');
      }
      if (id !== 'explore') {
        setRidesTried((prev) => (prev.includes(id) ? prev : [...prev, id]));
      }
    },
    [setMode],
  );

  const triggerVipCelebration = useCallback((reason: 'coaster' | 'stars') => {
    setCelebrating(true);
    if (!rewardShownRef.current) {
      rewardShownRef.current = true;
      setUnlockReason(reason);
      window.setTimeout(() => {
        setVipModalOpen(true);
      }, 1050);
    }
  }, []);

  const incrementStarCount = useCallback(
    (points: number) => {
      setScore((s) => s + points);
      setStarsCollected((prev) => {
        const next = Math.min(10, prev + 1);
        if (next >= 10 && prev < 10) {
          triggerVipCelebration('stars');
        }
        return next;
      });
    },
    [triggerVipCelebration],
  );

  const handleCollectItem = useCallback(
    (id: string, kind: 'orb' | 'bug') => {
      setCollectibles((prev) =>
        prev.map((c) => (c.id === id ? { ...c, collected: true } : c)),
      );
      if (kind === 'orb') {
        incrementStarCount(100);
      } else {
        setScore((s) => s + 150);
      }
    },
    [incrementStarCount],
  );

  const handleCollectArenaStar = useCallback(() => {
    incrementStarCount(150);
  }, [incrementStarCount]);

  const handleCompleteCoasterLoop = useCallback(() => {
    setScore((s) => s + 300);
    triggerVipCelebration('coaster');
  }, [triggerVipCelebration]);

  const handleToggleOverview = useCallback(() => {
    if (parkActive && parkAttraction !== 'explore') {
      setParkAttraction('explore');
    }
    setMode(cameraModeRef.current === 'overview' ? 'follow' : 'overview');
  }, [parkActive, parkAttraction, setMode]);

  const handleResetCamera = useCallback(() => {
    if (parkActive && parkAttraction !== 'explore') {
      setParkAttraction('explore');
    }
    setMode('follow');
    setResetCamTick((t) => t + 1);
  }, [parkActive, parkAttraction, setMode]);

  const handleUserCameraInteract = useCallback(() => {
    if (cameraModeRef.current !== 'free') {
      setMode('free');
    }
  }, [setMode]);

  const handleResumeFollow = useCallback(() => {
    setCameraMode('follow');
  }, []);

  const executeAction = useCallback(
    (action: WalkAction) => {
      if (action.landmarkId) setActiveLandmark(action.landmarkId);
      if (action.kind === 'skills') {
        modalOriginPadRef.current = {
          position: [action.target[0], action.target[2]],
          kind: 'skills',
        };
        setInfoModal('skills');
      } else if (action.kind === 'project' && action.project) {
        modalOriginPadRef.current = {
          position: [action.target[0], action.target[2]],
          kind: 'project',
        };
        setSelectedProject(action.project);
      } else if (action.kind === 'cert' && action.cert) {
        modalOriginPadRef.current = {
          position: [action.target[0], action.target[2]],
          kind: 'cert',
        };
        setSelectedCert(action.cert);
      } else if (action.kind === 'experience') {
        modalOriginPadRef.current = {
          position: [action.target[0], action.target[2]],
          kind: 'experience',
        };
        setInfoModal('experience');
      } else if (action.kind === 'contact') {
        modalOriginPadRef.current = {
          position: [action.target[0], action.target[2]],
          kind: 'contact',
        };
        setInfoModal('contact');
      } else if (action.kind === 'minigame') {
        if (!parkActive) enterThemePark('explore');
      }
    },
    [enterThemePark, parkActive],
  );

  const handleWalkAndTrigger = useCallback(
    (action: WalkAction) => {
      if (parkActive && parkAttraction !== 'explore') {
        setParkAttraction('explore');
      }
      if (!parkActive && cameraModeRef.current !== 'follow') {
        setMode('follow');
      }
      if (action.landmarkId) setActiveLandmark(action.landmarkId);
      const dist = Math.hypot(
        playerPosRef.current.x - action.target[0],
        playerPosRef.current.z - action.target[2],
      );
      if (dist <= 1.25) {
        pendingActionRef.current = null;
        executeAction(action);
      } else {
        pendingActionRef.current = action;
        setWalkTarget(action.target);
      }
    },
    [executeAction, parkActive, parkAttraction, setMode],
  );

  const handleArrivedAtWalkTarget = useCallback(() => {
    setWalkTarget(null);
    const pending = pendingActionRef.current;
    if (pending) {
      pendingActionRef.current = null;
      executeAction(pending);
    }
  }, [executeAction]);

  const handleTeleportToLandmark = useCallback(
    (id: LandmarkId) => {
      const landmark = LANDMARKS.find((l) => l.id === id);
      if (!landmark) return;
      if (parkActive && parkAttraction !== 'explore') {
        setParkAttraction('explore');
      }
      if (!parkActive && cameraModeRef.current !== 'follow') {
        setMode('follow');
      }
      pendingActionRef.current = null;
      setActiveLandmark(id);
      setWalkTarget(landmark.position);
    },
    [parkActive, parkAttraction, setMode],
  );

  const handleToggleParkMode = useCallback(() => {
    if (parkActive) {
      exitThemePark();
    } else {
      setActiveLandmark('minigame');
      setWalkTarget([-10.5, 0, 9.5]);
      enterThemePark('explore');
    }
  }, [enterThemePark, exitThemePark, parkActive]);

  const handleTriggerPlate = useCallback(
    (plate: PressurePlateTarget | null) => {
      if (!plate) {
        setActivePlateId(null);
        return;
      }
      setActivePlateId(plate.id);
      if (plate.kind === 'skills') {
        setActiveLandmark('skills');
        modalOriginPadRef.current = { position: plate.position, kind: 'skills' };
        setInfoModal('skills');
      } else if (plate.kind === 'project' && plate.project) {
        setActiveLandmark('projects');
        modalOriginPadRef.current = { position: plate.position, kind: 'project' };
        setSelectedProject(plate.project);
      } else if (plate.kind === 'cert' && plate.cert) {
        setActiveLandmark('certifications');
        modalOriginPadRef.current = { position: plate.position, kind: 'cert' };
        setSelectedCert(plate.cert);
      } else if (plate.kind === 'experience') {
        setActiveLandmark('experience');
        modalOriginPadRef.current = { position: plate.position, kind: 'experience' };
        setInfoModal('experience');
      } else if (plate.kind === 'contact') {
        setActiveLandmark('contact');
        modalOriginPadRef.current = { position: plate.position, kind: 'contact' };
        setInfoModal('contact');
      } else if (plate.kind === 'minigame') {
        setActiveLandmark('minigame');
        if (!parkActive) enterThemePark('explore');
      }
    },
    [enterThemePark, parkActive],
  );

  if (routePath === '/admin') {
    return (
      <AdminDashboard
        portfolio={portfolio}
        onNavigatePortfolio={() => navigateTo('/')}
      />
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#CFE4F0]">
      <VoxelWorldCanvas
        profile={portfolio.profile}
        projects={portfolio.projects}
        certifications={portfolio.certifications}
        experience={portfolio.experience}
        worldConfig={portfolio.worldConfig}
        walkTarget={walkTarget}
        onWalkToPoint={(pt) => {
          if (parkActive && parkAttraction !== 'explore') {
            setParkAttraction('explore');
          }
          if (!parkActive && cameraModeRef.current === 'overview') {
            setMode('follow');
          }
          pendingActionRef.current = null;
          setWalkTarget(pt);
        }}
        onClearWalkTarget={() => {
          pendingActionRef.current = null;
          setWalkTarget(null);
        }}
        onArrivedAtWalkTarget={handleArrivedAtWalkTarget}
        joystickVecRef={joystickVecRef}
        playerPosRef={playerPosRef}
        activePlateId={activePlateId}
        onTriggerPlate={handleTriggerPlate}
        onWalkAndTrigger={handleWalkAndTrigger}
        parkActive={parkActive}
        parkAttraction={parkAttraction}
        celebrating={celebrating}
        collectibles={collectibles}
        onCollectItem={handleCollectItem}
        onCollectArenaStar={handleCollectArenaStar}
        onSelectAttraction={handleSelectAttraction}
        onCompleteCoasterLoop={handleCompleteCoasterLoop}
        onTriviaChange={setSafariTriviaIdx}
        cameraModeRef={cameraModeRef}
        resetCamTick={resetCamTick}
        onUserCameraInteract={handleUserCameraInteract}
        onResumeFollow={handleResumeFollow}
        projectPage={projectPage}
        onProjectPageChange={setProjectPage}
        certPage={certPage}
        onCertPageChange={setCertPage}
        modalOriginPadRef={modalOriginPadRef}
        onAutoCloseModal={handleAutoCloseModal}
        activeZone={activeZone}
        onZoneChange={setActiveZone}
      />

      <MinimalHud
        profile={portfolio.profile}
        worldConfig={portfolio.worldConfig}
        activeLandmark={activeLandmark}
        onTeleportToLandmark={handleTeleportToLandmark}
        onOpenAllProjects={() => {
          modalOriginPadRef.current = null;
          setProjectPage(0);
          const ordered = getOrderedArcadeProjects(portfolio.projects);
          setSelectedProject(ordered[0] ?? null);
        }}
        onOpenAdmin={() => navigateTo('/admin')}
        parkActive={parkActive}
        parkAttraction={parkAttraction}
        onSelectAttraction={handleSelectAttraction}
        starsCollected={starsCollected}
        score={score}
        safariTriviaIdx={safariTriviaIdx}
        onToggleParkMode={handleToggleParkMode}
        cameraMode={cameraMode}
        onToggleOverview={handleToggleOverview}
        onResetCamera={handleResetCamera}
      />

      <MobileJoystick joystickVecRef={joystickVecRef} />

      <ProjectGlassModal
        project={selectedProject}
        projects={portfolio.projects}
        githubHandle={portfolio.profile.githubHandle}
        currentPage={projectPage}
        onPageChange={setProjectPage}
        onSelectProject={setSelectedProject}
        onClose={() => {
          modalOriginPadRef.current = null;
          setSelectedProject(null);
        }}
      />

      <CertGlassModal
        cert={selectedCert}
        certifications={portfolio.certifications}
        recipientName={portfolio.profile.name}
        currentPage={certPage}
        onPageChange={setCertPage}
        onSelectCert={setSelectedCert}
        onClose={() => {
          modalOriginPadRef.current = null;
          setSelectedCert(null);
        }}
      />

      <InfoGlassModal
        type={infoModal}
        profile={portfolio.profile}
        skillGroups={portfolio.skillGroups}
        education={portfolio.education}
        experience={portfolio.experience}
        onClose={() => {
          modalOriginPadRef.current = null;
          setInfoModal(null);
        }}
      />

      <VipRecruiterModal
        open={vipModalOpen}
        unlockReason={unlockReason}
        score={score}
        starsCollected={starsCollected}
        ridesCount={Math.max(1, ridesTried.length)}
        onKeepRiding={() => {
          setVipModalOpen(false);
          setCelebrating(false);
        }}
        onExitPark={exitThemePark}
        onClose={() => {
          setVipModalOpen(false);
          setCelebrating(false);
        }}
      />
    </div>
  );
}
