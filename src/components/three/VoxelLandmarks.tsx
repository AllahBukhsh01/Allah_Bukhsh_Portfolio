import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { ProjectedHtml } from './ProjectedHtml';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type {
  CertificationItem,
  ExperienceItem,
  LandmarkId,
  ProfileSettings,
  ProjectItem,
  WorldConfig,
} from '../../data/portfolioData';
import { buildVoxelTextPositions } from './voxelAlphabet';
import {
  createCertPlaqueTexture,
  createKioskBillboardTexture,
} from './voxelTextures';

export interface PressurePlateTarget {
  id: string;
  position: [number, number];
  radius: number;
  kind: 'skills' | 'project' | 'cert' | 'experience' | 'contact' | 'minigame';
  project?: ProjectItem;
  cert?: CertificationItem;
}

export interface WalkAction {
  target: [number, number, number];
  kind: 'landmark' | 'skills' | 'project' | 'cert' | 'experience' | 'contact' | 'minigame';
  landmarkId?: LandmarkId;
  project?: ProjectItem;
  cert?: CertificationItem;
}

export type ActivePortfolioZone = 'projects' | 'certifications' | null;

interface VoxelLandmarksProps {
  profile: ProfileSettings;
  projects: ProjectItem[];
  certifications: CertificationItem[];
  experience: ExperienceItem[];
  worldConfig: WorldConfig;
  activePlateId: string | null;
  activeZone: ActivePortfolioZone;
  miniGameActive: boolean;
  projectPage: number;
  onProjectPageChange: (page: number) => void;
  certPage: number;
  onCertPageChange: (page: number) => void;
  onWalkAndTrigger: (action: WalkAction) => void;
}

export const ZONE_PAGE_SIZE = 5;

export const FEATURED_KIOSK_LAYOUT: {
  kioskPos: [number, number, number];
  platePos: [number, number];
  rotY: number;
}[] = [
  { kioskPos: [-4.8, 0, -13.2], platePos: [-3.4, -13.1], rotY: Math.PI / 2.8 },
  { kioskPos: [-3.1, 0, -17.4], platePos: [-2.3, -15.8], rotY: Math.PI / 5.5 },
  { kioskPos: [0.0, 0, -18.8], platePos: [0.0, -16.9], rotY: 0 },
  { kioskPos: [3.1, 0, -17.4], platePos: [2.3, -15.8], rotY: -Math.PI / 5.5 },
  { kioskPos: [4.8, 0, -13.2], platePos: [3.4, -13.1], rotY: -Math.PI / 2.8 },
];

export const CERT_STAND_LAYOUT: {
  standPos: [number, number, number];
  platePos: [number, number];
  rotY: number;
}[] = [
  { standPos: [12.3, 0, -8.1], platePos: [13.6, -8.5], rotY: Math.PI / 2.4 },
  { standPos: [12.7, 0, -11.5], platePos: [13.8, -10.9], rotY: Math.PI / 4 },
  { standPos: [15.4, 0, -13.1], platePos: [15.4, -11.6], rotY: 0 },
  { standPos: [18.1, 0, -11.5], platePos: [17.0, -10.9], rotY: -Math.PI / 4 },
  { standPos: [18.5, 0, -8.1], platePos: [17.2, -8.5], rotY: -Math.PI / 2.4 },
];

export function getOrderedArcadeProjects(projects: ProjectItem[]): ProjectItem[] {
  const featured = projects.filter((p) => p.featured);
  const featuredIds = new Set(featured.map((p) => p.id));
  const rest = projects.filter((p) => !featuredIds.has(p.id));
  return [...featured, ...rest];
}

export function getPagedSlice<T>(
  items: T[],
  page: number,
  pageSize = ZONE_PAGE_SIZE,
): { slice: T[]; currentPage: number; totalPages: number } {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const currentPage = Math.max(0, Math.min(page, totalPages - 1));
  const start = currentPage * pageSize;
  return {
    slice: items.slice(start, start + pageSize),
    currentPage,
    totalPages,
  };
}

export function buildPressurePlates(
  projects: ProjectItem[],
  certifications: CertificationItem[],
  enableThemePark: boolean,
  projectPage = 0,
  certPage = 0,
): PressurePlateTarget[] {
  const orderedProjects = getOrderedArcadeProjects(projects);
  const { slice: arcadeProjects } = getPagedSlice(orderedProjects, projectPage, ZONE_PAGE_SIZE);
  const { slice: pavilionCerts } = getPagedSlice(certifications, certPage, ZONE_PAGE_SIZE);

  const plates: PressurePlateTarget[] = [
    {
      id: 'plate-skills',
      position: [-10.4, -1.6],
      radius: 1.05,
      kind: 'skills',
    },
    ...arcadeProjects.map((project, idx) => ({
      id: `plate-proj-${project.id}`,
      position: FEATURED_KIOSK_LAYOUT[idx].platePos,
      radius: 0.95,
      kind: 'project' as const,
      project,
    })),
    ...pavilionCerts.map((cert, idx) => ({
      id: `plate-cert-${cert.id}`,
      position: CERT_STAND_LAYOUT[idx].platePos,
      radius: 0.92,
      kind: 'cert' as const,
      cert,
    })),
    {
      id: 'plate-experience',
      position: [10.6, 0.0],
      radius: 1.1,
      kind: 'experience',
    },
    {
      id: 'plate-contact',
      position: [11.4, 8.0],
      radius: 1.1,
      kind: 'contact',
    },
  ];

  if (enableThemePark) {
    plates.push({
      id: 'plate-minigame',
      position: [-10.5, 9.5],
      radius: 1.1,
      kind: 'minigame',
    });
  }

  return plates;
}

function useUploadedTexture(url?: string): THREE.Texture | null {
  const [loadedTex, setLoadedTex] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    const clean = (url || '').trim();
    if (!clean) {
      setLoadedTex(null);
      return;
    }

    let cancelled = false;
    let created: THREE.Texture | null = null;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      clean,
      (tex) => {
        if (cancelled) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        created = tex;
        setLoadedTex(tex);
      },
      undefined,
      () => {
        if (!cancelled) setLoadedTex(null);
      },
    );

    return () => {
      cancelled = true;
      if (created) created.dispose();
    };
  }, [url]);

  return loadedTex;
}

function ZoneSignpost({
  position,
  label,
  subtitle,
  onClick,
}: {
  position: [number, number, number];
  label: string;
  subtitle: string;
  onClick: () => void;
}) {
  return (
    <ProjectedHtml
      position={position}
      center
      distanceFactor={14}
      zIndexRange={[10, 0]}
      style={{ pointerEvents: 'auto', willChange: 'transform', backfaceVisibility: 'hidden' }}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        className="group flex flex-col items-center max-w-[224px] px-2.5 py-1 rounded-xl bg-white/92 border border-teal-500/35 shadow-sm hover:bg-teal-600 hover:border-teal-600 hover:scale-105 transition-all cursor-pointer"
      >
        <span className="w-full text-center text-[11px] font-display font-bold text-slate-800 group-hover:text-white whitespace-nowrap truncate">
          {label}
        </span>
        <span className="w-full text-center text-[9.5px] font-medium text-teal-700 group-hover:text-teal-100 whitespace-nowrap truncate">
          {subtitle}
        </span>
      </button>
    </ProjectedHtml>
  );
}

function ZonePageSwitcher({
  position,
  currentPage,
  totalPages,
  onPageChange,
  labelPrefix,
}: {
  position: [number, number, number];
  currentPage: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  labelPrefix: string;
}) {
  if (totalPages <= 1) return null;

  return (
    <ProjectedHtml
      position={position}
      center
      distanceFactor={10}
      zIndexRange={[10, 0]}
      style={{ pointerEvents: 'auto', willChange: 'transform', backfaceVisibility: 'hidden' }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xl bg-white/95 border border-teal-500/45 shadow-md"
      >
        <button
          type="button"
          onClick={() => onPageChange((currentPage - 1 + totalPages) % totalPages)}
          aria-label={`Previous ${labelPrefix} page`}
          className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-stone-100 hover:bg-teal-600 hover:text-white text-slate-700 text-[11px] font-bold transition-colors cursor-pointer"
        >
          ◀
        </button>
        <span className="px-1.5 text-[10.5px] font-mono font-semibold text-slate-700 whitespace-nowrap tabular-nums">
          Page {currentPage + 1} / {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange((currentPage + 1) % totalPages)}
          aria-label={`Next ${labelPrefix} page`}
          className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-stone-100 hover:bg-teal-600 hover:text-white text-slate-700 text-[11px] font-bold transition-colors cursor-pointer"
        >
          ▶
        </button>
      </div>
    </ProjectedHtml>
  );
}

function GlowingInteractivePad({
  position,
  color,
  isActive,
  hintLabel = 'Step or Click',
  onClick,
}: {
  position: [number, number];
  color: string;
  isActive: boolean;
  hintLabel?: string;
  onClick: () => void;
}) {
  const padRef = useRef<THREE.Group>(null);
  const pulseRingRef = useRef<THREE.Mesh>(null);
  const beaconRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);

    if (padRef.current) {
      const targetScale = hovered ? 1.12 : 1;
      const targetY = hovered ? 0.09 : 0.05;
      const nextS = THREE.MathUtils.damp(padRef.current.scale.x, targetScale, 9, dt);
      padRef.current.scale.setScalar(nextS);
      padRef.current.position.y = THREE.MathUtils.damp(
        padRef.current.position.y,
        targetY,
        9,
        dt,
      );
    }

    if (pulseRingRef.current) {
      const cycle = (t * 0.9) % 1;
      const s = 0.95 + cycle * 0.65;
      pulseRingRef.current.scale.set(s, s, 1);
      const mat = pulseRingRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - cycle) * 0.72;
    }

    if (beaconRef.current) {
      beaconRef.current.position.y = 0.58 + Math.sin(t * 2.8) * 0.1;
      beaconRef.current.rotation.y += dt * 1.8;
    }
  });

  return (
    <group
      ref={padRef}
      position={[position[0], 0.05, position[1]]}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onClick();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Sleek Circular Beveled Slate Base */}
      <mesh receiveShadow>
        <cylinderGeometry args={[0.78, 0.84, 0.09, 28]} />
        <meshStandardMaterial color="#334155" roughness={0.58} />
      </mesh>

      {/* Circular Glowing Interactive Disc */}
      <mesh position={[0, isActive ? 0.03 : 0.06, 0]}>
        <cylinderGeometry args={[0.58, 0.6, 0.07, 28]} />
        <meshStandardMaterial
          color={color}
          emissive="#14B8A6"
          emissiveIntensity={hovered || isActive ? 0.95 : 0.45}
          roughness={0.32}
        />
      </mesh>

      {/* Pulsing Circular Neon-Teal Halo */}
      <mesh
        ref={pulseRingRef}
        position={[0, 0.05, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[0.76, 0.92, 32]} />
        <meshBasicMaterial
          color="#14B8A6"
          transparent
          opacity={0.6}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* Bobbing Smooth Indicator Gem */}
      <mesh ref={beaconRef} position={[0, 0.58, 0]}>
        <icosahedronGeometry args={[0.15, 0]} />
        <meshStandardMaterial
          color="#14B8A6"
          emissive="#2DD4BF"
          emissiveIntensity={0.85}
          roughness={0.2}
        />
      </mesh>

      {/* Hover Tooltip */}
      {hovered && (
        <ProjectedHtml
          position={[0, 1.05, 0]}
          center
          distanceFactor={14}
          zIndexRange={[10, 0]}
          style={{ pointerEvents: 'none', willChange: 'transform', backfaceVisibility: 'hidden' }}
        >
          <div className="max-w-[180px] truncate px-2.5 py-1 rounded-full bg-slate-900/90 text-white text-[10px] font-medium shadow whitespace-nowrap">
            {hintLabel}
          </div>
        </ProjectedHtml>
      )}
    </group>
  );
}

function SpawnPlazaStatusPlaque({
  profile,
  currentCompany,
}: {
  profile: ProfileSettings;
  currentCompany: string;
}) {
  const mode = profile.statusBadgeMode ?? 'company';
  const activeUrl =
    mode === 'company'
      ? (profile.companyLogoUrl || '').trim()
      : mode === 'open_to_work'
        ? (profile.openToWorkBadgeUrl || '').trim()
        : '';
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [activeUrl, mode]);

  if (mode === 'hidden') return null;

  const rawLabel = (profile.statusBadgeLabel ?? '').trim();
  const isCompanyPhrase = /^(currently at|working at|at)$/i.test(rawLabel);
  const shortLabel =
    mode === 'company'
      ? rawLabel || 'Currently at'
      : rawLabel && !isCompanyPhrase
        ? rawLabel
        : 'Availability';
  const primaryTitle =
    mode === 'company'
      ? currentCompany || 'Arcana Info'
      : profile.availabilityStatus || 'Open to AI Engineering Roles';

  return (
    <ProjectedHtml
      position={[0, 4.45, 0.15]}
      center
      distanceFactor={11}
      zIndexRange={[10, 0]}
      style={{ pointerEvents: 'auto', willChange: 'transform', backfaceVisibility: 'hidden' }}
    >
      <div className="inline-flex items-center gap-3 px-3.5 py-2 rounded-2xl bg-white/95 shadow-md border border-slate-200/80">
        {activeUrl && !imgFailed ? (
          <div className="w-12 h-12 rounded-full overflow-hidden flex-shrink-0 shadow-sm">
            <img
              src={activeUrl}
              alt={primaryTitle}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover scale-[1.48] select-none"
            />
          </div>
        ) : (
          <div className="w-12 h-12 rounded-full overflow-hidden flex-shrink-0 shadow-sm bg-teal-600/10 flex items-center justify-center text-teal-800 text-[11px] font-display font-bold whitespace-nowrap">
            {mode === 'company' ? 'WORK' : 'OPEN'}
          </div>
        )}

        <div className="border-l border-slate-200 pl-3 flex flex-col justify-center">
          <span className="whitespace-nowrap text-xs font-medium text-slate-500 leading-tight">
            {shortLabel}
          </span>
          <span className="whitespace-nowrap text-sm font-semibold text-slate-900 leading-tight">
            {primaryTitle}
          </span>
        </div>
      </div>
    </ProjectedHtml>
  );
}

function SpawnPlazaSignage({
  profile,
  currentCompany,
  accentColor,
}: {
  profile: ProfileSettings;
  currentCompany: string;
  accentColor: string;
}) {
  const nameMeshRef = useRef<THREE.InstancedMesh>(null);
  const roleMeshRef = useRef<THREE.InstancedMesh>(null);

  const safeName = (profile.name || 'ALLAH BUKHSH').trim().toUpperCase().slice(0, 42);
  const safeRole = (profile.role || 'AI ENGINEER').trim().toUpperCase().slice(0, 48);

  const nameLayout = useMemo(
    () => buildVoxelTextPositions(safeName, 0.145),
    [safeName],
  );
  const roleLayout = useMemo(
    () => buildVoxelTextPositions(safeRole, 0.105),
    [safeRole],
  );

  // Side pillars sit at x = ±3.95 with radius 0.28 -> max clear span is ~7.34 units.
  // Scale long names/headlines down dynamically so text stays cleanly framed inside the wall.
  const maxNameWallWidth = 6.5;
  const maxRoleWallWidth = 6.8;
  const nameScale =
    nameLayout.totalWidth > 0
      ? Math.min(1, maxNameWallWidth / nameLayout.totalWidth)
      : 1;
  const roleScale =
    roleLayout.totalWidth > 0
      ? Math.min(1, maxRoleWallWidth / roleLayout.totalWidth)
      : 1;

  const { nameGeo, roleGeo } = useMemo(() => {
    const nGeo = new RoundedBoxGeometry(0.136, 0.136, 0.25, 2, 0.025);
    const rGeo = new RoundedBoxGeometry(0.098, 0.098, 0.18, 2, 0.02);
    return { nameGeo: nGeo, roleGeo: rGeo };
  }, []);

  useEffect(() => {
    return () => {
      nameGeo.dispose();
      roleGeo.dispose();
    };
  }, [nameGeo, roleGeo]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (nameMeshRef.current && nameLayout.blocks.length > 0) {
      nameLayout.blocks.forEach((b, i) => {
        dummy.position.set(b.x, b.y, b.z);
        dummy.updateMatrix();
        nameMeshRef.current!.setMatrixAt(i, dummy.matrix);
      });
      nameMeshRef.current.instanceMatrix.needsUpdate = true;
      nameMeshRef.current.computeBoundingSphere();
    }
    if (roleMeshRef.current && roleLayout.blocks.length > 0) {
      roleLayout.blocks.forEach((b, i) => {
        dummy.position.set(b.x, b.y, b.z);
        dummy.updateMatrix();
        roleMeshRef.current!.setMatrixAt(i, dummy.matrix);
      });
      roleMeshRef.current.instanceMatrix.needsUpdate = true;
      roleMeshRef.current.computeBoundingSphere();
    }
  }, [nameLayout, roleLayout]);

  return (
    <group position={[0, 0, -2.5]}>
      <SpawnPlazaStatusPlaque profile={profile} currentCompany={currentCompany} />

      {/* Sleek Beveled Slate & Sandstone Plinth */}
      <RoundedBox
        args={[8.8, 0.44, 1.9]}
        radius={0.14}
        smoothness={4}
        position={[0, 0.22, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#3E4C5E" roughness={0.7} />
      </RoundedBox>
      <RoundedBox
        args={[7.9, 0.26, 1.35]}
        radius={0.09}
        smoothness={4}
        position={[0, 0.56, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#EFE6D5" roughness={0.68} />
      </RoundedBox>

      {/* Solid Deep Slate-Navy Architectural Backing Plaque (+0.04 Z forward from rear wall frame) */}
      <RoundedBox
        args={[7.58, 1.88, 0.28]}
        radius={0.11}
        smoothness={4}
        position={[0, 1.6, -0.14]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#1E293B" roughness={0.62} metalness={0.12} />
      </RoundedBox>
      <RoundedBox
        args={[7.66, 0.1, 0.34]}
        radius={0.04}
        smoothness={3}
        position={[0, 2.54, -0.18]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#334155" roughness={0.55} metalness={0.15} />
      </RoundedBox>

      {/* Smooth Cylindrical Slate Pillars with Accent Sphere Finials */}
      {[-3.95, 3.95].map((x) => (
        <group key={`plinth-col-${x}`} position={[x, 0, 0]}>
          <mesh position={[0, 1.25, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.24, 0.28, 2.5, 16]} />
            <meshStandardMaterial color="#475569" roughness={0.65} />
          </mesh>
          <mesh position={[0, 2.6, 0]} castShadow>
            <sphereGeometry args={[0.32, 16, 14]} />
            <meshStandardMaterial color={accentColor} roughness={0.45} />
          </mesh>
        </group>
      ))}

      {/* 3D Beveled Letters: Name (Auto-Fitted) */}
      {nameLayout.blocks.length > 0 && (
        <instancedMesh
          key={`name-inst-${safeName}`}
          ref={nameMeshRef}
          args={[nameGeo, undefined, nameLayout.blocks.length]}
          position={[0, 1.5 + (1 - nameScale) * 0.16, 0.14]}
          scale={[nameScale, nameScale, 1]}
          castShadow
        >
          <meshStandardMaterial
            color={accentColor}
            emissive={accentColor}
            emissiveIntensity={0.24}
            roughness={0.38}
          />
        </instancedMesh>
      )}

      {/* Warm Terracotta 3D Beveled Letters: Role (Auto-Fitted) */}
      {roleLayout.blocks.length > 0 && (
        <instancedMesh
          key={`role-inst-${safeRole}`}
          ref={roleMeshRef}
          args={[roleGeo, undefined, roleLayout.blocks.length]}
          position={[0, 0.85 + (1 - roleScale) * 0.12, 0.18]}
          scale={[roleScale, roleScale, 1]}
          castShadow
        >
          <meshStandardMaterial
            color="#C95B42"
            emissive="#C95B42"
            emissiveIntensity={0.14}
            roughness={0.44}
          />
        </instancedMesh>
      )}
    </group>
  );
}

function AILabLandmark({
  isActive,
  accentColor,
  onTrigger,
}: {
  isActive: boolean;
  accentColor: string;
  onTrigger: () => void;
}) {
  const dishRef = useRef<THREE.Group>(null);
  const totemsRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    if (dishRef.current) dishRef.current.rotation.y += dt * 0.9;
    if (totemsRef.current) {
      totemsRef.current.rotation.y += dt * 0.45;
      totemsRef.current.position.y = 3.55 + Math.sin(state.clock.elapsedTime * 1.6) * 0.15;
    }
  });

  const totemColors = [accentColor, '#2563EB', '#C95B42', '#D97706', '#7C3AED'];

  return (
    <group>
      <group
        position={[-13.8, 0, -3.6]}
        scale={hovered ? 1.03 : 1}
        onClick={(e) => {
          e.stopPropagation();
          onTrigger();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
      >
        <ZoneSignpost
          position={[0, 5.2, 0]}
          label="🧠 Technical Stack & Education"
          subtitle="Step on pad to explore"
          onClick={onTrigger}
        />
        <RoundedBox
          args={[3.4, 1.8, 3.2]}
          radius={0.28}
          smoothness={4}
          position={[0, 0.9, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color="#F2E9D8" roughness={0.68} />
        </RoundedBox>
        <RoundedBox
          args={[2.45, 0.9, 2.45]}
          radius={0.24}
          smoothness={4}
          position={[0, 2.18, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color={accentColor} roughness={0.5} />
        </RoundedBox>
        {/* Glowing Observatory Dome */}
        <mesh position={[0, 2.65, 0]} scale={[1.1, 0.8, 1.1]}>
          <sphereGeometry args={[0.72, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
          <meshStandardMaterial
            color="#99F6E4"
            emissive="#14B8A6"
            emissiveIntensity={0.58}
            roughness={0.18}
          />
        </mesh>
        {/* Sleek Glass Lab Doorway */}
        <RoundedBox
          args={[0.96, 1.35, 0.16]}
          radius={0.07}
          smoothness={3}
          position={[0.88, 0.72, 1.56]}
          castShadow
        >
          <meshStandardMaterial color="#334155" roughness={0.55} />
        </RoundedBox>

        {/* Smooth Satellite Dish */}
        <group ref={dishRef} position={[-0.75, 2.75, -0.55]}>
          <mesh position={[0, 0.25, 0]}>
            <cylinderGeometry args={[0.06, 0.08, 0.5, 12]} />
            <meshStandardMaterial color="#475569" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.55, 0]} rotation={[0.45, 0, 0]}>
            <sphereGeometry args={[0.32, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.45]} />
            <meshStandardMaterial color="#E58A6E" roughness={0.5} />
          </mesh>
        </group>

        {/* Orbiting Glossy AI Skill Orbs */}
        <group ref={totemsRef} position={[0, 3.55, 0]}>
          {totemColors.map((color, i) => {
            const angle = (i * Math.PI * 2) / totemColors.length;
            return (
              <mesh
                key={`${color}-${i}`}
                position={[Math.cos(angle) * 1.7, (i % 2) * 0.28, Math.sin(angle) * 1.7]}
                castShadow
              >
                <sphereGeometry args={[0.22, 16, 14]} />
                <meshStandardMaterial
                  color={color}
                  emissive={color}
                  emissiveIntensity={0.28}
                  roughness={0.3}
                />
              </mesh>
            );
          })}
        </group>
      </group>

      <GlowingInteractivePad
        position={[-10.4, -1.6]}
        color={accentColor}
        isActive={isActive}
        hintLabel="Click or Step: Skills Lab"
        onClick={onTrigger}
      />
    </group>
  );
}

function ProjectKioskStand({
  project,
  kioskPos,
  platePos,
  rotY,
  isActive,
  onTrigger,
}: {
  project: ProjectItem;
  kioskPos: [number, number, number];
  platePos: [number, number];
  rotY: number;
  isActive: boolean;
  onTrigger: () => void;
}) {
  const kioskRef = useRef<THREE.Group>(null);
  const canvasTex = useMemo(() => createKioskBillboardTexture(project), [project]);
  useEffect(() => () => canvasTex.dispose(), [canvasTex]);
  const uploadedTex = useUploadedTexture(project.thumbnailUrl);
  const displayTex = uploadedTex ?? canvasTex;
  const [hovered, setHovered] = useState(false);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (!kioskRef.current) return;
    const targetScale = hovered ? 1.07 : 1;
    const targetY = hovered ? 0.14 : 0;
    const nextScale = THREE.MathUtils.damp(kioskRef.current.scale.x, targetScale, 9, dt);
    kioskRef.current.scale.setScalar(nextScale);
    kioskRef.current.position.y = THREE.MathUtils.damp(
      kioskRef.current.position.y,
      targetY,
      9,
      dt,
    );
  });

  return (
    <group>
      <group
        ref={kioskRef}
        position={kioskPos}
        rotation={[0, rotY, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onTrigger();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
      >
        <RoundedBox
          args={[1.95, 0.96, 0.6]}
          radius={0.14}
          smoothness={4}
          position={[0, 0.48, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color="#3E4C5E" roughness={0.68} />
        </RoundedBox>
        <RoundedBox
          args={[1.98, 1.38, 0.22]}
          radius={0.09}
          smoothness={4}
          position={[0, 1.56, 0]}
          castShadow
        >
          <meshStandardMaterial
            color="#FCF9F2"
            emissive={project.accentColor}
            emissiveIntensity={hovered ? 0.22 : 0.04}
            roughness={0.54}
          />
        </RoundedBox>
        <mesh position={[0, 1.56, 0.125]}>
          <planeGeometry args={[1.82, 1.24]} />
          <meshBasicMaterial
            map={displayTex}
            toneMapped={false}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>
        <RoundedBox
          args={[2.12, 0.18, 0.72]}
          radius={0.08}
          smoothness={4}
          position={[0, 2.34, 0.18]}
          rotation={[0.16, 0, 0]}
          castShadow
        >
          <meshStandardMaterial color={project.accentColor} roughness={0.48} />
        </RoundedBox>
      </group>

      <GlowingInteractivePad
        position={platePos}
        color={project.accentColor}
        isActive={isActive}
        hintLabel={`Click or Step: ${project.title}`}
        onClick={onTrigger}
      />
    </group>
  );
}

function CertStand({
  cert,
  standPos,
  platePos,
  rotY,
  isActive,
  onTrigger,
}: {
  cert: CertificationItem;
  standPos: [number, number, number];
  platePos: [number, number];
  rotY: number;
  isActive: boolean;
  onTrigger: () => void;
}) {
  const standRef = useRef<THREE.Group>(null);
  const canvasTex = useMemo(() => createCertPlaqueTexture(cert), [cert]);
  useEffect(() => () => canvasTex.dispose(), [canvasTex]);
  const uploadedTex = useUploadedTexture(cert.imageUrl);
  const displayTex = uploadedTex ?? canvasTex;
  const [hovered, setHovered] = useState(false);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (!standRef.current) return;
    const targetScale = hovered ? 1.07 : 1;
    const targetY = hovered ? 0.12 : 0;
    const nextScale = THREE.MathUtils.damp(standRef.current.scale.x, targetScale, 9, dt);
    standRef.current.scale.setScalar(nextScale);
    standRef.current.position.y = THREE.MathUtils.damp(
      standRef.current.position.y,
      targetY,
      9,
      dt,
    );
  });

  return (
    <group>
      <group
        ref={standRef}
        position={standPos}
        rotation={[0, rotY, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onTrigger();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
      >
        <RoundedBox
          args={[1.25, 0.84, 0.45]}
          radius={0.12}
          smoothness={4}
          position={[0, 0.42, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color="#3E4C5E" roughness={0.68} />
        </RoundedBox>
        <RoundedBox
          args={[1.65, 1.2, 0.16]}
          radius={0.07}
          smoothness={4}
          position={[0, 1.38, 0]}
          castShadow
        >
          <meshStandardMaterial color="#FBF7EE" roughness={0.56} />
        </RoundedBox>
        <mesh position={[0, 1.38, 0.095]}>
          <planeGeometry args={[1.52, 1.08]} />
          <meshBasicMaterial
            map={displayTex}
            toneMapped={false}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>
      </group>

      <GlowingInteractivePad
        position={platePos}
        color={cert.accentColor}
        isActive={isActive}
        hintLabel={`Click or Step: ${cert.title}`}
        onClick={onTrigger}
      />
    </group>
  );
}

function MiniGameArenaLandmark({
  isActive,
  miniGameActive,
  onTrigger,
}: {
  isActive: boolean;
  miniGameActive: boolean;
  onTrigger: () => void;
}) {
  const starRef = useRef<THREE.Mesh>(null);
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    if (starRef.current) {
      starRef.current.rotation.y += dt * 1.4;
      starRef.current.rotation.x += dt * 0.7;
      starRef.current.position.y = 2.0 + Math.sin(state.clock.elapsedTime * 2.4) * 0.18;
    }
  });

  return (
    <group>
      <ZoneSignpost
        position={[-10.5, 3.8, 9.5]}
        label="🎢 AI Safari & Theme Park"
        subtitle={miniGameActive ? 'Park Open! Pick a Ride' : 'Click to Enter Theme Park'}
        onClick={onTrigger}
      />

      {[
        [-12.6, 7.4],
        [-8.4, 7.4],
        [-12.6, 11.6],
        [-8.4, 11.6],
      ].map(([x, z], idx) => (
        <group key={`arena-pillar-${idx}`} position={[x, 0, z]}>
          <mesh position={[0, 0.85, 0]} castShadow>
            <cylinderGeometry args={[0.17, 0.21, 1.7, 14]} />
            <meshStandardMaterial color="#1E293B" roughness={0.55} />
          </mesh>
          <mesh position={[0, 1.8, 0]}>
            <sphereGeometry args={[0.21, 14, 12]} />
            <meshStandardMaterial
              color="#14B8A6"
              emissive="#14B8A6"
              emissiveIntensity={0.85}
              roughness={0.25}
            />
          </mesh>
        </group>
      ))}

      <mesh ref={starRef} position={[-10.5, 2.0, 9.5]} castShadow>
        <icosahedronGeometry args={[0.48, 0]} />
        <meshStandardMaterial
          color="#EC4899"
          emissive="#F472B6"
          emissiveIntensity={0.65}
          roughness={0.22}
        />
      </mesh>

      <GlowingInteractivePad
        position={[-10.5, 9.5]}
        color="#EC4899"
        isActive={isActive || miniGameActive}
        hintLabel="Click or Step: Enter Theme Park"
        onClick={onTrigger}
      />
    </group>
  );
}

export function VoxelLandmarks({
  profile,
  projects,
  certifications,
  experience,
  worldConfig,
  activePlateId,
  activeZone,
  miniGameActive,
  projectPage,
  onProjectPageChange,
  certPage,
  onCertPageChange,
  onWalkAndTrigger,
}: VoxelLandmarksProps) {
  const orderedProjects = useMemo(
    () => getOrderedArcadeProjects(projects),
    [projects],
  );
  const {
    slice: visibleProjects,
    currentPage: safeProjectPage,
    totalPages: totalProjectPages,
  } = useMemo(
    () => getPagedSlice(orderedProjects, projectPage, ZONE_PAGE_SIZE),
    [orderedProjects, projectPage],
  );
  const {
    slice: displayedCerts,
    currentPage: safeCertPage,
    totalPages: totalCertPages,
  } = useMemo(
    () => getPagedSlice(certifications, certPage, ZONE_PAGE_SIZE),
    [certifications, certPage],
  );

  const expSubtitle = useMemo(() => {
    const names = experience.slice(0, 2).map((e) => e.company);
    return names.length > 0 ? names.join(' · ') : 'Career Timeline';
  }, [experience]);

  const currentCompany = experience[0]?.company || 'Arcana Info';

  return (
    <group>
      {/* 1. Spawn Plaza 3D Beveled Lettering + Floating Status Plaque */}
      <SpawnPlazaSignage
        profile={profile}
        currentCompany={currentCompany}
        accentColor={worldConfig.accentColor || '#0F766E'}
      />

      {/* 2. AI Lab & Tech Tower */}
      <AILabLandmark
        isActive={activePlateId === 'plate-skills'}
        accentColor={worldConfig.accentColor || '#0F766E'}
        onTrigger={() =>
          onWalkAndTrigger({
            target: [-10.4, 0, -1.6],
            kind: 'skills',
            landmarkId: 'skills',
          })
        }
      />

      {/* 3. Project Arcade Exhibition Kiosks (Max 5 per page) */}
      <ZoneSignpost
        position={[0, 4.1, -14.8]}
        label="🚀 Projects Arcade"
        subtitle={`${projects.length} Projects · Step on kiosk`}
        onClick={() =>
          onWalkAndTrigger({
            target: [0, 0, -14.2],
            kind: 'landmark',
            landmarkId: 'projects',
          })
        }
      />
      {!miniGameActive && activeZone === 'projects' && (
        <ZonePageSwitcher
          position={[0, 0.08, -10.2]}
          currentPage={safeProjectPage}
          totalPages={totalProjectPages}
          onPageChange={onProjectPageChange}
          labelPrefix="projects"
        />
      )}
      <group>
        {visibleProjects.map((proj, idx) => (
          <ProjectKioskStand
            key={proj.id}
            project={proj}
            kioskPos={FEATURED_KIOSK_LAYOUT[idx].kioskPos}
            platePos={FEATURED_KIOSK_LAYOUT[idx].platePos}
            rotY={FEATURED_KIOSK_LAYOUT[idx].rotY}
            isActive={activePlateId === `plate-proj-${proj.id}`}
            onTrigger={() =>
              onWalkAndTrigger({
                target: [
                  FEATURED_KIOSK_LAYOUT[idx].platePos[0],
                  0,
                  FEATURED_KIOSK_LAYOUT[idx].platePos[1],
                ],
                kind: 'project',
                landmarkId: 'projects',
                project: proj,
              })
            }
          />
        ))}
      </group>

      {/* 4. Hall of Fame Monument (Certifications, Max 5 per page) */}
      <ZoneSignpost
        position={[15.4, 4.8, -14.3]}
        label="🏆 Certifications Pavilion"
        subtitle={`${certifications.length} Verified Credentials`}
        onClick={() =>
          onWalkAndTrigger({
            target: [15.4, 0, -9.9],
            kind: 'landmark',
            landmarkId: 'certifications',
          })
        }
      />
      {!miniGameActive && activeZone === 'certifications' && (
        <ZonePageSwitcher
          position={[15.4, 0.08, -5.5]}
          currentPage={safeCertPage}
          totalPages={totalCertPages}
          onPageChange={onCertPageChange}
          labelPrefix="certifications"
        />
      )}
      <group position={[15.4, 0, -10.2]}>
        {[-1.4, 1.4].map((x) => (
          <mesh key={`arch-${x}`} position={[x, 1.7, -4.4]} castShadow receiveShadow>
            <cylinderGeometry args={[0.27, 0.3, 3.4, 16]} />
            <meshStandardMaterial color="#3E4C5E" roughness={0.68} />
          </mesh>
        ))}
        <RoundedBox
          args={[3.7, 0.48, 0.68]}
          radius={0.14}
          smoothness={4}
          position={[0, 3.55, -4.4]}
          castShadow
        >
          <meshStandardMaterial color="#C95B42" roughness={0.55} />
        </RoundedBox>
        <RoundedBox
          args={[2.5, 0.34, 0.55]}
          radius={0.1}
          smoothness={4}
          position={[0, 3.95, -4.4]}
          castShadow
        >
          <meshStandardMaterial color="#EFE6D5" roughness={0.65} />
        </RoundedBox>
      </group>
      <group>
        {displayedCerts.map((cert, idx) => (
          <CertStand
            key={cert.id}
            cert={cert}
            standPos={CERT_STAND_LAYOUT[idx].standPos}
            platePos={CERT_STAND_LAYOUT[idx].platePos}
            rotY={CERT_STAND_LAYOUT[idx].rotY}
            isActive={activePlateId === `plate-cert-${cert.id}`}
            onTrigger={() =>
              onWalkAndTrigger({
                target: [
                  CERT_STAND_LAYOUT[idx].platePos[0],
                  0,
                  CERT_STAND_LAYOUT[idx].platePos[1],
                ],
                kind: 'cert',
                landmarkId: 'certifications',
                cert,
              })
            }
          />
        ))}
      </group>

      {/* 5. Front-Center Experience Trail (Directly Between Contact Hub & Certifications Pavilion) */}
      <ZoneSignpost
        position={[12.3, 3.9, 0.0]}
        label="💼 Experience Trail"
        subtitle={expSubtitle}
        onClick={() =>
          onWalkAndTrigger({
            target: [10.6, 0, 0.0],
            kind: 'experience',
            landmarkId: 'experience',
          })
        }
      />
      <group
        position={[12.3, 0, 0.0]}
        rotation={[0, Math.PI / 2, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onWalkAndTrigger({
            target: [10.6, 0, 0.0],
            kind: 'experience',
            landmarkId: 'experience',
          });
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <mesh position={[-1.4, 1.3, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.23, 0.26, 2.6, 16]} />
          <meshStandardMaterial color="#3E4C5E" roughness={0.68} />
        </mesh>
        <mesh position={[1.4, 1.3, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.23, 0.26, 2.6, 16]} />
          <meshStandardMaterial color="#3E4C5E" roughness={0.68} />
        </mesh>
        <RoundedBox
          args={[3.6, 0.44, 0.6]}
          radius={0.14}
          smoothness={4}
          position={[0, 2.75, 0]}
          castShadow
        >
          <meshStandardMaterial color={worldConfig.accentColor || '#0F766E'} roughness={0.54} />
        </RoundedBox>
      </group>
      <GlowingInteractivePad
        position={[10.6, 0.0]}
        color="#0EA5E9"
        isActive={activePlateId === 'plate-experience'}
        hintLabel="Click or Step: Experience"
        onClick={() =>
          onWalkAndTrigger({
            target: [10.6, 0, 0.0],
            kind: 'experience',
            landmarkId: 'experience',
          })
        }
      />

      {/* 6. Left-Front Contact Hub (Placed cleanly on left-front platform) */}
      <ZoneSignpost
        position={[12.5, 3.0, 7.1]}
        label="📬 Contact Hub"
        subtitle="Email · GitHub · Resume"
        onClick={() =>
          onWalkAndTrigger({
            target: [11.4, 0, 8.0],
            kind: 'contact',
            landmarkId: 'contact',
          })
        }
      />
      <group
        position={[12.6, 0, 7.1]}
        rotation={[0, -Math.PI / 3, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onWalkAndTrigger({
            target: [11.4, 0, 8.0],
            kind: 'contact',
            landmarkId: 'contact',
          });
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <mesh position={[0, 0.55, 0]} castShadow>
          <cylinderGeometry args={[0.11, 0.13, 1.1, 12]} />
          <meshStandardMaterial color="#7C5234" roughness={0.78} />
        </mesh>
        <RoundedBox
          args={[0.72, 0.58, 0.92]}
          radius={0.16}
          smoothness={4}
          position={[0, 1.25, 0]}
          castShadow
        >
          <meshStandardMaterial color="#C95B42" roughness={0.52} />
        </RoundedBox>
        <mesh position={[0, 1.5, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.36, 0.36, 0.92, 16, 1, false, 0, Math.PI]} />
          <meshStandardMaterial color="#EFE6D5" roughness={0.6} />
        </mesh>
        <RoundedBox
          args={[0.08, 0.45, 0.18]}
          radius={0.03}
          smoothness={3}
          position={[0.4, 1.45, 0.1]}
        >
          <meshStandardMaterial color="#F59E0B" roughness={0.42} />
        </RoundedBox>
      </group>
      <GlowingInteractivePad
        position={[11.4, 8.0]}
        color="#F97316"
        isActive={activePlateId === 'plate-contact'}
        hintLabel="Click or Step: Contact Hub"
        onClick={() =>
          onWalkAndTrigger({
            target: [11.4, 0, 8.0],
            kind: 'contact',
            landmarkId: 'contact',
          })
        }
      />

      {/* 6. AI Mini-Game Arena */}
      {worldConfig.enableThemePark && (
        <MiniGameArenaLandmark
          isActive={activePlateId === 'plate-minigame'}
          miniGameActive={miniGameActive}
          onTrigger={() =>
            onWalkAndTrigger({
              target: [-10.5, 0, 9.5],
              kind: 'minigame',
              landmarkId: 'minigame',
            })
          }
        />
      )}
    </group>
  );
}
