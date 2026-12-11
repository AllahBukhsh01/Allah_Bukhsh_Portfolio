import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export interface CollectibleSpawn {
  id: string;
  kind: 'orb' | 'bug';
  x: number;
  z: number;
  collected: boolean;
}

export const INITIAL_COLLECTIBLES: CollectibleSpawn[] = [
  // 10 AI Knowledge Orbs distributed across walkable islands & pathways
  { id: 'orb-1', kind: 'orb', x: -3.2, z: 0.4, collected: false },
  { id: 'orb-2', kind: 'orb', x: -7.5, z: -1.4, collected: false },
  { id: 'orb-3', kind: 'orb', x: -12.5, z: 0.4, collected: false },
  { id: 'orb-4', kind: 'orb', x: 0.0, z: -7.8, collected: false },
  { id: 'orb-5', kind: 'orb', x: -2.4, z: -14.2, collected: false },
  { id: 'orb-6', kind: 'orb', x: 2.6, z: -14.2, collected: false },
  { id: 'orb-7', kind: 'orb', x: 8.2, z: -4.8, collected: false },
  { id: 'orb-8', kind: 'orb', x: 13.5, z: -7.8, collected: false },
  { id: 'orb-9', kind: 'orb', x: 7.4, z: 5.9, collected: false },
  { id: 'orb-10', kind: 'orb', x: -10.5, z: 9.5, collected: false },

  // 6 Bouncy Glitch Bugs to smash for bonus points
  { id: 'bug-1', kind: 'bug', x: 3.2, z: 1.8, collected: false },
  { id: 'bug-2', kind: 'bug', x: -11.5, z: -4.8, collected: false },
  { id: 'bug-3', kind: 'bug', x: 0.0, z: -16.4, collected: false },
  { id: 'bug-4', kind: 'bug', x: 14.0, z: -5.4, collected: false },
  { id: 'bug-5', kind: 'bug', x: 14.5, z: 11.4, collected: false },
  { id: 'bug-6', kind: 'bug', x: -8.2, z: 7.8, collected: false },
];

interface BurstSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  startTime: number;
  color: string;
}

interface MiniGameSystemProps {
  active: boolean;
  celebrating: boolean;
  collectibles: CollectibleSpawn[];
  playerPosRef: React.MutableRefObject<{ x: number; z: number }>;
  onCollectItem: (id: string, kind: 'orb' | 'bug') => void;
}

const BURST_POOL_SIZE = 6;
const BURST_SHARD_COUNT = 8;

function ConfettiShower({
  origin,
}: {
  origin: { x: number; z: number };
}) {
  const groupRef = useRef<THREE.Group>(null);
  const pieces = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        offsetX: (Math.random() - 0.5) * 7.5,
        offsetZ: (Math.random() - 0.5) * 7.5,
        speed: 1.2 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        color: ['#14B8A6', '#F59E0B', '#EC4899', '#38BDF8', '#22C55E'][i % 5],
      })),
    [],
  );

  useFrame((state) => {
    const g = groupRef.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    g.children.forEach((child, i) => {
      const p = pieces[i];
      const cycle = ((t * p.speed + p.phase) % 4) / 4;
      child.position.set(
        origin.x + p.offsetX + Math.sin(t * 3 + p.phase) * 0.4,
        4.8 - cycle * 4.5,
        origin.z + p.offsetZ + Math.cos(t * 2.5 + p.phase) * 0.4,
      );
      child.rotation.x = t * 4 + p.phase;
      child.rotation.y = t * 3 + p.phase;
    });
  });

  return (
    <group ref={groupRef}>
      {pieces.map((p, i) => (
        <mesh key={i}>
          <boxGeometry args={[0.16, 0.08, 0.16]} />
          <meshStandardMaterial
            color={p.color}
            emissive={p.color}
            emissiveIntensity={0.45}
          />
        </mesh>
      ))}
    </group>
  );
}

export function MiniGameSystem({
  active,
  celebrating,
  collectibles,
  playerPosRef,
  onCollectItem,
}: MiniGameSystemProps) {
  const itemRefs = useRef<(THREE.Group | null)[]>([]);
  const burstGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const collectedLocalRef = useRef<Set<string>>(new Set());
  const burstPoolRef = useRef<BurstSlot[]>(
    Array.from({ length: BURST_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      startTime: 0,
      color: '#14B8A6',
    })),
  );
  const burstCursorRef = useRef(0);

  const shardDirs = useMemo(
    () =>
      Array.from({ length: BURST_SHARD_COUNT }, (_, i) => {
        const angle = (i * Math.PI * 2) / BURST_SHARD_COUNT;
        return [Math.cos(angle) * 2.6, 2.1 + (i % 3) * 0.55, Math.sin(angle) * 2.6];
      }),
    [],
  );

  useEffect(() => {
    collectedLocalRef.current = new Set(
      collectibles.filter((c) => c.collected).map((c) => c.id),
    );
  }, [collectibles]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const px = playerPosRef.current.x;
    const pz = playerPosRef.current.z;

    if (active) {
      collectibles.forEach((item, idx) => {
        const g = itemRefs.current[idx];
        if (!g || item.collected || collectedLocalRef.current.has(item.id)) return;

        if (item.kind === 'orb') {
          g.position.y = 0.72 + Math.sin(t * 3 + idx) * 0.16;
          g.rotation.y = t * 2.2;
          g.rotation.x = t * 1.1;
        } else {
          const hop = Math.abs(Math.sin(t * 4.5 + idx));
          g.position.y = 0.25 + hop * 0.55;
          g.position.x = item.x + Math.sin(t * 1.8 + idx) * 0.55;
          g.position.z = item.z + Math.cos(t * 1.8 + idx) * 0.55;
          g.rotation.y = t * 2.5;
        }

        const dist = Math.hypot(px - g.position.x, pz - g.position.z);
        if (dist < 1.15) {
          collectedLocalRef.current.add(item.id);
          const slotIdx = burstCursorRef.current % BURST_POOL_SIZE;
          burstCursorRef.current += 1;
          burstPoolRef.current[slotIdx] = {
            active: true,
            x: g.position.x,
            y: g.position.y,
            z: g.position.z,
            startTime: t,
            color: item.kind === 'orb' ? '#14B8A6' : '#F97316',
          };
          onCollectItem(item.id, item.kind);
        }
      });
    }

    // Animate pooled 3D particle bursts at 60fps
    burstPoolRef.current.forEach((slot, sIdx) => {
      const group = burstGroupRefs.current[sIdx];
      if (!group) return;
      if (!slot.active) {
        group.visible = false;
        return;
      }
      const age = t - slot.startTime;
      if (age > 0.65) {
        slot.active = false;
        group.visible = false;
        return;
      }
      group.visible = true;
      group.position.set(slot.x, slot.y, slot.z);
      const scale = Math.max(0.01, 1 - age * 1.5);

      group.children.forEach((child, cIdx) => {
        const [dx, dy, dz] = shardDirs[cIdx];
        child.position.set(
          dx * age,
          dy * age - age * age * 3.4,
          dz * age,
        );
        child.scale.setScalar(scale);
        const mesh = child as THREE.Mesh;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        mat.color.set(slot.color);
        mat.emissive.set(slot.color);
      });
    });
  });

  return (
    <group>
      {active &&
        collectibles.map((item, idx) => {
          if (item.collected) return null;
          return (
            <group
              key={item.id}
              ref={(el) => {
                itemRefs.current[idx] = el;
              }}
              position={[item.x, 0.7, item.z]}
            >
              {item.kind === 'orb' ? (
                <>
                  <mesh castShadow>
                    <octahedronGeometry args={[0.34, 0]} />
                    <meshStandardMaterial
                      color="#FBBF24"
                      emissive="#F59E0B"
                      emissiveIntensity={0.95}
                      roughness={0.2}
                      metalness={0.25}
                    />
                  </mesh>
                  <mesh rotation={[0, Math.PI / 4, Math.PI / 4]}>
                    <octahedronGeometry args={[0.28, 0]} />
                    <meshStandardMaterial
                      color="#FEF08A"
                      emissive="#FBBF24"
                      emissiveIntensity={0.75}
                      roughness={0.2}
                    />
                  </mesh>
                  <mesh rotation={[Math.PI / 2, 0, 0]}>
                    <torusGeometry args={[0.5, 0.035, 8, 24]} />
                    <meshBasicMaterial color="#FDE68A" transparent opacity={0.8} />
                  </mesh>
                </>
              ) : (
                <group>
                  <mesh castShadow>
                    <boxGeometry args={[0.46, 0.34, 0.48]} />
                    <meshStandardMaterial
                      color="#E11D48"
                      emissive="#FB7185"
                      emissiveIntensity={0.35}
                      roughness={0.5}
                    />
                  </mesh>
                  <mesh position={[-0.12, 0.06, 0.25]}>
                    <boxGeometry args={[0.09, 0.09, 0.04]} />
                    <meshBasicMaterial color="#FEF08A" />
                  </mesh>
                  <mesh position={[0.12, 0.06, 0.25]}>
                    <boxGeometry args={[0.09, 0.09, 0.04]} />
                    <meshBasicMaterial color="#FEF08A" />
                  </mesh>
                  <mesh position={[-0.14, 0.24, 0.1]}>
                    <boxGeometry args={[0.05, 0.16, 0.05]} />
                    <meshStandardMaterial color="#334155" />
                  </mesh>
                  <mesh position={[0.14, 0.24, 0.1]}>
                    <boxGeometry args={[0.05, 0.16, 0.05]} />
                    <meshStandardMaterial color="#334155" />
                  </mesh>
                </group>
              )}
            </group>
          );
        })}

      {/* Pooled 3D Burst Groups */}
      {Array.from({ length: BURST_POOL_SIZE }).map((_, sIdx) => (
        <group
          key={`burst-pool-${sIdx}`}
          ref={(el) => {
            burstGroupRefs.current[sIdx] = el;
          }}
          visible={false}
        >
          {shardDirs.map((_, cIdx) => (
            <mesh key={cIdx}>
              <boxGeometry args={[0.16, 0.16, 0.16]} />
              <meshStandardMaterial
                color="#14B8A6"
                emissive="#14B8A6"
                emissiveIntensity={0.85}
              />
            </mesh>
          ))}
        </group>
      ))}

      {celebrating && <ConfettiShower origin={playerPosRef.current} />}
    </group>
  );
}
