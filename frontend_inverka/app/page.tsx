"use client";
import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto max-w-6xl p-6 space-y-4">
      <h1 className="text-2xl font-bold">INVERKA — Dev</h1>
      <p className="text-gray-600">
        Sistem Inventory → MRV. Gunakan navigasi di atas atau tautan di bawah.
      </p>
      <ul className="list-disc pl-6 space-y-1">
        <li>
          <Link className="text-blue-600 hover:underline" href="/dashboard">
            Dashboard
          </Link>
        </li>
        <li>
          <Link className="text-blue-600 hover:underline" href="/master">
            Data Master
          </Link>
        </li>
        <li>
          <Link className="text-blue-600 hover:underline" href="/inventory">
            Flow Inventory
          </Link>
        </li>
        <li>
          <Link className="text-blue-600 hover:underline" href="/mrv">
            Flow MRV
          </Link>
        </li>
        <li>
          <Link className="text-blue-600 hover:underline" href="/flow">
            Flow Terpadu
          </Link>
        </li>
        <li>
          <Link className="text-blue-600 hover:underline" href="/charts">
            Grafik
          </Link>
        </li>
        <li>
          <Link className="text-blue-600 hover:underline" href="/map">
            Peta
          </Link>
        </li>
        <li>
          <Link className="text-blue-600 hover:underline" href="/test-api">
            Test API
          </Link>
        </li>
      </ul>
    </main>
  );
}
