function normalizeBase(b: string): string {
  // Remove trailing slash to avoid `//` when joining paths
  return b.replace(/\/+$/, "");
}

function resolveApiBase(): string {
  // 1) Highest priority: explicit env var
  if (process.env.NEXT_PUBLIC_API_BASE) {
    return normalizeBase(process.env.NEXT_PUBLIC_API_BASE);
  }
  // 2) If in the browser, use current hostname so it also works via 192.168.x.x
  if (typeof window !== "undefined") {
    const proto = window.location.protocol || "http:";
    const host = window.location.hostname || "127.0.0.1";
    const port = "8000"; // Plumber port
    return normalizeBase(`${proto}//${host}:${port}`);
  }
  // 3) SSR / fallback (dev server on the same machine as R)
  return normalizeBase("http://127.0.0.1:8000");
}

export const API_BASE: string = resolveApiBase();

function urlJoin(base: string, path: string): string {
  const b = base.replace(/\/+$/, "");
  const p = path.replace(/^\/+/, "");
  return `${b}/${p}`;
}

if (typeof window !== "undefined") {
  // Debug: log resolved API base once in the browser
  (window as any).__inverka_api_base_logged__ =
    (window as any).__inverka_api_base_logged__ || false;
  if (!(window as any).__inverka_api_base_logged__) {
    console.info("[inverka] API_BASE =", API_BASE);
    (window as any).__inverka_api_base_logged__ = true;
  }
}

/**
 * Generic JSON fetcher supporting GET/POST/etc.
 * Always no-store to avoid caching during dev.
 * Includes optional timeout with AbortController (default 15s).
 */
export async function fetchJSON<T>(
  url: string,
  init?: RequestInit,
  timeoutMs: number = 15000
): Promise<T> {
  const makeReq = (u: string, signal?: AbortSignal) =>
    fetch(u, { cache: "no-store", ...(init || {}), signal });

  // Setup timeout (both browser and Node 18+ support AbortController)
  const ctrl =
    typeof AbortController !== "undefined" ? new AbortController() : undefined;
  const timer =
    ctrl && timeoutMs > 0
      ? setTimeout(() => {
          try {
            ctrl.abort();
          } catch {}
        }, timeoutMs)
      : undefined;

  try {
    let res = await makeReq(url, ctrl?.signal);
    if (!res.ok)
      throw new Error(`Request failed: ${res.status} ${res.statusText}`);

    return (await res.json()) as T;
  } catch (err) {
    // Network-level error fallback: if running in browser and URL is on port 8000,
    // try swapping between 127.0.0.1 <-> window.hostname.
    if (typeof window !== "undefined") {
      try {
        const u = new URL(url);
        const isApiPort = u.port === "8000";
        const sameHost = u.hostname === window.location.hostname;
        let altUrl: string | null = null;
        if (isApiPort) {
          if (sameHost) {
            altUrl = `${u.protocol}//127.0.0.1:${u.port}${u.pathname}${u.search}`;
          } else if (u.hostname === "127.0.0.1") {
            altUrl = `${u.protocol}//${window.location.hostname}:${u.port}${u.pathname}${u.search}`;
          }
        }
        if (altUrl) {
          console.warn(
            "[inverka] primary API fetch failed; retrying with",
            altUrl
          );
          const res2 = await makeReq(altUrl, ctrl?.signal);
          if (!res2.ok)
            throw new Error(
              `Request failed: ${res2.status} ${res2.statusText}`
            );
          return (await res2.json()) as T;
        }
      } catch {
        // ignore parse failure
      }
    }
    // If aborted, surface friendlier message
    if (err instanceof Error && /aborted|AbortError/i.test(err.message)) {
      throw new Error(`Request timeout after ${timeoutMs}ms: ${url}`);
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer as any);
  }
}

export interface HealthResponse {
  ok: boolean;
  service: string;
  ts: string;
}

export interface PopulationRow {
  Production_System: string;
  Animal_Category: string;
  Population_Head: number;
  Province?: string;
  Province_ID?: string;
  Year?: number;
}

export interface PhysioRow {
  Production_System: string;
  Animal_Category: string;
  LW: number;
  Mature_Weight_kg: number;
  ADG: number;
  Milk_kg_day: number;
  DMD_percent: number;
  CP_percent_diet: number;
  Ash_percent_diet: number;
  Fat_Content_Milk_percent: number;
  Work_Hours_day: number;
  Prop_Cows_Pregnant_percent: number;
  Ym_input: number;
}

export interface MmsRow {
  Production_System: string;
  Animal_Category: string;
  Lagoon?: number;
  "Liquid/Slurry"?: number;
  Solid_Storage?: number;
  Dry_Lot?: number;
  "Pasture/Range/Paddock"?: number;
  Daily_Spread?: number;
  Composting?: number;
  Burned_for_fuel?: number;
  Biogas?: number;
}

export interface InventoryPopulationRow {
  Production_System?: string;
  Animal_Category: string;
  Population_Head: number;
  Province?: string;
  Province_ID?: string;
  Year?: number;
}

/** Re-export friendly aliases used by some pages */
export type PopRow = PopulationRow;
export type Physio = PhysioRow;
export type Mms = MmsRow;

/* ===== Existing getters ===== */
export async function getHealth(): Promise<HealthResponse> {
  return fetchJSON<HealthResponse>(urlJoin(API_BASE, "/health"));
}

export async function getPopulation(): Promise<PopulationRow[]> {
  return fetchJSON<PopulationRow[]>(urlJoin(API_BASE, "/master/population"));
}

export async function getPhysio(): Promise<PhysioRow[]> {
  return fetchJSON<PhysioRow[]>(urlJoin(API_BASE, "/master/physio"));
}

export async function getMms(): Promise<MmsRow[]> {
  return fetchJSON<MmsRow[]>(urlJoin(API_BASE, "/master/mms"));
}

/* ===== Inventory → Mitigasi → Perbandingan ===== */

export async function calcInventory(
  scope: "national" | "province",
  province_id?: string,
  population?: InventoryPopulationRow[],
  timeoutMs?: number
) {
  return fetchJSON<{
    ok: boolean;
    scope: string;
    province_id?: string | null;
    total_population: number;
    ef_placeholder: number;
    total_emission_ggco2e: number;
    categories?: number;
  }>(
    urlJoin(API_BASE, "/calc/inventory"),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope, province_id, population }),
    },
    timeoutMs
  );
}

export async function saveMitigationActions(
  actions: Array<{
    category: string;
    heads: number;
    ym_reduction_percent: number;
  }>,
  scope: "national" | "province" = "national",
  province_id?: string,
  timeoutMs?: number
) {
  return fetchJSON<{ ok: boolean; key?: string; count: number }>(
    urlJoin(API_BASE, "/mitigation/feed/actions"),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope, province_id, actions }),
    },
    timeoutMs
  );
}

export async function calcMitigation(
  scope: "national" | "province" = "national",
  province_id?: string,
  timeoutMs?: number
) {
  return fetchJSON<{
    ok: boolean;
    scope?: string;
    province_id?: string | null;
    total_emission_ggco2e: number;
    reduction_ggco2e: number;
  }>(
    urlJoin(API_BASE, "/calc/mitigation"),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope, province_id }),
    },
    timeoutMs
  );
}

export async function compareTotals(
  inventory_ggco2e?: number,
  mitigasi_ggco2e?: number,
  scope: "national" | "province" = "national",
  province_id?: string,
  timeoutMs?: number
) {
  return fetchJSON<{
    ok: boolean;
    scope?: string;
    province_id?: string | null;
    inventory: number;
    mitigasi: number;
    delta_ggco2e: number;
    delta_percent: number;
  }>(
    urlJoin(API_BASE, "/compare"),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scope,
        province_id,
        inventory_ggco2e,
        mitigasi_ggco2e,
      }),
    },
    timeoutMs
  );
}
