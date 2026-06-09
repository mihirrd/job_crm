import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Job CRM",
  description: "Personal job application tracker",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50 text-gray-900">
        <nav className="bg-white border-b border-gray-200 sticky top-0 z-10">
          <div className="max-w-5xl mx-auto px-4 flex items-center gap-6 h-14">
            <Link href="/" className="font-bold text-lg text-indigo-600">
              Job CRM
            </Link>
            <Link
              href="/"
              className="text-sm text-gray-600 hover:text-indigo-600 transition-colors"
            >
              Companies
            </Link>
            <Link
              href="/stats"
              className="text-sm text-gray-600 hover:text-indigo-600 transition-colors"
            >
              Stats
            </Link>
            <Link
              href="/settings"
              className="text-sm text-gray-600 hover:text-indigo-600 transition-colors"
            >
              Settings
            </Link>
          </div>
        </nav>
        <main className="max-w-5xl mx-auto px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
