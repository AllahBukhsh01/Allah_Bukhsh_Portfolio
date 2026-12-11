import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox, useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

void MeshoptDecoder.ready;

let sharedDracoLoader: DRACOLoader | null = null;
function getSharedDracoLoader(): DRACOLoader {
  if (!sharedDracoLoader) {
    sharedDracoLoader = new DRACOLoader();
    sharedDracoLoader.setDecoderPath(
      'https://www.gstatic.com/draco/versioned/decoders/1.5.7/',
    );
    sharedDracoLoader.preload();
  }
  return sharedDracoLoader;
}

type GltfExtendLoader = NonNullable<Parameters<typeof useGLTF>[3]>;

const configureAvatarGltfLoader: GltfExtendLoader = (loader) => {
  loader.setCrossOrigin('anonymous');
  loader.setDRACOLoader(
    getSharedDracoLoader() as unknown as Parameters<
      typeof loader.setDRACOLoader
    >[0],
  );
  loader.setMeshoptDecoder(MeshoptDecoder);
};

interface StylizedAvatarProps {
  avatarUrl?: string | null;
  seated?: boolean;
  scale?: number;
  isMovingRef?: React.MutableRefObject<boolean>;
}

class AvatarErrorBoundary extends React.Component<
  { resetKey: string; fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: {
    resetKey: string;
    fallback: React.ReactNode;
    children: React.ReactNode;
  }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: unknown) {
    console.warn('Custom .glb avatar failed to load, using default avatar:', error);
  }
  componentDidUpdate(prevProps: { resetKey: string }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

const _probeVertex = new THREE.Vector3();

function detectReversedFrontZ(
  root: THREE.Object3D,
  box: THREE.Box3,
  size: THREE.Vector3,
  isBust: boolean,
): boolean {
  if (isBust || size.y <= 0.001) return false;
  const footCutoffY = box.min.y + size.y * 0.14;
  let sumZ = 0;
  let count = 0;
  let minZ = Infinity;
  let maxZ = -Infinity;

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const pos = mesh.geometry.attributes?.position;
    if (!pos) return;
    const step = pos.count > 4000 ? Math.ceil(pos.count / 4000) : 1;
    for (let i = 0; i < pos.count; i += step) {
      _probeVertex.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      if (_probeVertex.y <= footCutoffY) {
        sumZ += _probeVertex.z;
        count += 1;
        if (_probeVertex.z < minZ) minZ = _probeVertex.z;
        if (_probeVertex.z > maxZ) maxZ = _probeVertex.z;
      }
    }
  });

  if (count < 12) return false;
  const meanZ = sumZ / count;
  const forwardReach = maxZ - meanZ;
  const backwardReach = meanZ - minZ;
  return backwardReach > forwardReach * 1.35;
}

function GltfAvatarModel({
  url,
  seated = false,
  scale = 1,
  isMovingRef,
}: {
  url: string;
  seated?: boolean;
  scale?: number;
  isMovingRef?: React.MutableRefObject<boolean>;
}) {
  const gltf = useGLTF(url, false, false, configureAvatarGltfLoader);
  const rootRef = useRef<THREE.Group>(null);

  const {
    clonedScene,
    normScale,
    yOffset,
    centerOffset,
    facingRotY,
    baseFloatY,
  } = useMemo(() => {
    const clone = SkeletonUtils.clone(gltf.scene);
    let hasLegOrLowerBody = false;

    clone.traverse((obj) => {
      if (
        /leg|foot|feet|toe|calf|shin|thigh|ankle|shoe|boot|trouser|pants|pelvis|hips/i.test(
          obj.name || '',
        )
      ) {
        hasLegOrLowerBody = true;
      }
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
          mesh.frustumCulled = false;
        }
      }
    });

    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const aspectYtoZ = size.z > 0.001 ? size.y / size.z : 2.5;
    const aspectYtoX = size.x > 0.001 ? size.y / size.x : 2.5;
    const isBust = !hasLegOrLowerBody && aspectYtoX < 1.55 && aspectYtoZ < 2.2;

    const targetHeight = isBust ? 1.05 : 2.1;
    const s = size.y > 0.001 ? targetHeight / size.y : 1;
    const reversed = detectReversedFrontZ(clone, box, size, isBust);

    return {
      clonedScene: clone,
      normScale: s,
      yOffset: -box.min.y * s,
      centerOffset: [-center.x * s, -center.z * s] as [number, number],
      facingRotY: reversed ? Math.PI : 0,
      baseFloatY: isBust ? (seated ? 0.15 : 0.82) : 0,
    };
  }, [gltf.scene, seated]);

  const { actions } = useAnimations(gltf.animations, clonedScene);

  useEffect(() => {
    const keys = Object.keys(actions);
    if (keys.length === 0) return;
    const preferred =
      actions[keys.find((k) => /idle|stand|walk/i.test(k)) ?? keys[0]];
    preferred?.reset().fadeIn(0.2).play();
    return () => {
      preferred?.fadeOut(0.2);
    };
  }, [actions]);

  useFrame((state) => {
    if (!rootRef.current) return;
    const t = state.clock.elapsedTime;
    const moving = Boolean(isMovingRef?.current) && !seated;
    if (moving) {
      rootRef.current.position.y = baseFloatY + Math.abs(Math.sin(t * 13)) * 0.07;
      rootRef.current.rotation.z = Math.sin(t * 13) * 0.03;
    } else {
      rootRef.current.position.y = baseFloatY + Math.sin(t * 2.1) * 0.015;
      rootRef.current.rotation.z = 0;
    }
  });

  return (
    <group scale={scale} position={[0, seated ? -0.15 : 0, 0]}>
      <group ref={rootRef} position={[0, baseFloatY, 0]} rotation={[0, facingRotY, 0]}>
        <primitive
          object={clonedScene}
          scale={normScale}
          position={[centerOffset[0], yOffset, centerOffset[1]]}
        />
      </group>
    </group>
  );
}

export function BuiltInStylizedAvatar({
  seated = false,
  scale = 1,
  isMovingRef,
}: Omit<StylizedAvatarProps, 'avatarUrl'>) {
  const bodyGroupRef = useRef<THREE.Group>(null);
  const headGroupRef = useRef<THREE.Group>(null);
  const leftLegHipRef = useRef<THREE.Group>(null);
  const rightLegHipRef = useRef<THREE.Group>(null);
  const leftArmShoulderRef = useRef<THREE.Group>(null);
  const rightArmShoulderRef = useRef<THREE.Group>(null);
  const chestGroupRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const moving = Boolean(isMovingRef?.current) && !seated;

    if (seated) {
      if (bodyGroupRef.current) {
        bodyGroupRef.current.position.y = -0.34 + Math.sin(t * 2.6) * 0.012;
      }
      if (leftLegHipRef.current && rightLegHipRef.current) {
        leftLegHipRef.current.rotation.x = -Math.PI / 2.25;
        rightLegHipRef.current.rotation.x = -Math.PI / 2.25;
      }
      if (leftArmShoulderRef.current && rightArmShoulderRef.current) {
        leftArmShoulderRef.current.rotation.x = -0.58 + Math.sin(t * 2.4) * 0.04;
        rightArmShoulderRef.current.rotation.x = -0.58 - Math.sin(t * 2.4) * 0.04;
      }
      if (headGroupRef.current) {
        headGroupRef.current.rotation.y = Math.sin(t * 1.4) * 0.08;
        headGroupRef.current.rotation.x = 0.04;
      }
      return;
    }

    const stride = moving ? Math.sin(t * 13) : 0;
    const targetBounce = moving
      ? Math.abs(Math.sin(t * 13)) * 0.075
      : Math.sin(t * 2.2) * 0.015;

    if (bodyGroupRef.current) {
      bodyGroupRef.current.position.y = THREE.MathUtils.damp(
        bodyGroupRef.current.position.y,
        targetBounce,
        14,
        dt,
      );
      bodyGroupRef.current.rotation.x = THREE.MathUtils.damp(
        bodyGroupRef.current.rotation.x,
        moving ? 0.06 : 0,
        10,
        dt,
      );
    }

    if (chestGroupRef.current) {
      const breath = moving ? 1 : 1 + Math.sin(t * 2.2) * 0.014;
      chestGroupRef.current.scale.set(breath, 1, breath);
    }

    if (leftLegHipRef.current && rightLegHipRef.current) {
      leftLegHipRef.current.rotation.x = THREE.MathUtils.damp(
        leftLegHipRef.current.rotation.x,
        stride * 0.62,
        16,
        dt,
      );
      rightLegHipRef.current.rotation.x = THREE.MathUtils.damp(
        rightLegHipRef.current.rotation.x,
        -stride * 0.62,
        16,
        dt,
      );
    }

    if (leftArmShoulderRef.current && rightArmShoulderRef.current) {
      leftArmShoulderRef.current.rotation.x = THREE.MathUtils.damp(
        leftArmShoulderRef.current.rotation.x,
        moving ? -stride * 0.55 : Math.sin(t * 2.0) * 0.03,
        16,
        dt,
      );
      rightArmShoulderRef.current.rotation.x = THREE.MathUtils.damp(
        rightArmShoulderRef.current.rotation.x,
        moving ? stride * 0.55 : -Math.sin(t * 2.0) * 0.03,
        16,
        dt,
      );
    }

    if (headGroupRef.current) {
      headGroupRef.current.rotation.y = THREE.MathUtils.damp(
        headGroupRef.current.rotation.y,
        moving ? Math.sin(t * 6.5) * 0.04 : Math.sin(t * 1.1) * 0.08,
        8,
        dt,
      );
    }
  });

  // Palette matched directly to reference portrait (image_eb73b997.png)
  const skinColor = '#E3B592';
  const suitColor = '#27292E';
  const suitLapelColor = '#1C1E23';
  const trouserColor = '#1E2025';
  const shoeColor = '#111216';
  const shirtColor = '#F8FAFC';
  const tieColor = '#7C3AED';
  const tieKnotColor = '#6D28D9';
  const hairColor = '#181A20';

  return (
    <group scale={scale}>
      <group ref={bodyGroupRef}>
        {/* Left Leg (Trouser + Dress Shoe) */}
        <group ref={leftLegHipRef} position={[-0.125, 0.54, 0]}>
          <mesh position={[0, -0.24, 0]} castShadow>
            <capsuleGeometry args={[0.088, 0.34, 8, 14]} />
            <meshStandardMaterial color={trouserColor} roughness={0.68} />
          </mesh>
          <RoundedBox
            args={[0.16, 0.1, 0.25]}
            radius={0.04}
            smoothness={4}
            position={[0, -0.49, 0.04]}
            castShadow
          >
            <meshStandardMaterial color={shoeColor} roughness={0.35} metalness={0.1} />
          </RoundedBox>
        </group>

        {/* Right Leg (Trouser + Dress Shoe) */}
        <group ref={rightLegHipRef} position={[0.125, 0.54, 0]}>
          <mesh position={[0, -0.24, 0]} castShadow>
            <capsuleGeometry args={[0.088, 0.34, 8, 14]} />
            <meshStandardMaterial color={trouserColor} roughness={0.68} />
          </mesh>
          <RoundedBox
            args={[0.16, 0.1, 0.25]}
            radius={0.04}
            smoothness={4}
            position={[0, -0.49, 0.04]}
            castShadow
          >
            <meshStandardMaterial color={shoeColor} roughness={0.35} metalness={0.1} />
          </RoundedBox>
        </group>

        {/* Tailored Suit Torso + White Dress Shirt + Royal Purple Tie */}
        <group ref={chestGroupRef} position={[0, 0.84, 0]}>
          {/* Main Tailored Charcoal Blazer */}
          <RoundedBox
            args={[0.5, 0.62, 0.3]}
            radius={0.11}
            smoothness={5}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial color={suitColor} roughness={0.62} />
          </RoundedBox>

          {/* Subtle Suit Jacket Buttons */}
          <mesh position={[0, -0.06, 0.155]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.018, 0.018, 0.02, 10]} />
            <meshStandardMaterial color="#111216" roughness={0.4} />
          </mesh>
          <mesh position={[0, -0.17, 0.155]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.018, 0.018, 0.02, 10]} />
            <meshStandardMaterial color="#111216" roughness={0.4} />
          </mesh>

          {/* Crisp White Dress Shirt V-Front & Collar */}
          <RoundedBox
            args={[0.2, 0.32, 0.04]}
            radius={0.018}
            smoothness={3}
            position={[0, 0.15, 0.14]}
          >
            <meshStandardMaterial color={shirtColor} roughness={0.45} />
          </RoundedBox>
          <RoundedBox
            args={[0.11, 0.08, 0.04]}
            radius={0.015}
            smoothness={3}
            position={[-0.07, 0.3, 0.148]}
            rotation={[0, 0, -0.35]}
          >
            <meshStandardMaterial color={shirtColor} roughness={0.45} />
          </RoundedBox>
          <RoundedBox
            args={[0.11, 0.08, 0.04]}
            radius={0.015}
            smoothness={3}
            position={[0.07, 0.3, 0.148]}
            rotation={[0, 0, 0.35]}
          >
            <meshStandardMaterial color={shirtColor} roughness={0.45} />
          </RoundedBox>

          {/* Charcoal Suit Lapels framing the Shirt V */}
          <RoundedBox
            args={[0.085, 0.32, 0.045]}
            radius={0.015}
            smoothness={3}
            position={[-0.1, 0.16, 0.146]}
            rotation={[0, 0, 0.24]}
          >
            <meshStandardMaterial color={suitLapelColor} roughness={0.58} />
          </RoundedBox>
          <RoundedBox
            args={[0.085, 0.32, 0.045]}
            radius={0.015}
            smoothness={3}
            position={[0.1, 0.16, 0.146]}
            rotation={[0, 0, -0.24]}
          >
            <meshStandardMaterial color={suitLapelColor} roughness={0.58} />
          </RoundedBox>

          {/* Signature Royal-Purple Necktie */}
          <RoundedBox
            args={[0.068, 0.062, 0.036]}
            radius={0.016}
            smoothness={3}
            position={[0, 0.255, 0.162]}
          >
            <meshStandardMaterial color={tieKnotColor} roughness={0.42} />
          </RoundedBox>
          <RoundedBox
            args={[0.064, 0.24, 0.026]}
            radius={0.014}
            smoothness={3}
            position={[0, 0.115, 0.16]}
          >
            <meshStandardMaterial color={tieColor} roughness={0.46} />
          </RoundedBox>
          <mesh position={[0, -0.02, 0.16]} rotation={[0, 0, Math.PI]}>
            <coneGeometry args={[0.035, 0.065, 4]} />
            <meshStandardMaterial color={tieColor} roughness={0.46} />
          </mesh>

          {/* Neck */}
          <mesh position={[0, 0.34, 0.01]} castShadow>
            <cylinderGeometry args={[0.088, 0.098, 0.14, 14]} />
            <meshStandardMaterial color={skinColor} roughness={0.64} />
          </mesh>
        </group>

        {/* Left Blazer Arm + White Shirt Cuff + Rounded Hand */}
        <group ref={leftArmShoulderRef} position={[-0.31, 1.07, 0]}>
          <mesh position={[0, -0.18, 0]} castShadow>
            <capsuleGeometry args={[0.072, 0.3, 8, 12]} />
            <meshStandardMaterial color={suitColor} roughness={0.62} />
          </mesh>
          <mesh position={[0, -0.35, 0]}>
            <cylinderGeometry args={[0.062, 0.062, 0.04, 12]} />
            <meshStandardMaterial color={shirtColor} roughness={0.45} />
          </mesh>
          <mesh position={[0, -0.41, 0]} castShadow>
            <sphereGeometry args={[0.062, 12, 12]} />
            <meshStandardMaterial color={skinColor} roughness={0.64} />
          </mesh>
        </group>

        {/* Right Blazer Arm + White Shirt Cuff + Rounded Hand */}
        <group ref={rightArmShoulderRef} position={[0.31, 1.07, 0]}>
          <mesh position={[0, -0.18, 0]} castShadow>
            <capsuleGeometry args={[0.072, 0.3, 8, 12]} />
            <meshStandardMaterial color={suitColor} roughness={0.62} />
          </mesh>
          <mesh position={[0, -0.35, 0]}>
            <cylinderGeometry args={[0.062, 0.062, 0.04, 12]} />
            <meshStandardMaterial color={shirtColor} roughness={0.45} />
          </mesh>
          <mesh position={[0, -0.41, 0]} castShadow>
            <sphereGeometry args={[0.062, 12, 12]} />
            <meshStandardMaterial color={skinColor} roughness={0.64} />
          </mesh>
        </group>

        {/* Rounded Stylized Head (Matched to Portrait) */}
        <group ref={headGroupRef} position={[0, 1.46, 0.01]}>
          {/* Smooth Stylized Head Sphere */}
          <mesh scale={[0.96, 1.06, 0.94]} castShadow receiveShadow>
            <sphereGeometry args={[0.265, 24, 24]} />
            <meshStandardMaterial color={skinColor} roughness={0.64} />
          </mesh>

          {/* Rounded Ears */}
          <mesh position={[-0.25, -0.01, -0.01]} scale={[0.45, 0.85, 0.6]}>
            <sphereGeometry args={[0.068, 12, 12]} />
            <meshStandardMaterial color={skinColor} roughness={0.66} />
          </mesh>
          <mesh position={[0.25, -0.01, -0.01]} scale={[0.45, 0.85, 0.6]}>
            <sphereGeometry args={[0.068, 12, 12]} />
            <meshStandardMaterial color={skinColor} roughness={0.66} />
          </mesh>

          {/* Sculpted Nose */}
          <mesh position={[0, -0.025, 0.255]} scale={[0.7, 1.15, 0.85]}>
            <sphereGeometry args={[0.034, 12, 12]} />
            <meshStandardMaterial color="#D9A37C" roughness={0.65} />
          </mesh>

          {/* Expressive Dark Eyes + Sclera + White Catchlights */}
          {[-0.088, 0.088].map((ex, idx) => (
            <group key={`eye-${idx}`} position={[ex, 0.032, 0.224]}>
              <mesh scale={[1.15, 0.85, 0.55]}>
                <sphereGeometry args={[0.036, 12, 12]} />
                <meshStandardMaterial color="#FFFFFF" roughness={0.2} />
              </mesh>
              <mesh position={[0, 0, 0.016]} scale={[1, 1, 0.5]}>
                <sphereGeometry args={[0.023, 12, 12]} />
                <meshStandardMaterial color="#1F130D" roughness={0.22} />
              </mesh>
              <mesh position={[0.008, 0.009, 0.025]}>
                <sphereGeometry args={[0.007, 8, 8]} />
                <meshBasicMaterial color="#FFFFFF" />
              </mesh>
            </group>
          ))}

          {/* Groomed Dark Eyebrows */}
          <RoundedBox
            args={[0.095, 0.024, 0.03]}
            radius={0.01}
            smoothness={3}
            position={[-0.092, 0.092, 0.228]}
            rotation={[0, 0, 0.1]}
          >
            <meshStandardMaterial color={hairColor} roughness={0.78} />
          </RoundedBox>
          <RoundedBox
            args={[0.095, 0.024, 0.03]}
            radius={0.01}
            smoothness={3}
            position={[0.092, 0.092, 0.228]}
            rotation={[0, 0, -0.1]}
          >
            <meshStandardMaterial color={hairColor} roughness={0.78} />
          </RoundedBox>

          {/* Warm Smile Lips */}
          <RoundedBox
            args={[0.09, 0.022, 0.02]}
            radius={0.01}
            smoothness={3}
            position={[0, -0.115, 0.232]}
          >
            <meshStandardMaterial color="#C88A78" roughness={0.62} />
          </RoundedBox>

          {/* Groomed Mustache & Soul Patch */}
          <RoundedBox
            args={[0.12, 0.028, 0.034]}
            radius={0.012}
            smoothness={3}
            position={[0, -0.082, 0.238]}
          >
            <meshStandardMaterial color={hairColor} roughness={0.82} />
          </RoundedBox>
          <RoundedBox
            args={[0.042, 0.032, 0.03]}
            radius={0.01}
            smoothness={3}
            position={[0, -0.15, 0.226]}
          >
            <meshStandardMaterial color={hairColor} roughness={0.82} />
          </RoundedBox>

          {/* Groomed Short Black Beard along Jawline & Chin */}
          <mesh
            position={[0, -0.095, 0.035]}
            scale={[0.98, 0.85, 0.96]}
            castShadow
          >
            <sphereGeometry args={[0.258, 20, 18, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48]} />
            <meshStandardMaterial color={hairColor} roughness={0.85} />
          </mesh>

          {/* Voluminous Swept-Up Black Hair (Crown, Pompadour Crest, Sides & Back) */}
          <mesh position={[0, 0.145, -0.02]} scale={[1.03, 0.78, 1.04]} castShadow>
            <sphereGeometry args={[0.272, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
            <meshStandardMaterial color={hairColor} roughness={0.76} />
          </mesh>
          {/* Swept-up Pompadour Wave Crest */}
          <RoundedBox
            args={[0.38, 0.16, 0.34]}
            radius={0.075}
            smoothness={5}
            position={[-0.02, 0.265, 0.045]}
            rotation={[-0.18, 0, 0.08]}
            castShadow
          >
            <meshStandardMaterial color={hairColor} roughness={0.72} />
          </RoundedBox>
          {/* Back & Side Taper Hair */}
          <mesh position={[0, 0.04, -0.08]} scale={[1.02, 0.92, 0.86]} castShadow>
            <sphereGeometry args={[0.26, 18, 18]} />
            <meshStandardMaterial color={hairColor} roughness={0.8} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

export function StylizedAvatar({
  avatarUrl,
  seated = false,
  scale = 1,
  isMovingRef,
}: StylizedAvatarProps) {
  const fallback = (
    <BuiltInStylizedAvatar
      seated={seated}
      scale={scale}
      isMovingRef={isMovingRef}
    />
  );

  if (!avatarUrl) {
    return fallback;
  }

  return (
    <AvatarErrorBoundary resetKey={avatarUrl} fallback={fallback}>
      <Suspense fallback={fallback}>
        <GltfAvatarModel
          url={avatarUrl}
          seated={seated}
          scale={scale}
          isMovingRef={isMovingRef}
        />
      </Suspense>
    </AvatarErrorBoundary>
  );
}
