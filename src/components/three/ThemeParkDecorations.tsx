import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { StylizedAvatar } from './StylizedAvatar';

export function SeatedVoxelExplorer({
  scale = 0.85,
  avatarUrl,
}: {
  scale?: number;
  avatarUrl?: string | null;
}) {
  return <StylizedAvatar avatarUrl={avatarUrl} seated scale={scale} />;
}

const LAMP_SPOTS: [number, number, number][] = [
  [-4.6, 0, -4.6],
  [4.6, 0, 4.6],
  [-8.6, 0, -5.8],
  [-5.6, 0, -10.5],
  [5.6, 0, -10.5],
  [9.2, 0, -4.5],
  [8.4, 0, 10.2],
  [-7.8, 0, 12.2],
  [-13.4, 0, 6.6],
];

const BALLOON_CLUSTERS: {
  pos: [number, number, number];
  colors: [string, string, string];
  phase: number;
}[] = [
  { pos: [-4.6, 0.2, 4.6], colors: ['#EC4899', '#F59E0B', '#14B8A6'], phase: 0.2 },
  { pos: [4.6, 0.2, -4.6], colors: ['#38BDF8', '#A855F7', '#F43F5E'], phase: 1.1 },
  { pos: [-13.4, 0.2, 6.4], colors: ['#F59E0B', '#EC4899', '#2DD4BF'], phase: 2.0 },
  { pos: [17.4, 0.2, -4.2], colors: ['#38BDF8', '#F43F5E', '#FBBF24'], phase: 3.1 },
  { pos: [-5.8, 0.2, -19.5], colors: ['#2DD4BF', '#A855F7', '#FB923C'], phase: 4.0 },
  { pos: [5.8, 0.2, -19.5], colors: ['#EC4899', '#38BDF8', '#22C55E'], phase: 4.9 },
];

const BANNER_SPANS: {
  from: [number, number, number];
  to: [number, number, number];
}[] = [
  { from: [-4.0, 2.7, -2.5], to: [-8.6, 2.6, -5.8] },
  { from: [4.0, 2.7, -2.5], to: [9.2, 2.6, -4.5] },
  { from: [-4.6, 2.6, 4.6], to: [-7.8, 2.6, 12.2] },
  { from: [4.6, 2.6, 4.6], to: [8.4, 2.6, 10.2] },
  { from: [-5.6, 2.6, -10.5], to: [5.6, 2.6, -10.5] },
];

const PENNANT_COLORS = ['#EC4899', '#F59E0B', '#14B8A6', '#38BDF8', '#A855F7'];

function StylizedLamppost({ pos }: { pos: [number, number, number] }) {
  return (
    <group position={pos}>
      <mesh position={[0, 0.14, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.24, 0.28, 16]} />
        <meshStandardMaterial color="#334155" roughness={0.62} />
      </mesh>
      <mesh position={[0, 1.35, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.09, 2.2, 14]} />
        <meshStandardMaterial color="#1E293B" roughness={0.55} />
      </mesh>
      <mesh position={[0, 2.58, 0]}>
        <sphereGeometry args={[0.24, 16, 14]} />
        <meshStandardMaterial
          color="#FEF08A"
          emissive="#FBBF24"
          emissiveIntensity={1.15}
          roughness={0.2}
        />
      </mesh>
      <mesh position={[0, 2.78, 0]} castShadow>
        <coneGeometry args={[0.3, 0.18, 16]} />
        <meshStandardMaterial color="#0F766E" roughness={0.45} />
      </mesh>
    </group>
  );
}

function BalloonCluster({
  pos,
  colors,
  phase,
}: {
  pos: [number, number, number];
  colors: [string, string, string];
  phase: number;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const offsets: [number, number, number][] = [
    [0, 2.5, 0],
    [-0.42, 2.9, 0.25],
    [0.42, 2.75, -0.22],
  ];

  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;
    groupRef.current.position.y = pos[1] + Math.sin(t * 1.9 + phase) * 0.18;
    groupRef.current.rotation.z = Math.sin(t * 1.4 + phase) * 0.06;
  });

  return (
    <group ref={groupRef} position={pos}>
      {offsets.map((off, idx) => (
        <group key={idx} position={off}>
          <mesh position={[0, -1.1, 0]}>
            <cylinderGeometry args={[0.015, 0.015, 2.1, 6]} />
            <meshBasicMaterial color="#E2E8F0" />
          </mesh>
          <mesh scale={[0.92, 1.16, 0.92]} castShadow>
            <sphereGeometry args={[0.28, 16, 14]} />
            <meshStandardMaterial
              color={colors[idx]}
              emissive={colors[idx]}
              emissiveIntensity={0.2}
              roughness={0.28}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function FestiveBanner({
  from,
  to,
}: {
  from: [number, number, number];
  to: [number, number, number];
}) {
  const flags = useMemo(() => {
    const count = 9;
    const vFrom = new THREE.Vector3(...from);
    const vTo = new THREE.Vector3(...to);
    const dir = new THREE.Vector3().subVectors(vTo, vFrom);
    const rotY = Math.atan2(dir.x, dir.z);

    return Array.from({ length: count }, (_, i) => {
      const alpha = (i + 1) / (count + 1);
      const p = new THREE.Vector3().lerpVectors(vFrom, vTo, alpha);
      p.y -= Math.sin(alpha * Math.PI) * 0.55;
      return {
        pos: [p.x, p.y, p.z] as [number, number, number],
        rotY,
        color: PENNANT_COLORS[i % PENNANT_COLORS.length],
      };
    });
  }, [from, to]);

  return (
    <group>
      {flags.map((f, idx) => (
        <mesh
          key={idx}
          position={f.pos}
          rotation={[Math.PI, f.rotY + Math.PI / 2, 0]}
        >
          <coneGeometry args={[0.2, 0.42, 12]} />
          <meshStandardMaterial
            color={f.color}
            emissive={f.color}
            emissiveIntensity={0.28}
            roughness={0.42}
          />
        </mesh>
      ))}
    </group>
  );
}

export function FireworksDisplay() {
  const burstConfigs = useMemo(
    () => [
      { cx: 0, cy: 7.5, cz: 0, phase: 0, color: '#EC4899' },
      { cx: -3.8, cy: 9.2, cz: -1.8, phase: 0.45, color: '#14B8A6' },
      { cx: 3.6, cy: 8.6, cz: 1.5, phase: 0.9, color: '#F59E0B' },
      { cx: 0.8, cy: 10.4, cz: -3.2, phase: 1.35, color: '#38BDF8' },
    ],
    [],
  );

  const dirs = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => {
        const theta = (i * Math.PI * 2) / 18;
        const phi = ((i % 3) - 1) * 0.55;
        return [
          Math.cos(theta) * Math.cos(phi) * 4.5,
          Math.sin(phi) * 4.5 + 1.4,
          Math.sin(theta) * Math.cos(phi) * 4.5,
        ] as [number, number, number];
      }),
    [],
  );

  const groupRefs = useRef<(THREE.Group | null)[]>([]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    burstConfigs.forEach((cfg, bIdx) => {
      const g = groupRefs.current[bIdx];
      if (!g) return;
      const cycle = (t * 0.72 + cfg.phase) % 1.6;
      if (cycle < 0.35) {
        // Rocket ascent
        const r = cycle / 0.35;
        g.position.set(cfg.cx, 1.5 + r * (cfg.cy - 1.5), cfg.cz);
        g.children.forEach((child, cIdx) => {
          child.position.set(0, 0, 0);
          child.scale.setScalar(cIdx === 0 ? 1.4 : 0.01);
        });
      } else {
        // Radial firework bloom
        const age = cycle - 0.35;
        g.position.set(cfg.cx, cfg.cy, cfg.cz);
        const s = Math.max(0.01, 1.25 - age * 0.95);
        g.children.forEach((child, cIdx) => {
          const [dx, dy, dz] = dirs[cIdx];
          child.position.set(dx * age, dy * age - age * age * 2.4, dz * age);
          child.scale.setScalar(s);
        });
      }
    });
  });

  return (
    <group>
      {burstConfigs.map((cfg, bIdx) => (
        <group
          key={cfg.color}
          ref={(el) => {
            groupRefs.current[bIdx] = el;
          }}
        >
          {dirs.map((_, dIdx) => (
            <mesh key={dIdx}>
              <sphereGeometry args={[0.14, 10, 10]} />
              <meshStandardMaterial
                color={cfg.color}
                emissive={cfg.color}
                emissiveIntensity={1.4}
              />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

export function ThemeParkDecorations({
  celebrating,
}: {
  celebrating: boolean;
}) {
  return (
    <group>
      {LAMP_SPOTS.map((pos, idx) => (
        <StylizedLamppost key={`lamp-${idx}`} pos={pos} />
      ))}

      {BALLOON_CLUSTERS.map((b, idx) => (
        <BalloonCluster
          key={`balloon-${idx}`}
          pos={b.pos}
          colors={b.colors}
          phase={b.phase}
        />
      ))}

      {BANNER_SPANS.map((span, idx) => (
        <FestiveBanner key={`banner-${idx}`} from={span.from} to={span.to} />
      ))}

      {celebrating && <FireworksDisplay />}
    </group>
  );
}
