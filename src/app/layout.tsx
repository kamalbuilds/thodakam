import type { Metadata, Viewport } from 'next';
import {
  Anek_Latin,
  Anek_Devanagari,
  Anek_Bangla,
  Anek_Tamil,
  Anek_Telugu,
  Anek_Kannada,
  Anek_Malayalam,
  Anek_Gujarati,
  Anek_Gurmukhi,
  Anek_Odia,
  Kalam,
} from 'next/font/google';
import './globals.css';

const aLatin = Anek_Latin({ subsets: ['latin'], variable: '--f-latin', display: 'swap' });
const aDevanagari = Anek_Devanagari({ subsets: ['devanagari'], variable: '--f-devanagari', display: 'swap', preload: false });
const aBangla = Anek_Bangla({ subsets: ['bengali'], variable: '--f-bangla', display: 'swap', preload: false });
const aTamil = Anek_Tamil({ subsets: ['tamil'], variable: '--f-tamil', display: 'swap', preload: false });
const aTelugu = Anek_Telugu({ subsets: ['telugu'], variable: '--f-telugu', display: 'swap', preload: false });
const aKannada = Anek_Kannada({ subsets: ['kannada'], variable: '--f-kannada', display: 'swap', preload: false });
const aMalayalam = Anek_Malayalam({ subsets: ['malayalam'], variable: '--f-malayalam', display: 'swap', preload: false });
const aGujarati = Anek_Gujarati({ subsets: ['gujarati'], variable: '--f-gujarati', display: 'swap', preload: false });
const aGurmukhi = Anek_Gurmukhi({ subsets: ['gurmukhi'], variable: '--f-gurmukhi', display: 'swap', preload: false });
const aOdia = Anek_Odia({ subsets: ['oriya'], variable: '--f-odia', display: 'swap', preload: false });
const kalam = Kalam({ weight: ['400', '700'], subsets: ['latin'], variable: '--f-kalam', display: 'swap' });
const fonts = [aLatin, aDevanagari, aBangla, aTamil, aTelugu, aKannada, aMalayalam, aGujarati, aGurmukhi, aOdia, kalam].map((f) => f.variable).join(' ');

export const metadata: Metadata = {
  title: 'Thoda Kam: it calls the shops and haggles',
  description: 'Say what you need once, in any Indian language. An AI assistant calls the shops, bargains in their language and shows you who agreed, for how much and when they can come.',
};
export const viewport: Viewport = { themeColor: '#a81e2b' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fonts}>
      <body>{children}</body>
    </html>
  );
}
