export type Tone = 'mint' | 'peach' | 'honey' | 'sky' | 'lilac' | 'rose';

export const toneWash: Record<Tone, string> = {
  mint: 'bg-mint-wash',
  peach: 'bg-peach-wash',
  honey: 'bg-honey-wash',
  sky: 'bg-sky-wash',
  lilac: 'bg-lilac-wash',
  rose: 'bg-rose-wash',
};

export const toneBar: Record<Tone, string> = {
  mint: 'bg-mint tex-mint',
  peach: 'bg-peach tex-peach',
  honey: 'bg-honey tex-honey',
  sky: 'bg-sky tex-sky',
  lilac: 'bg-lilac tex-lilac',
  rose: 'bg-rose tex-rose',
};
