"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import "leaflet/dist/leaflet.css";
import {
  calcInventory,
  calcMitigation,
  saveMitigationActions,
} from "../services/api";

// ⛑️ Penting: semua komponen react-leaflet di-load secara dinamis (ssr:false)
// supaya modul Leaflet TIDAK tersentuh saat SSR (menghindari "window is not defined").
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

export type MarkerData = {
  province_id: string;
  position: [number, number];
  inv?: number;
  mit?: number;
};

const DEFAULT_MARKERS: MarkerData[] = [
  { province_id: "ID-JK", position: [-6.2, 106.8] },
  { province_id: "ID-JT", position: [-7.15, 110.14] },
  { province_id: "ID-JI", position: [-7.8, 112.0] },
];

export default function MapClient() {
  const [markers, setMarkers] = useState<MarkerData[]>(DEFAULT_MARKERS);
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

  useEffect(() => {
    // contoh pemanggilan awal (bisa dihapus bila tidak diperlukan)
    runCalc("ID-JT");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="w-full h-[500px] rounded-md overflow-hidden border">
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
        {markers.map((m) => (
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
        ))}
      </MapContainer>
    </div>
  );
}
