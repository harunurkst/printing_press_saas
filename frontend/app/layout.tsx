// The real <html> lives in app/[locale]/layout.tsx: with a static export the locale has to be
// part of the path, so the root layout only passes children through.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return children;
}
