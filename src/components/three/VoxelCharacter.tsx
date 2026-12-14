import { type ComponentRef, useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import {
  type ActivePortfolioZone,
  type PressurePlateTarget,
} from './VoxelLandmarks';
import { StylizedAvatar } from './StylizedAvatar';
import { getResponsiveCameraMetrics } from './responsiveCamera';

export type CameraMode = 'follow' | 'free' | 'overview' | 'park-frame';

interface VoxelCharacterProps {
  pressurePlates: PressurePlateTarget[];
  walkTarget: [number, number, number] | null;
  onClearWalkTarget: () => void;
  onArrivedAtWalkTarget: () => void;
  joystickVecRef: React.MutableRefObject<{ x: number; y: number }>;
  playerPosRef: React.MutableRefObject<{ x: number; z: number }>;
  activePlateId: string | null;
  onTriggerPlate: (plate: PressurePlateTarget | null) => void;
  sunLightRef: React.RefObject<THREE.DirectionalLight | null>;
  controlsRef: React.RefObject<ComponentRef<typeof OrbitControls> | null>;
  cameraModeRef: React.MutableRefObject<CameraMode>;
  resetCamTick: number;
  onResumeFollow: () => void;
  parkActive: boolean;
  isParkFreeRoam: boolean;
  isRiding: boolean;
  isSkyRide: boolean;
  avatarUrl?: string | null;
  modalOriginPadRef: React.MutableRefObject<{
    position: [number, number];
    kind: PressurePlateTarget['kind'];
  } | null>;
  onAutoCloseModal: () => void;
  onZoneChange: (zone: ActivePortfolioZone) => void;
}

const WALKABLE_ZONES: [number, number, number, number][] = [
  // Spawn Plaza
  [-5.2, 5.2, -5.2, 5.2],
  // AI Lab Island
  [-16.8, -8.2, -6.8, 1.8],
  // Stepping stones: Spawn -> AI Lab
  [-9.8, -4.8, -3.2, 0.8],
  // Project Arcade Island
  [-6.8, 6.8, -20.5, -9.8],
  // Promenade: Spawn -> Projects
  [-1.8, 1.8, -10.8, -4.8],
  // Hall of Fame Garden Island (Certifications Pavilion)
  [10.7, 20.1, -14.9, -5.5],
  // Connecting bridge: Spawn -> Certs
  [4.4, 8.6, -7.0, -3.4],
  [7.4, 11.4, -8.5, -5.0],
  // Stepping stones: Projects -> Certs
  [6.8, 11.2, -14.2, -11.0],
  // Left-Front Contact Hub Island
  [8.4, 14.4, 5.6, 10.4],
  // Connecting bridge: Spawn -> Contact Hub
  [4.2, 7.0, 2.8, 5.8],
  [6.4, 9.2, 4.4, 7.0],
  // Front-Center Experience Trail Island
  [8.5, 13.5, -2.3, 2.3],
  // Short front bridge: Spawn -> Experience Trail
  [5.0, 8.8, -1.2, 1.2],
  // Mini-Game Arena Island (Southwest)
  [-14.0, -7.0, 6.0, 13.0],
  // Stepping stones: Spawn -> Mini-Game Arena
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

const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _overviewTarget = new THREE.Vector3(1.0, 0.0, -2.5);
const _overviewCamPos = new THREE.Vector3(23.5, 29.5, 23.5);
// Wide zoomed-out overview framing when entering Theme Park Mode
const _parkTarget = new THREE.Vector3(0, 0, 0);
const _parkCamPos = new THREE.Vector3(0, 26, 32);
const _desiredTarget = new THREE.Vector3();
const _desiredResetCam = new THREE.Vector3();
const _targetDelta = new THREE.Vector3();

export function VoxelCharacter({
  pressurePlates,
  walkTarget,
  onClearWalkTarget,
  onArrivedAtWalkTarget,
  joystickVecRef,
  playerPosRef,
  activePlateId,
  onTriggerPlate,
  sunLightRef,
  controlsRef,
  cameraModeRef,
  resetCamTick,
  onResumeFollow,
  parkActive,
  isParkFreeRoam,
  isRiding,
  isSkyRide,
  avatarUrl,
  modalOriginPadRef,
  onAutoCloseModal,
  onZoneChange,
}: VoxelCharacterProps) {
  const { camera, size } = useThree();
  const charGroupRef = useRef<THREE.Group>(null);
  const hoverBotRef = useRef<THREE.Group>(null);
  const targetMarkerRef = useRef<THREE.Mesh>(null);

  const isMovingRef = useRef(false);
  const rotYRef = useRef(0);
  const keysRef = useRef<Record<string, boolean>>({});
  const lastPlateRef = useRef<string | null>(null);
  const lastZoneRef = useRef<ActivePortfolioZone>(null);
  const resetAnimActiveRef = useRef(false);
  const hasFramedParkRef = useRef(false);
  const parkFrameElapsedRef = useRef(0);
  const prevCameraModeRef = useRef<CameraMode>(cameraModeRef.current);
  const wasSkyRideRef = useRef(false);
  const wasPortraitRef = useRef(size.width / Math.max(1, size.height) < 0.8);

  // Trigger smooth camera angle/distance reset when Reset Camera button is pressed
  useEffect(() => {
    if (resetCamTick > 0) {
      resetAnimActiveRef.current = true;
    }
  }, [resetCamTick]);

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
    if (!parkActive) {
      hasFramedParkRef.current = false;
      parkFrameElapsedRef.current = 0;
    }
  }, [parkActive]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    if (wasSkyRideRef.current && !isSkyRide && !parkActive) {
      resetAnimActiveRef.current = true;
    }
    wasSkyRideRef.current = isSkyRide;

    if (isRiding) {
      isMovingRef.current = false;
      if (targetMarkerRef.current) targetMarkerRef.current.visible = false;
      if (sunLightRef.current) {
        sunLightRef.current.position.set(
          playerPosRef.current.x + 18,
          17,
          playerPosRef.current.z + 11,
        );
        sunLightRef.current.target.position.set(
          playerPosRef.current.x,
          0,
          playerPosRef.current.z,
        );
        sunLightRef.current.target.updateMatrixWorld();
      }
      return;
    }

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

    let vx = 0;
    let vz = 0;
    let isMoving = false;
    const speed = 4.6;

    const hasManualInput =
      Math.abs(rawRight) > 0.05 || Math.abs(rawForward) > 0.05;

    if (hasManualInput) {
      if (walkTarget) onClearWalkTarget();
      // Resume following character when user presses WASD / Arrow keys / joystick,
      // except during Theme Park free-roam where OrbitControls must stay unlocked
      if (!isParkFreeRoam && cameraModeRef.current !== 'follow') {
        const wasOverview = cameraModeRef.current === 'overview';
        cameraModeRef.current = 'follow';
        if (wasOverview) {
          resetAnimActiveRef.current = true;
        }
        onResumeFollow();
      }

      // Camera-relative horizontal movement so WASD always aligns with current 360° orbit view
      camera.getWorldDirection(_camForward);
      _camForward.y = 0;
      if (_camForward.lengthSq() < 0.0001) _camForward.set(-1, 0, -1);
      _camForward.normalize();
      _camRight.crossVectors(_camForward, _up).normalize();

      vx = _camRight.x * rawRight + _camForward.x * rawForward;
      vz = _camRight.z * rawRight + _camForward.z * rawForward;
      const len = Math.hypot(vx, vz);
      if (len > 1) {
        vx /= len;
        vz /= len;
      }
      isMoving = true;
    } else if (walkTarget) {
      const dx = walkTarget[0] - playerPosRef.current.x;
      const dz = walkTarget[2] - playerPosRef.current.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.3) {
        vx = dx / dist;
        vz = dz / dist;
        isMoving = true;
      } else {
        onArrivedAtWalkTarget();
      }
    }

    isMovingRef.current = isMoving;

    if (isMoving) {
      const nextX = playerPosRef.current.x + vx * speed * dt;
      const nextZ = playerPosRef.current.z + vz * speed * dt;

      if (walkTarget) {
        playerPosRef.current.x = nextX;
        playerPosRef.current.z = nextZ;
      } else {
        if (isPointWalkable(nextX, playerPosRef.current.z)) {
          playerPosRef.current.x = nextX;
        }
        if (isPointWalkable(playerPosRef.current.x, nextZ)) {
          playerPosRef.current.z = nextZ;
        }
      }

      const desiredAngle = Math.atan2(vx, vz);
      let diff = desiredAngle - rotYRef.current;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      rotYRef.current += diff * Math.min(1, dt * 12);
    }

    if (charGroupRef.current) {
      charGroupRef.current.position.set(
        playerPosRef.current.x,
        0,
        playerPosRef.current.z,
      );
      charGroupRef.current.rotation.y = rotYRef.current;
    }

    if (hoverBotRef.current) {
      hoverBotRef.current.position.y = 1.56 + Math.sin(t * 3.1) * 0.09;
      hoverBotRef.current.rotation.y = Math.sin(t * 1.3) * 0.28;
    }

    if (targetMarkerRef.current) {
      targetMarkerRef.current.visible = Boolean(walkTarget);
      if (walkTarget) {
        targetMarkerRef.current.position.set(walkTarget[0], 0.055, walkTarget[2]);
        const s = 1 + Math.sin(t * 6) * 0.14;
        targetMarkerRef.current.scale.set(s, s, 1);
      }
    }

    // Check Pressure Plate triggers
    let foundPlate: PressurePlateTarget | null = null;
    for (const plate of pressurePlates) {
      const d = Math.hypot(
        playerPosRef.current.x - plate.position[0],
        playerPosRef.current.z - plate.position[1],
      );
      if (d <= plate.radius) {
        foundPlate = plate;
        break;
      }
    }

    const foundId = foundPlate ? foundPlate.id : null;
    if (foundId !== lastPlateRef.current) {
      lastPlateRef.current = foundId;
      onTriggerPlate(foundPlate);
    }

    const px = playerPosRef.current.x;
    const pz = playerPosRef.current.z;
    let currentZone: ActivePortfolioZone = null;
    if (px >= -7.4 && px <= 7.4 && pz >= -21.2 && pz <= -9.5) {
      currentZone = 'projects';
    } else if (px >= 10.0 && px <= 20.8 && pz >= -15.6 && pz <= -4.8) {
      currentZone = 'certifications';
    }
    if (currentZone !== lastZoneRef.current) {
      lastZoneRef.current = currentZone;
      onZoneChange(currentZone);
    }

    const originPad = modalOriginPadRef.current;
    if (originPad) {
      const distFromOrigin = Math.hypot(
        playerPosRef.current.x - originPad.position[0],
        playerPosRef.current.z - originPad.position[1],
      );
      if (distFromOrigin > 2.2) {
        modalOriginPadRef.current = null;
        onAutoCloseModal();
      }
    }

    // Smart Google Maps-style Camera Rig paired with OrbitControls
    const controls = controlsRef.current;
    if (controls) {
      if (
        prevCameraModeRef.current === 'overview' &&
        cameraModeRef.current === 'follow'
      ) {
        resetAnimActiveRef.current = true;
      }
      prevCameraModeRef.current = cameraModeRef.current;

      const camMetrics = getResponsiveCameraMetrics(size.width, size.height);
      const isPortrait = camMetrics.aspect < 0.8;
      if (isPortrait !== wasPortraitRef.current) {
        wasPortraitRef.current = isPortrait;
        if (cameraModeRef.current === 'follow') {
          resetAnimActiveRef.current = true;
        }
      }
      _overviewCamPos.set(...camMetrics.overviewCamPos);
      _parkCamPos.set(...camMetrics.parkCamPos);

      if (cameraModeRef.current === 'overview') {
        resetAnimActiveRef.current = false;
        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          _overviewTarget.x,
          4.2,
          dt,
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          _overviewTarget.y,
          4.2,
          dt,
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          _overviewTarget.z,
          4.2,
          dt,
        );

        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          _overviewCamPos.x,
          4.0,
          dt,
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          _overviewCamPos.y,
          4.0,
          dt,
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          _overviewCamPos.z,
          4.0,
          dt,
        );
      } else if (parkActive && isParkFreeRoam) {
        resetAnimActiveRef.current = false;
        // If user starts dragging/zooming early, immediately mark park framing done
        if (cameraModeRef.current === 'free') {
          hasFramedParkRef.current = true;
        }

        // One-time 0.8s smooth transition to wide park overview upon entering Theme Park Mode
        if (!hasFramedParkRef.current) {
          parkFrameElapsedRef.current += dt;
          const tAlpha = 1 - Math.exp(-6.0 * dt);
          controls.target.lerp(_parkTarget, tAlpha);
          camera.position.lerp(_parkCamPos, tAlpha);

          if (parkFrameElapsedRef.current >= 0.8) {
            hasFramedParkRef.current = true;
            cameraModeRef.current = 'free';
          }
        }
        // Once hasFramedParkRef is true, never override camera.position or controls.target in Theme Park free-roam
      } else if (cameraModeRef.current === 'follow') {
        _desiredTarget.set(playerPosRef.current.x, 0.85, playerPosRef.current.z);
        _targetDelta.set(
          THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, 5.2, dt) -
            controls.target.x,
          THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, 5.2, dt) -
            controls.target.y,
          THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, 5.2, dt) -
            controls.target.z,
        );

        // Shift both target and camera by exact delta so user's custom orbit angle & zoom stay intact
        controls.target.add(_targetDelta);
        camera.position.add(_targetDelta);

        if (resetAnimActiveRef.current) {
          const [offX, offY, offZ] = camMetrics.followOffset;
          _desiredResetCam.set(
            playerPosRef.current.x + offX,
            offY,
            playerPosRef.current.z + offZ,
          );
          camera.position.x = THREE.MathUtils.damp(
            camera.position.x,
            _desiredResetCam.x,
            4.8,
            dt,
          );
          camera.position.y = THREE.MathUtils.damp(
            camera.position.y,
            _desiredResetCam.y,
            4.8,
            dt,
          );
          camera.position.z = THREE.MathUtils.damp(
            camera.position.z,
            _desiredResetCam.z,
            4.8,
            dt,
          );
          if (camera.position.distanceTo(_desiredResetCam) < 0.08) {
            resetAnimActiveRef.current = false;
          }
        }
      } else {
        // In 'free' mode, OrbitControls owns target & camera completely so user can pan/orbit anywhere
        resetAnimActiveRef.current = false;
      }
      controls.update();
    }

    if (sunLightRef.current) {
      sunLightRef.current.position.set(
        playerPosRef.current.x + 18,
        17,
        playerPosRef.current.z + 11,
      );
      sunLightRef.current.target.position.set(
        playerPosRef.current.x,
        0,
        playerPosRef.current.z,
      );
      sunLightRef.current.target.updateMatrixWorld();
    }

    if (activePlateId === '__never__') {
      // keep prop referenced
    }
  });

  return (
    <>
      <group ref={charGroupRef} position={[0, 0, 2.5]} visible={!isRiding}>
        {/* Smooth Pixar-style Avatar matching reference portrait (or custom .glb) */}
        <StylizedAvatar
          avatarUrl={avatarUrl}
          seated={false}
          scale={1}
          isMovingRef={isMovingRef}
        />

        {/* Sleek Spherical AI Hover-Bot Companion */}
        <group ref={hoverBotRef} position={[0.72, 1.56, 0.1]}>
          <mesh castShadow>
            <sphereGeometry args={[0.16, 18, 18]} />
            <meshStandardMaterial color="#FBF7EE" roughness={0.32} metalness={0.18} />
          </mesh>
          <mesh position={[0, 0.01, 0.115]} scale={[1.25, 0.52, 0.55]}>
            <sphereGeometry args={[0.095, 14, 14]} />
            <meshStandardMaterial
              color="#14B8A6"
              emissive="#2DD4BF"
              emissiveIntensity={0.95}
              roughness={0.2}
            />
          </mesh>
          <mesh rotation={[Math.PI / 2.2, 0.25, 0]}>
            <torusGeometry args={[0.21, 0.018, 8, 24]} />
            <meshStandardMaterial color="#7C3AED" roughness={0.38} metalness={0.3} />
          </mesh>
          <mesh position={[0, 0.19, 0]}>
            <cylinderGeometry args={[0.015, 0.015, 0.1, 8]} />
            <meshStandardMaterial color="#C95B42" />
          </mesh>
          <mesh position={[0, 0.25, 0]}>
            <sphereGeometry args={[0.032, 10, 10]} />
            <meshStandardMaterial
              color="#F59E0B"
              emissive="#F59E0B"
              emissiveIntensity={0.7}
            />
          </mesh>
        </group>
      </group>

      <mesh
        ref={targetMarkerRef}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
      >
        <ringGeometry args={[0.3, 0.45, 28]} />
        <meshBasicMaterial
          color="#14B8A6"
          transparent
          opacity={0.85}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>
    </>
  );
}
