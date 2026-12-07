import type { Metadata } from "next";
import { Fredoka, Rethink_Sans } from "next/font/google";
import { ScrollCue } from "@/components/ScrollCue";
import { SmoothScroll } from "@/components/SmoothScroll";
import "./globals.css";

// Fredoka's rounded terminals echo the U-smile faces; Rethink Sans carries everything else.
const fredoka = Fredoka({ variable: "--font-fredoka", subsets: ["latin"], weight: ["600"] });
const rethink = Rethink_Sans({ variable: "--font-rethink", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Why Traffic Jams Happen for No Reason",
  description: "A playable traffic simulation. Tap a driver's brakes, scrub through time, and watch a jam roll backward.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fredoka.variable} ${rethink.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <SmoothScroll />
        {children}
        <ScrollCue />
      </body>
    </html>
  );
}
