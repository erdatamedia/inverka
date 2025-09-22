"use client";

import { useEffect, useMemo, useState } from "react";
import {
  getHealth,
  getPopulation,
  type HealthResponse,
  type PopulationRow,
} from "../services/api";

export default function TestApiPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [population, setPopulation] = useState<PopulationRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const [h, pop] = await Promise.all([getHealth(), getPopulation()]);
        if (!cancelled) {
          setHealth(h);
          setPopulation(pop);
        }
      } catch (e: any) {
        if (!cancelled) setError(e?.message ?? "Unknown error");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    run();
    return () => {
      cancelled = true;
    };
  }, []);

  const totalPopulation = useMemo(() => {
    if (!population) return 0;
    return population.reduce(
      (sum, row) => sum + (Number(row.Population_Head) || 0),
      0
    );
  }, [population]);

  if (loading) {
    return (
      <div style={{ padding: 20 }}>
        <h1>Test API R</h1>
        <p>Loading…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: 20 }}>
        <h1>Test API R</h1>
        <p style={{ color: "#dc2626" }}>Error: {error}</p>
      </div>
    );
  }

  return (
    <div style={{ padding: 20 }}>
      <h1>Test API R</h1>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: 12,
          margin: "12px 0",
        }}
      >
        <div
          style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 12 }}
        >
          <div style={{ color: "#6b7280", fontSize: 12 }}>API</div>
          <div
            style={{
              fontSize: 18,
              fontWeight: 700,
              color: health?.ok ? "#16a34a" : "#dc2626",
            }}
          >
            {health?.ok ? "Connected" : "Disconnected"}
          </div>
        </div>

        <div
          style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 12 }}
        >
          <div style={{ color: "#6b7280", fontSize: 12 }}>Total Population</div>
          <div style={{ fontSize: 18, fontWeight: 700 }}>
            {totalPopulation.toLocaleString()}
          </div>
        </div>

        <div
          style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 12 }}
        >
          <div style={{ color: "#6b7280", fontSize: 12 }}>Categories</div>
          <div style={{ fontSize: 18, fontWeight: 700 }}>
            {population
              ? new Set(population.map((p) => p.Animal_Category)).size
              : 0}
          </div>
        </div>
      </div>

      <h2>/health</h2>
      <pre>{JSON.stringify(health, null, 2)}</pre>

      <h2>/master/population</h2>
      <pre>{JSON.stringify(population, null, 2)}</pre>
    </div>
  );
}
