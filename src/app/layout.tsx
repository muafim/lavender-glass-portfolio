import type { Metadata } from "next";
import localFont from "next/font/local";
import "@fontsource-variable/plus-jakarta-sans/index.css";
import "@fontsource/jetbrains-mono/latin-500.css";
import "@/styles/tokens.css";
import "@/styles/globals.css";


const jakarta = localFont({
  src: "../../node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2",
  weight:"200 800",
  display:"swap",
  variable:"--jakarta",
});

export const metadata: Metadata = {
  title: "Karina Wahyu | Portfolio",
  icons: { icon: "/icon.svg" },
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={jakarta.variable}><body>{children}</body></html>;
}
