import "./globals.css";

export const metadata = {
  title: "Split My Music — separate vocals and instruments",
  description: "Self-hosted tool to separate vocals, music and instruments from your songs. Everything runs on your own server.",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
