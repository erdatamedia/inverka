# api_R/plumber.R
suppressPackageStartupMessages({
  library(plumber)
  library(jsonlite)
  library(dplyr)
})

#* @apiTitle INVERKA R API
#* @apiDescription Minimal endpoints for master data (Population, Physio/Feed, MMS) and health check.

source("load_master.R")
.master <- load_master()

#* CORS
#* @filter cors
function(req, res){
  res$setHeader("Access-Control-Allow-Origin","*")
  res$setHeader("Access-Control-Allow-Methods","GET, POST, OPTIONS")
  res$setHeader("Access-Control-Allow-Headers","Content-Type, Authorization")
  if (req$REQUEST_METHOD == "OPTIONS") return(res)
  plumber::forward()
}

#* Healthcheck
#* @serializer json list(auto_unbox = TRUE)
#* @get /health
function(){
  list(
    ok = TRUE,
    service = "inverka-r",
    ts = format(Sys.time(), "%Y-%m-%d %H:%M:%OS")
  )
}

#* Population
#* @serializer json list(auto_unbox = TRUE)
#* @get /master/population
function(){
  if (!is.null(.master$population)) return(.master$population)
  # dummy minimal bila sumber belum ada
  data.frame(
    Production_System=c("Extensive","Intensive"),
    Animal_Category=c("Beef Cattle_Weaning","Imported Cattle"),
    Population_Head=c(773082,318606),
    check.names = FALSE
  )
}

#* Physio / Feed
#* @serializer json list(auto_unbox = TRUE)
#* @get /master/physio
function(){
  if (!is.null(.master$physio)) return(.master$physio)
  data.frame(
    Production_System="Intensive", Animal_Category="Beef Cattle_Adult Male",
    LW=248.41, Mature_Weight_kg=372.15, ADG=0.34, Milk_kg_day=0,
    DMD_percent=57.25, CP_percent_diet=7.30, Ash_percent_diet=13.00,
    Fat_Content_Milk_percent=0, Work_Hours_day=0, Prop_Cows_Pregnant_percent=0, Ym_input=6.50,
    check.names = FALSE
  )
}

#* MMS Distribution
#* @serializer json list(auto_unbox = TRUE)
#* @get /master/mms
function(){
  if (!is.null(.master$mms)) return(.master$mms)
  data.frame(
    Production_System="Intensive", Animal_Category="Beef Cattle_Adult Male",
    Lagoon=30, `Liquid/Slurry`=0, Solid_Storage=55, Dry_Lot=0, `Pasture/Range/Paddock`=0,
    Daily_Spread=10, Composting=5, Burned_for_fuel=0, Biogas=0, check.names = FALSE
  )
}

#* Gabungan semua master (untuk frontend fetch sekali jalan)
#* @serializer json list(auto_unbox = TRUE)
#* @get /master
function(){
  list(
    population = if (!is.null(.master$population)) .master$population else data.frame(
      Production_System=c("Extensive","Intensive"),
      Animal_Category=c("Beef Cattle_Weaning","Imported Cattle"),
      Population_Head=c(773082,318606),
      check.names = FALSE
    ),
    physio = if (!is.null(.master$physio)) .master$physio else data.frame(
      Production_System="Intensive", Animal_Category="Beef Cattle_Adult Male",
      LW=248.41, Mature_Weight_kg=372.15, ADG=0.34, Milk_kg_day=0,
      DMD_percent=57.25, CP_percent_diet=7.30, Ash_percent_diet=13.00,
      Fat_Content_Milk_percent=0, Work_Hours_day=0, Prop_Cows_Pregnant_percent=0, Ym_input=6.50,
      check.names = FALSE
    ),
    mms = if (!is.null(.master$mms)) .master$mms else data.frame(
      Production_System="Intensive", Animal_Category="Beef Cattle_Adult Male",
      Lagoon=30, `Liquid/Slurry`=0, Solid_Storage=55, Dry_Lot=0, `Pasture/Range/Paddock`=0,
      Daily_Spread=10, Composting=5, Burned_for_fuel=0, Biogas=0, check.names = FALSE
    )
  )
}

# ====== INVENTORY → MITIGASI → PERBANDINGAN (STUB DEMO) ======
# Catatan: ini untuk demo alur; ganti rumus/EF sesuai proposal saat data final tersedia.

# helper null-coalescing
`%||%` <- function(a, b) if (is.null(a)) b else a

# state sederhana (non-persisten)
.state <- if (exists(".state", inherits = FALSE)) .state else new.env(parent = emptyenv())

# placeholder faktor emisi per ekor (Gg CO2e / head)
ef_placeholder <- 10e-5

# ---- Scoped key per flow (national/province) ----
make_key <- function(scope, province_id) {
  paste0(scope %||% "national", ":", as.character(province_id %||% ""))
}

# ---- State maps by key ----
.state$inv_by_key <- if (!is.null(.state$inv_by_key)) .state$inv_by_key else new.env(parent = emptyenv())
.state$pop_by_key <- if (!is.null(.state$pop_by_key)) .state$pop_by_key else new.env(parent = emptyenv())
.state$acts_by_key <- if (!is.null(.state$acts_by_key)) .state$acts_by_key else new.env(parent = emptyenv())
.state$mit_by_key <- if (!is.null(.state$mit_by_key)) .state$mit_by_key else new.env(parent = emptyenv())

# ---- Build population vector from overrides or master ----
build_population_named <- function(override_df = NULL){
  # returns named numeric vector: names = Animal_Category, values = Population_Head
  src <- NULL
  if (is.null(override_df)) {
    src <- .master$population
  } else {
    # coerce list -> data.frame if needed
    if (is.list(override_df) && !is.data.frame(override_df)) {
      src <- tryCatch(as.data.frame(override_df, stringsAsFactors = FALSE), error = function(e) NULL)
    } else {
      src <- override_df
    }
  }
  if (is.null(src) || nrow(src) == 0) return(setNames(numeric(0), character(0)))
  # expected columns
  ac <- if ("Animal_Category" %in% names(src)) src$Animal_Category else src[[1]]
  ph <- if ("Population_Head" %in% names(src)) src$Population_Head else src[[ncol(src)]]
  vals <- suppressWarnings(as.numeric(ph))
  names(vals) <- as.character(ac)
  # aggregate by category
  tapply(vals, names(vals), sum, na.rm = TRUE)
}

total_population <- function(){
  if (!is.null(.master$population) && nrow(.master$population) > 0) {
    sum(suppressWarnings(as.numeric(.master$population$Population_Head)), na.rm = TRUE)
  } else 0
}

pop_by_category <- function(){
  if (is.null(.master$population)) return(setNames(numeric(0), character(0)))
  tapply(as.numeric(.master$population$Population_Head),
         .master$population$Animal_Category, sum, na.rm = TRUE)
}

#* Hitung total emisi INVENTORY (Data Aktivitas × Faktor Emisi) — STUB
#* @parser json
#* @serializer json list(auto_unbox = TRUE)
#* @post /calc/inventory
function(body = list()){
  # scope & province
  scope <- if (!is.null(body$scope)) as.character(body$scope) else "national"
  province_id <- if (!is.null(body$province_id)) as.character(body$province_id) else NULL
  key <- make_key(scope, province_id)

  # population overrides (array of rows) optional
  # each row: { Production_System?, Animal_Category, Population_Head }
  pop_named <- build_population_named(body$population %||% NULL)
  if (length(pop_named) == 0) {
    # fallback ke master
    pop_named <- pop_by_category()
  }

  tp <- sum(pop_named, na.rm = TRUE)
  inv <- tp * ef_placeholder

  # simpan state per key
  assign(key, inv, envir = .state$inv_by_key)
  assign(key, pop_named, envir = .state$pop_by_key)
  .state$last_key <- key

  list(
    ok = TRUE,
    scope = scope,
    province_id = province_id,
    total_population = tp,
    ef_placeholder = ef_placeholder,
    total_emission_ggco2e = inv,
    categories = length(pop_named)
  )
}

#* Simpan AKSI MITIGASI pakan (oleh super admin)
#* @parser json
#* @serializer json list(auto_unbox = TRUE)
#* @post /mitigation/feed/actions
function(body = list(), res){
  # scope/province untuk pengikatan aksi
  scope <- if (!is.null(body$scope)) as.character(body$scope) else "national"
  province_id <- if (!is.null(body$province_id)) as.character(body$province_id) else NULL
  key <- make_key(scope, province_id)
  acts <- body$actions %||% list()
  if (!is.list(acts)) return(list(ok = FALSE, error = "actions must be an array"))

  # gunakan populasi dari inventory terakhir di key tsb; jika tidak ada, pakai master
  pop_named <- tryCatch(get(key, envir = .state$pop_by_key), error = function(e) NULL)
  if (is.null(pop_named)) pop_named <- pop_by_category()

  errs <- c()
  sanitized <- lapply(acts, function(a){
    catg  <- as.character(a$category %||% "")
    heads <- as.numeric(a$heads %||% 0)
    ymred <- as.numeric(a$ym_reduction_percent %||% 0)
    if (!nzchar(catg)) errs <<- c(errs, "category wajib diisi")
    if (!is.finite(heads) || heads < 0) errs <<- c(errs, paste0(catg, ": heads invalid/negative"))
    if (!is.finite(ymred) || ymred < 0 || ymred > 100) errs <<- c(errs, paste0(catg, ": ym_reduction_percent harus 0..100"))
    max_allowed <- if (!is.null(pop_named[catg])) pop_named[catg] else Inf
    if (!is.infinite(max_allowed) && heads > max_allowed)
      errs <<- c(errs, paste0(catg, ": heads(", heads, ") > population(", max_allowed, ")"))
    list(category = catg, heads = heads, ym_reduction_percent = ymred)
  })
  if (length(errs)) {
    res$status <- 400
    return(list(ok = FALSE, errors = errs))
  }

  # simpan per key
  assign(key, sanitized, envir = .state$acts_by_key)
  .state$last_key <- key
  list(ok = TRUE, key = key, count = length(sanitized))
}

#* Hitung total emisi SETELAH MITIGASI — STUB
#* @parser json
#* @serializer json list(auto_unbox = TRUE)
#* @post /calc/mitigation
function(body = list()){
  scope <- if (!is.null(body$scope)) as.character(body$scope) else "national"
  province_id <- if (!is.null(body$province_id)) as.character(body$province_id) else NULL
  key <- make_key(scope, province_id)
  # ambil inventory & populasi untuk key (atau fallback)
  inv  <- tryCatch(get(key, envir = .state$inv_by_key), error = function(e) NULL)
  if (is.null(inv)) inv <- total_population() * ef_placeholder

  pop_named <- tryCatch(get(key, envir = .state$pop_by_key), error = function(e) NULL)
  if (is.null(pop_named)) pop_named <- pop_by_category()

  acts <- tryCatch(get(key, envir = .state$acts_by_key), error = function(e) list())
  if (is.null(acts)) acts <- list()

  # reduksi berdasarkan heads tiap aksi dan ym%
  red_total <- 0
  for (a in acts) {
    catg  <- as.character(a$category %||% "")
    heads <- as.numeric(a$heads %||% 0)
    ymred <- as.numeric(a$ym_reduction_percent %||% 0)
    # clamp heads ke populasi kategori
    max_allowed <- if (!is.null(pop_named[catg])) pop_named[catg] else Inf
    if (!is.infinite(max_allowed)) heads <- min(heads, as.numeric(max_allowed))
    red_total <- red_total + heads * ef_placeholder * (ymred/100)
  }

  mit <- max(inv - red_total, 0)
  assign(key, mit, envir = .state$mit_by_key)
  .state$last_key <- key

  list(ok = TRUE, scope = scope, province_id = province_id,
       total_emission_ggco2e = mit, reduction_ggco2e = red_total)
}

#* Bandingkan INVENTORY vs MITIGASI
#* @parser json
#* @serializer json list(auto_unbox = TRUE)
#* @post /compare
function(body = list()){
  scope <- if (!is.null(body$scope)) as.character(body$scope) else "national"
  province_id <- if (!is.null(body$province_id)) as.character(body$province_id) else NULL
  key <- make_key(scope, province_id)

  inv <- if (!is.null(body$inventory_ggco2e)) as.numeric(body$inventory_ggco2e) else {
    v <- tryCatch(get(key, envir = .state$inv_by_key), error = function(e) NULL)
    if (is.null(v)) total_population() * ef_placeholder else v
  }
  mit <- if (!is.null(body$mitigasi_ggco2e)) as.numeric(body$mitigasi_ggco2e) else {
    v <- tryCatch(get(key, envir = .state$mit_by_key), error = function(e) NULL)
    if (is.null(v)) NA_real_ else v
  }

  delta <- inv - mit
  pct <- if (is.finite(inv) && inv > 0) 100 * delta / inv else NA_real_

  list(ok = TRUE, scope = scope, province_id = province_id,
       inventory = inv, mitigasi = mit,
       delta_ggco2e = delta, delta_percent = pct)
}

#* State ringkas untuk debug
#* @serializer json list(auto_unbox = TRUE)
#* @get /_debug/state
function(){
  key <- .state$last_key %||% ""
  list(
    last_key = key,
    inv = tryCatch(get(key, envir = .state$inv_by_key), error = function(e) NULL),
    mit = tryCatch(get(key, envir = .state$mit_by_key), error = function(e) NULL),
    pop = tryCatch(as.list(get(key, envir = .state$pop_by_key)), error = function(e) NULL)
  )
}

# jalankan lokal/CLI: host 0.0.0.0 port 8000
if (identical(sys.nframe(), 0L)) {
  pr <- plumber::plumb(file = "plumber.R")
  pr$run(host = "0.0.0.0", port = 8000)
}