import Image from 'next/image';

export function BrandMark({ mark = 'mark', size = 32 }: { mark?: 'mark' | 'letter'; size?: 26 | 32 | 80 }) {
  return <Image src={`/brand/${mark}.svg`} alt="" width={size} height={size} unoptimized className="shrink-0" />;
}
