import "./globals.css";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import Header from "./Header";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata = {
  title: "Omnifolio",
  description: "Portfolio tracker & trading lab",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${plusJakartaSans.variable} ${jetBrainsMono.variable}`}>
      <body className="bg-black text-[#e6eef8] antialiased">
        <Header />
        <main>{children}</main>
      </body>
    </html>
  );
}
