"use client";
import { useMemo } from "react";

export default function DataTable({ rows }: { rows: any[] }) {
  const cols = useMemo(
    () => (rows?.length ? Object.keys(rows[0]) : []),
    [rows]
  );
  if (!rows?.length) return <div className="p-2 text-gray-500">No data</div>;

  return (
    <div className="overflow-x-auto border border-gray-200 rounded-lg">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="bg-gray-50">
            {cols.map((c) => (
              <th
                key={c}
                className="text-left px-3 py-2 border-b border-gray-200 whitespace-nowrap"
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className={i % 2 ? "bg-gray-50/50" : ""}>
              {cols.map((c) => (
                <td key={c} className="px-3 py-2 border-b border-gray-100">
                  {String(r[c] ?? "")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
