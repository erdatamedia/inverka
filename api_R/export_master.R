# export_master.R
# Jalankan dengan: Rscript export_master.R
# Pastikan paket terpasang: install.packages(c('jsonlite','readr','dplyr','readxl'))

suppressPackageStartupMessages({
  library(jsonlite)
  library(readr)
  library(dplyr)
  library(readxl)
})

# ---------------------------
# Helpers
# ---------------------------
dir.create("out", showWarnings = FALSE)
message("WD: ", getwd())

.export_flag <- FALSE
export_json <- function(df, name){
  write_json(df, file.path("out", paste0(name, ".json")), pretty = TRUE, na = "null", auto_unbox = TRUE)
  .export_flag <<- TRUE
}
export_csv <- function(df, name){
  write_csv(df, file.path("out", paste0(name, ".csv")))
  .export_flag <<- TRUE
}

# cek & ambil objek jika ada, lalu transformasi kolom standar
export_if_exists <- function(candidates, std_fn, out_name){
  for (nm in candidates) {
    if (exists(nm, inherits = TRUE)) {
      obj <- get(nm, inherits = TRUE)
      if (is.data.frame(obj)) {
        msg <- paste0("✔ Menemukan data frame '", nm, "' untuk '", out_name, "'")
        message(msg)
        df <- std_fn(obj)
        export_json(df, out_name)
        export_csv(df, out_name)
        return(invisible(TRUE))
      } else {
        message(paste0("⚠ Objek '", nm, "' ada tapi bukan data.frame"))
      }
    }
  }
  message(paste0("✖ Tidak menemukan objek untuk '", out_name, "' (cari: ", paste(candidates, collapse = ", "), ")"))
  invisible(FALSE)
}

# Standarisasi kolom untuk tiap tabel master
std_fe_enteric <- function(df){
  # target: subkategori_kode, nilai_ch4, satuan
  nm <- names(df)
  # map kemungkinan nama kolom
  if (!"subkategori_kode" %in% nm) {
    if ("subcat" %in% nm) df <- dplyr::rename(df, subkategori_kode = subcat)
    else if ("kode" %in% nm) df <- dplyr::rename(df, subkategori_kode = kode)
    else if ("sub_kode" %in% nm) df <- dplyr::rename(df, subkategori_kode = sub_kode)
  }
  if (!"nilai_ch4" %in% nm) {
    if ("ch4" %in% nm) df <- dplyr::rename(df, nilai_ch4 = ch4)
    else if ("nilai" %in% nm) df <- dplyr::rename(df, nilai_ch4 = nilai)
    else if ("value" %in% nm) df <- dplyr::rename(df, nilai_ch4 = value)
  }
  if (!"satuan" %in% names(df)) df <- dplyr::mutate(df, satuan = "kg CH4/ekor/tahun")
  dplyr::select(df, any_of(c("subkategori_kode","nilai_ch4","satuan")))
}

std_fe_manure <- function(df){
  # target: subkategori_kode, ch4, n2o, satuan
  nm <- names(df)
  if (!"subkategori_kode" %in% nm) {
    if ("subcat" %in% nm) df <- dplyr::rename(df, subkategori_kode = subcat)
    else if ("kode" %in% nm) df <- dplyr::rename(df, subkategori_kode = kode)
  }
  if (!"ch4" %in% nm && "nilai_ch4" %in% nm) df <- dplyr::rename(df, ch4 = nilai_ch4)
  if (!"n2o" %in% nm && "nilai_n2o" %in% nm) df <- dplyr::rename(df, n2o = nilai_n2o)
  if (!"n2o" %in% names(df)) { if ("N2O" %in% nm) df <- dplyr::rename(df, n2o = N2O) }
  if (!"satuan" %in% names(df)) df <- dplyr::mutate(df, satuan = "kg/ekor/tahun")
  # pastikan kolom tersedia, isi default 0 bila tidak ada
  if (!"ch4" %in% names(df)) df <- dplyr::mutate(df, ch4 = 0)
  if (!"n2o" %in% names(df)) df <- dplyr::mutate(df, n2o = 0)
  dplyr::select(df, any_of(c("subkategori_kode","ch4","n2o","satuan")))
}

std_kategori <- function(df){
  # target: kode, nama
  nm <- names(df)
  if (!"kode" %in% nm) {
    if ("id" %in% nm) df <- dplyr::rename(df, kode = id)
    else if ("kode_kat" %in% nm) df <- dplyr::rename(df, kode = kode_kat)
  }
  if (!"nama" %in% nm) {
    if ("name" %in% nm) df <- dplyr::rename(df, nama = name)
    else if ("Nama" %in% nm) df <- dplyr::rename(df, nama = Nama)
    else if ("label" %in% nm) df <- dplyr::rename(df, nama = label)
  }
  dplyr::select(df, any_of(c("kode","nama")))
}

std_faktor <- function(df){
  # target: nama, nilai, satuan
  nm <- names(df)
  if (!"nama" %in% nm) {
    if ("name" %in% nm) df <- dplyr::rename(df, nama = name)
    else if ("parameter" %in% nm) df <- dplyr::rename(df, nama = parameter)
  }
  if (!"nilai" %in% nm) {
    if ("value" %in% nm) df <- dplyr::rename(df, nilai = value)
    else if ("val" %in% nm) df <- dplyr::rename(df, nilai = val)
  }
  if (!"satuan" %in% names(df)) df <- dplyr::mutate(df, satuan = NA_character_)
  dplyr::select(df, any_of(c("nama","nilai","satuan")))
}

# ---------------------------
# Auto-detect helpers (fallback jika nama objek tidak diketahui)
# ---------------------------
list_dfs <- function() {
  objs <- ls(envir = .GlobalEnv)
  Filter(function(nm) {
    obj <- get(nm, envir = .GlobalEnv)
    is.data.frame(obj)
  }, objs)
}

find_df_by_cols <- function(any_patterns = NULL, must_patterns = NULL) {
  dfs <- list_dfs()
  for (nm in dfs) {
    cn <- tolower(names(get(nm, envir = .GlobalEnv)))
    any_ok <- TRUE
    must_ok <- TRUE
    if (!is.null(any_patterns)) {
      any_ok <- any(sapply(any_patterns, function(p) any(grepl(p, cn)) ))
    }
    if (!is.null(must_patterns)) {
      must_ok <- all(sapply(must_patterns, function(p) any(grepl(p, cn)) ))
    }
    if (isTRUE(any_ok) && isTRUE(must_ok)) return(nm)
  }
  return(NA_character_)
}

# Fallback export dengan deteksi kolom
export_detect_fe_enteric <- function(){
  # cari df yang punya indikasi 'subkategori|subcat|kode' dan 'ch4|enteric|enterik'
  nm <- find_df_by_cols(
    any_patterns = c("ch4","enteric","enterik"),
    must_patterns = c("sub|subcat|kategori|kode")
  )
  if (!is.na(nm)) {
    message("✔ (deteksi) kandidat FE Enteric: ", nm)
    df <- get(nm, envir = .GlobalEnv)
    df <- std_fe_enteric(df)
    export_json(df, "fe_enteric"); export_csv(df, "fe_enteric")
    return(TRUE)
  }
  message("✖ (deteksi) tidak menemukan kandidat FE Enteric")
  FALSE
}

export_detect_fe_manure <- function(){
  # cari df yang punya indikasi 'subkategori|subcat|kode' dan salah satu 'ch4' atau 'n2o'
  nm <- find_df_by_cols(
    any_patterns = c("ch4","n2o","manure","kotoran"),
    must_patterns = c("sub|subcat|kategori|kode")
  )
  if (!is.na(nm)) {
    message("✔ (deteksi) kandidat FE Manure: ", nm)
    df <- get(nm, envir = .GlobalEnv)
    df <- std_fe_manure(df)
    export_json(df, "fe_manure"); export_csv(df, "fe_manure")
    return(TRUE)
  }
  message("✖ (deteksi) tidak menemukan kandidat FE Manure")
  FALSE
}

export_detect_kategori <- function(){
  # cari df yang kemungkinan berisi master kategori (punya kolom 'kode' dan 'nama' atau variannya)
  nm <- find_df_by_cols(
    any_patterns = c("kategori","class","kelompok","kode","nama","name"),
    must_patterns = c("kode|id")
  )
  if (!is.na(nm)) {
    message("✔ (deteksi) kandidat Kategori Ternak: ", nm)
    df <- get(nm, envir = .GlobalEnv)
    df <- std_kategori(df)
    export_json(df, "kategori_ternak"); export_csv(df, "kategori_ternak")
    return(TRUE)
  }
  message("✖ (deteksi) tidak menemukan kandidat Kategori Ternak")
  FALSE
}

export_detect_faktor <- function(){
  # cari df yang memiliki kolom yang tampak seperti parameter numerik (value/nilai) + nama
  nm <- find_df_by_cols(
    any_patterns = c("nilai","value","gwp","konversi","factor","faktor","parameter"),
    must_patterns = c("nama|name|parameter")
  )
  if (!is.na(nm)) {
    message("✔ (deteksi) kandidat Faktor Konversi: ", nm)
    df <- get(nm, envir = .GlobalEnv)
    df <- std_faktor(df)
    export_json(df, "faktor_konversi"); export_csv(df, "faktor_konversi")
    return(TRUE)
  }
  message("✖ (deteksi) tidak menemukan kandidat Faktor Konversi")
  FALSE
}

 # ---------------------------
# Sumber direktori data dari ENV/ARG
# ---------------------------
get_data_dirs <- function() {
  # Prioritas: ARG --data-dir, ENV DATA_DIR, default list
  args <- commandArgs(trailingOnly = TRUE)
  arg_dir <- NULL
  if (length(args)) {
    for (i in seq_along(args)) {
      if (grepl("^--data-dir=", args[i])) {
        arg_dir <- sub("^--data-dir=", "", args[i])
      }
      if (args[i] == "--data-dir" && i < length(args)) {
        arg_dir <- args[i + 1]
      }
    }
  }
  env_dir <- Sys.getenv("DATA_DIR", unset = "")
  dirs <- c(arg_dir, env_dir, "../data", "./data", ".", "~/Downloads")
  # bersihkan NA/kosong & expand path ~
  dirs <- unique(na.omit(dirs))
  dirs <- dirs[nchar(dirs) > 0]
  dirs <- path.expand(dirs)
  message("DATA_DIR candidates: ", paste(dirs, collapse = " | "))
  return(dirs)
}

# ---------------------------
# Loader dari Excel (fallback)
# ---------------------------
load_master_from_excel <- function(paths = get_data_dirs()) {
  loaded <- character(0)
  for (p in paths) {
    if (!dir.exists(p)) next
    xfiles <- list.files(p, pattern = "\\.xlsx?$", full.names = TRUE)
    if (!length(xfiles)) next
    for (xf in xfiles) {
      sh <- tryCatch(readxl::excel_sheets(xf), error = function(e) character(0))
      if (!length(sh)) next
      for (s in sh) {
        nm <- paste0(basename(xf), "__", s)
        nm <- gsub("[^A-Za-z0-9_\\-]+", "_", nm)
        message("ℹ Memuat sheet: ", s, " dari file: ", basename(xf), " sebagai objek: ", nm)
        df <- tryCatch(as.data.frame(readxl::read_excel(xf, sheet = s)), error = function(e) NULL)
        if (is.null(df)) next
        assign(nm, df, envir = .GlobalEnv)
        loaded <- c(loaded, nm)
      }
    }
  }
  if (!length(loaded)) message("✖ Tidak ada Excel yang dimuat dari: ", paste(paths, collapse = ", "))
  invisible(loaded)
}

# Jalankan semua ekspor dalam satu fungsi
run_all_exports <- function() {
  .export_flag <<- FALSE
  (found <- export_if_exists(
    candidates = c("FE_enteric","FEEnteric","fe_enteric","feEnteric"),
    std_fn = std_fe_enteric,
    out_name = "fe_enteric"
  )) || export_detect_fe_enteric()

  (found <- export_if_exists(
    candidates = c("FE_manure","FEManure","fe_manure","feManure"),
    std_fn = std_fe_manure,
    out_name = "fe_manure"
  )) || export_detect_fe_manure()

  (found <- export_if_exists(
    candidates = c("kategori_ternak","KategoriTernak","kategori","kategoriMaster"),
    std_fn = std_kategori,
    out_name = "kategori_ternak"
  )) || export_detect_kategori()

  (found <- export_if_exists(
    candidates = c("faktor_konversi","FaktorKonversi","faktor","konversi"),
    std_fn = std_faktor,
    out_name = "faktor_konversi"
  )) || export_detect_faktor()
  invisible(.export_flag)
}

# ---------------------------
# Muat file R utama
# ---------------------------
source("Inventory_SW-5.R")

# ---------------------------
# Ekspor otomatis (akan mencari beberapa nama kandidat)
# ---------------------------
# Tahap 1: coba dari objek R yang ada
ok <- run_all_exports()

# Tahap 2 (fallback): jika belum ada yang terekspor, coba muat dari Excel di ../data atau ./data
if (!isTRUE(ok)) {
  cand <- get_data_dirs()
  message("… tidak ada yang terekspor dari environment R. Mencoba memuat dari Excel …")
  loaded <- load_master_from_excel(cand)
  if (length(loaded)) {
    ok <- run_all_exports()
    if (!isTRUE(ok)) {
      message("✖ Setelah memuat Excel, masih belum menemukan kandidat yang cocok.")
    }
  }
}

# ---------------------------
# DEBUG: Dump semua data.frame agar mudah identifikasi
# ---------------------------
dump_all_dfs <- function() {
  manifest_path <- file.path("out", "_manifest.txt")
  all_dir <- file.path("out", "_all")
  dir.create(all_dir, showWarnings = FALSE, recursive = TRUE)
  con <- file(manifest_path, open = "wt")
  on.exit(close(con), add = TRUE)
  writeLines("=== MANIFEST DATA.FRAME DI GLOBAL ENV ===", con)
  dfs <- list_dfs()
  if (length(dfs) == 0) {
    writeLines("Tidak ada data.frame terdeteksi.", con)
    return(invisible())
  }
  for (nm in dfs) {
    df <- get(nm, envir = .GlobalEnv)
    cols <- paste(names(df), collapse = ", ")
    info <- paste0("* ", nm, " [nrow=", nrow(df), ", ncol=", ncol(df), "] -> {", cols, "}")
    writeLines(info, con)
    # export CSV untuk inspeksi cepat
    safe_name <- gsub("[^A-Za-z0-9_\\-]+", "_", nm)
    tryCatch({
      readr::write_csv(df, file.path(all_dir, paste0(safe_name, ".csv")))
    }, error = function(e) {
      writeLines(paste0("  (gagal tulis CSV: ", e$message, ")"), con)
    })
  }
}

# ---------------------------
# DEBUG: Cari kandidat berbasis pola kolom & sample isi
# ---------------------------
report_candidates <- function() {
  report_path <- file.path("out", "_candidates.txt")
  con <- file(report_path, open = "wt")
  on.exit(close(con), add = TRUE)
  dfs <- list_dfs()
  patt_sets <- list(
    FE_ENTERIC = list(any=c("ch4","enteric","enterik"), must=c("sub|subcat|kategori|kode")),
    FE_MANURE  = list(any=c("ch4","n2o","manure","kotoran"), must=c("sub|subcat|kategori|kode")),
    KATEGORI   = list(any=c("kategori","class","kelompok","kode","nama","name"), must=c("kode|id")),
    FAKTOR     = list(any=c("nilai","value","gwp","konversi","factor","faktor","parameter"), must=c("nama|name|parameter"))
  )
  writeLines("=== REPORT KANDIDAT ===", con)
  for (key in names(patt_sets)) {
    ps <- patt_sets[[key]]
    writeLines(paste0("\n[", key, "]"), con)
    for (nm in dfs) {
      cn <- tolower(names(get(nm, envir = .GlobalEnv)))
      any_ok <- if (length(ps$any)) any(sapply(ps$any, function(p) any(grepl(p, cn)))) else TRUE
      must_ok <- if (length(ps$must)) all(sapply(ps$must, function(p) any(grepl(p, cn)))) else TRUE
      if (any_ok && must_ok) {
        writeLines(paste0("- ", nm, " (kolom: ", paste(cn, collapse = ", "), ")"), con)
      }
    }
  }
}

# Debug dump & report agar kamu bisa melihat isi yang ada
try(dump_all_dfs(), silent = TRUE)
try(report_candidates(), silent = TRUE)

# ---------------------------
# DEBUG: Ekspor semua data.frame ke JSON (preview 50 baris)
# ---------------------------
dump_all_dfs_json <- function(limit = 50) {
  outj <- file.path("out", "_all_json")
  dir.create(outj, showWarnings = FALSE, recursive = TRUE)
  dfs <- list_dfs()
  for (nm in dfs) {
    df <- get(nm, envir = .GlobalEnv)
    if (is.data.frame(df)) {
      safe_name <- gsub("[^A-Za-z0-9_\\-]+", "_", nm)
      # ambil hanya limit baris pertama agar ringan
      preview <- head(df, limit)
      try({
        jsonlite::write_json(preview, file.path(outj, paste0(safe_name, ".json")), pretty = TRUE, auto_unbox = TRUE, na = "null")
      }, silent = TRUE)
    }
  }
}

# tulis preview JSON untuk inspeksi cepat
try(dump_all_dfs_json(50), silent = TRUE)

message("Export selesai. File berada di folder: api_R/out/")
try({
  files <- list.files("out", full.names = FALSE)
  message("Berkas di out/: ", paste(files, collapse = ", "))
}, silent = TRUE)
