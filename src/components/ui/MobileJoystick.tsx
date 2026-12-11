import React, { useRef, useState } from 'react';

interface MobileJoystickProps {
  joystickVecRef: React.MutableRefObject<{ x: number; y: number }>;
}

export function MobileJoystick({ joystickVecRef }: MobileJoystickProps) {
  const baseRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activePointerId = useRef<number | null>(null);
  const maxRadius = 32;

  const updateStick = (clientX: number, clientY: number) => {
    const base = baseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnob({ x: dx, y: dy });
    joystickVecRef.current = { x: dx / maxRadius, y: dy / maxRadius };
  };

  const resetStick = () => {
    activePointerId.current = null;
    setKnob({ x: 0, y: 0 });
    joystickVecRef.current = { x: 0, y: 0 };
  };

  return (
    <div className="fixed bottom-20 left-5 z-40 md:hidden pointer-events-auto touch-none">
      <div
        ref={baseRef}
        onPointerDown={(e) => {
          e.stopPropagation();
          activePointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointerId.current !== e.pointerId) return;
          updateStick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (activePointerId.current === e.pointerId) resetStick();
        }}
        onPointerCancel={resetStick}
        aria-label="Move character joystick"
        className="w-24 h-24 rounded-full bg-white/75 border border-stone-300/80 shadow-lg flex items-center justify-center relative"
      >
        <div
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
          className="w-10 h-10 rounded-full bg-teal-600/90 border-2 border-white shadow-md transition-transform duration-75"
        />
      </div>
    </div>
  );
}
