import { Line, Path, Svg, View } from '@react-pdf/renderer';
import type { ReactNode } from 'react';

export const paperWidths = { A4: 595.28, A5: 419.53, A6: 297.64 } as const;

const edge = { borderColor: '#a3a3ab', borderWidth: 0.75 } as const;
const notch = 5;
const inset = edge.borderWidth / 2;

function Perforation({ width }: { width: number }) {
  return (
    <Svg width={width} height={notch * 2} viewBox={`0 0 ${width} ${notch * 2}`}>
      <Path d={`M ${inset} 0 A ${notch} ${notch} 0 0 1 ${inset} ${notch * 2}`} fill="none" stroke={edge.borderColor} strokeWidth={edge.borderWidth} />
      <Path
        d={`M ${width - inset} 0 A ${notch} ${notch} 0 0 0 ${width - inset} ${notch * 2}`}
        fill="none"
        stroke={edge.borderColor}
        strokeWidth={edge.borderWidth}
      />
      <Line
        x1={notch * 2}
        y1={notch}
        x2={width - notch * 2}
        y2={notch}
        stroke={edge.borderColor}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeDasharray="0.1 4.5"
      />
    </Svg>
  );
}

export function TicketPart({
  width,
  padding,
  place = 'middle',
  wrap = false,
  children,
}: {
  width: number;
  padding: number;
  place?: 'top' | 'middle' | 'bottom';
  wrap?: boolean;
  children: ReactNode;
}) {
  const radius = padding * 0.8;
  return (
    <View wrap={wrap}>
      {place !== 'top' && <Perforation width={width} />}
      <View
        style={{
          width,
          paddingHorizontal: padding,
          paddingTop: place === 'top' ? padding : padding * 0.2,
          paddingBottom: place === 'bottom' ? padding : padding * 0.3,
          borderColor: edge.borderColor,
          borderLeftWidth: edge.borderWidth,
          borderRightWidth: edge.borderWidth,
          borderTopWidth: place === 'top' ? edge.borderWidth : 0,
          borderBottomWidth: place === 'bottom' ? edge.borderWidth : 0,
          borderTopLeftRadius: place === 'top' ? radius : 0,
          borderTopRightRadius: place === 'top' ? radius : 0,
          borderBottomLeftRadius: place === 'bottom' ? radius : 0,
          borderBottomRightRadius: place === 'bottom' ? radius : 0,
        }}
      >
        {children}
      </View>
    </View>
  );
}
