import type React from "react";
import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Thai } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { AuthProvider } from "@/components/auth-context";
import { AuroraBackground } from "@/components/aurora-background";
import { ServiceStatusBanner } from "@/components/service-status-banner";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from "@vercel/analytics/next";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
// Thai study material is common; render it in a matching typeface.
const thai = Noto_Sans_Thai({ subsets: ["thai"], variable: "--font-thai", display: "swap" });

export const metadata: Metadata = {
    title: "BrainSiftAI – AI exams, flashcards and English practice",
    description:
        "Turn your notes into verified exams, remember with spaced-repetition flashcards, and practise English by reading, listening and speaking. Free for everyone.",
};

export const viewport: Viewport = {
    themeColor: "#07070d",
};

export default function RootLayout({
    children
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" suppressHydrationWarning className={`${inter.variable} ${thai.variable}`}>
            <body className="font-sans min-h-screen" suppressHydrationWarning>
                <ThemeProvider
                    attribute="class"
                    defaultTheme="dark"
                    enableSystem
                    disableTransitionOnChange
                >
                    <AuroraBackground />
                    <ServiceStatusBanner />
                    <AuthProvider>{children}</AuthProvider>
                    <SpeedInsights />
                    <Analytics />
                </ThemeProvider>
            </body>
        </html>
    );
}
