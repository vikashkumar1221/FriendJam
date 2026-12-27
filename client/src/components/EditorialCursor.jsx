import React, { useEffect, useRef, useState } from 'react';

export const EditorialCursor = () => {
  const dotRef = useRef(null);
  const visibleRef = useRef(false);
  const [label, setLabel] = useState('');
  const [hovered, setHovered] = useState(false);
  const [visible, setVisible] = useState(false);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    if (!finePointer) return;
    setEnabled(true);

    const handleMove = (e) => {
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%)`;
      }
      if (!visibleRef.current) {
        visibleRef.current = true;
        setVisible(true);
      }

      const el = e.target.closest?.('a, button, [data-cursor], input, select, textarea');
      if (el) {
        setLabel(el.getAttribute('data-cursor') || '');
        setHovered(true);
      } else {
        setLabel('');
        setHovered(false);
      }
    };

    const handleLeave = () => {
      visibleRef.current = false;
      setVisible(false);
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    document.addEventListener('mouseleave', handleLeave);

    return () => {
      window.removeEventListener('pointermove', handleMove);
      document.removeEventListener('mouseleave', handleLeave);
    };
  }, []);

  if (!enabled) return null;

  return (
    <div
      ref={dotRef}
      aria-hidden="true"
      className={`fixed top-0 left-0 z-[120] pointer-events-none will-change-transform flex items-center justify-center rounded-full mix-blend-difference transition-[width,height,opacity] duration-150 ease-out ${
        visible ? 'opacity-100' : 'opacity-0'
      } ${
        label
          ? 'w-16 h-16 bg-white text-black'
          : hovered
            ? 'w-9 h-9 bg-white/95 text-black'
            : 'w-3 h-3 bg-white'
      }`}
    >
      {label && (
        <span className="font-mono text-[9px] font-bold tracking-widest uppercase">
          {label}
        </span>
      )}
    </div>
  );
};
