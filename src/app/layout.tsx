import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DeutschMeister — Your German journey, made human",
  description:
    "Learn German from your first Hallo to confident conversation, with a study plan made for your life.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
