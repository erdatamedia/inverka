// prisma/seed.ts
import { PrismaClient } from '@prisma/client'
import * as fs from 'fs'
import * as path from 'path'

const prisma = new PrismaClient()

function readJSON<T = any>(p: string): T {
  return JSON.parse(fs.readFileSync(p, 'utf8'))
}

async function main() {
  // Path relatif dari backend ke api_R/out
  const OUT = path.resolve(__dirname, '..', '..', 'api_R', 'out')

  const tryRead = (name: string) => {
    const p = path.join(OUT, `${name}.json`)
    return fs.existsSync(p) ? readJSON(p) : null
  }

  const kategori = tryRead('kategori_ternak') || []
  const feEnteric = tryRead('fe_enteric') || []
  const feManure = tryRead('fe_manure') || []
  const faktor = tryRead('faktor_konversi') || []

  for (const k of kategori) {
    await prisma.kategoriTernak.upsert({
      where: { kode: String(k.kode) },
      update: { nama: String(k.nama ?? k.name ?? k.Nama ?? '') },
      create: { kode: String(k.kode), nama: String(k.nama ?? k.name ?? k.Nama ?? '') }
    })
  }

  for (const fe of feEnteric) {
    await prisma.fEEnteric.create({
      data: {
        subKategoriKode: String(fe.subkategori_kode ?? fe.subcat ?? fe.kode ?? ''),
        nilaiCH4: Number(fe.nilai_ch4 ?? fe.ch4 ?? fe.value ?? 0),
        satuan: fe.satuan ? String(fe.satuan) : null
      }
    })
  }

  for (const fm of feManure) {
    await prisma.fEManure.create({
      data: {
        subKategoriKode: String(fm.subkategori_kode ?? fm.subcat ?? fm.kode ?? ''),
        ch4: Number(fm.ch4 ?? 0),
        n2o: Number(fm.n2o ?? 0),
        satuan: fm.satuan ? String(fm.satuan) : null
      }
    })
  }

  for (const f of faktor) {
    await prisma.faktorKonversi.create({
      data: {
        nama: String(f.nama ?? f.name ?? ''),
        nilai: Number(f.nilai ?? f.value ?? 0),
        satuan: f.satuan ? String(f.satuan) : null
      }
    })
  }
}

main()
  .then(async () => { await prisma.$disconnect() })
  .catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1) })
