import { useEffect, useState } from 'react';
import type { JewelleryCategory } from '../types';

interface JewelleryMediaProps {
  src?: string;
  alt: string;
  category: JewelleryCategory;
  className?: string;
}

export function JewelleryMedia({ src, alt, category, className = '' }: JewelleryMediaProps) {
  const [failed, setFailed] = useState(false);
  const effectiveSrc =
    src || (category === 'silver' ? '/src/assets/images/editorial_silver_treasure_1796812209212.jpg' : '');

  useEffect(() => {
    setFailed(false);
  }, [effectiveSrc]);

  if (effectiveSrc && !failed) {
    return (
      <img
        src={effectiveSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  const isSilver = category === 'silver';
  const bgGradient = isSilver
    ? 'from-[#eceef1] via-[#e2e5ea] to-[#d2d6de]'
    : category === 'diamond'
      ? 'from-[#f8f5ef] via-[#efe7d8] to-[#e4d5b7]'
      : 'from-[#f6ebd3] via-[#ebd7ab] to-[#dcc084]';

  const strokeColor = isSilver ? '#5b6472' : '#7b5a1e';

  return (
    <div
      className={`w-full h-full bg-gradient-to-br ${bgGradient} flex flex-col items-center justify-center p-6 text-center select-none ${className}`}
      role="img"
      aria-label={alt}
    >
      <svg
        viewBox="0 0 80 80"
        className="w-16 h-16 mb-2 opacity-80"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {category === 'diamond' ? (
          <>
            <polygon
              points="22,22 58,22 68,36 40,64 12,36"
              stroke={strokeColor}
              strokeWidth="1.6"
              fill="rgba(255,255,255,0.45)"
            />
            <polyline points="12,36 68,36" stroke={strokeColor} strokeWidth="1.2" />
            <polyline points="22,22 30,36 40,64 50,36 58,22" stroke={strokeColor} strokeWidth="1.2" />
          </>
        ) : category === 'bridal' ? (
          <>
            <path
              d="M16 24C20 46 30 56 40 56C50 56 60 46 64 24"
              stroke={strokeColor}
              strokeWidth="1.8"
            />
            <path
              d="M22 26C25 42 32 49 40 49C48 49 55 42 58 26"
              stroke={strokeColor}
              strokeWidth="1.2"
            />
            <circle cx="40" cy="60" r="4" stroke={strokeColor} strokeWidth="1.5" fill="rgba(255,255,255,0.5)" />
            <circle cx="28" cy="54" r="2.2" fill={strokeColor} />
            <circle cx="52" cy="54" r="2.2" fill={strokeColor} />
          </>
        ) : category === 'silver' ? (
          <>
            <ellipse cx="40" cy="42" rx="22" ry="14" stroke={strokeColor} strokeWidth="1.7" />
            <ellipse cx="40" cy="40" rx="17" ry="10" stroke={strokeColor} strokeWidth="1.1" strokeDasharray="3 3" />
            <circle cx="26" cy="54" r="2.3" fill={strokeColor} />
            <circle cx="35" cy="56" r="2.3" fill={strokeColor} />
            <circle cx="45" cy="56" r="2.3" fill={strokeColor} />
            <circle cx="54" cy="54" r="2.3" fill={strokeColor} />
          </>
        ) : category === 'bullion' ? (
          <>
            <circle cx="40" cy="40" r="22" stroke={strokeColor} strokeWidth="1.8" fill="rgba(255,255,255,0.45)" />
            <circle cx="40" cy="40" r="17" stroke={strokeColor} strokeWidth="1.1" strokeDasharray="2 2" />
            <text
              x="40"
              y="45"
              textAnchor="middle"
              fill={strokeColor}
              fontSize="14"
              fontFamily="serif"
              fontWeight="bold"
            >
              AJ
            </text>
          </>
        ) : (
          <>
            <circle cx="40" cy="44" r="16" stroke={strokeColor} strokeWidth="1.8" />
            <circle cx="40" cy="44" r="12" stroke={strokeColor} strokeWidth="1.1" />
            <polygon
              points="40,18 46,26 40,32 34,26"
              stroke={strokeColor}
              strokeWidth="1.5"
              fill="rgba(255,255,255,0.5)"
            />
          </>
        )}
      </svg>
      <span className="font-display text-xs tracking-widest uppercase text-[#832729]/75">
        {category === 'bullion' ? '24K Assay Mint' : `${category} Atelier`}
      </span>
    </div>
  );
}
