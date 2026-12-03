import React from 'react';
import { getTeamPalette } from '../data/teamColors';

interface JerseyBadgeProps {
  teamAbbr: string;
  jerseyNumber: string;
  size?: 'sm' | 'md' | 'lg';
  useTeamColors?: boolean;
}

export const JerseyBadge: React.FC<JerseyBadgeProps> = ({
  teamAbbr,
  jerseyNumber,
  size = 'md',
  useTeamColors = false,
}) => {
  const palette = getTeamPalette(teamAbbr);
  const px = size === 'sm' ? 32 : size === 'lg' ? 48 : 40;

  const circleBg = useTeamColors ? palette.primary : '#1B212C';
  const circleBorder = useTeamColors ? palette.secondary : 'rgba(255, 255, 255, 0.22)';
  const jerseyFill = useTeamColors ? palette.primary : '#252D3B';
  const jerseyStroke = useTeamColors ? palette.secondary : '#94A3B8';

  return (
    <div
      className="shrink-0 rounded-full flex items-center justify-center border shadow-sm"
      style={{
        width: px,
        height: px,
        backgroundColor: circleBg,
        borderColor: circleBorder,
      }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 36 36"
        className="w-4/5 h-4/5"
        role="img"
        aria-label={`${teamAbbr} #${jerseyNumber}`}
      >
        <path
          d="M10 6 L14 6 C14.5 9 21.5 9 22 6 L26 6 L29 12 L25 14 L25 30 L11 30 L11 14 L7 12 Z"
          fill={jerseyFill}
          stroke={jerseyStroke}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <text
          x="18"
          y="22.5"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="10"
          fontWeight="800"
          fontFamily="Plus Jakarta Sans, sans-serif"
          letterSpacing="-0.4"
        >
          {jerseyNumber}
        </text>
      </svg>
    </div>
  );
};
