import { monoFamily } from '@/shared/print/mono';
import { makeIdCard, type IdCardContent } from './draw';

const Art = makeIdCard(
  { Svg: 'svg', Defs: 'defs', Clip: 'clipPath', Gradient: 'linearGradient', Stop: 'stop', Group: 'g', Path: 'path', Rect: 'rect', Text: 'text', Image: 'image' },
  monoFamily,
);

export const IdCard = ({ card }: { card: IdCardContent }) => (
  <div className="w-full max-w-[306px] overflow-hidden rounded-[24px] border">
    <Art card={card} width="100%" />
  </div>
);
