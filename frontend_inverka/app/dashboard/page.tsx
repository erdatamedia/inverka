"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Card } from "../components/Card";
import {
  getHealth,
  getPopulation,
  getPhysio,
  getMms,
  type HealthResponse,
  type PopulationRow,
  type PhysioRow,
  type MmsRow,
} from "../services/api";

export default function DashboardPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [pop, setPop] = useState<PopulationRow[]>([]);
  const [physio, setPhysio] = useState<PhysioRow[]>([]);
  const [mms, setMms] = useState<MmsRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [h, p, ph, mm] = await Promise.all([
          getHealth(),
          getPopulation(),
          getPhysio(),
          getMms(),
        ]);
        setHealth(h);
        setPop(p || []);
        setPhysio(ph || []);
        setMms(mm || []);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const totalPop = useMemo(
    () => pop.reduce((s, r) => s + (Number(r.Population_Head) || 0), 0),
    [pop]
  );
  const categories = useMemo(
    () => new Set(pop.map((p) => p.Animal_Category)).size,
    [pop]
  );

  return (
    <main className="mx-auto max-w-6xl p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-3 py-1 text-xs ${
              health?.ok
                ? "bg-green-100 text-green-700"
                : "bg-red-100 text-red-700"
            }`}
          >
            API {health?.ok ? "Connected" : "Disconnected"}
          </span>
          {health?.ts && (
            <span className="text-xs text-gray-500">
              ts: {String(health.ts)}
            </span>
          )}
        </div>
      </div>

      {/* Alur runut */}
      <section className="rounded-lg border border-gray-200 p-4">
        <h2 className="mb-2 text-lg font-semibold">Alur Sistem</h2>
        <ol className="list-decimal pl-6 space-y-1 text-sm text-gray-700">
          <li>
            <strong>Data Master</strong> — Input oleh petugas (Population,
            Physio/Feed, MMS).{" "}
            <Link href="/master" className="text-blue-600 hover:underline">
              Buka
            </Link>
          </li>
          <li>
            <strong>Flow Inventory</strong> — Ringkas data &amp; validasi.{" "}
            <Link href="/inventory" className="text-blue-600 hover:underline">
              Buka
            </Link>
          </li>
          <li>
            <strong>Flow MRV</strong> — Monitoring, Reporting, Verification
            (perhitungan).{" "}
            <Link href="/mrv" className="text-blue-600 hover:underline">
              Buka
            </Link>
          </li>
          <li>
            <strong>Flow Terpadu</strong> — Inventory ➝ Mitigasi ➝ Perbandingan.{" "}
            <Link href="/flow" className="text-blue-600 hover:underline">
              Buka
            </Link>
          </li>
          <li>
            <strong>Perbandingan</strong> — Baseline vs Intervensi (Δ emisi).{" "}
            <Link href="/charts" className="text-blue-600 hover:underline">
              Grafik
            </Link>{" "}
            ·{" "}
            <Link href="/map" className="text-blue-600 hover:underline">
              Map
            </Link>
          </li>
        </ol>
      </section>

      {/* KPI ringkas */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <Card title="Total Population" value={totalPop.toLocaleString()} />
        <Card title="Categories" value={categories} />
        <Card title="Physio Rows" value={physio.length} />
        <Card title="MMS Rows" value={mms.length} />
      </section>

      {/* Quick links */}
      <section className="rounded-lg border border-gray-200 p-4">
        <h2 className="mb-2 text-lg font-semibold">Aksi Cepat</h2>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/master"
            className="inline-block rounded-md border border-gray-200 px-3 py-2 hover:bg-gray-50"
          >
            Kelola Data Master
          </Link>
          <Link
            href="/inventory"
            className="inline-block rounded-md border border-gray-200 px-3 py-2 hover:bg-gray-50"
          >
            Lanjut ke Inventory
          </Link>
          <Link
            href="/mrv"
            className="inline-block rounded-md border border-gray-200 px-3 py-2 hover:bg-gray-50"
          >
            Lanjut ke MRV
          </Link>
          <Link
            href="/test-api"
            className="inline-block rounded-md border border-gray-200 px-3 py-2 hover:bg-gray-50"
          >
            Cek Konektivitas API
          </Link>
          <Link
            href="/flow"
            className="inline-block rounded-md border border-gray-200 px-3 py-2 hover:bg-gray-50"
          >
            Flow Terpadu
          </Link>
          <Link
            href="/charts"
            className="inline-block rounded-md border border-gray-200 px-3 py-2 hover:bg-gray-50"
          >
            Grafik
          </Link>
          <Link
            href="/map"
            className="inline-block rounded-md border border-gray-200 px-3 py-2 hover:bg-gray-50"
          >
            Map
          </Link>
        </div>
      </section>

      <section className="rounded-lg border border-gray-200 p-4">
        <h2 className="mb-2 text-lg font-semibold">Visualisasi</h2>
        <p className="text-sm text-gray-600 mb-3">
          Lihat perbandingan emisi dan geospasial per provinsi.
        </p>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <Link
            href="/charts"
            className="rounded-md border border-gray-200 p-4 hover:bg-gray-50"
          >
            <div className="font-medium mb-1">Grafik Emisi</div>
            <div className="text-sm text-gray-600">
              Bar (Inventory vs Mitigasi) &amp; Pie (share reduksi)
            </div>
          </Link>
          <Link
            href="/map"
            className="rounded-md border border-gray-200 p-4 hover:bg-gray-50"
          >
            <div className="font-medium mb-1">Peta Emisi</div>
            <div className="text-sm text-gray-600">
              Map interaktif per provinsi dengan popup angka
            </div>
          </Link>
        </div>
      </section>

      {/* (opsional) Preview data master singkat */}
      {!loading && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Cuplikan Data Master</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <MiniTable title="Population (3 rows)" rows={pop.slice(0, 3)} />
            <MiniTable title="Physio/Feed (3 rows)" rows={physio.slice(0, 3)} />
            <MiniTable title="MMS (3 rows)" rows={mms.slice(0, 3)} />
          </div>
        </section>
      )}
    </main>
  );
}

function MiniTable({ title, rows }: { title: string; rows: any[] }) {
  if (!rows?.length) {
    return (
      <div className="rounded-lg border border-gray-200 p-3">
        <div className="text-sm font-semibold">{title}</div>
        <div className="text-sm text-gray-500">No data</div>
      </div>
    );
  }
  const cols = Object.keys(rows[0]).slice(0, 4);
  return (
    <div className="rounded-lg border border-gray-200 p-3">
      <div className="text-sm font-semibold mb-2">{title}</div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-gray-50">
              {cols.map((c) => (
                <th key={c} className="px-2 py-1 text-left font-medium">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className={i % 2 ? "bg-gray-50/50" : ""}>
                {cols.map((c) => (
                  <td key={c} className="px-2 py-1">
                    {String(r[c] ?? "")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
