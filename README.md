# INVERKA — Inventory & MRV Peternakan (Local Dev)

Monorepo sederhana untuk pengembangan lokal:
- **api_R/**: Sumber data master di R + skrip ekspor ke JSON/CSV
- **backend_inverka/**: API NestJS + Prisma + PostgreSQL
- **frontend_inverka/**: Dashboard Next.js

## Quick Start
1) Ekspor data master dari R ⇒ JSON/CSV ke `api_R/out/`
2) Seed DB via Prisma dari berkas `api_R/out/`
3) Jalankan backend (NestJS), lalu frontend (Next.js)

Lihat `backend_inverka/README.md` dan `frontend_inverka/README.md` untuk detail.
