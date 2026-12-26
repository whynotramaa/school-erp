import { create } from 'qrcode';

const themes = [
  { deep: '#2330c4', mid: '#8f8cf0', glow: '#ffcaa6' },
  { deep: '#1f5b2c', mid: '#7fbf4d', glow: '#eef3b8' },
  { deep: '#97245f', mid: '#ec84ad', glow: '#c9d2ff' },
  { deep: '#97400b', mid: '#f0913a', glow: '#ffe3a3' },
  { deep: '#0c5566', mid: '#4fb0b8', glow: '#ffe0c2' },
  { deep: '#55269b', mid: '#a98be6', glow: '#ffc4d8' },
  { deep: '#5b1a14', mid: '#cf6a4e', glow: '#c5dcf2' },
] as const;

export const staffTheme = { deep: '#1d1d21', mid: '#6d6d78', glow: '#f0dcc4' } as const;

export type CardTheme = { deep: string; mid: string; glow: string };

export const classTheme = (position: number): CardTheme => themes[position % themes.length] ?? themes[0];

const shapes = [
  { scallops: 4, depth: 0.1, point: 0.08, square: 5 },
  { scallops: 6, depth: 0.1, point: 0, square: 4.5 },
  { scallops: 2, depth: 0.12, point: 0.16, square: 4.5 },
  { scallops: 8, depth: 0.08, point: 0.12, square: 4.5 },
  { scallops: 10, depth: 0.07, point: 0, square: 5 },
] as const;

const steps = 360;

const numberFrom = (seed: string): number => [...seed].reduce((total, letter) => (total * 31 + letter.charCodeAt(0)) % 9973, 7);

export function gatewayPath(seed: string, radius: number, middle: { x: number; y: number }): string {
  const { scallops, depth, point, square } = shapes[numberFrom(seed) % shapes.length] ?? shapes[0];
  const points = Array.from({ length: steps }, (_, step) => {
    const angle = (step / steps) * 2 * Math.PI;
    const [across, down] = [Math.cos(angle), Math.sin(angle)];
    const rounded = (Math.abs(across) ** square + Math.abs(down) ** square) ** (-1 / square);
    const scallop = 1 + depth * Math.abs(Math.sin(scallops * angle));
    const fromAxis = Math.min(Math.abs(across), Math.abs(down));
    const reach = radius * rounded * scallop * (1 + point * Math.exp(-fromAxis * 9));
    return `${(middle.x + reach * across).toFixed(1)} ${(middle.y + reach * down).toFixed(1)}`;
  });
  return `M${points.join('L')}Z`;
}

export function qrPath(text: string, size: number): string {
  const { modules } = create(text, { errorCorrectionLevel: 'M' });
  const unit = size / modules.size;
  const at = (count: number) => (count * unit - size / 2).toFixed(2);
  return Array.from({ length: modules.size }, (_, row) => {
    let line = '';
    for (let column = 0; column < modules.size; column++) {
      if (!modules.get(row, column)) continue;
      const start = column;
      while (column + 1 < modules.size && modules.get(row, column + 1)) column++;
      line += `M${at(start)} ${at(row)}H${at(column + 1)}V${at(row + 1)}H${at(start)}Z`;
    }
    return line;
  }).join('');
}

export function nameLines(name: string, perLine: number): string[] {
  const lines = [''];
  for (const word of name.split(/\s+/)) {
    const current = lines.at(-1) ?? '';
    if (current && current.length + word.length + 1 > perLine) lines.push(word);
    else lines[lines.length - 1] = current ? `${current} ${word}` : word;
  }
  return lines;
}
