"use client";
import { useState, useMemo } from "react";
import Link from "next/link";
import {
  calcInventory,
  saveMitigationActions,
  calcMitigation,
  compareTotals,
} from "../services/api";
import { Card } from "../components/Card";

type PopRow = {
  Animal_Category: string;
  Population_Head: number;
  Production_System?: string;
};

type Step = 1 | 2 | 3 | 4;

export default function FlowPage() {
  const [step, setStep] = useState<Step>(1);
  const [inventory, setInventory] = useState<number>();
  const [mitigasi, setMitigasi] = useState<number>();
  const [delta, setDelta] = useState<{ gg: number; pct: number }>();
  const [actions, setActions] = useState([
    {
      category: "Beef Cattle_Adult Female",
      heads: 1000,
      ym_reduction_percent: 10,
    },
  ]);
  const [provinceId, setProvinceId] = useState<string>("ID-JT");
  const [population, setPopulation] = useState<PopRow[]>([
    { Animal_Category: "Beef Cattle_Weaning", Population_Head: 120000 },
    { Animal_Category: "Beef Cattle_Adult Female", Population_Head: 300000 },
  ]);

  const stats = useMemo(() => {
    const scope = provinceId?.trim() ? "province" : "national";
    const totalHeads = actions.reduce((s, a) => s + (Number(a.heads) || 0), 0);
    const categories = new Set(actions.map((a) => a.category || "")).size;
    const avgYm = actions.length
      ? actions.reduce((s, a) => s + (Number(a.ym_reduction_percent) || 0), 0) /
        actions.length
      : 0;
    return { scope, totalHeads, categories, avgYm };
  }, [actions, provinceId]);

  const next = () => setStep((s) => (s >= 4 ? 4 : ((s + 1) as Step)));
  const prev = () => setStep((s) => (s <= 1 ? 1 : ((s - 1) as Step)));

  return (
    <main className="mx-auto max-w-6xl p-6 space-y-4">
      <h1 className="text-2xl font-bold">Alur Perhitungan GRK — Sapi Potong</h1>
      <Stepper step={step} />

      {step === 1 && (
        <section className="space-y-3">
          <p className="text-sm text-gray-600">
            Langkah 1 — Inventory: Data Aktivitas × Faktor Emisi
          </p>

          <div className="grid gap-2 md:grid-cols-3">
            <div className="col-span-1">
              <label className="block text-xs text-gray-600 mb-1">
                Province ID (opsional, isi untuk scope "province")
              </label>
              <input
                className="border rounded px-2 py-1 w-full"
                placeholder="mis. ID-JT"
                value={provinceId}
                onChange={(e) => setProvinceId(e.target.value)}
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs text-gray-600 mb-1">
                Population Override (per kategori)
              </label>
              <div className="rounded border p-2 space-y-2">
                {population.map((row, i) => (
                  <div
                    key={i}
                    className="grid grid-cols-1 md:grid-cols-3 gap-2"
                  >
                    <input
                      className="border rounded px-2 py-1"
                      value={row.Animal_Category}
                      onChange={(e) => {
                        const v = [...population];
                        v[i] = { ...v[i], Animal_Category: e.target.value };
                        setPopulation(v);
                      }}
                      placeholder="Animal_Category"
                    />
                    <input
                      type="number"
                      className="border rounded px-2 py-1"
                      value={row.Population_Head}
                      onChange={(e) => {
                        const v = [...population];
                        v[i] = {
                          ...v[i],
                          Population_Head: Number(e.target.value),
                        };
                        setPopulation(v);
                      }}
                      placeholder="Population_Head"
                    />
                    <button
                      className="border rounded px-2 py-1 hover:bg-gray-50"
                      onClick={() => {
                        const v = [...population];
                        v.splice(i, 1);
                        setPopulation(v);
                      }}
                    >
                      Hapus
                    </button>
                  </div>
                ))}
                <button
                  className="rounded-md border px-3 py-1 hover:bg-gray-50 text-sm"
                  onClick={() =>
                    setPopulation((v) => [
                      ...v,
                      { Animal_Category: "", Population_Head: 0 },
                    ])
                  }
                >
                  + Tambah Baris
                </button>
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              className="rounded-md border px-3 py-2 hover:bg-gray-50"
              onClick={async () => {
                // Jika provinceId terisi, jalankan scope "province" & kirim population override.
                const scope = provinceId?.trim() ? "province" : "national";
                const r = await calcInventory(
                  scope,
                  provinceId?.trim() || undefined,
                  scope === "province" ? population : undefined
                );
                setInventory(r.total_emission_ggco2e);
                next();
              }}
            >
              Hitung Inventory
            </button>
          </div>

          {inventory !== undefined && (
            <Card
              title="Total Emisi (Inventory)"
              value={`${inventory.toFixed(2)} Gg CO₂e`}
            />
          )}
        </section>
      )}

      {step === 2 && (
        <section className="space-y-3">
          <p className="text-sm text-gray-600">
            Langkah 2 — Input Aksi Mitigasi Pakan
          </p>
          <div className="rounded-lg border p-3 space-y-2">
            {actions.map((a, i) => (
              <div
                key={i}
                className="grid grid-cols-1 md:grid-cols-4 gap-2 items-start"
              >
                <input
                  className="border rounded px-2 py-1"
                  value={a.category}
                  onChange={(e) => {
                    const v = [...actions];
                    v[i] = { ...v[i], category: e.target.value };
                    setActions(v);
                  }}
                  placeholder="Kategori (mis. Beef Cattle_Adult Female)"
                />
                <input
                  type="number"
                  className="border rounded px-2 py-1"
                  value={a.heads}
                  onChange={(e) => {
                    const v = [...actions];
                    v[i] = { ...v[i], heads: Number(e.target.value) };
                    setActions(v);
                  }}
                  placeholder="Heads"
                  min={0}
                />
                <input
                  type="number"
                  className="border rounded px-2 py-1"
                  value={a.ym_reduction_percent}
                  onChange={(e) => {
                    const v = [...actions];
                    v[i] = {
                      ...v[i],
                      ym_reduction_percent: Number(e.target.value),
                    };
                    setActions(v);
                  }}
                  placeholder="Ym reduction %"
                  min={0}
                  max={100}
                />
                <button
                  className="border rounded px-2 py-1 hover:bg-gray-50"
                  onClick={() => {
                    const v = [...actions];
                    v.splice(i, 1);
                    setActions(v);
                  }}
                >
                  Hapus
                </button>
              </div>
            ))}

            <div className="flex gap-2">
              <button
                className="rounded-md border px-3 py-2 hover:bg-gray-50"
                onClick={() =>
                  setActions((v) => [
                    ...v,
                    { category: "", heads: 0, ym_reduction_percent: 0 },
                  ])
                }
              >
                + Tambah Aksi
              </button>

              <button
                className="rounded-md border px-3 py-2 hover:bg-gray-50"
                onClick={async () => {
                  const scope = provinceId?.trim() ? "province" : "national";
                  await saveMitigationActions(
                    actions,
                    scope,
                    provinceId?.trim() || undefined
                  );
                  next();
                }}
              >
                Simpan & Lanjut
              </button>
            </div>
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="space-y-3">
          <p className="text-sm text-gray-600">
            Langkah 3 — Hitung Emisi Setelah Mitigasi
          </p>

          {/* Informasi pendukung sebelum hitung */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="rounded-md border p-3">
              <div className="text-xs text-gray-500">Scope</div>
              <div className="font-medium">{stats.scope}</div>
              {stats.scope === "province" && (
                <>
                  <div className="text-xs text-gray-500 mt-2">Province ID</div>
                  <div className="font-medium">{provinceId || "-"}</div>
                </>
              )}
            </div>
            <div className="rounded-md border p-3">
              <div className="text-xs text-gray-500">Baseline (Inventory)</div>
              <div className="font-medium">
                {inventory !== undefined
                  ? `${inventory.toFixed(2)} Gg CO₂e`
                  : "Belum dihitung"}
              </div>
            </div>
            <div className="rounded-md border p-3">
              <div className="text-xs text-gray-500">Jumlah Aksi</div>
              <div className="font-medium">{actions.length} aksi</div>
              <div className="text-xs text-gray-500 mt-2">
                Kategori terlibat
              </div>
              <div className="font-medium">{stats.categories}</div>
            </div>
            <div className="rounded-md border p-3">
              <div className="text-xs text-gray-500">Total Heads</div>
              <div className="font-medium">
                {stats.totalHeads.toLocaleString()}
              </div>
              <div className="text-xs text-gray-500 mt-2">
                Rata-rata Ym↓ (%)
              </div>
              <div className="font-medium">{stats.avgYm.toFixed(2)}%</div>
            </div>
          </div>

          {/* Tabel ringkas aksi mitigasi */}
          {actions.length > 0 && (
            <div className="overflow-x-auto rounded-md border">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left px-3 py-2">Kategori</th>
                    <th className="text-right px-3 py-2">Heads</th>
                    <th className="text-right px-3 py-2">Ym↓ (%)</th>
                  </tr>
                </thead>
                <tbody>
                  {actions.map((a, i) => (
                    <tr key={i} className="border-t">
                      <td className="px-3 py-2">{a.category || "-"}</td>
                      <td className="px-3 py-2 text-right">
                        {Number(a.heads || 0).toLocaleString()}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {Number(a.ym_reduction_percent || 0).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Tombol aksi */}
          <button
            className="rounded-md border px-3 py-2 hover:bg-gray-50"
            onClick={async () => {
              const scope = provinceId?.trim() ? "province" : "national";
              const r = await calcMitigation(
                scope,
                provinceId?.trim() || undefined
              );
              setMitigasi(r.total_emission_ggco2e);
              next();
            }}
          >
            Hitung Mitigasi
          </button>

          {/* Hasil */}
          {mitigasi !== undefined && (
            <Card
              title="Total Emisi (Mitigasi)"
              value={`${mitigasi.toFixed(2)} Gg CO₂e`}
            />
          )}
        </section>
      )}

      {step === 4 && (
        <section className="space-y-3">
          <p className="text-sm text-gray-600">Langkah 4 — Perbandingan</p>
          <button
            className="rounded-md border px-3 py-2 hover:bg-gray-50"
            onClick={async () => {
              if (inventory === undefined || mitigasi === undefined) return;
              const scope = provinceId?.trim() ? "province" : "national";
              const r = await compareTotals(
                inventory,
                mitigasi,
                scope,
                provinceId?.trim() || undefined
              );
              setDelta({ gg: r.delta_ggco2e, pct: r.delta_percent });
            }}
          >
            Hitung Δ Emisi
          </button>
          {delta && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <Card
                title="Inventory"
                value={`${inventory?.toFixed(2)} Gg CO₂e`}
              />
              <Card
                title="Mitigasi"
                value={`${mitigasi?.toFixed(2)} Gg CO₂e`}
              />
              <Card
                title="Δ (B - A)"
                value={`${delta.gg.toFixed(2)} Gg CO₂e`}
                subtitle={`${(delta.pct ?? 0).toFixed(2)} %`}
              />
            </div>
          )}
        </section>
      )}

      <div className="flex gap-2">
        <button
          disabled={step === 1}
          onClick={prev}
          className="rounded-md border px-3 py-2 disabled:opacity-50"
        >
          ← Sebelumnya
        </button>
        <button
          disabled={step === 4}
          onClick={next}
          className="rounded-md border px-3 py-2 disabled:opacity-50"
        >
          Berikutnya →
        </button>
        <Link href="/dashboard" className="rounded-md border px-3 py-2">
          Dashboard
        </Link>
      </div>
    </main>
  );
}

function Stepper({ step }: { step: 1 | 2 | 3 | 4 }) {
  const steps = [
    "Inventory",
    "Aksi Mitigasi",
    "Emisi Mitigasi",
    "Perbandingan",
  ];
  return (
    <div className="grid grid-cols-4 gap-2">
      {steps.map((s, i) => {
        const active = step === i + 1;
        return (
          <div
            key={s}
            className={`rounded-md border px-3 py-2 text-center text-sm ${
              active ? "bg-gray-900 text-white" : "bg-white"
            }`}
          >
            {i + 1}. {s}
          </div>
        );
      })}
    </div>
  );
}
