"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  getPopulation,
  getPhysio,
  getMms,
  type PopulationRow,
  type PhysioRow,
  type MmsRow,
} from "../services/api";

export default function InventoryPage() {
  const [pop, setPop] = useState<PopulationRow[]>([]);
  const [physio, setPhysio] = useState<PhysioRow[]>([]);
  const [mms, setMms] = useState<MmsRow[]>([]);

  useEffect(() => {
    Promise.all([getPopulation(), getPhysio(), getMms()]).then(
      ([p, ph, mm]) => {
        setPop(p || []);
        setPhysio(ph || []);
        setMms(mm || []);
      }
    );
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
    <main className="p-6 space-y-4">
      <h1 className="text-2xl font-bold">Flow Inventory</h1>
      <p className="text-gray-600">Ringkasan input (read-only) sebelum MRV</p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Card title="Total Population" value={totalPop.toLocaleString()} />
        <Card title="Categories" value={String(categories)} />
        <Card title="Physio Rows" value={String(physio.length)} />
      </div>

      <div>
        <Link
          href="/mrv"
          className="inline-block px-3 py-2 rounded-lg border border-gray-900 hover:bg-gray-900 hover:text-white"
        >
          Lanjut ke MRV →
        </Link>
      </div>
    </main>
  );
}

function Card({ title, value }: { title: string; value: string }) {
  return (
    <div className="border border-gray-200 rounded-lg p-3">
      <div className="text-xs text-gray-500">{title}</div>
      <div className="text-lg font-bold">{value}</div>
    </div>
  );
}
