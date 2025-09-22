"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import "leaflet/dist/leaflet.css";
import {
  calcInventory,
  calcMitigation,
  saveMitigationActions,
} from "../services/api";

// Muat komponen react-leaflet hanya di client
const MapContainer = dynamic(
  async () => (await import("react-leaflet")).MapContainer,
  { ssr: false }
) as any;
const TileLayer = dynamic(
  async () => (await import("react-leaflet")).TileLayer,
  { ssr: false }
) as any;
const Marker = dynamic(async () => (await import("react-leaflet")).Marker, {
  ssr: false,
}) as any;
const Popup = dynamic(async () => (await import("react-leaflet")).Popup, {
  ssr: false,
}) as any;
const useMap = dynamic(async () => (await import("react-leaflet")).useMap, {
  ssr: false,
}) as any;

export type MarkerData = {
  province_id: string;
  position: [number, number]; // [lat, lng]
  inv?: number; // total inventory (Gg CO2e)
  mit?: number; // total mitigasi (Gg CO2e)
};

const DEFAULT_MARKERS: MarkerData[] = [
  { province_id: "ID-JK", position: [-6.2, 106.8] },
  { province_id: "ID-JT", position: [-7.15, 110.14] },
  { province_id: "ID-JI", position: [-7.8, 112.0] },
];

// Komponen HeatLayer yang lazy load plugin leaflet.heat di client
function HeatLayer({ points }: { points: Array<[number, number, number]> }) {
  const map = useMap();
  useEffect(() => {
    let layer: any;
    let isMounted = true;

    (async () => {
      // load plugin hanya di client
      const Lmod = await import("leaflet");
      await import("leaflet.heat"); // side-effect: menambahkan L.heatLayer
      if (!isMounted) return;

      // @ts-ignore: leaflet.heat plugin augments Leaflet with heatLayer
      layer = (Lmod as any).heatLayer(points, {
        radius: 28,
        blur: 18,
        maxZoom: 10,
        minOpacity: 0.35, // pastikan terlihat walau intensitas kecil
      });
      layer.addTo(map);
    })();

    return () => {
      isMounted = false;
      if (layer) {
        try {
          map.removeLayer(layer);
        } catch {
          /* ignore */
        }
      }
    };
  }, [map, points]);

  return null;
}

export default function MapClient() {
  const [markers, setMarkers] = useState<MarkerData[]>(DEFAULT_MARKERS);
  const [mode, setMode] = useState<"markers" | "heat">("heat"); // default: heat
  const center = useMemo<[number, number]>(() => [-2.5, 118], []);

  const runCalc = async (province_id: string) => {
    const inv = await calcInventory("province", province_id);
    await saveMitigationActions(
      [
        {
          category: "Beef Cattle_Adult Female",
          heads: 800,
          ym_reduction_percent: 8,
        },
      ],
      "province",
      province_id
    );
    const mit = await calcMitigation("province", province_id);

    setMarkers((prev) =>
      prev.map((m) =>
        m.province_id === province_id
          ? {
              ...m,
              inv: inv.total_emission_ggco2e,
              mit: mit.total_emission_ggco2e,
            }
          : m
      )
    );
  };

  // contoh bootstrap awal (opsional) - hitung semua agar heat punya intensitas
  useEffect(() => {
    (async () => {
      for (const m of DEFAULT_MARKERS) {
        await runCalc(m.province_id);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // siapkan titik heatmap: [lat, lng, intensity]
  // intensity = delta inv-mit; fallback 0.25 bila semua nol supaya layer terlihat
  const heatPoints = useMemo(() => {
    const arr: Array<[number, number, number]> = markers.map((m) => {
      const inv = m.inv ?? 0;
      const mit = m.mit ?? 0;
      const delta = Math.max(inv - mit, 0);
      return [m.position[0], m.position[1], delta];
    });
    const max = Math.max(0, ...arr.map((p) => p[2]));
    if (max <= 0) {
      return arr.map((p) => [p[0], p[1], 0.25]) as Array<
        [number, number, number]
      >;
    }
    return arr.map((p) => [p[0], p[1], p[2] / max]) as Array<
      [number, number, number]
    >;
  }, [markers]);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="text-sm text-gray-600">Layer:</span>
        <div className="inline-flex overflow-hidden rounded border">
          <button
            className={`px-3 py-1 text-sm ${
              mode === "markers" ? "bg-gray-900 text-white" : "bg-white"
            }`}
            onClick={() => setMode("markers")}
          >
            Markers
          </button>
          <button
            className={`px-3 py-1 text-sm ${
              mode === "heat" ? "bg-gray-900 text-white" : "bg-white"
            }`}
            onClick={() => setMode("heat")}
          >
            Heatmap
          </button>
        </div>

        <button
          className="ml-3 px-3 py-1 text-sm border rounded hover:bg-gray-50"
          onClick={async () => {
            for (const m of markers) await runCalc(m.province_id);
          }}
        >
          Hitung Semua
        </button>
      </div>

      <div className="w-full h-[520px] rounded-md overflow-hidden border">
        <MapContainer
          {...({
            center,
            zoom: 5,
            style: { height: "100%", width: "100%" },
          } as any)}
        >
          <TileLayer
            {...({
              attribution: "&copy; OpenStreetMap contributors",
              url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
            } as any)}
          />

          {mode === "heat" ? (
            <HeatLayer points={heatPoints} />
          ) : (
            markers.map((m) => (
              <Marker key={m.province_id} position={m.position as any}>
                <Popup>
                  <div className="space-y-2">
                    <div className="font-medium">Provinsi: {m.province_id}</div>
                    <div className="text-sm">
                      Inventory: <b>{(m.inv ?? 0).toFixed(2)}</b> Gg CO₂e
                      <br />
                      Mitigasi: <b>{(m.mit ?? 0).toFixed(2)}</b> Gg CO₂e
                      <br />
                      Δ:{" "}
                      <b>
                        {Math.max((m.inv ?? 0) - (m.mit ?? 0), 0).toFixed(2)}
                      </b>{" "}
                      Gg CO₂e
                    </div>
                    <button
                      className="border rounded px-3 py-1 hover:bg-gray-50 text-sm"
                      onClick={() => runCalc(m.province_id)}
                    >
                      Hitung
                    </button>
                  </div>
                </Popup>
              </Marker>
            ))
          )}
        </MapContainer>
      </div>

      <div className="text-xs text-gray-500">
        * Heatmap intensity = Δ (Inventory − Mitigasi), dinormalisasi 0..1. Saat
        data belum ada, fallback 0.25 agar layer terlihat.
      </div>
    </div>
  );
}
