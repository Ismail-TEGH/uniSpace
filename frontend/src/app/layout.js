import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

// next/font downloads the fonts at build time and serves them from our own domain.
// Each one sets a CSS variable that the @theme block in globals.css refers to.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["700", "800"],
});

export const metadata = {
  title: "UniSpace",
  description: "Peer tutoring, freelance work and barter pacts inside your university.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${inter.variable} ${jakarta.variable} h-full antialiased`}>
      <body className="min-h-full bg-page font-sans text-ink">{children}</body>
    </html>
  );
}
