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
  zIndexRange = [10, 0],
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
      'position:absolute;top:0;left:0;transform-origin:0 0;pointer-events:none;display:none;will-change:transform;backface-visibility:hidden;-webkit-font-smoothing:antialiased;';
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

    const isBehind = _delta.dot(_camDir) <= 0.15;
    if (isBehind) {
      if (lastVisible.current) {
        lastVisible.current = false;
        el.style.display = 'none';
      }
      return;
    }

    const dist = _objPos.distanceTo(_camPos);

    _objPos.project(camera);
    let x = _objPos.x * (size.width / 2) + size.width / 2;
    let y = -(_objPos.y * (size.height / 2)) + size.height / 2;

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
    scale = Math.min(1.4, Math.max(0.55, scale));

    const child = el.firstElementChild as HTMLElement | null;
    const rawHalfW = ((child?.offsetWidth || 168) * scale) / 2;
    const rawHalfH = ((child?.offsetHeight || 48) * scale) / 2;
    const padX = Math.min(130, Math.max(48, rawHalfW + 10));
    const padY = Math.min(54, Math.max(24, rawHalfH + 8));

    // Hide badges only when far outside the viewport so edge badges never pop during orbit
    const outOfBounds =
      x < -padX * 3.5 ||
      x > size.width + padX * 3.5 ||
      y < -padY * 3.5 ||
      y > size.height + padY * 3.5;

    if (outOfBounds) {
      if (lastVisible.current) {
        lastVisible.current = false;
        el.style.display = 'none';
      }
      return;
    }

    if (!lastVisible.current) {
      lastVisible.current = true;
      el.style.display = 'block';
    }

    if (center) {
      const minX = padX;
      const maxX = Math.max(minX, size.width - padX);
      const topSafe = size.width < 640 ? 68 : 74;
      const bottomSafe = size.width < 640 ? 74 : 82;
      const minY = Math.max(padY, topSafe);
      const maxY = Math.max(minY, size.height - Math.max(padY, bottomSafe));
      x = Math.min(maxX, Math.max(minX, x));
      y = Math.min(maxY, Math.max(minY, y));
    }

    const A = (zIndexRange[1] - zIndexRange[0]) / (camera.far - camera.near);
    const B = zIndexRange[1] - A * camera.far;
    const minZ = Math.min(zIndexRange[0], zIndexRange[1]);
    const maxZ = Math.max(zIndexRange[0], zIndexRange[1]);
    const zIndex = Math.min(maxZ, Math.max(minZ, Math.round(A * dist + B)));

    const rx = Math.round(x * 10) / 10;
    const ry = Math.round(y * 10) / 10;
    const rScale = Math.round(scale * 1000) / 1000;

    if (
      Number.isNaN(lastX.current) ||
      Math.abs(lastX.current - rx) >= 0.1 ||
      Math.abs(lastY.current - ry) >= 0.1 ||
      Math.abs(lastScale.current - rScale) >= 0.002
    ) {
      lastX.current = rx;
      lastY.current = ry;
      lastScale.current = rScale;
      el.style.transform = `translate3d(${rx}px,${ry}px,0) scale(${rScale})`;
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
          willChange: 'transform',
          backfaceVisibility: 'hidden',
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
