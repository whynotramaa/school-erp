import localFont from 'next/font/local';

const mono = localFont({ src: './fonts/GeistMono-Variable.woff2', weight: '400 500', display: 'swap' });

export const monoFamily = mono.style.fontFamily;
