import { useEffect, useMemo, useRef } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { createFireflySpriteTexture } from './voxelTextures';

interface VoxelEnvironmentProps {
  isMobile: boolean;
  onWalkToPoint: (point: [number, number, number]) => void;
}

interface IslandBlock {
  pos: [number, number, number];
  size: [number, number, number];
  topColor: string;
  baseColor: string;
}

// Richer contrast palette: lush emerald/sage grass, warm terracotta/oak wood pathways, deep slate stone trims
const ISLAND_PLATFORMS: IslandBlock[] = [
  // 1. Spawn Plaza (Center Courtyard, top Y = 0.00)
  {
    pos: [0, -0.52, 0],
    size: [11, 1.0, 11],
    topColor: '#ECE3CE',
    baseColor: '#C9B796',
  },
  {
    pos: [0, -1.35, 0],
    size: [12.4, 0.7, 12.4],
    topColor: '#56A377',
    baseColor: '#3E7C5A',
  },
  {
    pos: [0, -2.05, 0],
    size: [9.8, 0.7, 9.8],
    topColor: '#3E4C5E',
    baseColor: '#2B3746',
  },

  // 2. AI Lab & Tech Tower Island (West, base top Y = 0.00, inner courtyard Y = +0.015)
  {
    pos: [-12.5, -0.52, -2.5],
    size: [9.4, 1.0, 9.4],
    topColor: '#4EA174',
    baseColor: '#377956',
  },
  {
    pos: [-12.5, -1.35, -2.5],
    size: [10.4, 0.7, 10.4],
    topColor: '#C57B57',
    baseColor: '#99593B',
  },
  {
    pos: [-11.5, -0.475, -1.5],
    size: [4.8, 0.94, 4.8],
    topColor: '#EFE6D5',
    baseColor: '#CFC1A7',
  },

  // 3. Project Arcade / Exhibition Pavilions Island (North, base top Y = 0.00)
  {
    pos: [0, -0.52, -15.2],
    size: [14.6, 1.0, 11.4],
    topColor: '#EAE0CC',
    baseColor: '#C7B698',
  },
  {
    pos: [0, -1.35, -15.2],
    size: [16.0, 0.7, 12.6],
    topColor: '#4EA174',
    baseColor: '#377956',
  },
  {
    pos: [-6.6, -0.45, -15.2],
    size: [1.5, 1.05, 10.6],
    topColor: '#4EA174',
    baseColor: '#377956',
  },
  {
    pos: [6.6, -0.45, -15.2],
    size: [1.5, 1.05, 10.6],
    topColor: '#4EA174',
    baseColor: '#377956',
  },

  // 4. Hall of Fame Monument (Certifications Garden Island, East-North / Right)
  {
    pos: [15.4, -0.52, -10.2],
    size: [9.8, 1.0, 9.8],
    topColor: '#56A377',
    baseColor: '#3D7B59',
  },
  {
    pos: [15.4, -1.35, -10.2],
    size: [10.6, 0.7, 10.6],
    topColor: '#3E4C5E',
    baseColor: '#2B3746',
  },
  {
    pos: [15.4, -0.475, -10.2],
    size: [7.8, 0.94, 7.8],
    topColor: '#EFE6D5',
    baseColor: '#CFC1A7',
  },

  // 5. Left-Front Contact Hub Island (spaced cleanly away from Experience Trail & Spawn)
  {
    pos: [11.4, -0.52, 8.0],
    size: [6.4, 1.0, 5.2],
    topColor: '#4EA174',
    baseColor: '#377956',
  },
  {
    pos: [11.4, -1.35, 8.0],
    size: [7.0, 0.7, 5.8],
    topColor: '#C57B57',
    baseColor: '#99593B',
  },
  {
    pos: [11.4, -0.475, 8.0],
    size: [4.4, 0.94, 3.6],
    topColor: '#EFE6D5',
    baseColor: '#CFC1A7',
  },

  // 6. Front-Center Experience Trail Platform (symmetrically centered between Contact Hub & Certifications Pavilion)
  {
    pos: [11.0, -0.52, 0.0],
    size: [5.4, 1.0, 5.0],
    topColor: '#4EA174',
    baseColor: '#377956',
  },
  {
    pos: [11.0, -1.35, 0.0],
    size: [6.0, 0.7, 5.6],
    topColor: '#3E4C5E',
    baseColor: '#2B3746',
  },
  {
    pos: [11.0, -0.475, 0.0],
    size: [4.0, 0.94, 3.6],
    topColor: '#EFE6D5',
    baseColor: '#CFC1A7',
  },

  // 7. AI Mini-Game Arena Island (Southwest)
  {
    pos: [-10.5, -0.52, 9.5],
    size: [7.4, 1.0, 7.4],
    topColor: '#4EA174',
    baseColor: '#377956',
  },
  {
    pos: [-10.5, -1.35, 9.5],
    size: [8.4, 0.7, 8.4],
    topColor: '#3E4C5E',
    baseColor: '#2B3746',
  },
  {
    pos: [-10.5, -0.475, 9.5],
    size: [5.2, 0.94, 5.2],
    topColor: '#334155',
    baseColor: '#1E293B',
  },
];

// Continuous wooden & stone bridges spanning cleanly from Spawn Plaza to all three front islands (+0.02 Y above base terrain)
const CONNECTING_BRIDGES: {
  pos: [number, number, number];
  rotY: number;
  width: number;
  length: number;
}[] = [
  // Spawn Plaza -> Left-Front Contact Hub
  { pos: [6.6, -0.46, 4.9], rotY: -Math.atan2(2.6, 4.0), width: 2.6, length: 5.4 },
  // Spawn Plaza -> Front-Center Experience Trail
  { pos: [6.9, -0.46, 0.0], rotY: 0, width: 2.6, length: 3.8 },
  // Spawn Plaza -> Right Certifications Pavilion
  { pos: [7.8, -0.46, -5.9], rotY: -Math.atan2(-3.0, 6.4), width: 2.6, length: 7.4 },
];

// Warm Terracotta / Oak Wood Stepping-Stone Pathways (+0.03 Y above base terrain)
const STEPPING_STONES: [number, number, number, number, number][] = [
  // Spawn -> AI Lab (West)
  [-6.2, -0.45, -0.6, 1.9, 2.1],
  [-7.7, -0.45, -1.4, 1.8, 2.1],
  [-9.1, -0.45, -2.0, 1.9, 2.1],

  // Spawn -> Project Arcade (North)
  [0, -0.45, -6.5, 3.2, 1.7],
  [0, -0.45, -8.3, 3.2, 1.7],
  [0, -0.45, -9.9, 3.2, 1.7],

  // Projects -> Certifications bridge
  [8.1, -0.45, -13.1, 2.0, 2.0],
  [9.8, -0.45, -12.2, 2.0, 2.0],

  // Spawn -> Mini-Game Arena (Southwest)
  [-5.2, -0.45, 4.6, 2.2, 2.2],
  [-6.8, -0.45, 6.2, 2.2, 2.2],
  [-8.4, -0.45, 7.6, 2.2, 2.2],
];

// Glowing Pathway Guiding Arrows pointing from Spawn toward each zone
const PATHWAY_ARROWS: { pos: [number, number, number]; rotY: number; color: string }[] = [
  // Toward Skills Lab (West)
  { pos: [-5.6, 0.08, -0.4], rotY: -Math.PI / 2 - 0.2, color: '#14B8A6' },
  { pos: [-8.4, 0.08, -1.7], rotY: -Math.PI / 2 - 0.2, color: '#14B8A6' },
  // Toward Projects Arcade (North)
  { pos: [0, 0.08, -6.2], rotY: Math.PI, color: '#0EA5E9' },
  { pos: [0, 0.08, -9.2], rotY: Math.PI, color: '#0EA5E9' },
  // Toward Certifications Pavilion (Northeast / Right)
  { pos: [6.4, 0.08, -5.2], rotY: -Math.PI * 0.65, color: '#F59E0B' },
  { pos: [9.4, 0.08, -6.6], rotY: -Math.PI * 0.65, color: '#F59E0B' },
  // Toward Contact Hub (Left-Front) & Experience Trail (Front-Center)
  { pos: [6.5, 0.08, 4.8], rotY: Math.PI * 0.32, color: '#F97316' },
  { pos: [6.9, 0.08, 0.0], rotY: Math.PI / 2, color: '#38BDF8' },
  // Toward Mini-Game Arena (Southwest)
  { pos: [-5.0, 0.08, 4.5], rotY: -Math.PI * 0.25, color: '#EC4899' },
  { pos: [-7.6, 0.08, 6.9], rotY: -Math.PI * 0.25, color: '#EC4899' },
];

const TREE_SPOTS: { pos: [number, number, number]; scale: number; tint: string }[] = [
  { pos: [-4.4, 0, 4.2], scale: 1.05, tint: '#3F9165' },
  { pos: [4.3, 0, -4.2], scale: 0.92, tint: '#4DA675' },
  { pos: [-15.8, 0, -5.8], scale: 1.15, tint: '#358057' },
  { pos: [-15.6, 0, 1.2], scale: 0.9, tint: '#54AE7D' },
  { pos: [-6.6, 0, -19.2], scale: 1.05, tint: '#3F9165' },
  { pos: [6.6, 0, -19.2], scale: 1.1, tint: '#4DA675' },
  { pos: [19.3, 0, -14.1], scale: 1.12, tint: '#3F9165' },
  { pos: [19.1, 0, -6.3], scale: 0.95, tint: '#E27D6A' },
  { pos: [11.3, 0, -13.5], scale: 0.88, tint: '#54AE7D' },
  { pos: [13.8, 0, 9.8], scale: 0.95, tint: '#3F9165' },
  { pos: [13.0, 0, -2.0], scale: 0.92, tint: '#E27D6A' },
  { pos: [-13.4, 0, 12.2], scale: 0.95, tint: '#4DA675' },
];

const CLOUD_CLUSTERS: { pos: [number, number, number]; scale: number; speed: number }[] = [
  { pos: [-16, 9.5, -14], scale: 1.2, speed: 0.25 },
  { pos: [14, 10.5, -20], scale: 1.35, speed: 0.18 },
  { pos: [-4, 11.2, 10], scale: 1.1, speed: 0.22 },
  { pos: [20, 9.8, 4], scale: 1.15, speed: 0.28 },
  { pos: [-22, 10.2, 2], scale: 1.0, speed: 0.2 },
];

function SwayingStylizedTree({
  position,
  scale,
  tint,
  phase,
}: {
  position: [number, number, number];
  scale: number;
  tint: string;
  phase: number;
}) {
  const crownRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (crownRef.current) {
      const t = state.clock.elapsedTime;
      crownRef.current.rotation.z = Math.sin(t * 1.3 + phase) * 0.045;
      crownRef.current.rotation.x = Math.cos(t * 1.0 + phase) * 0.035;
    }
  });

  return (
    <group position={position} scale={scale}>
      {/* Tapered Smooth Cylindrical Trunk + Root Base */}
      <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.18, 0.26, 0.2, 12]} />
        <meshStandardMaterial color="#6D462B" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.62, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.12, 0.18, 1.05, 12]} />
        <meshStandardMaterial color="#7C5234" roughness={0.82} />
      </mesh>

      {/* Soft Rounded Multi-Canopy Foliage */}
      <group ref={crownRef} position={[0, 1.15, 0]}>
        <mesh position={[0, 0.35, 0]} scale={[1.1, 0.85, 1.1]} castShadow receiveShadow>
          <sphereGeometry args={[0.68, 16, 14]} />
          <meshStandardMaterial color={tint} roughness={0.62} />
        </mesh>
        <mesh position={[-0.36, 0.55, 0.22]} scale={[1, 0.88, 1]} castShadow receiveShadow>
          <sphereGeometry args={[0.45, 14, 12]} />
          <meshStandardMaterial color={tint} roughness={0.6} />
        </mesh>
        <mesh position={[0.38, 0.52, -0.18]} scale={[1, 0.86, 1]} castShadow receiveShadow>
          <sphereGeometry args={[0.42, 14, 12]} />
          <meshStandardMaterial color={tint} roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.96, 0]} scale={[1, 0.92, 1]} castShadow receiveShadow>
          <sphereGeometry args={[0.46, 14, 12]} />
          <meshStandardMaterial color="#8AD1A8" roughness={0.58} />
        </mesh>
      </group>
    </group>
  );
}

function FloatingCloud({
  initialPos,
  scale,
  speed,
}: {
  initialPos: [number, number, number];
  scale: number;
  speed: number;
}) {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime;
    ref.current.position.x = initialPos[0] + Math.sin(t * speed * 0.4) * 3.2;
    ref.current.position.y = initialPos[1] + Math.cos(t * 0.6 + initialPos[0]) * 0.25;
  });

  return (
    <group ref={ref} position={initialPos} scale={scale}>
      <mesh position={[0, 0, 0]} scale={[1.5, 0.72, 1.0]}>
        <sphereGeometry args={[0.92, 16, 14]} />
        <meshStandardMaterial color="#FFFDF8" roughness={0.85} />
      </mesh>
      <mesh position={[-0.95, -0.05, 0.12]} scale={[1.1, 0.75, 0.9]}>
        <sphereGeometry args={[0.68, 14, 12]} />
        <meshStandardMaterial color="#FAF5EA" roughness={0.86} />
      </mesh>
      <mesh position={[0.98, -0.08, -0.08]} scale={[1.05, 0.72, 0.88]}>
        <sphereGeometry args={[0.64, 14, 12]} />
        <meshStandardMaterial color="#FAF5EA" roughness={0.86} />
      </mesh>
      <mesh position={[0.22, 0.36, 0]} scale={[1.15, 0.78, 0.92]}>
        <sphereGeometry args={[0.62, 14, 12]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.84} />
      </mesh>
    </group>
  );
}

function PathwayChevron({
  position,
  rotY,
  color,
  phase,
}: {
  position: [number, number, number];
  rotY: number;
  color: string;
  phase: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (meshRef.current) {
      const mat = meshRef.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.55 + Math.sin(state.clock.elapsedTime * 3.2 - phase) * 0.35;
    }
  });

  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh ref={meshRef} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.24, 0.42, 16]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.7}
          roughness={0.32}
        />
      </mesh>
    </group>
  );
}

function AmbientFireflies({ isMobile }: { isMobile: boolean }) {
  const count = isMobile ? 55 : 140;
  const pointsRef = useRef<THREE.Points>(null);
  const sprite = useMemo(() => createFireflySpriteTexture(), []);

  useEffect(() => {
    return () => sprite.dispose();
  }, [sprite]);

  const { base, positions, phases } = useMemo(() => {
    const b = new Float32Array(count * 3);
    const p = new Float32Array(count * 3);
    const ph = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      b[i3] = (Math.random() - 0.5) * 42;
      b[i3 + 1] = 0.45 + Math.random() * 2.8;
      b[i3 + 2] = (Math.random() - 0.5) * 40;
      p[i3] = b[i3];
      p[i3 + 1] = b[i3 + 1];
      p[i3 + 2] = b[i3 + 2];
      ph[i] = Math.random() * Math.PI * 2;
    }
    return { base: b, positions: p, phases: ph };
  }, [count]);

  useFrame((state) => {
    const pts = pointsRef.current;
    if (!pts) return;
    const t = state.clock.elapsedTime;
    const attr = pts.geometry.attributes.position as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const ph = phases[i];
      arr[i3] = base[i3] + Math.sin(t * 0.55 + ph) * 0.55;
      arr[i3 + 1] = base[i3 + 1] + Math.sin(t * 0.9 + ph * 1.7) * 0.32;
      arr[i3 + 2] = base[i3 + 2] + Math.cos(t * 0.5 + ph) * 0.55;
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.28}
        map={sprite}
        transparent
        opacity={0.85}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}

export function VoxelEnvironment({
  isMobile,
  onWalkToPoint,
}: VoxelEnvironmentProps) {
  const pointerDownPos = useRef({ x: 0, y: 0 });

  const handleGroundPointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0) return;
    pointerDownPos.current = { x: e.clientX, y: e.clientY };
  };

  const handleGroundClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    const dx = e.clientX - pointerDownPos.current.x;
    const dy = e.clientY - pointerDownPos.current.y;
    if (Math.hypot(dx, dy) > 6) return;
    onWalkToPoint([e.point.x, 0, e.point.z]);
  };

  return (
    <group>
      {/* Smooth Beveled Stylized Floating Islands */}
      {ISLAND_PLATFORMS.map((block, idx) => (
        <group key={`island-${idx}`} position={block.pos}>
          <RoundedBox
            args={block.size}
            radius={Math.min(0.26, block.size[1] * 0.25)}
            smoothness={4}
            receiveShadow
            castShadow
            onPointerDown={handleGroundPointerDown}
            onClick={handleGroundClick}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto';
            }}
          >
            <meshStandardMaterial color={block.baseColor} roughness={0.74} />
          </RoundedBox>
          <RoundedBox
            args={[block.size[0] + 0.04, 0.16, block.size[2] + 0.04]}
            radius={0.075}
            smoothness={4}
            position={[0, block.size[1] / 2 - 0.06, 0]}
            receiveShadow
            onPointerDown={handleGroundPointerDown}
            onClick={handleGroundClick}
          >
            <meshStandardMaterial color={block.topColor} roughness={0.64} />
          </RoundedBox>
        </group>
      ))}

      {/* Continuous Wooden & Stone Connecting Bridges (Spawn -> Experience -> Contact Hub) */}
      {CONNECTING_BRIDGES.map((bridge, idx) => (
        <group key={`conn-bridge-${idx}`} position={bridge.pos} rotation={[0, bridge.rotY, 0]}>
          <RoundedBox
            args={[bridge.length, 0.88, bridge.width]}
            radius={0.18}
            smoothness={4}
            receiveShadow
            castShadow
            onPointerDown={handleGroundPointerDown}
            onClick={handleGroundClick}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto';
            }}
          >
            <meshStandardMaterial color="#9C623E" roughness={0.76} />
          </RoundedBox>
          <RoundedBox
            args={[bridge.length + 0.06, 0.16, bridge.width + 0.06]}
            radius={0.075}
            smoothness={4}
            position={[0, 0.4, 0]}
            receiveShadow
            onPointerDown={handleGroundPointerDown}
            onClick={handleGroundClick}
          >
            <meshStandardMaterial color="#C88A5B" roughness={0.65} />
          </RoundedBox>
          {/* Low Stone Edge Curbs matching island trim */}
          {[-1, 1].map((side) => (
            <RoundedBox
              key={`curb-${side}`}
              args={[bridge.length - 0.15, 0.18, 0.24]}
              radius={0.05}
              smoothness={3}
              position={[0, 0.51, side * (bridge.width / 2 - 0.12)]}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial color="#EFE6D5" roughness={0.68} />
            </RoundedBox>
          ))}
        </group>
      ))}

      {/* Curved Beveled Terracotta & Oak Stepping-Stone Pathways */}
      {STEPPING_STONES.map(([x, y, z, w, d], idx) => (
        <group key={`stone-${idx}`} position={[x, y, z]}>
          <RoundedBox
            args={[w, 0.88, d]}
            radius={0.2}
            smoothness={4}
            receiveShadow
            castShadow
            onPointerDown={handleGroundPointerDown}
            onClick={handleGroundClick}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto';
            }}
          >
            <meshStandardMaterial color="#9C623E" roughness={0.76} />
          </RoundedBox>
          <RoundedBox
            args={[w + 0.06, 0.16, d + 0.06]}
            radius={0.075}
            smoothness={4}
            position={[0, 0.4, 0]}
            receiveShadow
            onPointerDown={handleGroundPointerDown}
            onClick={handleGroundClick}
          >
            <meshStandardMaterial color="#C88A5B" roughness={0.65} />
          </RoundedBox>
        </group>
      ))}

      {/* Glowing Pathway Guiding Arrows */}
      {PATHWAY_ARROWS.map((arrow, idx) => (
        <PathwayChevron
          key={`arrow-${idx}`}
          position={arrow.pos}
          rotY={arrow.rotY}
          color={arrow.color}
          phase={idx * 0.55}
        />
      ))}

      {/* Swaying Smooth Stylized Trees */}
      {TREE_SPOTS.map((tree, idx) => (
        <SwayingStylizedTree
          key={`tree-${idx}`}
          position={tree.pos}
          scale={tree.scale}
          tint={tree.tint}
          phase={idx * 0.9}
        />
      ))}

      {/* Soft Rounded Floating Clouds */}
      {CLOUD_CLUSTERS.map((cloud, idx) => (
        <FloatingCloud
          key={`cloud-${idx}`}
          initialPos={cloud.pos}
          scale={cloud.scale}
          speed={cloud.speed}
        />
      ))}

      {/* Sunlit Ambient Fireflies */}
      <AmbientFireflies isMobile={isMobile} />
    </group>
  );
}
