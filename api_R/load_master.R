# api_R/load_master.R
suppressPackageStartupMessages({
  library(dplyr)
  library(readxl)
  library(jsonlite)
  library(tidyr)
  library(stringr)
})

# ========== UTIL: sumber direktori data ==========
get_data_dirs <- function() {
  args <- commandArgs(trailingOnly = TRUE)
  arg_dir <- NULL
  if (length(args)) {
    for (i in seq_along(args)) {
      if (grepl("^--data-dir=", args[i])) arg_dir <- sub("^--data-dir=", "", args[i])
      if (args[i] == "--data-dir" && i < length(args)) arg_dir <- args[i + 1]
    }
  }
  dirs <- unique(na.omit(c(
    arg_dir,
    Sys.getenv("DATA_DIR", unset = ""),
    getOption("inverka.data_dir", default = ""),
    "../data", "./data", ".", "~/Downloads"
  )))
  path.expand(dirs[nchar(dirs) > 0])
}

# helper: aman ke numeric (mengatasi koma/desimal/Date)
to_num <- function(x) {
  if (is.numeric(x)) return(x)
  if (inherits(x, "Date")) return(as.numeric(x))
  if (inherits(x, "POSIXct") || inherits(x, "POSIXt")) return(as.numeric(x))
  x <- as.character(x)
  x <- trimws(x)
  x[x %in% c("", "NA", "N/A", "na", "n/a", "null", "NULL")] <- NA_character_
  x <- gsub("%", "", x)           # buang persen jika ada
  x <- gsub("\\s+", "", x)        # buang spasi antar digit
  x <- gsub("\\.", "", x)         # hapus thousand separator titik
  x <- gsub(",", ".", x)          # ganti koma ke titik desimal
  suppressWarnings(as.numeric(x))
}

coerce_numeric_cols <- function(df, cols) {
  for (c in intersect(cols, names(df))) df[[c]] <- to_num(df[[c]])
  df
}

trim_char_cols <- function(df){
  if (is.null(df)) return(NULL)
  for (nm in names(df)) {
    if (is.character(df[[nm]])) df[[nm]] <- trimws(df[[nm]])
  }
  df
}

# ========== FALLBACK JSON SEED ==========
# Cari file JSON bernama master_population.json, master_physio.json, master_mms.json
find_seed_json <- function(fname, dir_candidates = get_data_dirs()) {
  cands <- c(
    file.path(".", "data", fname),
    file.path(getwd(), "data", fname)
  )
  for (d in dir_candidates) {
    cands <- c(cands, file.path(d, fname))
  }
  cands <- unique(path.expand(cands))
  cands[file.exists(cands)][1]
}

read_json_seed <- function(fname, std_fun) {
  jp <- find_seed_json(fname)
  if (!is.null(jp) && file.exists(jp)) {
    message("Loading JSON seed: ", jp)
    df <- tryCatch(jsonlite::fromJSON(jp), error = function(e) NULL)
    if (is.data.frame(df)) {
      return(tryCatch(std_fun(df), error = function(e) NULL))
    }
  }
  NULL
}

# ========== PEMINDAI FILE/SHEET ==========
# Prioritaskan nama file yang kamu sebutkan, lalu file xlsx lain
prioritized_files <- function(dir_candidates = get_data_dirs()) {
  out <- character(0)
  for (p in dir_candidates) {
    if (!dir.exists(p)) next
    xs <- list.files(p, pattern="\\.xlsx?$", full.names = TRUE, ignore.case = TRUE)
    if (!length(xs)) next
    # urutkan: dua file prioritas di depan
    prio <- xs[grepl("komposisi\\s*ternak.*22\\s*may\\s*25", tolower(xs))]
    prio <- c(prio, xs[grepl("kalkulator\\s*produksi\\s*metan.*ctr", tolower(xs))])
    rest <- setdiff(xs, prio)
    out <- unique(c(out, prio, rest))
  }
  out
}

read_all_sheets <- function(files) {
  out <- list()
  for (xf in files) {
    if (grepl("^~\\$", basename(xf))) next
    shs <- tryCatch(readxl::excel_sheets(xf), error=function(e) character(0))
    for (sh in shs) {
      nm <- paste0(basename(xf), "::", sh)
      df <- tryCatch(as.data.frame(readxl::read_excel(xf, sheet = sh)), error=function(e) NULL)
      if (!is.null(df)) out[[nm]] <- df
    }
  }
  out
}

# ========== STANDARDIZER KOLOM ==========
std_population <- function(df){
  rename2 <- function(df, froms, to){
    for (f in froms) if (f %in% names(df)) return(dplyr::rename(df, !!to := .data[[f]]));
    df
  }
  df <- rename2(df, c("Production_System","production_system","System","system"), "Production_System")
  df <- rename2(df, c("Animal_Category","animal_category","Category","category","Kategori"), "Animal_Category")
  df <- rename2(df, c("Population_Head","population_head","Head","head","Population","Populasi"), "Population_Head")
  # province & year (optional)
  df <- rename2(df, c("Province","Provinsi","province","provinsi","Province_Name","Nama_Provinsi"), "Province")
  df <- rename2(df, c("Province_ID","Provinsi_ID","ID_Province","ID_Provinsi","Kode_Provinsi","ProvinceCode"), "Province_ID")
  df <- rename2(df, c("Year","Tahun","year","tahun","Period","Periode"), "Year")
  df <- dplyr::select(df, any_of(c("Province_ID","Province","Year","Production_System","Animal_Category","Population_Head")))
  df <- coerce_numeric_cols(df, c("Population_Head"))
  df <- trim_char_cols(df)
  # remove exact duplicates if any
  df <- dplyr::distinct(df)
  df
}

std_physio <- function(df){
  need <- c("Production_System","Animal_Category","LW","Mature_Weight_kg","ADG","Milk_kg_day",
            "DMD_percent","CP_percent_diet","Ash_percent_diet","Fat_Content_Milk_percent",
            "Work_Hours_day","Prop_Cows_Pregnant_percent","Ym_input")
  r <- function(df, alts, to){ for (a in alts) if (a %in% names(df)) return(dplyr::rename(df, !!to := .data[[a]])); df }
  df <- r(df, c("Production_System","production_system","System","system"), "Production_System")
  df <- r(df, c("Animal_Category","animal_category","Category","category","Kategori"), "Animal_Category")

  # variasi nama kolom angka yang sering berubah
  df <- r(df, c("LW_(kg)","LW_kg","LW_berat","LW"), "LW")
  df <- r(df, c("Mature_Weight_kg","MatureWeight_kg","Mature_Weight","MatureWeight"), "Mature_Weight_kg")
  df <- r(df, c("ADG_(kg/d)","ADG_kg_day","ADG_kg_d","ADG"), "ADG")
  df <- r(df, c("Milk_kg_day","Milk_kg_d","Milk"), "Milk_kg_day")
  df <- r(df, c("DMD_%","DMD_percent","DMD"), "DMD_percent")
  df <- r(df, c("CP_%_diet","CP_percent_diet","CP_diet","CP"), "CP_percent_diet")
  df <- r(df, c("Ash_%_diet","Ash_percent_diet","Ash_diet","Ash"), "Ash_percent_diet")
  df <- r(df, c("Fat_Content_Milk_%","Fat_Content_Milk_percent","Fat_Content_Milk","Fat_Milk_%"), "Fat_Content_Milk_percent")
  df <- r(df, c("Work_Hours_day","Work_hours_day","Work_Hours","Work"), "Work_Hours_day")
  df <- r(df, c("Prop_Cows_Pregnant_%","Prop_Cows_Pregnant_percent","Cows_Pregnant_%"), "Prop_Cows_Pregnant_percent")
  df <- r(df, c("Ym","Ym_input","Ym_%"), "Ym_input")

  df <- dplyr::select(df, any_of(need))
  df <- coerce_numeric_cols(df, setdiff(need, c("Production_System","Animal_Category")))
  df <- trim_char_cols(df)
  df <- dplyr::distinct(df)
  df
}

std_mms <- function(df){
  r <- function(df, alts, to){ for (a in alts) if (a %in% names(df)) return(dplyr::rename(df, !!to := .data[[a]])); df }
  df <- r(df, c("Production_System","System","production_system","system"), "Production_System")
  df <- r(df, c("Animal_Category","Category","animal_category","category","Kategori"), "Animal_Category")
  # normalisasi nama kolom (underscore ringan)
  names(df) <- gsub("\\s+","_", gsub("-", "_", names(df)))

  # map alias umum → standar
  alias <- list(
    "Lagoon"                  = c("Lagoon"),
    "Liquid/Slurry"          = c("Liquid_Slurry","Liquid.Slurry","LiquidSlurry","Liquid_or_Slurry"),
    "Solid_Storage"          = c("Solid_Storage","Solid.Storage","SolidStorage"),
    "Dry_Lot"                = c("Dry_Lot","Dry.Lot"),
    "Pasture/Range/Paddock"  = c("Pasture_Range_Paddock","Pasture.Range.Paddock","Pasture_Range","Pasture"),
    "Daily_Spread"           = c("Daily_Spread","Daily.Spread"),
    "Composting"             = c("Composting"),
    "Burned_for_fuel"        = c("Burned_for_fuel","Burned.for.fuel","Burned_fuel","Fuel"),
    "Biogas"                 = c("Biogas","Anaerobic_Digestion","Digester")
  )
  for (std in names(alias)) {
    for (cand in alias[[std]]) {
      if (cand %in% names(df) && !(std %in% names(df))) {
        df <- dplyr::rename(df, !!std := .data[[cand]])
      }
    }
  }
  keep <- c("Production_System","Animal_Category","Lagoon","Liquid/Slurry","Solid_Storage","Dry_Lot",
            "Pasture/Range/Paddock","Daily_Spread","Composting","Burned_for_fuel","Biogas")
  df <- dplyr::select(df, any_of(keep))
  df <- coerce_numeric_cols(df, setdiff(keep, c("Production_System","Animal_Category")))
  df <- trim_char_cols(df)
  df <- dplyr::distinct(df)
  df
}

# ========== PICKER UTAMA ==========
pick_by_sheet_and_cols <- function(xmap, sheet_regex, std_fun, min_cols = 3) {
  # Pilih sheet yang nama-nya match dulu
  cand_names <- names(xmap)[str_detect(tolower(names(xmap)), sheet_regex)]
  for (nm in c(cand_names, setdiff(names(xmap), cand_names))) {
    df <- xmap[[nm]]
    out <- tryCatch(std_fun(df), error = function(e) NULL)
    if (is.data.frame(out) && ncol(out) >= min_cols && nrow(out) > 0) return(out)
  }
  NULL
}

# ========== LOADER UTAMA ==========
load_master <- function(){
  # 1) coba source R acuan (jika ada)
  if (file.exists("Inventory_SW-5.R")) {
    message("Sourcing Inventory_SW-5.R ...")
    source("Inventory_SW-5.R")
  }
  get_if_df <- function(nm) if (exists(nm) && is.data.frame(get(nm))) get(nm) else NULL

  # 2) baca Excel (prioritas file tertentu)
  files <- prioritized_files()
  xmap  <- read_all_sheets(files)

  # 3) kandidat dari environment
  env_population <- get_if_df("Population")
  env_physio     <- get_if_df("Physio")
  env_mms        <- get_if_df("MMS")

  population <- if (!is.null(env_population)) {
    tryCatch(std_population(env_population), error=function(e) NULL)
  } else {
    pick_by_sheet_and_cols(xmap, "(population|populasi|population_input)", std_population, 3)
  }

  physio <- if (!is.null(env_physio)) {
    tryCatch(std_physio(env_physio), error=function(e) NULL)
  } else {
    pick_by_sheet_and_cols(xmap, "(physio|parameter|feed|physiological)", std_physio, 6)
  }

  mms <- if (!is.null(env_mms)) {
    tryCatch(std_mms(env_mms), error=function(e) NULL)
  } else {
    pick_by_sheet_and_cols(xmap, "(mms|manure|management)", std_mms, 5)
  }

  message(sprintf("[load_master] candidates: population=%s, physio=%s, mms=%s",
                  ifelse(is.null(population), "NULL", paste0("n=", nrow(population))),
                  ifelse(is.null(physio), "NULL", paste0("n=", nrow(physio))),
                  ifelse(is.null(mms), "NULL", paste0("n=", nrow(mms)))))

  # 3b) Fallback ke JSON seed jika Excel/env belum tersedia
  if (is.null(population)) {
    population <- read_json_seed("master_population.json", std_population)
  }
  if (is.null(physio)) {
    physio <- read_json_seed("master_physio.json", std_physio)
  }
  if (is.null(mms)) {
    mms <- read_json_seed("master_mms.json", std_mms)
  }

  # buang baris kosong total
  drop_empty <- function(df){
    if (is.null(df)) return(NULL)
    df[rowSums(is.na(df) | df == "" | df == "NA") < ncol(df), , drop = FALSE]
  }

  list(
    population = drop_empty(population),
    physio     = drop_empty(physio),
    mms        = drop_empty(mms)
  )
}

# ========== META (untuk debug endpoint) ==========
master_meta <- function(m) {
  dd <- get_data_dirs()
  list(
    has_population = !is.null(m$population),
    has_physio     = !is.null(m$physio),
    has_mms        = !is.null(m$mms),
    n_population   = if (!is.null(m$population)) nrow(m$population) else 0,
    n_physio       = if (!is.null(m$physio)) nrow(m$physio) else 0,
    n_mms          = if (!is.null(m$mms)) nrow(m$mms) else 0,
    sample_population_head = if (!is.null(m$population)) utils::head(m$population, 3) else NULL,
    sample_physio          = if (!is.null(m$physio)) utils::head(m$physio, 3) else NULL,
    data_dirs      = dd,
    priority_files = prioritized_files(dd)
  )
}