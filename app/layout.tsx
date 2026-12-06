import type { Metadata } from 'next';
import { Cormorant_Garamond, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-cormorant',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'AAP – Austrian Anime Productions | Eine Welt. Viele Geschichten. Ein Universum.',
  description:
    'Die AAP (Austrian Anime Productions) ist ein Kollektiv aus Autoren, Filmemachern, Spieleentwicklern und Kreativen, das gemeinsam das AAP-Universum erschafft.',
  openGraph: {
    title: 'AAP – Austrian Anime Productions | Eine Welt. Viele Geschichten. Ein Universum.',
    description:
      'Das offizielle Lore- & Produktionsarchiv für das AAP-Universum.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AAP – Austrian Anime Productions',
    description:
      'Eine Welt. Viele Geschichten. Ein Universum.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="de"
      className={`${cormorant.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Libre+Caslon+Condensed:ital,wght@0,400;1,500;1,600;1,700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body suppressHydrationWarning className="min-h-screen bg-[#0A0908] text-[#F2EDE8] antialiased">
        {children}
      </body>
    </html>
  );
}
