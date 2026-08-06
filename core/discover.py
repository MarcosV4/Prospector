"""Company discovery.

Primary source: Google Places API (New) Text Search. It returns name, website,
address, phone and category in one call, which is most of what we need to seed
a company record.

Set GOOGLE_PLACES_KEY in .env. Without a key, use `import_csv` instead.

Paginación: Google devuelve como máximo 20 resultados por página y ofrece un
`nextPageToken` cuando hay más. Se pide hasta 2 páginas adicionales (60 en
total, el máximo que permite esta API), esperando ~2s entre páginas porque el
token de Google no es válido de inmediato. Esto TRIPLICA el número de
llamadas facturables a la API respecto a antes (que se quedaba siempre en la
primera página) — si el volumen de empresas por ciudad no lo justifica, bajar
`per_query` en la llamada.
"""
import os
import csv
import time
import requests

from . import db, industry

PLACES_URL = "https://places.googleapis.com/v1/places:searchText"
FIELDS = ("places.id,places.displayName,places.websiteUri,places.formattedAddress,"
          "places.nationalPhoneNumber,places.primaryTypeDisplayName,"
          "places.addressComponents,nextPageToken")

MAX_RESULTS_PER_QUERY = 60  # techo real de la API (3 páginas x 20)
PAGE_TOKEN_DELAY = 2.0      # segundos de espera antes de que el token sirva


class PlacesConfigError(RuntimeError):
    """API key or project misconfiguration — retrying other queries won't help."""


def _raise_for_status(resp):
    body = resp.text
    # These fail identically for every query, so stop instead of repeating the wall of JSON.
    if resp.status_code == 403:
        if "has not been used in project" in body or "is disabled" in body:
            import re as _re
            m = _re.search(r"project (\d+)", body)
            proj = m.group(1) if m else "TU_PROYECTO"
            raise PlacesConfigError(
                "La 'Places API (New)' no esta habilitada en tu proyecto de Google.\n\n"
                "  ARREGLO: abre este enlace y pulsa HABILITAR:\n"
                "  https://console.cloud.google.com/apis/api/places.googleapis.com"
                f"/overview?project={proj}\n\n"
                "  Espera 2-3 minutos y vuelve a ejecutar.\n"
                "  OJO: tiene que ser 'Places API (New)', no la 'Places API' antigua.")
        raise PlacesConfigError(
            "Google rechaza la clave (403). Revisa que la clave del fichero .env\n"
            "  sea correcta y que no tenga restricciones que bloqueen esta API.")
    if resp.status_code == 400 and "API key not valid" in body:
        raise PlacesConfigError(
            "La clave de API no es valida. Revisa el fichero .env:\n"
            "  la linea debe ser  GOOGLE_PLACES_KEY=AIza...  sin espacios ni comillas.")
    if resp.status_code == 429:
        raise PlacesConfigError(
            "Google ha cortado por limite de peticiones (429).\n"
            "  Espera un rato o revisa la cuota/facturacion del proyecto.")
    raise RuntimeError(f"Places API {resp.status_code}: {body[:200]}")


def _places_search(query, key, max_results=20):
    """Pide páginas sucesivas hasta juntar max_results o hasta que Google no
    ofrezca más (nextPageToken vacío). max_results por encima de 60 no aporta
    nada porque esta API nunca devuelve más de 3 páginas."""
    max_results = min(max_results, MAX_RESULTS_PER_QUERY)
    all_places = []
    page_token = None

    while True:
        payload = {"textQuery": query, "pageSize": 20}
        if page_token:
            payload["pageToken"] = page_token

        resp = requests.post(
            PLACES_URL,
            headers={"Content-Type": "application/json",
                     "X-Goog-Api-Key": key,
                     "X-Goog-FieldMask": FIELDS},
            json=payload,
            timeout=30)

        if resp.status_code != 200:
            if page_token:
                # Ya teníamos al menos una página válida — nos quedamos con
                # eso en vez de perderlo por un fallo en la página extra.
                break
            _raise_for_status(resp)  # falla en la primera página: sin resultados que salvar

        data = resp.json()
        all_places.extend(data.get("places", []))
        page_token = data.get("nextPageToken")

        if not page_token or len(all_places) >= max_results:
            break
        time.sleep(PAGE_TOKEN_DELAY)

    return all_places[:max_results]


def _country_city(place):
    country = city = None
    for comp in place.get("addressComponents", []):
        types = comp.get("types", [])
        if "country" in types:
            country = comp.get("shortText")
        if "locality" in types or "postal_town" in types:
            city = comp.get("longText")
    return country, city


def run(industry_key, cities, per_query=MAX_RESULTS_PER_QUERY, verbose=True,
        expected_country="ES"):
    """Search every {query x city} combination and store what comes back.

    expected_country: código de país (el 'shortText' que Google devuelve en
    addressComponents, ej. "ES") al que se restringen los resultados. Google
    Places a veces ignora el nombre de ciudad de la consulta y devuelve algo
    de fuera de la región (visto en producción: una consulta para "Valencia"
    trajo un resultado en Londres). Pon expected_country=None para desactivar
    el filtro si en algún momento se busca fuera de España.
    """
    key = os.environ.get("GOOGLE_PLACES_KEY")
    if not key:
        raise RuntimeError(
            "Falta GOOGLE_PLACES_KEY. Ponla en .env o usa 'import-csv' para cargar "
            "una lista de empresas que ya tengas.")

    cfg = industry.load(industry_key)
    conn = db.connect()
    created = seen = discarded_region = 0

    for city in cities:
        for template in cfg["search_queries"]:
            query = template.format(city=city)
            try:
                places = _places_search(query, key, per_query)
            except PlacesConfigError:
                conn.commit()
                conn.close()
                raise           # same for every query — don't repeat it 30 times
            except RuntimeError as e:
                print(f"  ! {query}: {e}")
                continue

            for place in places:
                website = place.get("websiteUri")
                domain = industry.normalize_domain(website)
                country, detected_city = _country_city(place)

                if expected_country and country and country != expected_country:
                    # Google ignoró la restricción geográfica de la consulta.
                    # Se descarta en vez de guardarlo con una ciudad falsa.
                    discarded_region += 1
                    continue

                cid, is_new = db.upsert_company(conn, {
                    "name": place.get("displayName", {}).get("text", "").strip(),
                    "domain": domain,
                    "website": website,
                    "country": country,
                    "city": detected_city or city,
                    "address": place.get("formattedAddress"),
                    "phone": place.get("nationalPhoneNumber"),
                    "category": place.get("primaryTypeDisplayName", {}).get("text"),
                    "industry": industry_key,
                    "source": "google_places",
                    "source_ref": place.get("id"),
                    "source_query": query,
                })
                seen += 1
                created += is_new
            conn.commit()
            if verbose:
                print(f"  {query}: {len(places)} resultados")
            time.sleep(0.4)

    conn.close()
    print(f"\nDescubrimiento terminado: {seen} resultados, {created} empresas nuevas.")
    if discarded_region:
        print(f"  ({discarded_region} descartados por estar fuera de "
              f"'{expected_country}' — Google ignoró la restricción de ciudad)")
    return created


def import_csv(path, industry_key):
    """Fallback / complement: load companies from a CSV you already have.

    Expected headers (only 'name' is required):
    name, website, city, country, address, phone, category
    """
    conn = db.connect()
    created = 0
    with open(path, newline="", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            row = {k.strip().lower(): (v or "").strip() for k, v in row.items() if k}
            if not row.get("name"):
                continue
            cid, is_new = db.upsert_company(conn, {
                "name": row["name"],
                "domain": industry.normalize_domain(row.get("website")),
                "website": row.get("website") or None,
                "city": row.get("city") or None,
                "country": row.get("country") or None,
                "address": row.get("address") or None,
                "phone": row.get("phone") or None,
                "category": row.get("category") or None,
                "industry": industry_key,
                "source": "csv_import",
            })
            created += is_new
    conn.commit()
    conn.close()
    print(f"Importadas {created} empresas nuevas desde {path}.")
    return created
