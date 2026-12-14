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

const _rootToChar = new THREE.Matrix4();
const _translateToCenterGround = new THREE.Matrix4();
const _scaleNorm = new THREE.Matrix4();
const _rotFacing = new THREE.Matrix4();

interface AvatarDeformUniforms {
  uTime: { value: number };
  uWalkSpeed: { value: number };
  uSeated: { value: number };
  uModelHeight: { value: number };
  uModelWidth: { value: number };
}

function attachAvatarDeformShader(
  material: THREE.Material,
  meshToChar: THREE.Matrix4,
  charToMesh: THREE.Matrix4,
  sharedUniforms: AvatarDeformUniforms,
  deformEnabled: boolean,
): void {
  const mat = material as THREE.Material & {
    customProgramCacheKey?: () => string;
  };
  mat.customProgramCacheKey = () =>
    deformEnabled ? 'avatar-limb-deform-v4' : 'avatar-static-v4';

  if (!deformEnabled) return;

  const uMeshToChar = { value: meshToChar.clone() };
  const uCharToMesh = { value: charToMesh.clone() };

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.uniforms.uWalkSpeed = sharedUniforms.uWalkSpeed;
    shader.uniforms.uSeated = sharedUniforms.uSeated;
    shader.uniforms.uModelHeight = sharedUniforms.uModelHeight;
    shader.uniforms.uModelWidth = sharedUniforms.uModelWidth;
    shader.uniforms.uMeshToChar = uMeshToChar;
    shader.uniforms.uCharToMesh = uCharToMesh;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uTime;
      uniform float uWalkSpeed;
      uniform float uSeated;
      uniform float uModelHeight;
      uniform float uModelWidth;
      uniform mat4 uMeshToChar;
      uniform mat4 uCharToMesh;

      vec2 avatarRotateYZ(float dy, float dz, float angle) {
        float cA = cos(angle);
        float sA = sin(angle);
        return vec2(
          dz * sA + dy * cA,
          dz * cA - dy * sA
        );
      }`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      if (uWalkSpeed > 0.001 || uSeated > 0.001) {
        vec3 charPos = (uMeshToChar * vec4(transformed, 1.0)).xyz;
        float localX = charPos.x;
        float localY = charPos.y;
        float localZ = charPos.z;
        float H = uModelHeight;
        float W = uModelWidth;

        float hipY = 0.48 * H;
        float kneeY = 0.25 * H;
        float shoulderY = 0.77 * H;
        float elbowY = 0.59 * H;

        // Disjoint lateral masks so hands hanging near hips (abs(localX) > 0.20 * W) never deform as legs
        float armMaskSide = smoothstep(0.20 * W, 0.27 * W, abs(localX));
        float notArmMask = 1.0 - smoothstep(0.18 * W, 0.24 * W, abs(localX));

        if (uSeated > 0.001) {
          float seatW = clamp(uSeated, 0.0, 1.0);

          // 1. Seated 90-degree L-shaped legs (thighs forward +Z, lower legs/knees downward -Y)
          if (localY < 0.51 * H && notArmMask > 0.001) {
            float hipMask = smoothstep(0.51 * H, 0.45 * H, localY) * notArmMask;
            float kneeMask = smoothstep(0.27 * H, 0.22 * H, localY);

            float dThighY = max(localY, kneeY) - hipY;
            float dShinY = min(localY - kneeY, 0.0);

            float thighAngle = 1.52 * seatW * hipMask;
            float shinAngle = 0.30 * seatW * hipMask;

            vec2 pThigh = avatarRotateYZ(dThighY, localZ * (1.0 - kneeMask), thighAngle);
            vec2 pShin = avatarRotateYZ(dShinY, localZ * kneeMask, shinAngle);

            charPos.y = hipY + pThigh.x + pShin.x;
            charPos.z = pThigh.y + pShin.y;
          }

          // 2. Seated relaxed arms reaching forward toward lap / steering wheel
          if (armMaskSide > 0.001 && localY > 0.35 * H && localY < 0.80 * H) {
            float armTop = smoothstep(0.80 * H, 0.74 * H, localY);
            float armBot = smoothstep(0.35 * H, 0.38 * H, localY);
            float armMask = armMaskSide * armTop * armBot;
            float elbowMask = smoothstep(0.61 * H, 0.55 * H, localY);

            float dUpperY = max(localY, elbowY) - shoulderY;
            float dForeY = min(localY - elbowY, 0.0);

            float armSeatAngle = 0.48 * seatW * armMask;
            float foreSeatAngle = (0.48 + 0.45) * seatW * armMask;

            vec2 aUpper = avatarRotateYZ(dUpperY, localZ * (1.0 - elbowMask), armSeatAngle);
            vec2 aFore = avatarRotateYZ(dForeY, localZ * elbowMask, foreSeatAngle);

            charPos.y = shoulderY + aUpper.x + aFore.x;
            charPos.z = aUpper.y + aFore.y;
          }

          // 3. Keep upper torso, suit, tie & head upright (0 to -5 deg subtle natural posture at waist)
          if (localY > hipY) {
            float waistAbove = smoothstep(hipY, 0.56 * H, localY);
            vec2 uPosture = avatarRotateYZ(charPos.y - hipY, charPos.z, 0.06 * seatW * waistAbove);
            charPos.y = hipY + uPosture.x;
            charPos.z = uPosture.y;
          }
        } else if (uWalkSpeed > 0.001) {
          float phase = uTime * 10.0;
          float s = sin(phase);
          float c = cos(phase);
          float w = clamp(uWalkSpeed, 0.0, 1.0);

          // 1. Head Stabilization above neck (0.82 * modelHeight)
          float belowNeck = smoothstep(0.83 * H, 0.76 * H, localY);

          // 2. Waist, Hip & Torso Counter-Twist (localY ~ 0.45 to 0.78)
          if (localY > 0.36 * H && localY < 0.83 * H && notArmMask > 0.001) {
            float waistSwayMask =
              smoothstep(0.36 * H, 0.46 * H, localY) *
              smoothstep(0.83 * H, 0.70 * H, localY) *
              notArmMask;
            charPos.x += c * 0.022 * waistSwayMask * w;

            float hipFollow =
              smoothstep(0.36 * H, 0.45 * H, localY) *
              smoothstep(0.58 * H, 0.46 * H, localY);
            float shoulderTwist =
              smoothstep(0.50 * H, 0.72 * H, localY) * belowNeck;
            float yaw = s * (0.06 * shoulderTwist - 0.03 * hipFollow) * w * notArmMask;

            float cy = cos(yaw);
            float sy = sin(yaw);
            float rx = charPos.x * cy + charPos.z * sy;
            float rz = -charPos.x * sy + charPos.z * cy;
            charPos.x = rx;
            charPos.z = rz;
          }

          // 3. Articulated 2-Segment Legs: Thigh (0.25-0.48) + Knee Bend (-Z) & Foot Lift (+Y) on Shin/Foot (0.0-0.25)
          if (localY < 0.49 * H && notArmMask > 0.001) {
            float legSideSign = localX >= 0.0 ? 1.0 : -1.0;
            float legCenterFade = smoothstep(0.015 * W, 0.075 * W, abs(localX));
            float hipMask = smoothstep(0.49 * H, 0.43 * H, localY) * legCenterFade * notArmMask;
            float kneeMask = smoothstep(0.27 * H, 0.22 * H, localY);

            float dThighY = max(localY, kneeY) - hipY;
            float dShinY = min(localY - kneeY, 0.0);

            float swingPhase = s * legSideSign;
            float liftPhase = c * legSideSign;
            float thighAngle = swingPhase * 0.46 * w * hipMask;

            // Pronounced backward knee bend (-Z) & upward foot lift (+Y) during forward swing phase
            float forwardBend = clamp(max(0.0, swingPhase) * 0.85 + max(0.0, liftPhase) * 0.55, 0.0, 1.0);
            float kneeFlex = -0.82 * forwardBend * w * hipMask;
            float shinAngle = thighAngle + kneeFlex;

            vec2 pThigh = avatarRotateYZ(dThighY, charPos.z * (1.0 - kneeMask), thighAngle);
            vec2 pShin = avatarRotateYZ(dShinY, charPos.z * kneeMask, shinAngle);

            charPos.y = hipY + pThigh.x + pShin.x;
            charPos.z = pThigh.y + pShin.y;

            // Additional upward foot clearance & subtle backward knee tuck on forward swing
            float footLiftBoost = smoothstep(0.24 * H, 0.02 * H, localY);
            charPos.y += forwardBend * 0.065 * footLiftBoost * hipMask * w;
            charPos.z -= forwardBend * 0.045 * kneeMask * hipMask * w;
          }

          // 4. Natural Pendulum Arm & Hand Swing with Elbow Bend (abs(localX) > 0.20 * W, localY 0.40..0.80)
          if (armMaskSide > 0.001 && localY > 0.35 * H && localY < 0.81 * H) {
            float armSideSign = localX >= 0.0 ? 1.0 : -1.0;
            float armTop = smoothstep(0.81 * H, 0.74 * H, localY);
            float armBot = smoothstep(0.35 * H, 0.38 * H, localY);
            float armMask = armMaskSide * armTop * armBot;
            float elbowMask = smoothstep(0.61 * H, 0.55 * H, localY);

            float dUpperY = max(localY, elbowY) - shoulderY;
            float dForeY = min(localY - elbowY, 0.0);

            float armSwing = -armSideSign * s;
            float upperAngle = armSwing * 0.48 * w * armMask;
            float elbowBend = (0.18 + 0.36 * max(0.0, armSwing)) * w * armMask;
            float foreAngle = upperAngle + elbowBend;

            vec2 aUpper = avatarRotateYZ(dUpperY, charPos.z * (1.0 - elbowMask), upperAngle);
            vec2 aFore = avatarRotateYZ(dForeY, charPos.z * elbowMask, foreAngle);

            charPos.y = shoulderY + aUpper.x + aFore.x;
            charPos.z = aUpper.y + aFore.y;
          }
        }

        transformed = (uCharToMesh * vec4(charPos, 1.0)).xyz;
      }`,
    );
  };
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
  const shadowRef = useRef<THREE.Mesh>(null);

  const {
    clonedScene,
    normScale,
    normHeight,
    yOffset,
    centerOffset,
    facingRotY,
    isBust,
    sharedUniforms,
    clonedMaterials,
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
    });

    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const aspectYtoZ = size.z > 0.001 ? size.y / size.z : 2.5;
    const aspectYtoX = size.x > 0.001 ? size.y / size.x : 2.5;
    const detectedBust = !hasLegOrLowerBody && aspectYtoX < 1.55 && aspectYtoZ < 2.2;

    const targetHeight = detectedBust ? 1.05 : 2.1;
    const s = size.y > 0.001 ? targetHeight / size.y : 1;
    const computedNormHeight = size.y * s;
    const computedNormWidth = Math.max(size.x * s, 0.35);
    const reversed = detectReversedFrontZ(clone, box, size, detectedBust);
    const rotY = reversed ? Math.PI : 0;

    _translateToCenterGround.makeTranslation(-center.x, -box.min.y, -center.z);
    _scaleNorm.makeScale(s, s, s);
    _rotFacing.makeRotationY(rotY);
    _rootToChar
      .copy(_rotFacing)
      .multiply(_scaleNorm)
      .multiply(_translateToCenterGround);

    const uniforms: AvatarDeformUniforms = {
      uTime: { value: 0 },
      uWalkSpeed: { value: 0 },
      uSeated: { value: 0 },
      uModelHeight: { value: computedNormHeight },
      uModelWidth: { value: computedNormWidth },
    };

    const materialsToDispose: THREE.Material[] = [];
    const enableShaderDeform = !detectedBust && gltf.animations.length === 0;

    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
          mesh.frustumCulled = false;
        }

        if (enableShaderDeform && mesh.material) {
          const meshToChar = _rootToChar.clone().multiply(mesh.matrixWorld);
          const det = meshToChar.determinant();
          if (Math.abs(det) > 1e-8) {
            const charToMesh = meshToChar.clone().invert();
            if (Array.isArray(mesh.material)) {
              const clonedArr = mesh.material.map((m) => {
                const clonedMat = m.clone();
                attachAvatarDeformShader(
                  clonedMat,
                  meshToChar,
                  charToMesh,
                  uniforms,
                  true,
                );
                materialsToDispose.push(clonedMat);
                return clonedMat;
              });
              mesh.material = clonedArr;
            } else {
              const clonedMat = mesh.material.clone();
              attachAvatarDeformShader(
                clonedMat,
                meshToChar,
                charToMesh,
                uniforms,
                true,
              );
              materialsToDispose.push(clonedMat);
              mesh.material = clonedMat;
            }
          }
        }
      }
    });

    return {
      clonedScene: clone,
      normScale: s,
      normHeight: computedNormHeight,
      yOffset: -box.min.y * s,
      centerOffset: [-center.x * s, -center.z * s] as [number, number],
      facingRotY: rotY,
      isBust: detectedBust,
      sharedUniforms: uniforms,
      clonedMaterials: materialsToDispose,
    };
  }, [gltf.scene, gltf.animations.length]);

  useEffect(() => {
    sharedUniforms.uSeated.value = seated ? 1.0 : 0.0;
  }, [sharedUniforms, seated]);

  useEffect(() => {
    return () => {
      for (const mat of clonedMaterials) {
        mat.dispose();
      }
    };
  }, [clonedMaterials]);

  const baseFloatY = isBust
    ? seated
      ? 0.12
      : 0.82
    : seated
      ? -normHeight * 0.42
      : 0;

  const { actions } = useAnimations(gltf.animations, clonedScene);

  useEffect(() => {
    const keys = Object.keys(actions);
    if (keys.length === 0) return;
    const preferred = seated
      ? actions[keys.find((k) => /sit|seat|idle|stand/i.test(k)) ?? keys[0]]
      : actions[keys.find((k) => /idle|stand|walk/i.test(k)) ?? keys[0]];
    preferred?.reset().fadeIn(0.2).play();
    return () => {
      preferred?.fadeOut(0.2);
    };
  }, [actions, seated]);

  useFrame((state, delta) => {
    if (!rootRef.current) return;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const moving = Boolean(isMovingRef?.current) && !seated;

    sharedUniforms.uTime.value = t;
    sharedUniforms.uSeated.value = seated ? 1.0 : 0.0;
    sharedUniforms.uWalkSpeed.value = THREE.MathUtils.damp(
      sharedUniforms.uWalkSpeed.value,
      moving ? 1.0 : 0.0,
      10,
      dt,
    );

    if (seated) {
      const rideMicroY =
        Math.sin(t * 5.2) * 0.012 + Math.sin(t * 11.5) * 0.004;
      const targetY = baseFloatY + rideMicroY;
      const targetRotX = Math.cos(t * 2.8) * 0.018;
      const targetRotZ = Math.sin(t * 2.4) * 0.035;

      rootRef.current.position.y = THREE.MathUtils.damp(
        rootRef.current.position.y,
        targetY,
        12,
        dt,
      );
      rootRef.current.rotation.x = THREE.MathUtils.damp(
        rootRef.current.rotation.x,
        targetRotX,
        10,
        dt,
      );
      rootRef.current.rotation.z = THREE.MathUtils.damp(
        rootRef.current.rotation.z,
        targetRotZ,
        10,
        dt,
      );
      rootRef.current.scale.x = THREE.MathUtils.damp(rootRef.current.scale.x, 1, 12, dt);
      rootRef.current.scale.y = THREE.MathUtils.damp(rootRef.current.scale.y, 1, 12, dt);
      rootRef.current.scale.z = THREE.MathUtils.damp(rootRef.current.scale.z, 1, 12, dt);
      return;
    }

    if (moving) {
      const stepWave = Math.sin(t * 10);
      const stepBounce = Math.abs(stepWave);
      const targetY = baseFloatY + stepBounce * 0.12;
      const targetRotZ = stepWave * 0.07;
      const targetRotX = 0.06;

      rootRef.current.position.y = THREE.MathUtils.damp(
        rootRef.current.position.y,
        targetY,
        18,
        dt,
      );
      rootRef.current.rotation.z = THREE.MathUtils.damp(
        rootRef.current.rotation.z,
        targetRotZ,
        16,
        dt,
      );
      rootRef.current.rotation.x = THREE.MathUtils.damp(
        rootRef.current.rotation.x,
        targetRotX,
        12,
        dt,
      );
      rootRef.current.scale.x = THREE.MathUtils.damp(rootRef.current.scale.x, 1, 12, dt);
      rootRef.current.scale.y = THREE.MathUtils.damp(rootRef.current.scale.y, 1, 12, dt);
      rootRef.current.scale.z = THREE.MathUtils.damp(rootRef.current.scale.z, 1, 12, dt);

      if (shadowRef.current) {
        const sScale = 1 - stepBounce * 0.24;
        shadowRef.current.scale.set(sScale, sScale, 1);
        const mat = shadowRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.28 - stepBounce * 0.1;
      }
    } else {
      const breath = Math.sin(t * 2.5) * 0.015;
      const targetY = baseFloatY + breath;

      rootRef.current.position.y = THREE.MathUtils.damp(
        rootRef.current.position.y,
        targetY,
        10,
        dt,
      );
      rootRef.current.rotation.z = THREE.MathUtils.damp(
        rootRef.current.rotation.z,
        0,
        10,
        dt,
      );
      rootRef.current.rotation.x = THREE.MathUtils.damp(
        rootRef.current.rotation.x,
        0,
        10,
        dt,
      );
      rootRef.current.scale.x = THREE.MathUtils.damp(
        rootRef.current.scale.x,
        1 + breath * 0.5,
        8,
        dt,
      );
      rootRef.current.scale.y = THREE.MathUtils.damp(
        rootRef.current.scale.y,
        1 + breath,
        8,
        dt,
      );
      rootRef.current.scale.z = THREE.MathUtils.damp(
        rootRef.current.scale.z,
        1 + breath * 0.5,
        8,
        dt,
      );

      if (shadowRef.current) {
        const sScale = 1 - breath * 1.4;
        shadowRef.current.scale.set(sScale, sScale, 1);
        const mat = shadowRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.28;
      }
    }
  });

  return (
    <group scale={scale}>
      {!seated && (
        <mesh
          ref={shadowRef}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.025, 0]}
        >
          <circleGeometry args={[0.42, 24]} />
          <meshBasicMaterial
            color="#1E293B"
            transparent
            opacity={0.28}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>
      )}
      <group
        ref={rootRef}
        position={[0, baseFloatY, 0]}
        rotation={[0, 0, 0]}
      >
        <group rotation={[0, facingRotY, 0]}>
          <primitive
            object={clonedScene}
            scale={normScale}
            position={[centerOffset[0], yOffset, centerOffset[1]]}
          />
        </group>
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

    const stride = moving ? Math.sin(t * 10) : 0;
    const targetBounce = moving
      ? Math.abs(Math.sin(t * 10)) * 0.075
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
        moving ? Math.sin(t * 5.0) * 0.04 : Math.sin(t * 1.1) * 0.08,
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
