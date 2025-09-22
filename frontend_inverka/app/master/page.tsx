"use client";
import { useEffect, useState } from "react";
import DataTable from "../components/DataTable";
import {
  getPopulation,
  getPhysio,
  getMms,
  type PopulationRow,
  type PhysioRow,
  type MmsRow,
} from "../services/api";

type TabKey = "population" | "physio" | "mms";

export default function MasterPage() {
  const [tab, setTab] = useState<TabKey>("population");
  const [pop, setPop] = useState<PopulationRow[]>([]);
  const [physio, setPhysio] = useState<PhysioRow[]>([]);
  const [mms, setMms] = useState<MmsRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [p, ph, mm] = await Promise.all([
          getPopulation(),
          getPhysio(),
          getMms(),
        ]);
        setPop(p || []);
        setPhysio(ph || []);
        setMms(mm || []);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const TabBtn = ({ k, label }: { k: TabKey; label: string }) => (
    <button
      onClick={() => setTab(k)}
      className={`px-3 py-2 rounded-lg border text-sm ${
        tab === k
          ? "bg-gray-900 text-white border-gray-900"
          : "bg-white text-gray-900 border-gray-200"
      }`}
    >
      {label}
    </button>
  );

  return (
    <main className="p-6 space-y-3">
      <h1 className="text-2xl font-bold">Data Master</h1>
      <p className="text-gray-600">
        Mengacu proposal: Population, Physio/Feed, MMS
      </p>

      <div className="flex gap-2">
        <TabBtn k="population" label="Population" />
        <TabBtn k="physio" label="Physio/Feed" />
        <TabBtn k="mms" label="MMS" />
      </div>

      {loading ? (
        <div>Loading…</div>
      ) : (
        <>
          {tab === "population" && <DataTable rows={pop} />}
          {tab === "physio" && <DataTable rows={physio} />}
          {tab === "mms" && <DataTable rows={mms} />}
        </>
      )}
    </main>
  );
}
