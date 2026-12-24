import './globals.css';

export const metadata = {
  title: 'Street Furniture 3D Index — Road Sign Factory',
  description:
    'Browse, inspect in 3D, and export 76 parametric Hong Kong Highways Department (HyD) Section 1 & Section 2 street furniture models and 207 official drawing records.',
  applicationName: 'Road Sign Factory',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#131d2e' },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
