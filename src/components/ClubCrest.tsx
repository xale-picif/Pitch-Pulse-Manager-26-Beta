import React from 'react';
import { Club, Player } from '../types/game';

interface ClubCrestProps {
  club: Pick<Club, 'name' | 'short' | 'colors'>;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const CONTAINER_SIZES: Record<NonNullable<ClubCrestProps['size']>, string> = {
  xs: 'w-7 h-7 rounded-md',
  sm: 'w-9 h-9 rounded-lg',
  md: 'w-11 h-11 rounded-xl',
  lg: 'w-16 h-16 rounded-2xl'
};

function getTextSizeClass(size: NonNullable<ClubCrestProps['size']>, len: number): string {
  if (size === 'xs') return len >= 4 ? 'text-[7px]' : 'text-[9px]';
  if (size === 'sm') return len >= 4 ? 'text-[8.5px]' : 'text-[10.5px]';
  if (size === 'md') return len >= 4 ? 'text-[10px]' : 'text-xs';
  return len >= 4 ? 'text-sm' : 'text-base';
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = (hex || '#10b981').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [16, 185, 129];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function getLuminance(hex: string): number {
  const [r, g, b] = parseHexRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function isLightColor(hex: string): boolean {
  return getLuminance(hex) > 0.48;
}

export const ClubCrest: React.FC<ClubCrestProps> = ({ club, size = 'md', className = '' }) => {
  const colors = club.colors || ['#10b981', '#0f172a'];
  const c1 = colors[0] || '#10b981';
  const c2 = colors[1] || '#0f172a';
  const c3 = colors[2];
  const code = (club.short || club.name.slice(0, 3) || 'CLB').toUpperCase().slice(0, 4);

  const c1Light = isLightColor(c1);
  const textColor = c1Light ? '#090e12' : '#ffffff';
  const borderColor = c2 === c1 ? (c1Light ? '#0f172a' : '#ffffff') : c2;
  const textSize = getTextSizeClass(size, code.length);

  // Emblema CSS puro com faixas identitárias do clube e sigla centralizada
  const backgroundStyle = c3
    ? `linear-gradient(155deg, ${c1} 0%, ${c1} 56%, ${c2} 56%, ${c2} 79%, ${c3} 79%, ${c3} 100%)`
    : `linear-gradient(155deg, ${c1} 0%, ${c1} 74%, ${c2} 74%, ${c2} 100%)`;

  return (
    <div
      title={club.name}
      aria-label={`Identificador ${club.name}`}
      className={`relative shrink-0 inline-flex items-center justify-center overflow-hidden select-none shadow-sm ${CONTAINER_SIZES[size]} ${className}`}
      style={{
        background: backgroundStyle,
        border: `${size === 'lg' ? 2.5 : size === 'xs' ? 1.5 : 2}px solid ${borderColor}`,
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.22)'
      }}
    >
      {/* Filete superior sutil na cor secundária para destaque em fundos escuros */}
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[14%] opacity-85"
        style={{ backgroundColor: c2 }}
      />
      {/* Sigla centralizada com contraste garantido */}
      <span
        className={`relative z-10 font-display font-extrabold tracking-tight leading-none text-center px-0.5 ${textSize}`}
        style={{
          color: textColor,
          textShadow: c1Light
            ? '0 1px 0 rgba(255,255,255,0.45)'
            : '0 1px 3px rgba(0,0,0,0.85), 0 0 2px rgba(0,0,0,0.65)'
        }}
      >
        {code}
      </span>
    </div>
  );
};

interface PlayerAvatarProps {
  player: Player;
  clubColors?: [string, string] | [string, string, string];
  size?: 'sm' | 'md';
}

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({ player, clubColors, size = 'sm' }) => {
  const initials = player.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  const dim = size === 'md' ? 'w-11 h-11 text-xs' : 'w-9 h-9 text-[11px]';
  const primary = clubColors?.[0] || '#10b981';
  const secondary = clubColors?.[1] || '#2a3c4e';
  const light = isLightColor(primary);

  return (
    <div
      className={`${dim} rounded-full flex items-center justify-center font-bold shrink-0 select-none`}
      style={{
        backgroundColor: light ? '#14202b' : `${primary}30`,
        border: `1.5px solid ${secondary === '#ffffff' ? '#334155' : secondary}`,
        color: '#f1f5f9'
      }}
    >
      {initials}
    </div>
  );
};

export const KitPreviewSvg: React.FC<{ colors: [string, string] | [string, string, string] }> = ({ colors }) => {
  const [c1, c2, c3] = colors;
  return (
    <svg viewBox="0 0 72 64" className="w-12 h-11 shrink-0" aria-hidden="true">
      <path
        d="M22 8 L10 18 L17 28 L22 23 L22 56 L50 56 L50 23 L55 28 L62 18 L50 8 L42 12 C38 15 34 15 30 12 Z"
        fill={c1}
        stroke={c2}
        strokeWidth="2.4"
      />
      {c3 && <rect x="23" y="31" width="26" height="6" fill={c3} opacity="0.9" />}
      <path d="M30 10 Q36 17 42 10" fill="none" stroke={c2} strokeWidth="2.4" />
    </svg>
  );
};
