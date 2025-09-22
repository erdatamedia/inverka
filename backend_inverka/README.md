# Backend INVERKA (NestJS + Prisma)

## Prasyarat
- Node.js 20+, pnpm
- PostgreSQL 16+ (atau Docker)
- Prisma CLI

## Setup
1. Instal deps & Prisma
```bash
pnpm i
pnpm dlx prisma generate
```
2. Salin `.env.example` menjadi `.env` dan sesuaikan
3. Migrasi DB
```bash
pnpm dlx prisma migrate dev --name init
```
4. Seed dari `api_R/out/`
```bash
pnpm -s ts-node prisma/seed.ts
```
5. Jalankan dev
```bash
pnpm start:dev
```

## Struktur
- `src/master` — endpoint data master (kategori, faktor emisi, dll)
- `src/calc` — service perhitungan (enteric, manure) — **(nanti)**

