"use client";
import Link from "next/link";

export default function MrvPage() {
  return (
    <main className="p-6 space-y-4">
      <h1 className="text-2xl font-bold">Flow MRV</h1>
      <p className="text-gray-600">
        Monitoring, Reporting, Verification — hasil & perbandingan
      </p>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="border border-gray-200 rounded-lg p-3">
          <div className="font-semibold mb-2">Skenario A (Baseline)</div>
          <ul className="list-disc pl-6 space-y-1">
            <li>Emisi Enterik: —</li>
            <li>Emisi Manure: —</li>
            <li>Total CO₂e: —</li>
          </ul>
        </div>
        <div className="border border-gray-200 rounded-lg p-3">
          <div className="font-semibold mb-2">Skenario B (Intervensi)</div>
          <ul className="list-disc pl-6 space-y-1">
            <li>Emisi Enterik: —</li>
            <li>Emisi Manure: —</li>
            <li>Total CO₂e: —</li>
          </ul>
        </div>
      </section>

      <div>
        <div className="font-semibold">Perbandingan</div>
        <p>
          Δ Emisi (B - A): <strong>—</strong>
        </p>
      </div>

      <div>
        <Link
          href="/master"
          className="inline-block px-3 py-2 rounded-lg border border-gray-900 hover:bg-gray-900 hover:text-white"
        >
          ← Kembali ke Master
        </Link>
      </div>
    </main>
  );
}
