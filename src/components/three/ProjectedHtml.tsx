import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

interface ProjectedHtmlProps {
  position?: [number, number, number];
  center?: boolean;
  distanceFactor?: number;
  zIndexRange?: [number, number];
  style?: CSSProperties;
  className?: string;
  children: ReactNode;
}

const _objPos = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _delta = new THREE.Vector3();
const _camDir = new THREE.Vector3();

export function ProjectedHtml({
  position = [0, 0, 0],
  center = false,
  distanceFactor,
  zIndexRange = [16777271, 0],
  style,
  className,
  children,
}: ProjectedHtmlProps) {
  const { gl, camera, size, events } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const rootRef = useRef<Root | null>(null);
  const [el] = useState(() => {
    const div = document.createElement('div');
    div.style.cssText =
      'position:absolute;top:0;left:0;transform-origin:0 0;pointer-events:none;display:none;';
    return div;
  });

  const lastX = useRef(Number.NaN);
  const lastY = useRef(Number.NaN);
  const lastScale = useRef(Number.NaN);
  const lastZ = useRef(Number.NaN);
  const lastVisible = useRef(false);

  const target = (events.connected as HTMLElement | undefined) || gl.domElement.parentElement;

  const updateScreenTransform = () => {
    const group = groupRef.current;
    if (!group) return;

    camera.updateMatrixWorld();
    group.updateWorldMatrix(true, false);

    _objPos.setFromMatrixPosition(group.matrixWorld);
    _camPos.setFromMatrixPosition(camera.matrixWorld);
    _delta.subVectors(_objPos, _camPos);
    camera.getWorldDirection(_camDir);

    const isBehind = _delta.angleTo(_camDir) > Math.PI / 2;
    const isVisible = !isBehind;
    if (lastVisible.current !== isVisible) {
      lastVisible.current = isVisible;
      el.style.display = isVisible ? 'block' : 'none';
    }
    if (!isVisible) return;

    const dist = _objPos.distanceTo(_camPos);

    _objPos.project(camera);
    const x = _objPos.x * (size.width / 2) + size.width / 2;
    const y = -(_objPos.y * (size.height / 2)) + size.height / 2;

    let scale = 1;
    if (distanceFactor !== undefined) {
      if (camera instanceof THREE.OrthographicCamera) {
        scale = camera.zoom * distanceFactor;
      } else if (camera instanceof THREE.PerspectiveCamera) {
        const vFOV = (camera.fov * Math.PI) / 180;
        const scaleFOV = 2 * Math.tan(vFOV / 2) * Math.max(0.01, dist);
        scale = distanceFactor / scaleFOV;
      }
    }

    const A = (zIndexRange[1] - zIndexRange[0]) / (camera.far - camera.near);
    const B = zIndexRange[1] - A * camera.far;
    const zIndex = Math.round(A * dist + B);

    if (
      Number.isNaN(lastX.current) ||
      Math.abs(lastX.current - x) > 0.05 ||
      Math.abs(lastY.current - y) > 0.05 ||
      Math.abs(lastScale.current - scale) > 0.001
    ) {
      lastX.current = x;
      lastY.current = y;
      lastScale.current = scale;
      el.style.transform = `translate3d(${x}px,${y}px,0) scale(${scale})`;
    }

    if (lastZ.current !== zIndex) {
      lastZ.current = zIndex;
      el.style.zIndex = String(zIndex);
    }
  };

  // Create ReactDOM root once per ProjectedHtml mount and defer unmount outside React's render cycle
  useEffect(() => {
    const root = createRoot(el);
    rootRef.current = root;
    return () => {
      rootRef.current = null;
      window.setTimeout(() => {
        root.unmount();
      }, 0);
    };
  }, [el]);

  // Attach/re-attach container DOM node without recreating or unmounting the ReactDOM root
  useEffect(() => {
    if (!target) return;
    target.appendChild(el);
    lastX.current = Number.NaN;
    lastVisible.current = false;
    updateScreenTransform();
    return () => {
      if (el.parentNode === target) {
        target.removeChild(el);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [el, target]);

  // Render DOM children into the isolated ReactDOM root (never inside R3F's THREE reconciler)
  useEffect(() => {
    rootRef.current?.render(
      <div
        className={className}
        style={{
          position: 'absolute',
          transform: center ? 'translate3d(-50%,-50%,0)' : 'none',
          pointerEvents: style?.pointerEvents ?? 'auto',
          ...style,
        }}
      >
        {children}
      </div>,
    );
  }, [children, className, style, center]);

  useFrame(() => {
    updateScreenTransform();
  });

  return <group ref={groupRef} position={position} />;
}
