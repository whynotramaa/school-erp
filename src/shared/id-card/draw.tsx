import type { ElementType } from 'react';
import { gatewayPath, nameLines, qrPath, type CardTheme } from './art';

export type IdCardContent = {
  key: string;
  schoolName: string;
  year: string;
  name: string;
  facts: readonly { label: string; value: string }[];
  note: string;
  qr: string;
  theme: CardTheme;
};

type Parts = Record<'Svg' | 'Defs' | 'Clip' | 'Gradient' | 'Stop' | 'Group' | 'Path' | 'Rect' | 'Text' | 'Image', ElementType>;

export const cardWidth = 306;
export const cardHeight = 486;

export const logo = { src: '/brand/letter.png', x: 20, y: 20, size: 24 };

const middle = { x: cardWidth / 2, y: 196 };
const edge = 24;
const inside = cardWidth - edge * 2;
const letter = 0.6;
const layers = [
  { scale: 1.9, lit: false },
  { scale: 1.5, lit: true },
  { scale: 1.22, lit: false },
];
const gateway = 90;
const qrSize = 122;
const straightDown = 0.0001;
const ink = '#0e0e10';
const quiet = '#3d3d44';
const paper = '#faf9f5';

const fit = (text: string, room: number, most: number) => Math.min(most, room / (text.length * letter));

export function makeIdCard(parts: Parts, fontFamily: string) {
  const { Svg, Defs, Clip, Gradient, Stop, Group, Path, Rect, Text, Image } = parts;
  return function IdCardArt({ card, width }: { card: IdCardContent; width: number | string }) {
    const { deep, mid, glow } = card.theme;
    const ids = { sky: `sky-${card.key}`, lit: `lit-${card.key}`, clip: `clip-${card.key}` };
    const roomy = nameLines(card.name, 17);
    const lines = roomy.length > 2 || roomy.some((line) => line.length > 17) ? nameLines(card.name, 24).slice(0, 2) : roomy;
    const size = Math.min(...lines.map((line) => fit(line, inside, lines === roomy ? 25 : 18)));
    const say = (fontSize: number, fontWeight = 400) => ({ fontFamily, fontSize, fontWeight });
    const schoolSize = fit(card.schoolName, inside - 26 - card.year.length * 13 * letter - 12, 13);
    return (
      <Svg viewBox={`0 0 ${cardWidth} ${cardHeight}`} width={width} role="img" aria-label={`ID card of ${card.name}, ${card.facts.map((fact) => `${fact.label} ${fact.value}`).join(', ')}`}>
        <Defs>
          <Gradient id={ids.sky} x1={0} y1={0} x2={straightDown} y2={1}>
            <Stop offset={0} stopColor={deep} />
            <Stop offset={0.55} stopColor={mid} />
            <Stop offset={1} stopColor={glow} />
          </Gradient>
          <Gradient id={ids.lit} x1={0} y1={0} x2={straightDown} y2={1}>
            <Stop offset={0} stopColor={glow} />
            <Stop offset={0.5} stopColor={mid} />
            <Stop offset={1} stopColor={deep} />
          </Gradient>
          <Clip id={ids.clip}>
            <Rect x={10} y={10} width={cardWidth - 20} height={334} rx={14} ry={14} />
          </Clip>
        </Defs>
        <Rect x={0} y={0} width={cardWidth} height={cardHeight} fill={paper} />
        <Group clipPath={`url(#${ids.clip})`}>
          <Rect x={10} y={10} width={cardWidth - 20} height={334} fill={`url(#${ids.sky})`} />
          {layers.map(({ scale, lit }) => (
            <Path
              key={scale}
              d={gatewayPath(card.qr, gateway * scale, middle)}
              fill={`url(#${lit ? ids.lit : ids.sky})`}
            />
          ))}
          <Path d={gatewayPath(card.qr, gateway, middle)} fill={paper} />
          <Path d={qrPath(card.qr, qrSize)} transform={`translate(${middle.x} ${middle.y})`} fill={ink} />
        </Group>
        <Image href={logo.src} x={logo.x} y={logo.y} width={logo.size} height={logo.size} />
        <Text x={edge + 26} y={36} fill="#ffffff" style={say(schoolSize, 500)}>
          {card.schoolName}
        </Text>
        <Text x={cardWidth - edge} y={36} fill="#ffffff" textAnchor="end" style={say(schoolSize)}>
          {card.year}
        </Text>
        {lines.map((line, index) => (
          <Text key={line} x={edge} y={376 + index * size * 1.12 + (lines.length === 1 ? 8 : 0)} fill={ink} style={say(size, 500)}>
            {line}
          </Text>
        ))}
        {card.facts.map((fact, index) => {
          const last = index === card.facts.length - 1;
          const place = { x: last ? cardWidth - edge : edge + index * 126, textAnchor: last ? 'end' : 'start' };
          return (
            <Group key={fact.label}>
              <Text {...place} y={424} fill={quiet} style={say(12)}>
                {fact.label}
              </Text>
              <Text {...place} y={441} fill={ink} style={say(fit(fact.value, 118, 15), 500)}>
                {fact.value}
              </Text>
            </Group>
          );
        })}
        <Text x={edge} y={468} fill={quiet} style={say(fit(card.note, inside, 12))}>
          {card.note}
        </Text>
      </Svg>
    );
  };
}
