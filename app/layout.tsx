import type { Metadata, Viewport } from "next";
import "flag-icons/css/flag-icons.min.css";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
  ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Areale — The country-size guessing game", template: "%s · Areale" },
  description: "Guess the country closest in land area. Five Daily rounds, or play endlessly.",
  applicationName: "Areale",
  openGraph: {
    title: "Areale — The country-size guessing game",
    description: "Come and 'ave a go if you think you're 'ard enough.",
    type: "website",
    siteName: "Areale",
    images: [{ url: "/og.png", width: 1731, height: 909, alt: "Areale country-size guessing game" }],
  },
  twitter: { card: "summary_large_image", images: ["/og.png"] },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f4f0e7",
  colorScheme: "light",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
