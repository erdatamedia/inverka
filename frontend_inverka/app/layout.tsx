import "./global.css";
import type { Metadata } from "next";
import Nav from "./components/Nav";

export const metadata: Metadata = {
  title: "INVERKA — Dev",
  description: "Inventory & MRV frontend (Next.js + Tailwind)",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body className="bg-white text-gray-900">
        <Nav />
        {children}
      </body>
    </html>
  );
}
