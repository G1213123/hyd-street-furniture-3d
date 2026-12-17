import './globals.css';

export const metadata = {
  title: 'HyD Section 2 — Street Furniture 3D Studio & Stocktake',
  description:
    'Interactive Hong Kong Highways Department Section 2 street furniture 3D CAD parametric viewer and 171-drawing stocktake built with Next.js and Three.js.',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
