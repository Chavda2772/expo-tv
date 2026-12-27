import React from 'react';
import Svg, { Circle, Line, Path, Polyline, Rect } from 'react-native-svg';

export type IconName =
  | 'lock'
  | 'unlock'
  | 'play'
  | 'pause'
  | 'clock'
  | 'wifi'
  | 'wifi-off'
  | 'warning'
  | 'settings'
  | 'server'
  | 'refresh'
  | 'check'
  | 'x'
  | 'tv'
  | 'shield'
  | 'gamepad'
  | 'flask'
  | 'arrow-left';

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export const Icon: React.FC<IconProps> = ({
  name,
  size = 22,
  color = '#F8FAFC',
  strokeWidth = 2,
}) => {
  const strokeProps = {
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'lock' && (
        <>
          <Rect x="4" y="11" width="16" height="10" rx="2.5" {...strokeProps} />
          <Path d="M8 11V7a4 4 0 0 1 8 0v4" {...strokeProps} />
        </>
      )}
      {name === 'unlock' && (
        <>
          <Rect x="4" y="11" width="16" height="10" rx="2.5" {...strokeProps} />
          <Path d="M8 11V7a4 4 0 0 1 7.6-1.7" {...strokeProps} />
        </>
      )}
      {name === 'play' && (
        <Path d="M6 4.5l13 7.5-13 7.5V4.5z" fill={color} stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
      )}
      {name === 'pause' && (
        <>
          <Rect x="6" y="4" width="4" height="16" rx="1" fill={color} />
          <Rect x="14" y="4" width="4" height="16" rx="1" fill={color} />
        </>
      )}
      {name === 'clock' && (
        <>
          <Circle cx="12" cy="12" r="9" {...strokeProps} />
          <Polyline points="12 7 12 12 15.5 14" {...strokeProps} />
        </>
      )}
      {name === 'wifi' && (
        <>
          <Path d="M2.5 9.5a15 15 0 0 1 19 0" {...strokeProps} />
          <Path d="M6 13a10 10 0 0 1 12 0" {...strokeProps} />
          <Path d="M9.5 16.5a5 5 0 0 1 5 0" {...strokeProps} />
          <Circle cx="12" cy="19.5" r="1" fill={color} />
        </>
      )}
      {name === 'wifi-off' && (
        <>
          <Line x1="3" y1="3" x2="21" y2="21" {...strokeProps} />
          <Path d="M16.7 11.1A10 10 0 0 1 18 13" {...strokeProps} />
          <Path d="M6 13a10 10 0 0 1 4.1-2.5" {...strokeProps} />
          <Path d="M2.5 9.5A15 15 0 0 1 6.7 6.8" {...strokeProps} />
          <Path d="M13.5 6.2A15 15 0 0 1 21.5 9.5" {...strokeProps} />
          <Circle cx="12" cy="19.5" r="1" fill={color} />
        </>
      )}
      {name === 'warning' && (
        <>
          <Path d="M10.3 3.9L2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" {...strokeProps} />
          <Line x1="12" y1="9" x2="12" y2="13.5" {...strokeProps} />
          <Circle cx="12" cy="17" r="0.8" fill={color} />
        </>
      )}
      {name === 'settings' && (
        <>
          <Circle cx="12" cy="12" r="3.2" {...strokeProps} />
          <Path
            d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"
            {...strokeProps}
          />
        </>
      )}
      {name === 'server' && (
        <>
          <Rect x="3" y="4" width="18" height="6.5" rx="2" {...strokeProps} />
          <Rect x="3" y="13.5" width="18" height="6.5" rx="2" {...strokeProps} />
          <Circle cx="7" cy="7.25" r="0.9" fill={color} />
          <Circle cx="7" cy="16.75" r="0.9" fill={color} />
        </>
      )}
      {name === 'refresh' && (
        <>
          <Path d="M20 7v5h-5" {...strokeProps} />
          <Path d="M4 17v-5h5" {...strokeProps} />
          <Path d="M6.3 9a7 7 0 0 1 11.4-2.2L20 9" {...strokeProps} />
          <Path d="M17.7 15a7 7 0 0 1-11.4 2.2L4 15" {...strokeProps} />
        </>
      )}
      {name === 'check' && <Polyline points="4 12.5 9.5 18 20 6.5" {...strokeProps} />}
      {name === 'x' && (
        <>
          <Line x1="6" y1="6" x2="18" y2="18" {...strokeProps} />
          <Line x1="18" y1="6" x2="6" y2="18" {...strokeProps} />
        </>
      )}
      {name === 'tv' && (
        <>
          <Rect x="2.5" y="4.5" width="19" height="13" rx="2" {...strokeProps} />
          <Line x1="8" y1="20.5" x2="16" y2="20.5" {...strokeProps} />
          <Line x1="12" y1="17.5" x2="12" y2="20.5" {...strokeProps} />
        </>
      )}
      {name === 'shield' && (
        <Path d="M12 2.8l7.5 3v5.7c0 4.6-3.2 8.7-7.5 9.8-4.3-1.1-7.5-5.2-7.5-9.8V5.8l7.5-3z" {...strokeProps} />
      )}
      {name === 'gamepad' && (
        <>
          <Rect x="2" y="7" width="20" height="11" rx="5.5" {...strokeProps} />
          <Line x1="7.5" y1="10.5" x2="7.5" y2="14.5" {...strokeProps} />
          <Line x1="5.5" y1="12.5" x2="9.5" y2="12.5" {...strokeProps} />
          <Circle cx="15.5" cy="11.2" r="0.9" fill={color} />
          <Circle cx="17.6" cy="13.5" r="0.9" fill={color} />
        </>
      )}
      {name === 'flask' && (
        <>
          <Path d="M9.5 3h5M10 3v6.2L4.6 18.2A2 2 0 0 0 6.3 21h11.4a2 2 0 0 0 1.7-2.8L14 9.2V3" {...strokeProps} />
          <Line x1="7.5" y1="15.5" x2="16.5" y2="15.5" {...strokeProps} />
        </>
      )}
      {name === 'arrow-left' && (
        <>
          <Line x1="19" y1="12" x2="5" y2="12" {...strokeProps} />
          <Polyline points="11 18 5 12 11 6" {...strokeProps} />
        </>
      )}
    </Svg>
  );
};
