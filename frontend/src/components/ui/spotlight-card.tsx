import React, { useRef, useState, useCallback, useEffect, ReactNode } from 'react';

export interface GlowCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: ReactNode;
  className?: string;
  glowColor?:
    | 'blue'
    | 'purple'
    | 'green'
    | 'red'
    | 'orange'
    | 'emerald'
    | 'amber'
    | 'teal'
    | 'rose'
    | 'indigo'
    | 'slate';
  size?: 'sm' | 'md' | 'lg';
  width?: string | number;
  height?: string | number;
  customSize?: boolean;
}

const colorMap: Record<string, { border: string; glow: string; hsl: string }> = {
  blue: {
    border: 'rgba(37, 99, 235, 0.65)',
    glow: 'rgba(59, 130, 246, 0.12)',
    hsl: '217, 91%, 60%',
  },
  emerald: {
    border: 'rgba(16, 185, 129, 0.70)',
    glow: 'rgba(16, 185, 129, 0.12)',
    hsl: '160, 84%, 39%',
  },
  teal: {
    border: 'rgba(13, 148, 136, 0.70)',
    glow: 'rgba(20, 184, 166, 0.12)',
    hsl: '175, 84%, 32%',
  },
  amber: {
    border: 'rgba(245, 158, 11, 0.70)',
    glow: 'rgba(245, 158, 11, 0.12)',
    hsl: '38, 92%, 50%',
  },
  orange: {
    border: 'rgba(249, 115, 22, 0.70)',
    glow: 'rgba(249, 115, 22, 0.12)',
    hsl: '25, 95%, 53%',
  },
  rose: {
    border: 'rgba(244, 63, 94, 0.70)',
    glow: 'rgba(244, 63, 94, 0.12)',
    hsl: '350, 89%, 60%',
  },
  red: {
    border: 'rgba(239, 68, 68, 0.70)',
    glow: 'rgba(239, 68, 68, 0.12)',
    hsl: '0, 84%, 60%',
  },
  purple: {
    border: 'rgba(168, 85, 247, 0.70)',
    glow: 'rgba(168, 85, 247, 0.12)',
    hsl: '270, 91%, 65%',
  },
  indigo: {
    border: 'rgba(99, 102, 241, 0.70)',
    glow: 'rgba(99, 102, 241, 0.12)',
    hsl: '239, 84%, 67%',
  },
  green: {
    border: 'rgba(34, 197, 94, 0.70)',
    glow: 'rgba(34, 197, 94, 0.12)',
    hsl: '142, 71%, 45%',
  },
  slate: {
    border: 'rgba(100, 116, 139, 0.60)',
    glow: 'rgba(148, 163, 184, 0.10)',
    hsl: '215, 25%, 50%',
  },
};

const sizeMap = {
  sm: 'w-48 h-64',
  md: 'w-64 h-80',
  lg: 'w-80 h-96',
};

export const GlowCard: React.FC<GlowCardProps> = ({
  children,
  className = '',
  glowColor = 'blue',
  size = 'md',
  width,
  height,
  customSize = false,
  style,
  ...restProps
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ x: number; y: number } | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mediaQuery.matches);
    const listener = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mediaQuery.addEventListener('change', listener);
    return () => mediaQuery.removeEventListener('change', listener);
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setCoords({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  }, [reducedMotion]);

  const handlePointerEnter = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setCoords({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
    setIsHovered(true);
  }, [reducedMotion]);

  const handlePointerLeave = useCallback(() => {
    setIsHovered(false);
  }, []);

  const themeConfig = colorMap[glowColor] || colorMap.blue;
  const sizeClass = customSize ? '' : sizeMap[size];

  const inlineStyles: React.CSSProperties = {
    ...style,
    ...(width !== undefined ? { width: typeof width === 'number' ? `${width}px` : width } : {}),
    ...(height !== undefined ? { height: typeof height === 'number' ? `${height}px` : height } : {}),
  };

  const showGlow = !reducedMotion && isHovered && coords !== null;

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      style={inlineStyles}
      className={`
        relative rounded-2xl overflow-hidden
        bg-white dark:bg-[#111c33]
        border border-slate-200/90 dark:border-slate-800
        transition-all duration-200 motion-reduce:transition-none
        ${sizeClass}
        ${className}
      `}
      {...restProps}
    >
      {/* 21st.dev Dinamik Spotlight Border & Yüzey Parıltısı (prefers-reduced-motion durumunda devre dışı) */}
      <div
        className="pointer-events-none absolute -inset-px rounded-2xl transition-opacity duration-300 z-20 motion-reduce:hidden"
        style={{
          opacity: showGlow ? 1 : 0,
          background: showGlow && coords
            ? `radial-gradient(280px circle at ${coords.x}px ${coords.y}px, ${themeConfig.border}, transparent 70%)`
            : 'none',
          WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
          padding: '1.5px',
        }}
        aria-hidden="true"
      />

      {/* Kart İçi Yumuşak Radial Işık (Açık temada asla karartmaz, pürüzsüz beyaz kalır) */}
      <div
        className="pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-300 z-10 motion-reduce:hidden"
        style={{
          opacity: showGlow ? 1 : 0,
          background: showGlow && coords
            ? `radial-gradient(240px circle at ${coords.x}px ${coords.y}px, ${themeConfig.glow}, transparent 75%)`
            : 'none',
        }}
        aria-hidden="true"
      />

      {/* Asıl Kart İçeriği (Saf beyaz/navy arkaplan, tam netlik) */}
      <div className="relative z-10 w-full h-full">
        {children}
      </div>
    </div>
  );
};

export { GlowCard as SpotlightCard };
export default GlowCard;
