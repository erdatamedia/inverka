"use client";
import { useState } from "react";
import {
  calcInventory,
  saveMitigationActions,
  calcMitigation,
  compareTotals,
} from "../services/api";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

export default function ChartsPage() {
  const [provinceId, setProvinceId] = useState("ID-JT");
  const [inv, setInv] = useState<number>();
  const [mit, setMit] = useState<number>();
  const [loading, setLoading] = useState(false);

  const reduction = inv && mit ? Math.max(inv - mit, 0) : 0;
  const dataBar = [
    { name: "Inventory", value: inv ?? 0 },
    { name: "Mitigasi", value: mit ?? 0 },
  ];
  const dataPie = [
    { name: "Reduksi", value: reduction },
    { name: "Sisa", value: Math.max((inv ?? 0) - reduction, 0) },
  ];

  const handleRun = async () => {
    setLoading(true);
    try {
      // Inventory (pakai scope province, tanpa override populasi → fallback master)
      const invRes = await calcInventory("province", provinceId);
      setInv(invRes.total_emission_ggco2e);

      // (Opsional) simpan aksi default kecil biar ada reduksi untuk demo pie
      await saveMitigationActions(
        [
          {
            category: "Beef Cattle_Adult Female",
            heads: 1000,
            ym_reduction_percent: 10,
          },
        ],
        "province",
        provinceId
      );

      const mitRes = await calcMitigation("province", provinceId);
      setMitigasiSafe(mitRes.total_emission_ggco2e);
    } finally {
      setLoading(false);
    }
  };

  const setMitigasiSafe = (n: number | undefined) => setMit(n ?? 0);

  return (
    <main className="mx-auto max-w-6xl p-6 space-y-6">
      <h1 className="text-2xl font-bold">
        Grafik Emisi — Inventory vs Mitigasi
      </h1>

      <div className="rounded-md border p-4 grid gap-3 md:grid-cols-3">
        <div>
          <label className="block text-xs text-gray-600 mb-1">
            Province ID
          </label>
          <input
            className="border rounded w-full px-2 py-1"
            value={provinceId}
            onChange={(e) => setProvinceId(e.target.value)}
            placeholder="mis. ID-JT"
          />
        </div>
        <div className="flex items-end gap-2">
          <button
            className="border rounded px-3 py-2 hover:bg-gray-50"
            onClick={handleRun}
            disabled={loading || !provinceId.trim()}
          >
            {loading ? "Menghitung..." : "Hitung & Tampilkan Grafik"}
          </button>
        </div>
        <div className="text-sm text-gray-600 flex items-end">
          Scope: <span className="ml-1 font-medium">province</span>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-md border p-4">
          <div className="font-medium mb-2">
            Inventory vs Mitigasi (Gg CO₂e)
          </div>
          <div className="w-full h-64">
            <ResponsiveContainer>
              <BarChart data={dataBar}>
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="value" name="Gg CO₂e" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="text-sm text-gray-600 mt-2">
            Inventory: <b>{(inv ?? 0).toFixed(2)}</b> — Mitigasi:{" "}
            <b>{(mit ?? 0).toFixed(2)}</b> — Δ: <b>{reduction.toFixed(2)}</b> Gg
            CO₂e
          </div>
        </div>

        <div className="rounded-md border p-4">
          <div className="font-medium mb-2">Proporsi Reduksi</div>
          <div className="w-full h-64">
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={dataPie}
                  dataKey="value"
                  nameKey="name"
                  outerRadius={90}
                  label
                >
                  {dataPie.map((_, i) => (
                    <Cell key={i} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </main>
  );
}
