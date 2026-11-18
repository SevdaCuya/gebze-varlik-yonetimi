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

// 21st.dev Spotlight Renk Konfigürasyonları (Canlı Neon Kenarlık + Pürüzsüz Dış Halka)
const colorMap: Record<
  string,
  {
    neonBorder: string;
    borderFade: string;
    outerBloom: string;
    subtleInner: string;
    hslBase: number;
    hslSpread: number;
  }
> = {
  blue: {
    neonBorder: '#2563eb',
    borderFade: 'rgba(37, 99, 235, 0.95)',
    outerBloom: 'rgba(37, 99, 235, 0.35)',
    subtleInner: 'rgba(59, 130, 246, 0.04)',
    hslBase: 220,
    hslSpread: 200,
  },
  emerald: {
    neonBorder: '#059669',
    borderFade: 'rgba(5, 150, 105, 0.95)',
    outerBloom: 'rgba(16, 185, 129, 0.35)',
    subtleInner: 'rgba(16, 185, 129, 0.04)',
    hslBase: 155,
    hslSpread: 180,
  },
  teal: {
    neonBorder: '#0d9488',
    borderFade: 'rgba(13, 148, 136, 0.95)',
    outerBloom: 'rgba(20, 184, 166, 0.35)',
    subtleInner: 'rgba(20, 184, 166, 0.04)',
    hslBase: 175,
    hslSpread: 180,
  },
  amber: {
    neonBorder: '#d97706',
    borderFade: 'rgba(217, 119, 6, 0.95)',
    outerBloom: 'rgba(245, 158, 11, 0.35)',
    subtleInner: 'rgba(245, 158, 11, 0.04)',
    hslBase: 38,
    hslSpread: 180,
  },
  orange: {
    neonBorder: '#ea580c',
    borderFade: 'rgba(234, 88, 12, 0.95)',
    outerBloom: 'rgba(249, 115, 22, 0.35)',
    subtleInner: 'rgba(249, 115, 22, 0.04)',
    hslBase: 25,
    hslSpread: 200,
  },
  rose: {
    neonBorder: '#e11d48',
    borderFade: 'rgba(225, 29, 72, 0.95)',
    outerBloom: 'rgba(244, 63, 94, 0.35)',
    subtleInner: 'rgba(244, 63, 94, 0.04)',
    hslBase: 350,
    hslSpread: 200,
  },
  red: {
    neonBorder: '#dc2626',
    borderFade: 'rgba(220, 38, 38, 0.95)',
    outerBloom: 'rgba(239, 68, 68, 0.35)',
    subtleInner: 'rgba(239, 68, 68, 0.04)',
    hslBase: 0,
    hslSpread: 200,
  },
  purple: {
    neonBorder: '#9333ea',
    borderFade: 'rgba(147, 51, 234, 0.95)',
    outerBloom: 'rgba(168, 85, 247, 0.35)',
    subtleInner: 'rgba(168, 85, 247, 0.04)',
    hslBase: 280,
    hslSpread: 240,
  },
  indigo: {
    neonBorder: '#4f46e5',
    borderFade: 'rgba(79, 70, 229, 0.95)',
    outerBloom: 'rgba(99, 102, 241, 0.35)',
    subtleInner: 'rgba(99, 102, 241, 0.04)',
    hslBase: 240,
    hslSpread: 200,
  },
  green: {
    neonBorder: '#16a34a',
    borderFade: 'rgba(22, 163, 74, 0.95)',
    outerBloom: 'rgba(34, 197, 94, 0.35)',
    subtleInner: 'rgba(34, 197, 94, 0.04)',
    hslBase: 140,
    hslSpread: 180,
  },
  slate: {
    neonBorder: '#0ea5e9',
    borderFade: 'rgba(14, 165, 233, 0.95)',
    outerBloom: 'rgba(56, 189, 248, 0.35)',
    subtleInner: 'rgba(14, 165, 233, 0.04)',
    hslBase: 200,
    hslSpread: 180,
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
      {/* 21st.dev Neon Kenarlık Parıltısı (Mouse imlecini birebir takip eden, canlı neon hat) */}
      <div
        className="pointer-events-none absolute -inset-[1px] rounded-2xl transition-opacity duration-200 z-20 motion-reduce:hidden"
        style={{
          opacity: showGlow ? 1 : 0,
          background: showGlow && coords
            ? `radial-gradient(240px circle at ${coords.x}px ${coords.y}px, ${themeConfig.borderFade} 0%, ${themeConfig.neonBorder} 35%, transparent 75%)`
            : 'none',
          WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
          padding: '2px',
        }}
        aria-hidden="true"
      />

      {/* Dış Halka Işıma (Kartın dışına taşan yumuşak neon halesi - 21st.dev görselindeki derinlik efekti) */}
      <div
        className="pointer-events-none absolute -inset-2 rounded-3xl transition-opacity duration-300 z-0 motion-reduce:hidden"
        style={{
          opacity: showGlow ? 1 : 0,
          background: showGlow && coords
            ? `radial-gradient(260px circle at ${coords.x + 8}px ${coords.y + 8}px, ${themeConfig.outerBloom}, transparent 70%)`
            : 'none',
          filter: 'blur(8px)',
        }}
        aria-hidden="true"
      />

      {/* Kart İçi Çok Hafif Aydınlatma (Açık temada asla karartmaz, saf beyazlığı korur) */}
      <div
        className="pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-300 z-10 motion-reduce:hidden"
        style={{
          opacity: showGlow ? 1 : 0,
          background: showGlow && coords
            ? `radial-gradient(200px circle at ${coords.x}px ${coords.y}px, ${themeConfig.subtleInner}, transparent 70%)`
            : 'none',
        }}
        aria-hidden="true"
      />

      {/* Asıl Kart İçeriği (Saf kristal beyaz / derin lacivert zemin, maksimum okunabilirlik) */}
      <div className="relative z-10 w-full h-full bg-white dark:bg-[#111c33]">
        {children}
      </div>
    </div>
  );
};

export { GlowCard as SpotlightCard };
export default GlowCard;
