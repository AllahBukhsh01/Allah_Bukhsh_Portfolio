import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  CertificationItem,
  ExperienceItem,
  ParkAttractionId,
  ProfileSettings,
  ProjectItem,
  WorldConfig,
} from '../../data/portfolioData';
import { VoxelEnvironment } from './VoxelEnvironment';
import {
  buildPressurePlates,
  VoxelLandmarks,
  type ActivePortfolioZone,
  type PressurePlateTarget,
  type WalkAction,
} from './VoxelLandmarks';
import { type CameraMode, VoxelCharacter } from './VoxelCharacter';
import { MiniGameSystem, type CollectibleSpawn } from './MiniGameSystem';
import { ThemeParkDecorations } from './ThemeParkDecorations';
import { ThemeParkRides } from './ThemeParkRides';
import { getResponsiveCameraMetrics } from './responsiveCamera';

THREE.setConsoleFunction((type, message, ...params) => {
  if (
    type === 'warn' &&
    typeof message === 'string' &&
    message.includes('Clock: This module has been deprecated')
  ) {
    return;
  }
  const logger =
    type === 'error' ? console.error : type === 'warn' ? console.warn : console.log;
  logger(message, ...params);
});

interface VoxelWorldCanvasProps {
  profile: ProfileSettings;
  projects: ProjectItem[];
  certifications: CertificationItem[];
  experience: ExperienceItem[];
  worldConfig: WorldConfig;
  walkTarget: [number, number, number] | null;
  onWalkToPoint: (point: [number, number, number]) => void;
  onClearWalkTarget: () => void;
  onArrivedAtWalkTarget: () => void;
  joystickVecRef: React.MutableRefObject<{ x: number; y: number }>;
  playerPosRef: React.MutableRefObject<{ x: number; z: number }>;
  activePlateId: string | null;
  onTriggerPlate: (plate: PressurePlateTarget | null) => void;
  onWalkAndTrigger: (action: WalkAction) => void;
  parkActive: boolean;
  parkAttraction: ParkAttractionId;
  celebrating: boolean;
  collectibles: CollectibleSpawn[];
  onCollectItem: (id: string, kind: 'orb' | 'bug') => void;
  onCollectArenaStar: () => void;
  onSelectAttraction: (id: ParkAttractionId) => void;
  onCompleteCoasterLoop: () => void;
  onTriviaChange: (idx: number) => void;
  cameraModeRef: React.MutableRefObject<CameraMode>;
  resetCamTick: number;
  onUserCameraInteract: () => void;
  onResumeFollow: () => void;
  projectPage: number;
  onProjectPageChange: (page: number) => void;
  certPage: number;
  onCertPageChange: (page: number) => void;
  modalOriginPadRef: React.MutableRefObject<{
    position: [number, number];
    kind: PressurePlateTarget['kind'];
  } | null>;
  onAutoCloseModal: () => void;
  activeZone: ActivePortfolioZone;
  onZoneChange: (zone: ActivePortfolioZone) => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function DaylightEnvironment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = new RoomEnvironment();
    const target = pmrem.fromScene(env, 0.04);
    scene.environment = target.texture;
    return () => {
      scene.environment = null;
      target.dispose();
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

function ResponsiveCameraRig({
  paused,
}: {
  paused: boolean;
}) {
  const { camera, size } = useThree();
  useEffect(() => {
    if (paused) return;
    const pCam = camera as THREE.PerspectiveCamera;
    const { baseFov } = getResponsiveCameraMetrics(size.width, size.height);
    if (Math.abs(pCam.fov - baseFov) > 0.1) {
      pCam.fov = baseFov;
      pCam.updateProjectionMatrix();
    }
  }, [camera, paused, size.width, size.height]);
  return null;
}

export function VoxelWorldCanvas({
  profile,
  projects,
  certifications,
  experience,
  worldConfig,
  walkTarget,
  onWalkToPoint,
  onClearWalkTarget,
  onArrivedAtWalkTarget,
  joystickVecRef,
  playerPosRef,
  activePlateId,
  onTriggerPlate,
  onWalkAndTrigger,
  parkActive,
  parkAttraction,
  celebrating,
  collectibles,
  onCollectItem,
  onCollectArenaStar,
  onSelectAttraction,
  onCompleteCoasterLoop,
  onTriviaChange,
  cameraModeRef,
  resetCamTick,
  onUserCameraInteract,
  onResumeFollow,
  projectPage,
  onProjectPageChange,
  certPage,
  onCertPageChange,
  modalOriginPadRef,
  onAutoCloseModal,
  activeZone,
  onZoneChange,
}: VoxelWorldCanvasProps) {
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768,
  );
  const [contextLost, setContextLost] = useState(false);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);
  const controlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null);
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
  const initialCam = useMemo(
    () =>
      getResponsiveCameraMetrics(
        typeof window !== 'undefined' ? window.innerWidth : 1280,
        typeof window !== 'undefined' ? window.innerHeight : 720,
      ),
    [],
  );

  const pressurePlates = useMemo(
    () =>
      buildPressurePlates(
        projects,
        certifications,
        worldConfig.enableThemePark,
        projectPage,
        certPage,
      ),
    [projects, certifications, worldConfig.enableThemePark, projectPage, certPage],
  );

  const isRiding = parkActive && parkAttraction !== 'explore';
  const isParkFreeRoam =
    parkActive &&
    (parkAttraction === 'explore' ||
      parkAttraction === 'safari-drive' ||
      parkAttraction === 'bumper');
  const isCinematicRide =
    parkActive &&
    (parkAttraction === 'coaster' ||
      parkAttraction === 'ferris' ||
      parkAttraction === 'safari-auto');

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      document.body.style.cursor = 'auto';
    };
  }, []);

  if (contextLost) {
    return (
      <div className="fixed inset-0 z-0 bg-[#CFE4F0] flex items-center justify-center">
        <p className="text-sm font-mono text-slate-700">
          Restoring golden-hour 3D stylized world...
        </p>
      </div>
    );
  }

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="fixed inset-0 z-0 bg-gradient-to-b from-[#B9D8EC] via-[#CFE4F0] to-[#F3E5D0] select-none"
    >
      <Canvas
        shadows={isSoftwareGl ? false : 'percentage'}
        dpr={isSoftwareGl ? 1 : isMobile ? [1, 1.5] : [1, 2]}
        camera={{
          position: [
            initialCam.followOffset[0],
            initialCam.followOffset[1],
            2.5 + initialCam.followOffset[2],
          ],
          fov: initialCam.baseFov,
          near: 0.5,
          far: 160,
        }}
        gl={{
          antialias: !isSoftwareGl,
          logarithmicDepthBuffer: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 0.96,
        }}
        onCreated={({ gl }) => {
          gl.shadowMap.type = THREE.PCFShadowMap;
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setContextLost(true);
          });
          gl.domElement.addEventListener('webglcontextrestored', () => {
            setContextLost(false);
          });
        }}
      >
        <ResponsiveCameraRig
          paused={parkActive && (parkAttraction === 'coaster' || parkAttraction === 'ferris')}
        />
        <color attach="background" args={['#CDE3F0']} />
        <fog attach="fog" args={['#D3E7F2', 52, 125]} />

        {/* Rich Golden-Hour Lighting */}
        <hemisphereLight args={['#FDE6C4', '#8B6D52', 0.58]} />
        <directionalLight
          ref={sunLightRef}
          position={[18, 17, 11]}
          intensity={worldConfig.sunlightIntensity ?? 1.85}
          color="#FFDFA8"
          castShadow={!isSoftwareGl}
          shadow-mapSize-width={isMobile ? 1024 : 2048}
          shadow-mapSize-height={isMobile ? 1024 : 2048}
          shadow-camera-near={2}
          shadow-camera-far={65}
          shadow-camera-left={-20}
          shadow-camera-right={20}
          shadow-camera-top={20}
          shadow-camera-bottom={-20}
          shadow-bias={-0.0005}
          shadow-normalBias={0.025}
        />
        <directionalLight
          position={[-14, 9, -15]}
          intensity={0.35}
          color="#7CC6E8"
        />

        <DaylightEnvironment />

        {!isSoftwareGl && (
          <ContactShadows
            position={[0, 0.008, 0]}
            opacity={0.3}
            scale={48}
            blur={2.2}
            far={9}
            resolution={isMobile ? 256 : 512}
            frames={isMobile ? 1 : 2}
          />
        )}

        <OrbitControls
          ref={controlsRef}
          makeDefault
          enabled={!isCinematicRide}
          enableDamping
          dampingFactor={0.07}
          enableRotate
          enablePan
          screenSpacePanning={false}
          enableZoom
          minDistance={6}
          maxDistance={78}
          minPolarAngle={0.18}
          maxPolarAngle={Math.PI / 2.15}
          mouseButtons={{
            LEFT: THREE.MOUSE.ROTATE,
            MIDDLE: THREE.MOUSE.DOLLY,
            RIGHT: THREE.MOUSE.PAN,
          }}
          touches={{
            ONE: THREE.TOUCH.ROTATE,
            TWO: THREE.TOUCH.DOLLY_PAN,
          }}
          target={[0, 0.85, 2.5]}
          onStart={onUserCameraInteract}
        />

        <VoxelEnvironment
          isMobile={isMobile}
          onWalkToPoint={onWalkToPoint}
        />

        <VoxelLandmarks
          profile={profile}
          projects={projects}
          certifications={certifications}
          experience={experience}
          worldConfig={worldConfig}
          activePlateId={activePlateId}
          activeZone={activeZone}
          miniGameActive={parkActive}
          projectPage={projectPage}
          onProjectPageChange={onProjectPageChange}
          certPage={certPage}
          onCertPageChange={onCertPageChange}
          onWalkAndTrigger={onWalkAndTrigger}
        />

        {parkActive && worldConfig.enableThemePark && (
          <>
            <ThemeParkDecorations celebrating={celebrating} />
            <ThemeParkRides
              activeAttraction={parkAttraction}
              joystickVecRef={joystickVecRef}
              playerPosRef={playerPosRef}
              onSelectAttraction={onSelectAttraction}
              onCompleteCoasterLoop={onCompleteCoasterLoop}
              onTriviaChange={onTriviaChange}
              onCollectArenaStar={onCollectArenaStar}
              avatarUrl={profile.avatarGlbUrl}
            />
          </>
        )}

        <MiniGameSystem
          active={parkActive && worldConfig.enableThemePark}
          celebrating={celebrating}
          collectibles={collectibles}
          playerPosRef={playerPosRef}
          onCollectItem={onCollectItem}
        />

        <VoxelCharacter
          pressurePlates={pressurePlates}
          walkTarget={walkTarget}
          onClearWalkTarget={onClearWalkTarget}
          onArrivedAtWalkTarget={onArrivedAtWalkTarget}
          joystickVecRef={joystickVecRef}
          playerPosRef={playerPosRef}
          activePlateId={activePlateId}
          onTriggerPlate={onTriggerPlate}
          sunLightRef={sunLightRef}
          controlsRef={controlsRef}
          cameraModeRef={cameraModeRef}
          resetCamTick={resetCamTick}
          onResumeFollow={onResumeFollow}
          parkActive={parkActive}
          isParkFreeRoam={isParkFreeRoam}
          isRiding={isRiding}
          isSkyRide={isRiding}
          avatarUrl={profile.avatarGlbUrl}
          modalOriginPadRef={modalOriginPadRef}
          onAutoCloseModal={onAutoCloseModal}
          onZoneChange={onZoneChange}
        />
      </Canvas>
    </div>
  );
}
