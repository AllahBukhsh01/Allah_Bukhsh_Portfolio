import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { ProjectedHtml } from './ProjectedHtml';
import * as THREE from 'three';
import type { ParkAttractionId } from '../../data/portfolioData';
import { SeatedVoxelExplorer } from './ThemeParkDecorations';
import { getResponsiveCameraMetrics } from './responsiveCamera';

const WALKABLE_ZONES: [number, number, number, number][] = [
  [-5.2, 5.2, -5.2, 5.2],
  [-16.8, -8.2, -6.8, 1.8],
  [-9.8, -4.8, -3.2, 0.8],
  [-6.8, 6.8, -20.5, -9.8],
  [-1.8, 1.8, -10.8, -4.8],
  [10.7, 20.1, -14.9, -5.5],
  [4.4, 8.6, -7.0, -3.4],
  [7.4, 11.4, -8.5, -5.0],
  [6.8, 11.2, -14.2, -11.0],
  [8.4, 14.4, 5.6, 10.4],
  [4.2, 7.0, 2.8, 5.8],
  [6.4, 9.2, 4.4, 7.0],
  [8.5, 13.5, -2.3, 2.3],
  [5.0, 8.8, -1.2, 1.2],
  [-14.0, -7.0, 6.0, 13.0],
  [-9.6, -4.0, 3.2, 8.8],
];

function isPointWalkable(x: number, z: number): boolean {
  for (const [minX, maxX, minZ, maxZ] of WALKABLE_ZONES) {
    if (x >= minX && x <= maxX && z >= minZ && z <= maxZ) {
      return true;
    }
  }
  return false;
}

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();

/* ============================================================================
 * 1. VOXEL ROLLER COASTER (Solid Continuous Rail Beams + Cinematic Chase Cam)
 * ========================================================================== */
function VoxelRollerCoaster({
  isRiding,
  onSelectRide,
  onCompleteLoop,
  avatarUrl,
}: {
  isRiding: boolean;
  onSelectRide: () => void;
  onCompleteLoop: () => void;
  avatarUrl?: string | null;
}) {
  const { camera, size } = useThree();
  const cartRef = useRef<THREE.Group>(null);
  const windGroupRef = useRef<THREE.Group>(null);
  const tiesMeshRef = useRef<THREE.InstancedMesh>(null);

  const uRef = useRef(0.02);
  const loopAccumRef = useRef(0);
  const loopCompletedRef = useRef(false);

  const curve = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(-8.5, 2.6, 14.2),
          new THREE.Vector3(-17.4, 4.8, 6.2),
          new THREE.Vector3(-18.6, 8.4, -5.2),
          new THREE.Vector3(-12.2, 11.2, -18.0),
          new THREE.Vector3(0.0, 4.8, -22.0),
          new THREE.Vector3(13.2, 9.6, -17.4),
          new THREE.Vector3(20.6, 3.8, -5.5),
          new THREE.Vector3(20.4, 7.0, 8.2),
          new THREE.Vector3(11.4, 3.0, 17.4),
          new THREE.Vector3(-0.6, 4.2, 10.6),
        ],
        true,
        'catmullrom',
        0.5,
      ),
    [],
  );

  // Build solid continuous TubeGeometry twin rails + spine, closely spaced ties, and grounded pillars
  const {
    spineGeo,
    leftRailGeo,
    rightRailGeo,
    tieFrames,
    pillarPositions,
    windOffsets,
  } = useMemo(() => {
    const tieCount = 220;
    const frames: { pos: THREE.Vector3; quat: THREE.Quaternion }[] = [];
    const leftPts: THREE.Vector3[] = [];
    const rightPts: THREE.Vector3[] = [];
    const dummy = new THREE.Object3D();
    const tan = new THREE.Vector3();
    const lateral = new THREE.Vector3();

    for (let i = 0; i < tieCount; i++) {
      const u = i / tieCount;
      const p = curve.getPointAt(u);
      curve.getTangentAt(u, tan).normalize();
      lateral.crossVectors(tan, _up).normalize();

      dummy.position.copy(p);
      dummy.lookAt(p.x + tan.x, p.y + tan.y, p.z + tan.z);
      frames.push({
        pos: p.clone(),
        quat: dummy.quaternion.clone(),
      });

      if (i % 2 === 0) {
        leftPts.push(p.clone().addScaledVector(lateral, -0.44).addScaledVector(_up, 0.08));
        rightPts.push(p.clone().addScaledVector(lateral, 0.44).addScaledVector(_up, 0.08));
      }
    }

    const leftCurve = new THREE.CatmullRomCurve3(leftPts, true, 'catmullrom', 0.5);
    const rightCurve = new THREE.CatmullRomCurve3(rightPts, true, 'catmullrom', 0.5);

    const sGeo = new THREE.TubeGeometry(curve, 240, 0.14, 8, true);
    const lGeo = new THREE.TubeGeometry(leftCurve, 240, 0.095, 8, true);
    const rGeo = new THREE.TubeGeometry(rightCurve, 240, 0.095, 8, true);

    const pillars: { x: number; y: number; z: number; height: number; baseY: number }[] = [];
    for (let i = 0; i < tieCount; i += 6) {
      const p = frames[i].pos;
      const baseY = -2.2;
      const height = p.y - baseY;
      pillars.push({ x: p.x, y: baseY + height / 2, z: p.z, height, baseY });
    }

    const winds = Array.from({ length: 18 }, (_, i) => ({
      x: ((i % 5) - 2) * 0.55,
      y: 0.45 + ((i * 7) % 4) * 0.35,
      zStart: -0.6 - (i % 6) * 0.9,
      speed: 8 + (i % 4) * 2.5,
    }));

    return {
      spineGeo: sGeo,
      leftRailGeo: lGeo,
      rightRailGeo: rGeo,
      tieFrames: frames,
      pillarPositions: pillars,
      windOffsets: winds,
    };
  }, [curve]);

  useEffect(() => {
    return () => {
      spineGeo.dispose();
      leftRailGeo.dispose();
      rightRailGeo.dispose();
    };
  }, [spineGeo, leftRailGeo, rightRailGeo]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (tiesMeshRef.current) {
      tieFrames.forEach((f, i) => {
        dummy.position.copy(f.pos);
        dummy.quaternion.copy(f.quat);
        dummy.updateMatrix();
        tiesMeshRef.current!.setMatrixAt(i, dummy.matrix);
      });
      tiesMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [tieFrames]);

  // Widen FOV to 60 while riding the coaster for cinematic island vista, restore responsive FOV on exit
  useEffect(() => {
    const pCam = camera as THREE.PerspectiveCamera;
    const { baseFov } = getResponsiveCameraMetrics(size.width, size.height);
    if (isRiding) {
      loopAccumRef.current = 0;
      loopCompletedRef.current = false;
      if (pCam.fov !== 60) {
        pCam.fov = 60;
        pCam.updateProjectionMatrix();
      }
    } else if (pCam.fov !== baseFov) {
      pCam.fov = baseFov;
      pCam.updateProjectionMatrix();
    }
    return () => {
      if (isRiding && pCam.fov !== baseFov) {
        pCam.fov = baseFov;
        pCam.updateProjectionMatrix();
      }
    };
  }, [camera, isRiding, size.width, size.height]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const tangent = curve.getTangentAt(uRef.current).normalize();

    const base = isRiding ? 0.042 : 0.026;
    const slopeBoost = -tangent.y * (isRiding ? 0.032 : 0.016);
    const speedU = THREE.MathUtils.clamp(base + slopeBoost, 0.022, 0.082);
    const deltaU = speedU * dt;
    uRef.current = (uRef.current + deltaU) % 1;

    const pos = curve.getPointAt(uRef.current);
    const nextPos = curve.getPointAt((uRef.current + 0.018) % 1);

    if (cartRef.current) {
      cartRef.current.position.set(pos.x, pos.y + 0.34, pos.z);
      cartRef.current.lookAt(nextPos.x, nextPos.y + 0.34, nextPos.z);
    }

    if (isRiding) {
      loopAccumRef.current += deltaU;
      if (!loopCompletedRef.current && loopAccumRef.current >= 0.98) {
        loopCompletedRef.current = true;
        onCompleteLoop();
      }

      if (windGroupRef.current) {
        windGroupRef.current.children.forEach((child, i) => {
          const w = windOffsets[i];
          const z = w.zStart + ((t * w.speed) % 6.5);
          child.position.set(w.x, w.y, z - 2.2);
          child.visible = speedU > 0.034;
        });
      }

      // Cinematic Third-Person Chase Camera: 4 units behind & 2.5 units above cart, looking forward along spline
      _vecA
        .copy(pos)
        .addScaledVector(tangent, -4.0)
        .addScaledVector(_up, 2.5);
      _vecB.copy(curve.getPointAt((uRef.current + 0.055) % 1)).addScaledVector(_up, 0.65);

      camera.position.lerp(_vecA, Math.min(1, dt * 6.5));
      camera.lookAt(_vecB);
    }
  });

  return (
    <group>
      {/* Continuous Solid Center Spine & Twin Rail Beams */}
      <mesh geometry={spineGeo} castShadow>
        <meshStandardMaterial color="#334155" roughness={0.65} />
      </mesh>
      <mesh geometry={leftRailGeo} castShadow>
        <meshStandardMaterial color="#EC4899" roughness={0.4} metalness={0.15} />
      </mesh>
      <mesh geometry={rightRailGeo} castShadow>
        <meshStandardMaterial color="#14B8A6" roughness={0.4} metalness={0.15} />
      </mesh>

      {/* Closely Spaced Overlapping Cross-Ties */}
      <instancedMesh
        ref={tiesMeshRef}
        args={[undefined, undefined, tieFrames.length]}
        castShadow
      >
        <boxGeometry args={[1.28, 0.12, 0.34]} />
        <meshStandardMaterial color="#B87A50" roughness={0.8} />
      </instancedMesh>

      {/* Evenly Spaced Cylindrical Support Pillars Down to Circular Footings */}
      {pillarPositions.map((p, idx) => (
        <group key={`pillar-${idx}`}>
          <mesh position={[p.x, p.y, p.z]} castShadow>
            <cylinderGeometry args={[0.14, 0.17, p.height, 12]} />
            <meshStandardMaterial color="#475569" roughness={0.68} />
          </mesh>
          <mesh position={[p.x, p.baseY + 0.14, p.z]}>
            <cylinderGeometry args={[0.3, 0.35, 0.28, 14]} />
            <meshStandardMaterial color="#334155" roughness={0.74} />
          </mesh>
        </group>
      ))}

      {/* Sleek Streamlined Coaster Cart */}
      <group
        ref={cartRef}
        onClick={(e) => {
          e.stopPropagation();
          onSelectRide();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <RoundedBox
          args={[1.12, 0.38, 1.68]}
          radius={0.14}
          smoothness={4}
          position={[0, 0.14, 0]}
          castShadow
        >
          <meshStandardMaterial color="#F59E0B" roughness={0.36} />
        </RoundedBox>
        <RoundedBox
          args={[0.92, 0.28, 0.32]}
          radius={0.1}
          smoothness={4}
          position={[0, 0.22, 0.86]}
          castShadow
        >
          <meshStandardMaterial color="#EC4899" roughness={0.34} />
        </RoundedBox>
        <mesh position={[-0.3, 0.22, 1.02]}>
          <sphereGeometry args={[0.08, 10, 10]} />
          <meshBasicMaterial color="#FEF08A" />
        </mesh>
        <mesh position={[0.3, 0.22, 1.02]}>
          <sphereGeometry args={[0.08, 10, 10]} />
          <meshBasicMaterial color="#FEF08A" />
        </mesh>
        <RoundedBox
          args={[0.14, 0.34, 1.4]}
          radius={0.06}
          smoothness={3}
          position={[-0.5, 0.42, 0]}
          castShadow
        >
          <meshStandardMaterial color="#0F766E" roughness={0.42} />
        </RoundedBox>
        <RoundedBox
          args={[0.14, 0.34, 1.4]}
          radius={0.06}
          smoothness={3}
          position={[0.5, 0.42, 0]}
          castShadow
        >
          <meshStandardMaterial color="#0F766E" roughness={0.42} />
        </RoundedBox>

        {isRiding && (
          <group position={[0, 0.27, -0.05]}>
            <SeatedVoxelExplorer scale={0.76} avatarUrl={avatarUrl} />
          </group>
        )}

        {isRiding && (
          <group ref={windGroupRef}>
            {windOffsets.map((_, idx) => (
              <mesh key={`wind-${idx}`} rotation={[Math.PI / 2, 0, 0]}>
                <capsuleGeometry args={[0.02, 0.68, 4, 6]} />
                <meshBasicMaterial color="#E0F2FE" transparent opacity={0.75} />
              </mesh>
            ))}
          </group>
        )}
      </group>
    </group>
  );
}

/* ============================================================================
 * 2. AI SAFARI JEEP TOUR (Elevated Chase Cam: Distance 9, Height 6)
 * ========================================================================== */
function AISafariJeep({
  mode,
  joystickVecRef,
  playerPosRef,
  onSelectRide,
  onTriviaChange,
  avatarUrl,
}: {
  mode: 'idle' | 'drive' | 'auto';
  joystickVecRef: React.MutableRefObject<{ x: number; y: number }>;
  playerPosRef: React.MutableRefObject<{ x: number; z: number }>;
  onSelectRide: () => void;
  onTriviaChange: (idx: number) => void;
  avatarUrl?: string | null;
}) {
  const { camera } = useThree();
  const jeepRef = useRef<THREE.Group>(null);
  const wheelsRef = useRef<(THREE.Mesh | null)[]>([]);
  const radarRef = useRef<THREE.Mesh>(null);
  const keysRef = useRef<Record<string, boolean>>({});

  const jeepPosRef = useRef({ x: -5.2, z: 4.6 });
  const jeepVelRef = useRef({ x: 0, z: 0 });
  const jeepRotRef = useRef(0.6);
  const autoURef = useRef(0);
  const lastTriviaRef = useRef(-1);

  const safariCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(0, 0, 2.5),
          new THREE.Vector3(-10.2, 0, -1.6),
          new THREE.Vector3(0, 0, -14.2),
          new THREE.Vector3(15.4, 0, -9.9),
          new THREE.Vector3(10.6, 0, 0.0),
          new THREE.Vector3(11.4, 0, 8.0),
          new THREE.Vector3(-10.2, 0, 9.2),
        ],
        true,
        'catmullrom',
        0.5,
      ),
    [],
  );

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
      keysRef.current[e.code] = true;
    };
    const up = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useEffect(() => {
    jeepVelRef.current = { x: 0, z: 0 };
    if (mode === 'drive') {
      if (isPointWalkable(playerPosRef.current.x, playerPosRef.current.z)) {
        jeepPosRef.current = {
          x: playerPosRef.current.x,
          z: playerPosRef.current.z,
        };
      } else {
        jeepPosRef.current = { x: 0, z: 2.5 };
      }
    } else if (mode === 'auto') {
      autoURef.current = 0;
      lastTriviaRef.current = -1;
    }
  }, [mode, playerPosRef]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const maxSpeed = 4.8;
    const t = state.clock.elapsedTime;
    let wheelSpeed = 0;

    if (radarRef.current) {
      radarRef.current.rotation.y += dt * 2.2;
    }

    if (mode === 'drive') {
      const turnRate = 2.4;
      const keys = keysRef.current;
      let rawRight =
        (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) -
        (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
      let rawForward =
        (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) -
        (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);

      if (
        Math.abs(joystickVecRef.current.x) > 0.08 ||
        Math.abs(joystickVecRef.current.y) > 0.08
      ) {
        rawRight += joystickVecRef.current.x;
        rawForward -= joystickVecRef.current.y;
      }

      const hasInput = Math.abs(rawRight) > 0.05 || Math.abs(rawForward) > 0.05;
      if (hasInput) {
        camera.getWorldDirection(_camForward);
        _camForward.y = 0;
        if (_camForward.lengthSq() < 0.0001) _camForward.set(-1, 0, -1);
        _camForward.normalize();
        _camRight.crossVectors(_camForward, _up).normalize();

        let dirX = _camRight.x * rawRight + _camForward.x * rawForward;
        let dirZ = _camRight.z * rawRight + _camForward.z * rawForward;
        const len = Math.hypot(dirX, dirZ);
        if (len > 1) {
          dirX /= len;
          dirZ /= len;
        }

        const accelAlpha = Math.min(1, 6 * dt);
        jeepVelRef.current.x = THREE.MathUtils.lerp(jeepVelRef.current.x, dirX, accelAlpha);
        jeepVelRef.current.z = THREE.MathUtils.lerp(jeepVelRef.current.z, dirZ, accelAlpha);
      } else {
        const frictionAlpha = Math.min(1, 6 * dt);
        jeepVelRef.current.x = THREE.MathUtils.lerp(jeepVelRef.current.x, 0, frictionAlpha);
        jeepVelRef.current.z = THREE.MathUtils.lerp(jeepVelRef.current.z, 0, frictionAlpha);
      }

      let curDirLen = Math.hypot(jeepVelRef.current.x, jeepVelRef.current.z);
      if (curDirLen > 1) {
        jeepVelRef.current.x /= curDirLen;
        jeepVelRef.current.z /= curDirLen;
        curDirLen = 1;
      }

      if (curDirLen > 0.01) {
        const nextX = jeepPosRef.current.x + jeepVelRef.current.x * dt * maxSpeed;
        const nextZ = jeepPosRef.current.z + jeepVelRef.current.z * dt * maxSpeed;

        if (isPointWalkable(nextX, jeepPosRef.current.z)) {
          jeepPosRef.current.x = nextX;
        } else {
          jeepVelRef.current.x = 0;
        }
        if (isPointWalkable(jeepPosRef.current.x, nextZ)) {
          jeepPosRef.current.z = nextZ;
        } else {
          jeepVelRef.current.z = 0;
        }

        if (curDirLen > 0.05) {
          const desiredAngle = Math.atan2(jeepVelRef.current.x, jeepVelRef.current.z);
          let diff = desiredAngle - jeepRotRef.current;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const maxTurn = turnRate * dt;
          if (Math.abs(diff) <= maxTurn) {
            jeepRotRef.current = desiredAngle;
          } else {
            jeepRotRef.current += Math.sign(diff) * maxTurn;
          }
        }
        wheelSpeed = curDirLen * maxSpeed;
      }

      playerPosRef.current.x = jeepPosRef.current.x;
      playerPosRef.current.z = jeepPosRef.current.z;
    } else if (mode === 'auto') {
      autoURef.current = (autoURef.current + dt * 0.022) % 1;
      const p = safariCurve.getPointAt(autoURef.current);
      const tan = safariCurve.getTangentAt(autoURef.current);

      jeepPosRef.current.x = p.x;
      jeepPosRef.current.z = p.z;
      jeepRotRef.current = Math.atan2(tan.x, tan.z);
      playerPosRef.current.x = p.x;
      playerPosRef.current.z = p.z;
      wheelSpeed = 3.3;

      const u = autoURef.current;
      let stopIdx = 0;
      if (u < 0.1) stopIdx = 0;
      else if (u < 0.26) stopIdx = 1;
      else if (u < 0.42) stopIdx = 2;
      else if (u < 0.56) stopIdx = 3;
      else if (u < 0.82) stopIdx = 4;
      else stopIdx = 5;

      if (stopIdx !== lastTriviaRef.current) {
        lastTriviaRef.current = stopIdx;
        onTriviaChange(stopIdx);
      }
    }

    if (jeepRef.current) {
      jeepRef.current.position.set(
        jeepPosRef.current.x,
        wheelSpeed > 0.2 ? Math.abs(Math.sin(t * 10)) * 0.03 : 0,
        jeepPosRef.current.z,
      );
      jeepRef.current.rotation.y = jeepRotRef.current;
    }

    if (wheelSpeed > 0.03) {
      wheelsRef.current.forEach((w) => {
        if (w) w.rotation.x += dt * wheelSpeed * 1.8;
      });
    }

    // Only animate camera during guided Auto Tour; Drive Safari leaves OrbitControls 100% unlocked
    if (mode === 'auto') {
      const backX = -Math.sin(jeepRotRef.current);
      const backZ = -Math.cos(jeepRotRef.current);
      _vecA.set(
        jeepPosRef.current.x + backX * 9.0,
        6.0,
        jeepPosRef.current.z + backZ * 9.0,
      );
      _vecB.set(jeepPosRef.current.x, 1.0, jeepPosRef.current.z);
      camera.position.lerp(_vecA, 1 - Math.exp(-4.2 * dt));
      camera.lookAt(_vecB);
    }
  });

  const isRiding = mode === 'drive' || mode === 'auto';

  return (
    <group
      ref={jeepRef}
      position={[-5.2, 0, 4.6]}
      onClick={(e) => {
        e.stopPropagation();
        onSelectRide();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {!isRiding && (
        <ProjectedHtml
          position={[0, 2.0, 0]}
          center
          distanceFactor={14}
          zIndexRange={[10, 0]}
          style={{ pointerEvents: 'auto', willChange: 'transform', backfaceVisibility: 'hidden' }}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectRide();
            }}
            className="max-w-[160px] truncate px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-semibold shadow hover:bg-emerald-700 cursor-pointer whitespace-nowrap"
          >
            🚙 Drive Safari Jeep
          </button>
        </ProjectedHtml>
      )}

      <RoundedBox
        args={[1.22, 0.48, 1.92]}
        radius={0.14}
        smoothness={4}
        position={[0, 0.44, 0]}
        castShadow
      >
        <meshStandardMaterial color="#4D8B55" roughness={0.56} />
      </RoundedBox>
      <RoundedBox
        args={[1.1, 0.34, 0.62]}
        radius={0.12}
        smoothness={4}
        position={[0, 0.52, 0.66]}
        castShadow
      >
        <meshStandardMaterial color="#5BA165" roughness={0.52} />
      </RoundedBox>
      {[
        [-0.52, 1.0, -0.72],
        [0.52, 1.0, -0.72],
        [-0.52, 1.0, 0.28],
        [0.52, 1.0, 0.28],
      ].map(([x, y, z], i) => (
        <mesh key={`cage-${i}`} position={[x, y, z]} castShadow>
          <cylinderGeometry args={[0.045, 0.045, 0.74, 10]} />
          <meshStandardMaterial color="#334155" roughness={0.52} />
        </mesh>
      ))}
      <RoundedBox
        args={[1.18, 0.14, 1.18]}
        radius={0.06}
        smoothness={4}
        position={[0, 1.38, -0.22]}
        castShadow
      >
        <meshStandardMaterial color="#F3E5CE" roughness={0.68} />
      </RoundedBox>
      <RoundedBox
        args={[0.38, 0.24, 0.16]}
        radius={0.06}
        smoothness={3}
        ref={radarRef}
        position={[0, 1.62, -0.22]}
        castShadow
      >
        <meshStandardMaterial
          color="#14B8A6"
          emissive="#2DD4BF"
          emissiveIntensity={0.6}
        />
      </RoundedBox>
      <mesh position={[-0.36, 0.5, 0.99]}>
        <sphereGeometry args={[0.085, 10, 10]} />
        <meshBasicMaterial color="#FEF08A" />
      </mesh>
      <mesh position={[0.36, 0.5, 0.99]}>
        <sphereGeometry args={[0.085, 10, 10]} />
        <meshBasicMaterial color="#FEF08A" />
      </mesh>
      {[
        [-0.66, 0.26, 0.62],
        [0.66, 0.26, 0.62],
        [-0.66, 0.26, -0.62],
        [0.66, 0.26, -0.62],
      ].map(([x, y, z], idx) => (
        <mesh
          key={`wheel-${idx}`}
          ref={(el) => {
            wheelsRef.current[idx] = el;
          }}
          position={[x, y, z]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
        >
          <cylinderGeometry args={[0.26, 0.26, 0.2, 16]} />
          <meshStandardMaterial color="#1E293B" roughness={0.78} />
        </mesh>
      ))}

      {isRiding && (
        <group position={[0, 0.46, -0.15]}>
          <SeatedVoxelExplorer scale={0.7} avatarUrl={avatarUrl} />
        </group>
      )}
    </group>
  );
}

/* ============================================================================
 * 3. GIANT VOXEL FERRIS WHEEL (Side-Outside Cabin View Clearing All Struts)
 * ========================================================================== */
function GiantFerrisWheel({
  isRiding,
  onSelectRide,
  avatarUrl,
}: {
  isRiding: boolean;
  onSelectRide: () => void;
  avatarUrl?: string | null;
}) {
  const { camera, size } = useThree();
  const standRef = useRef<THREE.Group>(null);
  const wheelRef = useRef<THREE.Group>(null);
  const gondolaRefs = useRef<(THREE.Group | null)[]>([]);
  const angleRef = useRef(0);

  const GONDOLA_COLORS = [
    '#14B8A6',
    '#EC4899',
    '#F59E0B',
    '#38BDF8',
    '#A855F7',
    '#22C55E',
    '#FB7185',
    '#0EA5E9',
  ];
  const radius = 5.4;
  const centerWorld: [number, number, number] = [17.4, 6.8, 2.4];

  useEffect(() => {
    const pCam = camera as THREE.PerspectiveCamera;
    const { baseFov } = getResponsiveCameraMetrics(size.width, size.height);
    if (isRiding) {
      if (pCam.fov !== 52) {
        pCam.fov = 52;
        pCam.updateProjectionMatrix();
      }
    } else if (pCam.fov !== baseFov) {
      pCam.fov = baseFov;
      pCam.updateProjectionMatrix();
    }
    return () => {
      if (isRiding && pCam.fov !== baseFov) {
        pCam.fov = baseFov;
        pCam.updateProjectionMatrix();
      }
    };
  }, [camera, isRiding, size.width, size.height]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    angleRef.current += dt * 0.28;

    if (wheelRef.current) {
      wheelRef.current.rotation.z = angleRef.current;
    }

    gondolaRefs.current.forEach((g) => {
      if (g) g.rotation.z = -angleRef.current;
    });

    // Third-person scenic camera: 4.5 units to the outer-side & 1.5 units above occupied cabin,
    // looking toward the cabin so the seated character, Ferris wheel & entire island are visible.
    if (isRiding && gondolaRefs.current[0]) {
      gondolaRefs.current[0].getWorldPosition(_vecA);

      // Direction pointing outward from island center (0, 0, -2) away from the island
      _vecC.set(_vecA.x, 0, _vecA.z + 2.0).normalize();
      _camRight.set(-_vecC.z, 0, _vecC.x).normalize();

      // 4.5 units outer-side (with slight 26° side angle for wheel depth) + 1.5 units above cabin
      const camTargetPos = _vecA
        .clone()
        .addScaledVector(_vecC, 4.04)
        .addScaledVector(_camRight, 1.98)
        .addScaledVector(_up, 1.5);

      _vecB.copy(_vecA).addScaledVector(_up, 0.25);
      camera.position.lerp(camTargetPos, 1 - Math.exp(-5.0 * dt));
      camera.lookAt(_vecB);
    }
  });

  return (
    <group
      ref={standRef}
      position={[centerWorld[0], 0, centerWorld[2]]}
      rotation={[0, -Math.PI / 2.35, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelectRide();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {!isRiding && (
        <ProjectedHtml
          position={[0, 12.8, 0]}
          center
          distanceFactor={14}
          zIndexRange={[10, 0]}
          style={{ pointerEvents: 'auto', willChange: 'transform', backfaceVisibility: 'hidden' }}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectRide();
            }}
            className="max-w-[168px] truncate px-2.5 py-1 rounded-full bg-white/95 border border-amber-400 text-slate-800 text-[11px] font-bold shadow hover:bg-amber-500 hover:text-white cursor-pointer whitespace-nowrap"
          >
            🎡 Board Ferris Wheel
          </button>
        </ProjectedHtml>
      )}

      <RoundedBox
        args={[4.8, 1.1, 3.6]}
        radius={0.22}
        smoothness={4}
        position={[0, -0.45, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#3E4C5E" roughness={0.68} />
      </RoundedBox>
      <RoundedBox
        args={[5.0, 0.16, 3.8]}
        radius={0.07}
        smoothness={4}
        position={[0, 0.14, 0]}
        receiveShadow
      >
        <meshStandardMaterial color="#EFE6D5" roughness={0.64} />
      </RoundedBox>

      {[
        [-1.35, -1.1, -0.26],
        [1.35, -1.1, 0.26],
        [-1.35, 1.1, -0.26],
        [1.35, 1.1, 0.26],
      ].map(([x, z, rot], idx) => (
        <mesh
          key={`fw-leg-${idx}`}
          position={[x, 3.5, z]}
          rotation={[0, 0, rot]}
          castShadow
        >
          <cylinderGeometry args={[0.17, 0.2, 7.6, 12]} />
          <meshStandardMaterial color="#1E293B" roughness={0.6} />
        </mesh>
      ))}

      <group ref={wheelRef} position={[0, 6.8, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.55, 0.55, 2.4, 20]} />
          <meshStandardMaterial color="#F59E0B" roughness={0.35} />
        </mesh>

        {/* Continuous Glossy Circular Outer Rims */}
        <mesh position={[0, 0, -0.68]}>
          <torusGeometry args={[radius, 0.12, 12, 48]} />
          <meshStandardMaterial color="#0F766E" roughness={0.4} metalness={0.2} />
        </mesh>
        <mesh position={[0, 0, 0.68]}>
          <torusGeometry args={[radius, 0.12, 12, 48]} />
          <meshStandardMaterial color="#0F766E" roughness={0.4} metalness={0.2} />
        </mesh>

        {Array.from({ length: 16 }).map((_, i) => {
          const a = (i * Math.PI * 2) / 16;
          const rx = Math.cos(a) * radius;
          const ry = Math.sin(a) * radius;
          return (
            <group key={`spoke-${i}`}>
              <mesh position={[rx * 0.5, ry * 0.5, -0.68]} rotation={[0, 0, a + Math.PI / 2]}>
                <cylinderGeometry args={[0.055, 0.055, radius, 8]} />
                <meshStandardMaterial color="#FAF5EA" roughness={0.5} />
              </mesh>
              <mesh position={[rx * 0.5, ry * 0.5, 0.68]} rotation={[0, 0, a + Math.PI / 2]}>
                <cylinderGeometry args={[0.055, 0.055, radius, 8]} />
                <meshStandardMaterial color="#FAF5EA" roughness={0.5} />
              </mesh>
            </group>
          );
        })}

        {GONDOLA_COLORS.map((col, i) => {
          const a = (i * Math.PI * 2) / 8;
          const gx = Math.cos(a) * radius;
          const gy = Math.sin(a) * radius;
          return (
            <group
              key={`gondola-${i}`}
              ref={(el) => {
                gondolaRefs.current[i] = el;
              }}
              position={[gx, gy, 0]}
            >
              <RoundedBox
                args={[1.18, 0.72, 1.05]}
                radius={0.18}
                smoothness={4}
                position={[0, -0.55, 0]}
                castShadow
              >
                <meshStandardMaterial color={col} roughness={0.38} />
              </RoundedBox>
              {/* Elevated Canopy Roof + Slim Side Supports so seated character has full headroom */}
              <mesh position={[-0.5, 0.16, 0]}>
                <cylinderGeometry args={[0.032, 0.032, 1.32, 8]} />
                <meshStandardMaterial color="#E2E8F0" roughness={0.4} metalness={0.3} />
              </mesh>
              <mesh position={[0.5, 0.16, 0]}>
                <cylinderGeometry args={[0.032, 0.032, 1.32, 8]} />
                <meshStandardMaterial color="#E2E8F0" roughness={0.4} metalness={0.3} />
              </mesh>
              <RoundedBox
                args={[1.16, 0.12, 1.04]}
                radius={0.05}
                smoothness={3}
                position={[0, 0.86, 0]}
              >
                <meshStandardMaterial color="#FFFDF8" roughness={0.5} />
              </RoundedBox>
              {isRiding && i === 0 && (
                <group position={[0, -0.26, 0]}>
                  <SeatedVoxelExplorer scale={0.75} avatarUrl={avatarUrl} />
                </group>
              )}
            </group>
          );
        })}
      </group>
    </group>
  );
}

/* ============================================================================
 * 4. BOUNCY BUMPER PODS ARENA (Elevated Isometric Arena Cam: H=12, D=14)
 * ========================================================================== */
function BumperPodsArena({
  isRiding,
  joystickVecRef,
  playerPosRef,
  onSelectRide,
  onCollectArenaStar,
  avatarUrl,
}: {
  isRiding: boolean;
  joystickVecRef: React.MutableRefObject<{ x: number; y: number }>;
  playerPosRef: React.MutableRefObject<{ x: number; z: number }>;
  onSelectRide: () => void;
  onCollectArenaStar: () => void;
  avatarUrl?: string | null;
}) {
  const { camera } = useThree();
  const arenaCenter = useMemo(() => ({ x: -10.5, z: 9.5 }), []);
  const arenaRadius = 3.25;

  const playerPodRef = useRef<THREE.Group>(null);
  const npc1Ref = useRef<THREE.Group>(null);
  const npc2Ref = useRef<THREE.Group>(null);
  const starRefs = useRef<(THREE.Group | null)[]>([]);
  const burstGroupRef = useRef<THREE.Group>(null);
  const burstStateRef = useRef({ active: false, x: 0, z: 0, startTime: 0, color: '#FBBF24' });

  const playerState = useRef({ x: -10.5, z: 9.5, vx: 0, vz: 0, rot: 0 });
  const npc1State = useRef({ x: -12.1, z: 8.2, vx: 0.9, vz: 0.7 });
  const npc2State = useRef({ x: -8.9, z: 10.9, vx: -0.8, vz: 0.95 });
  const starCooldowns = useRef<number[]>([0, 0, 0, 0]);
  const keysRef = useRef<Record<string, boolean>>({});

  const burstDirs = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => {
        const a = (i * Math.PI * 2) / 10;
        return [Math.cos(a) * 3.0, 2.2 + (i % 3) * 0.5, Math.sin(a) * 3.0];
      }),
    [],
  );

  const arenaStars = useMemo(
    () => [
      { x: -12.3, z: 7.9 },
      { x: -8.7, z: 7.9 },
      { x: -12.3, z: 11.1 },
      { x: -8.7, z: 11.1 },
    ],
    [],
  );

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
      keysRef.current[e.code] = true;
    };
    const up = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useEffect(() => {
    if (isRiding) {
      playerState.current = { x: -10.5, z: 9.5, vx: 0, vz: 0, rot: 0 };
      playerPosRef.current = { x: -10.5, z: 9.5 };
      starCooldowns.current = [0, 0, 0, 0];
    }
  }, [isRiding, playerPosRef]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const maxSpeed = 4.8;
    const t = state.clock.elapsedTime;

    const npcs = [
      { ref: npc1Ref.current, st: npc1State.current },
      { ref: npc2Ref.current, st: npc2State.current },
    ];
    npcs.forEach(({ ref, st }) => {
      st.x += st.vx * dt;
      st.z += st.vz * dt;
      const dx = st.x - arenaCenter.x;
      const dz = st.z - arenaCenter.z;
      const d = Math.hypot(dx, dz);
      if (d > arenaRadius - 0.55) {
        const nx = dx / d;
        const nz = dz / d;
        st.x = arenaCenter.x + nx * (arenaRadius - 0.55);
        st.z = arenaCenter.z + nz * (arenaRadius - 0.55);
        const dot = st.vx * nx + st.vz * nz;
        if (dot > 0) {
          st.vx -= 2 * dot * nx;
          st.vz -= 2 * dot * nz;
        }
      }
      if (ref) {
        ref.position.set(st.x, 0.28 + Math.sin(t * 5 + st.x) * 0.04, st.z);
        ref.rotation.y = Math.atan2(st.vx, st.vz);
      }
    });

    if (isRiding) {
      const turnRate = 2.4;
      const p = playerState.current;
      const keys = keysRef.current;
      let rawRight =
        (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) -
        (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
      let rawForward =
        (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) -
        (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);

      if (
        Math.abs(joystickVecRef.current.x) > 0.08 ||
        Math.abs(joystickVecRef.current.y) > 0.08
      ) {
        rawRight += joystickVecRef.current.x;
        rawForward -= joystickVecRef.current.y;
      }

      const hasInput = Math.abs(rawRight) > 0.05 || Math.abs(rawForward) > 0.05;
      if (hasInput) {
        camera.getWorldDirection(_camForward);
        _camForward.y = 0;
        if (_camForward.lengthSq() < 0.0001) _camForward.set(-1, 0, -1);
        _camForward.normalize();
        _camRight.crossVectors(_camForward, _up).normalize();
        let dirX = _camRight.x * rawRight + _camForward.x * rawForward;
        let dirZ = _camRight.z * rawRight + _camForward.z * rawForward;
        const len = Math.hypot(dirX, dirZ);
        if (len > 1) {
          dirX /= len;
          dirZ /= len;
        }
        const accelAlpha = Math.min(1, 6 * dt);
        p.vx = THREE.MathUtils.lerp(p.vx, dirX, accelAlpha);
        p.vz = THREE.MathUtils.lerp(p.vz, dirZ, accelAlpha);
      } else {
        const frictionAlpha = Math.min(1, 6 * dt);
        p.vx = THREE.MathUtils.lerp(p.vx, 0, frictionAlpha);
        p.vz = THREE.MathUtils.lerp(p.vz, 0, frictionAlpha);
      }

      let curDirLen = Math.hypot(p.vx, p.vz);
      if (curDirLen > 1) {
        p.vx /= curDirLen;
        p.vz /= curDirLen;
        curDirLen = 1;
      }

      if (curDirLen > 0.05) {
        const desiredAngle = Math.atan2(p.vx, p.vz);
        let diff = desiredAngle - p.rot;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const maxTurn = turnRate * dt;
        if (Math.abs(diff) <= maxTurn) {
          p.rot = desiredAngle;
        } else {
          p.rot += Math.sign(diff) * maxTurn;
        }
      }

      // Strictly once per frame using dt * maxSpeed
      p.x += p.vx * dt * maxSpeed;
      p.z += p.vz * dt * maxSpeed;

      const dx = p.x - arenaCenter.x;
      const dz = p.z - arenaCenter.z;
      const dist = Math.hypot(dx, dz);
      if (dist > arenaRadius - 0.55) {
        const nx = dx / dist;
        const nz = dz / dist;
        p.x = arenaCenter.x + nx * (arenaRadius - 0.55);
        p.z = arenaCenter.z + nz * (arenaRadius - 0.55);
        const dot = p.vx * nx + p.vz * nz;
        if (dot > 0) {
          p.vx -= 2.0 * dot * nx;
          p.vz -= 2.0 * dot * nz;
        }
      }

      npcs.forEach(({ st }) => {
        const cx = p.x - st.x;
        const cz = p.z - st.z;
        const cd = Math.hypot(cx, cz);
        if (cd > 0.001 && cd < 1.28) {
          const nx = cx / cd;
          const nz = cz / cd;
          const overlap = 1.28 - cd;
          p.x += nx * overlap * 0.6;
          p.z += nz * overlap * 0.6;
          st.x -= nx * overlap * 0.4;
          st.z -= nz * overlap * 0.4;
          p.vx = nx;
          p.vz = nz;
          st.vx = -nx * 1.2;
          st.vz = -nz * 1.2;
          burstStateRef.current = {
            active: true,
            x: (p.x + st.x) * 0.5,
            z: (p.z + st.z) * 0.5,
            startTime: t,
            color: '#EC4899',
          };
        }
      });

      playerPosRef.current.x = p.x;
      playerPosRef.current.z = p.z;

      if (playerPodRef.current) {
        playerPodRef.current.position.set(p.x, 0.28 + Math.sin(t * 6) * 0.04, p.z);
        playerPodRef.current.rotation.y = p.rot;
      }

      arenaStars.forEach((star, idx) => {
        const g = starRefs.current[idx];
        const ready = t >= starCooldowns.current[idx];
        if (g) {
          g.visible = ready;
          g.position.y = 0.72 + Math.sin(t * 3.6 + idx) * 0.16;
          g.rotation.y = t * 2.5;
        }
        if (ready && Math.hypot(p.x - star.x, p.z - star.z) < 1.15) {
          starCooldowns.current[idx] = t + 3.5;
          burstStateRef.current = {
            active: true,
            x: star.x,
            z: star.z,
            startTime: t,
            color: '#FBBF24',
          };
          onCollectArenaStar();
        }
      });

      if (burstGroupRef.current) {
        const b = burstStateRef.current;
        if (!b.active || t - b.startTime > 0.65) {
          b.active = false;
          burstGroupRef.current.visible = false;
        } else {
          const age = t - b.startTime;
          burstGroupRef.current.visible = true;
          burstGroupRef.current.position.set(b.x, 0.6, b.z);
          const s = Math.max(0.01, 1 - age * 1.45);
          burstGroupRef.current.children.forEach((child, cIdx) => {
            const [dx, dy, dz] = burstDirs[cIdx];
            child.position.set(dx * age, dy * age - age * age * 3.2, dz * age);
            child.scale.setScalar(s);
            const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
            mat.color.set(cIdx % 2 === 0 ? b.color : '#14B8A6');
            mat.emissive.set(cIdx % 2 === 0 ? b.color : '#14B8A6');
          });
        }
      }
      // OrbitControls stays 100% unlocked during Bumper Pods so user can rotate/zoom freely
    } else if (playerPodRef.current) {
      playerPodRef.current.position.set(-10.5, 0.28 + Math.sin(t * 3) * 0.04, 11.4);
    }
  });

  return (
    <group>
      <mesh
        position={[arenaCenter.x, 0.25, arenaCenter.z]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[arenaRadius - 0.18, arenaRadius + 0.12, 8]} />
        <meshBasicMaterial
          color="#EC4899"
          transparent
          opacity={0.8}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      <group
        ref={playerPodRef}
        position={[-10.5, 0.28, 11.4]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectRide();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <mesh castShadow>
          <cylinderGeometry args={[0.64, 0.68, 0.22, 24]} />
          <meshStandardMaterial color="#1E293B" roughness={0.5} />
        </mesh>
        <RoundedBox
          args={[0.88, 0.26, 0.96]}
          radius={0.11}
          smoothness={4}
          position={[0, 0.16, 0]}
          castShadow
        >
          <meshStandardMaterial color="#14B8A6" roughness={0.34} />
        </RoundedBox>
        <mesh position={[0, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.66, 0.08, 12, 28]} />
          <meshStandardMaterial
            color="#2DD4BF"
            emissive="#14B8A6"
            emissiveIntensity={0.6}
          />
        </mesh>
        {isRiding && (
          <group position={[0, 0.24, -0.05]}>
            <SeatedVoxelExplorer scale={0.72} avatarUrl={avatarUrl} />
          </group>
        )}
      </group>

      {[
        { ref: npc1Ref, color: '#EC4899', pos: [-12.1, 0.28, 8.2] as [number, number, number] },
        { ref: npc2Ref, color: '#F59E0B', pos: [-8.9, 0.28, 10.9] as [number, number, number] },
      ].map((npc, idx) => (
        <group key={`npc-pod-${idx}`} ref={npc.ref} position={npc.pos}>
          <mesh castShadow>
            <cylinderGeometry args={[0.62, 0.66, 0.22, 24]} />
            <meshStandardMaterial color="#1E293B" roughness={0.5} />
          </mesh>
          <RoundedBox
            args={[0.84, 0.24, 0.9]}
            radius={0.1}
            smoothness={4}
            position={[0, 0.16, 0]}
            castShadow
          >
            <meshStandardMaterial color={npc.color} roughness={0.36} />
          </RoundedBox>
          <mesh position={[0, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.64, 0.075, 10, 24]} />
            <meshStandardMaterial color={npc.color} emissive={npc.color} emissiveIntensity={0.35} />
          </mesh>
        </group>
      ))}

      {isRiding &&
        arenaStars.map((star, idx) => (
          <group
            key={`arena-star-${idx}`}
            ref={(el) => {
              starRefs.current[idx] = el;
            }}
            position={[star.x, 0.72, star.z]}
          >
            <mesh castShadow>
              <icosahedronGeometry args={[0.3, 0]} />
              <meshStandardMaterial
                color="#FBBF24"
                emissive="#F59E0B"
                emissiveIntensity={0.95}
              />
            </mesh>
          </group>
        ))}

      <group ref={burstGroupRef} visible={false}>
        {burstDirs.map((_, idx) => (
          <mesh key={`bumper-burst-${idx}`}>
            <sphereGeometry args={[0.1, 10, 10]} />
            <meshStandardMaterial
              color="#FBBF24"
              emissive="#FBBF24"
              emissiveIntensity={0.95}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/* ============================================================================
 * ROOT THEME PARK RIDES ORCHESTRATOR
 * ========================================================================== */
interface ThemeParkRidesProps {
  activeAttraction: ParkAttractionId;
  joystickVecRef: React.MutableRefObject<{ x: number; y: number }>;
  playerPosRef: React.MutableRefObject<{ x: number; z: number }>;
  onSelectAttraction: (id: ParkAttractionId) => void;
  onCompleteCoasterLoop: () => void;
  onTriviaChange: (idx: number) => void;
  onCollectArenaStar: () => void;
  avatarUrl?: string | null;
}

export function ThemeParkRides({
  activeAttraction,
  joystickVecRef,
  playerPosRef,
  onSelectAttraction,
  onCompleteCoasterLoop,
  onTriviaChange,
  onCollectArenaStar,
  avatarUrl,
}: ThemeParkRidesProps) {
  return (
    <group>
      <VoxelRollerCoaster
        isRiding={activeAttraction === 'coaster'}
        onSelectRide={() => onSelectAttraction('coaster')}
        onCompleteLoop={onCompleteCoasterLoop}
        avatarUrl={avatarUrl}
      />

      <AISafariJeep
        mode={
          activeAttraction === 'safari-drive'
            ? 'drive'
            : activeAttraction === 'safari-auto'
              ? 'auto'
              : 'idle'
        }
        joystickVecRef={joystickVecRef}
        playerPosRef={playerPosRef}
        onSelectRide={() => onSelectAttraction('safari-drive')}
        onTriviaChange={onTriviaChange}
        avatarUrl={avatarUrl}
      />

      <GiantFerrisWheel
        isRiding={activeAttraction === 'ferris'}
        onSelectRide={() => onSelectAttraction('ferris')}
        avatarUrl={avatarUrl}
      />

      <BumperPodsArena
        isRiding={activeAttraction === 'bumper'}
        joystickVecRef={joystickVecRef}
        playerPosRef={playerPosRef}
        onSelectRide={() => onSelectAttraction('bumper')}
        onCollectArenaStar={onCollectArenaStar}
        avatarUrl={avatarUrl}
      />
    </group>
  );
}
