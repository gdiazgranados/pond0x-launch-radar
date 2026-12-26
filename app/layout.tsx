import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import "./globals.css"
import { PublicAnalytics } from "./components/radar/PublicAnalytics"
import { CalibrationLearningMount } from "./components/radar/CalibrationLearningMount"

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
})

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
})

export const metadata: Metadata = {
  title: "Pond0x Launch Radar",
  description:
    "Signal terminal for Pond0x frontend movement, launch indicators, reward flows, wallet patterns, and activation probability.",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        {children}
        <CalibrationLearningMount />
        <PublicAnalytics />
      </body>
    </html>
  )
}
