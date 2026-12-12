import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";
import { geoJSON as createGeoJSON } from "leaflet";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";
import type { LatLngBoundsExpression, LeafletMouseEvent } from "leaflet";
import { PERU_DEPARTMENTS } from "../data/peruDepartments";
import type { TemperatureFilters, TemperatureRecord } from "../types/temperature";
import { getValidTemperatureRecords } from "../utils/departmentTemperatures";
import "leaflet/dist/leaflet.css";
import "./InteractiveMap.css";

const DepartmentTemperatureLayer = lazy(() =>
  import("./DepartmentTemperatureLayer").then((module) => ({
    default: module.DepartmentTemperatureLayer,
  })),
);
const DepartmentTemperatureLegend = lazy(() =>
  import("./DepartmentTemperatureLayer").then((module) => ({
    default: module.DepartmentTemperatureLegend,
  })),
);

type MapMode = "risk" | "climate";
type Coordinates = [number, number];
type SearchTarget = {
  coordinates: Coordinates;
  bounds?: LatLngBoundsExpression;
  zoom?: number;
};
type DemoLocation = {
  id: string;
  name: string;
  coordinates: Coordinates;
  department: string;
  province: string;
  reports: number;
  category: "reported-case" | "alert" | "reference";
  description: string;
};
type NominatimResult = {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  boundingbox?: [string, string, string, string];
  type: string;
};

const INITIAL_CENTER: Coordinates = [-12.0464, -77.0428];
const INITIAL_ZOOM = 10;
const EMPTY_TEMPERATURE_RECORDS: readonly TemperatureRecord[] = [];
const EMPTY_TEMPERATURE_FILTERS: TemperatureFilters = {
  department: "",
  year: "",
  month: "",
  period: "",
};
const MONTHS = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];
const PERU_DEPARTMENT_BOUNDS: LatLngBoundsExpression = [
  [-18.359439638481717, -81.3276984651909],
  [-0.014090115964791, -68.64281794578261],
];

const DEMO_LOCATIONS: DemoLocation[] = [
  {
    id: "sjl",
    name: "San Juan de Lurigancho",
    coordinates: [-11.975, -77.005],
    department: "Lima",
    province: "Lima",
    reports: 18,
    category: "alert",
    description: "Punto aproximado del distrito; no representa reportes reales.",
  },
  {
    id: "comas",
    name: "Comas",
    coordinates: [-11.932, -77.055],
    department: "Lima",
    province: "Lima",
    reports: 11,
    category: "reported-case",
    description: "Punto aproximado del distrito; no representa reportes reales.",
  },
  {
    id: "ate",
    name: "Ate",
    coordinates: [-12.026, -76.919],
    department: "Lima",
    province: "Lima",
    reports: 7,
    category: "reported-case",
    description: "Punto aproximado del distrito; no representa reportes reales.",
  },
  {
    id: "carabayllo",
    name: "Carabayllo",
    coordinates: [-11.854, -77.037],
    department: "Lima",
    province: "Lima",
    reports: 0,
    category: "reference",
    description: "Punto de referencia no verificado, incluido solo para demostrar el mapa.",
  },
];

const DEPARTMENTS = [
  "Amazonas",
  "Áncash",
  "Apurímac",
  "Arequipa",
  "Ayacucho",
  "Cajamarca",
  "Callao",
  "Cusco",
  "Huancavelica",
  "Huánuco",
  "Ica",
  "Junín",
  "La Libertad",
  "Lambayeque",
  "Lima",
  "Lima Metropolitana",
  "Loreto",
  "Madre de Dios",
  "Moquegua",
  "Pasco",
  "Piura",
  "Puno",
  "San Martín",
  "Tacna",
  "Tumbes",
  "Ucayali",
];
const CLIMATE_DEPARTMENTS = [...DEPARTMENTS].sort((first, second) =>
  first.localeCompare(second, "es"),
);

let lastNominatimRequest = 0;
let nominatimQueue: Promise<void> = Promise.resolve();

function requestNominatim(url: string, signal: AbortSignal): Promise<Response> {
  const request = nominatimQueue.then(async () => {
    const delay = Math.max(0, 1100 - (Date.now() - lastNominatimRequest));
    if (delay > 0) {
      await new Promise((resolve) => window.setTimeout(resolve, delay));
    }
    if (signal.aborted) {
      throw new DOMException("La solicitud fue cancelada.", "AbortError");
    }
    lastNominatimRequest = Date.now();
    return fetch(url, {
      signal,
      headers: { "Accept-Language": "es" },
    });
  });
  nominatimQueue = request.then(
    () => undefined,
    () => undefined,
  );
  return request;
}

function MapEvents({ onMapClick }: { onMapClick: (event: LeafletMouseEvent) => void }) {
  const map = useMapEvents({ click: onMapClick });

  useEffect(() => {
    map.invalidateSize();
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);

  return null;
}

function MapNavigation({ target, mode }: { target: SearchTarget | null; mode: MapMode }) {
  const map = useMap();

  useEffect(() => {
    if (!target) {
      if (mode === "climate") {
        map.fitBounds(createGeoJSON(PERU_DEPARTMENTS).getBounds().pad(0.04), {
          padding: [12, 12],
          maxZoom: 6,
        });
      }
      return;
    }
    if (target.bounds) {
      map.fitBounds(target.bounds, { padding: [28, 28], maxZoom: 14 });
    } else {
      map.flyTo(target.coordinates, target.zoom ?? 14, { duration: 0.8 });
    }
  }, [map, mode, target]);

  return null;
}

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function locationMatches(location: DemoLocation, filters: string[]) {
  const searchable = normalize(`${location.name} ${location.province} ${location.department}`);
  return filters.every((filter) => searchable.includes(normalize(filter)));
}

function getLocationBounds(
  boundingbox: NominatimResult["boundingbox"],
): LatLngBoundsExpression | undefined {
  if (!boundingbox) return undefined;
  const [south, north, west, east] = boundingbox.map(Number);
  if (![south, north, west, east].every(Number.isFinite)) return undefined;
  return [
    [south, west],
    [north, east],
  ];
}

export default function InteractiveMap({
  mode = "risk",
  temperatureRecords = EMPTY_TEMPERATURE_RECORDS,
  temperatureDataError,
}: {
  mode?: MapMode;
  temperatureRecords?: readonly TemperatureRecord[];
  temperatureDataError?: string;
}) {
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("");
  const [province, setProvince] = useState("");
  const [district, setDistrict] = useState("");
  const [activeFilters, setActiveFilters] = useState<string[]>([]);
  const [results, setResults] = useState<NominatimResult[]>([]);
  const [target, setTarget] = useState<SearchTarget | null>(null);
  const [userLocation, setUserLocation] = useState<Coordinates | null>(null);
  const [climateFilters, setClimateFilters] = useState(EMPTY_TEMPERATURE_FILTERS);
  const [selectedPoint, setSelectedPoint] = useState<{
    coordinates: Coordinates;
    label: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const searchController = useRef<AbortController | null>(null);
  const reverseController = useRef<AbortController | null>(null);
  const climateRecords = useMemo(
    () => getValidTemperatureRecords(temperatureRecords),
    [temperatureRecords],
  );
  const climateYears = useMemo(
    () =>
      Array.from(new Set(climateRecords.map((record) => record.date.slice(0, 4))))
        .filter(Boolean)
        .sort()
        .reverse(),
    [climateRecords],
  );
  const climatePeriods = useMemo(() => {
    const periods = climateRecords
      .map((record) => record.period)
      .filter((period): period is string => Boolean(period));
    return Array.from(new Set(periods)).sort();
  }, [climateRecords]);
  const invalidClimateRecordCount = temperatureRecords.length - climateRecords.length;

  useEffect(
    () => () => {
      searchController.current?.abort();
      reverseController.current?.abort();
    },
    [],
  );

  const searchLocation = async (searchText: string, filters: string[]) => {
    if (!searchText.trim() && filters.length === 0) {
      setError("Escribe una ubicación o selecciona al menos un filtro.");
      return;
    }
    searchController.current?.abort();
    reverseController.current?.abort();
    const controller = new AbortController();
    searchController.current = controller;
    setBusy(true);
    setError("");
    setMessage("");
    setResults([]);
    setSelectedPoint(null);

    const fullQuery = [...filters, searchText.trim(), "Perú"].filter(Boolean).join(", ");
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("addressdetails", "1");
    url.searchParams.set("limit", "5");
    url.searchParams.set("countrycodes", "pe");
    url.searchParams.set("q", fullQuery);

    try {
      const response = await requestNominatim(url.toString(), controller.signal);
      if (!response.ok) {
        throw new Error(`El servicio de búsqueda respondió ${response.status}.`);
      }
      const found = (await response.json()) as NominatimResult[];
      if (controller.signal.aborted) return;
      const validResults = found.filter((result) => {
        const latitude = Number(result.lat);
        const longitude = Number(result.lon);
        return (
          Boolean(result.display_name) &&
          Number.isFinite(latitude) &&
          latitude >= -90 &&
          latitude <= 90 &&
          Number.isFinite(longitude) &&
          longitude >= -180 &&
          longitude <= 180
        );
      });
      if (validResults.length === 0) {
        if (found.length > 0) {
          setError("El servicio devolvió resultados de ubicación no válidos.");
          return;
        }
        setError("No se encontró esa ubicación en Perú. Prueba con otro nombre.");
        return;
      }
      setResults(validResults);
      if (validResults.length === 1) {
        chooseResult(validResults[0]);
      } else {
        setMessage("Elige el resultado que corresponde a tu búsqueda.");
      }
    } catch (requestError) {
      if (requestError instanceof Error && requestError.name === "AbortError") return;
      setError(
        requestError instanceof Error
          ? `No se pudo completar la búsqueda. ${requestError.message}`
          : "No se pudo completar la búsqueda. Inténtalo nuevamente.",
      );
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  };

  const chooseResult = (result: NominatimResult) => {
    const coordinates: Coordinates = [Number(result.lat), Number(result.lon)];
    if (
      !coordinates.every(Number.isFinite) ||
      coordinates[0] < -90 ||
      coordinates[0] > 90 ||
      coordinates[1] < -180 ||
      coordinates[1] > 180
    ) {
      setError("El servicio devolvió coordenadas no válidas para esa ubicación.");
      return;
    }
    setUserLocation(null);
    setTarget({
      coordinates,
      bounds: getLocationBounds(result.boundingbox),
    });
    setSelectedPoint({ coordinates, label: result.display_name });
    setResults([]);
    setMessage(`Ubicación encontrada: ${result.display_name}`);
    setError("");
    setBusy(false);
  };

  const applyFilters = () => {
    const filters = [district, province, department].filter(Boolean);
    setActiveFilters(filters);
    void searchLocation("", filters);
  };

  const clearFilters = () => {
    searchController.current?.abort();
    reverseController.current?.abort();
    setDepartment("");
    setProvince("");
    setDistrict("");
    setQuery("");
    setActiveFilters([]);
    setClimateFilters(EMPTY_TEMPERATURE_FILTERS);
    setResults([]);
    setSelectedPoint(null);
    setUserLocation(null);
    setBusy(false);
    setError("");
    setMessage("Filtros limpiados. Vista inicial de Lima.");
    setTarget(
      mode === "climate"
        ? { coordinates: [-9.19, -75], bounds: PERU_DEPARTMENT_BOUNDS }
        : { coordinates: INITIAL_CENTER, zoom: INITIAL_ZOOM },
    );
  };

  const updateUserLocation = (coordinates: Coordinates) => {
    setUserLocation(coordinates);
    setTarget({ coordinates });
    setSelectedPoint({ coordinates, label: "Tu ubicación actual" });
    setMessage("Se muestra tu ubicación actual.");
    setBusy(false);
  };

  const locateUser = () => {
    searchController.current?.abort();
    reverseController.current?.abort();
    setError("");
    setMessage("");
    if (Capacitor.isNativePlatform()) {
      setBusy(true);
      void Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 60000,
      })
        .then(({ coords }) => updateUserLocation([coords.latitude, coords.longitude]))
        .catch((positionError: unknown) => {
          const reason =
            positionError instanceof Error ? positionError.message : "Error desconocido.";
          setError(`No se pudo obtener tu ubicación. ${reason}`);
          setBusy(false);
        });
      return;
    }
    if (!navigator.geolocation) {
      setError("Este navegador no ofrece geolocalización. Puedes buscar una ubicación.");
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        updateUserLocation([coords.latitude, coords.longitude]);
      },
      (positionError) => {
        const reason =
          positionError.code === positionError.PERMISSION_DENIED
            ? "Permiso denegado."
            : positionError.code === positionError.POSITION_UNAVAILABLE
              ? "La ubicación no está disponible."
              : "La solicitud de ubicación expiró.";
        setError(`${reason} Puedes continuar usando la búsqueda manual.`);
        setBusy(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  };

  const selectMapPoint = async (event: LeafletMouseEvent) => {
    const { lat, lng } = event.latlng;
    searchController.current?.abort();
    setBusy(false);
    const coordinates: Coordinates = [lat, lng];
    setUserLocation(null);
    setSelectedPoint({
      coordinates,
      label: `Punto seleccionado · ${lat.toFixed(5)}, ${lng.toFixed(5)}`,
    });
    setMessage("Consultando el nombre aproximado de la ubicación seleccionada…");
    setError("");
    reverseController.current?.abort();
    const controller = new AbortController();
    reverseController.current = controller;
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("zoom", "16");
    url.searchParams.set("lat", String(lat));
    url.searchParams.set("lon", String(lng));
    try {
      const response = await requestNominatim(url.toString(), controller.signal);
      if (!response.ok) {
        throw new Error(`El servicio de ubicación respondió ${response.status}.`);
      }
      const place = (await response.json()) as { display_name?: string };
      if (controller.signal.aborted) return;
      const label =
        place.display_name || `Punto seleccionado · ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
      setSelectedPoint({ coordinates, label });
      setMessage(`Ubicación seleccionada: ${label}`);
    } catch (requestError) {
      if (requestError instanceof Error && requestError.name === "AbortError") return;
      setError(
        `No se pudo identificar el nombre del lugar; se conservan sus coordenadas (${lat.toFixed(5)}, ${lng.toFixed(5)}).`,
      );
      setMessage("");
    }
  };

  const visibleLocations =
    mode === "risk"
      ? DEMO_LOCATIONS.filter((location) => locationMatches(location, activeFilters))
      : [];

  return (
    <section className={`interactive-map ${mode === "climate" ? "map-climate" : ""}`}>
      <form
        className="map-search"
        onSubmit={(event) => {
          event.preventDefault();
          void searchLocation(query, activeFilters);
        }}
      >
        <label className="map-search-input">
          <span className="sr-only">Buscar distrito, provincia o departamento del Perú</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar distrito, provincia o departamento"
          />
        </label>
        <button className="map-action primary" type="submit" disabled={busy}>
          {busy ? "Buscando…" : "Buscar"}
        </button>
        <button className="map-action" type="button" onClick={locateUser} disabled={busy}>
          Mi ubicación
        </button>
        <button className="map-action" type="button" onClick={clearFilters}>
          Limpiar
        </button>
      </form>

      {mode === "climate" ? (
        <div className="map-filters climate-map-filters" aria-label="Filtros de temperatura">
          <select
            aria-label="Departamento de temperatura"
            value={climateFilters.department}
            onChange={(event) =>
              setClimateFilters((filters) => ({ ...filters, department: event.target.value }))
            }
          >
            <option value="">Todos los departamentos</option>
            {CLIMATE_DEPARTMENTS.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <select
            aria-label="Año de temperatura"
            value={climateFilters.year}
            onChange={(event) =>
              setClimateFilters((filters) => ({ ...filters, year: event.target.value }))
            }
          >
            <option value="">Todos los años</option>
            {climateYears.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
          <select
            aria-label="Mes de temperatura"
            value={climateFilters.month}
            onChange={(event) =>
              setClimateFilters((filters) => ({ ...filters, month: event.target.value }))
            }
          >
            <option value="">Todos los meses</option>
            {MONTHS.map((month, index) => (
              <option key={month} value={String(index + 1).padStart(2, "0")}>
                {month}
              </option>
            ))}
          </select>
          <select
            aria-label="Periodo de temperatura"
            value={climateFilters.period}
            onChange={(event) =>
              setClimateFilters((filters) => ({ ...filters, period: event.target.value }))
            }
          >
            <option value="">Todos los periodos</option>
            {climatePeriods.map((period) => (
              <option key={period} value={period}>
                {period}
              </option>
            ))}
          </select>
          <button className="map-action" type="button" onClick={clearFilters}>
            Restablecer filtros
          </button>
        </div>
      ) : (
        <div className="map-filters" aria-label="Filtros geográficos">
          <select
            aria-label="Departamento"
            value={department}
            onChange={(event) => setDepartment(event.target.value)}
          >
            <option value="">Todos los departamentos</option>
            {DEPARTMENTS.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <input
            aria-label="Provincia"
            value={province}
            onChange={(event) => setProvince(event.target.value)}
            placeholder="Provincia"
          />
          <input
            aria-label="Distrito"
            value={district}
            onChange={(event) => setDistrict(event.target.value)}
            placeholder="Distrito"
          />
          <button className="map-action" type="button" onClick={applyFilters} disabled={busy}>
            Aplicar filtros
          </button>
        </div>
      )}

      <div className="map-attribution-note">
        Mapa © OpenStreetMap · Búsqueda manual con Nominatim
        {mode === "risk" ? " · Marcadores DEMO" : ""}
      </div>
      {mode === "climate" && invalidClimateRecordCount > 0 && (
        <div className="map-feedback map-error" role="alert">
          Se omitieron {invalidClimateRecordCount} registro
          {invalidClimateRecordCount === 1 ? "" : "s"} de temperatura con datos no válidos.
        </div>
      )}
      {mode === "climate" && temperatureDataError && (
        <div className="map-feedback map-error" role="alert">
          {temperatureDataError}
        </div>
      )}
      {error && (
        <div className="map-feedback map-error" role="alert">
          {error}
        </div>
      )}
      {message && (
        <div className="map-feedback" role="status">
          {message}
        </div>
      )}
      {results.length > 1 && (
        <div className="map-search-results" aria-label="Resultados de búsqueda">
          {results.map((result) => (
            <button type="button" key={result.place_id} onClick={() => chooseResult(result)}>
              {result.display_name}
            </button>
          ))}
        </div>
      )}

      <div className="leaflet-map" role="region" aria-label="Mapa interactivo de Perú">
        <MapContainer
          center={INITIAL_CENTER}
          zoom={INITIAL_ZOOM}
          scrollWheelZoom
          doubleClickZoom
          zoomControl
          attributionControl
          preferCanvas
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {mode === "climate" && (
            <Suspense fallback={null}>
              <DepartmentTemperatureLayer
                records={climateRecords}
                filters={climateFilters}
                selectedDepartment={climateFilters.department}
                onDepartmentSelect={(selectedDepartment) =>
                  setClimateFilters((filters) => ({
                    ...filters,
                    department: selectedDepartment,
                  }))
                }
              />
            </Suspense>
          )}
          <MapNavigation target={target} mode={mode} />
          <MapEvents onMapClick={(event) => void selectMapPoint(event)} />

          {visibleLocations.map((location) => (
            <CircleMarker
              key={location.id}
              center={location.coordinates}
              radius={9}
              bubblingMouseEvents={false}
              pathOptions={{
                color: "#ffffff",
                weight: 2,
                fillColor:
                  location.category === "alert"
                    ? "#dc4c50"
                    : location.category === "reference"
                      ? "#0f8d8a"
                      : "#ed7a32",
                fillOpacity: 0.95,
              }}
            >
              <Popup>
                <strong>{location.name}</strong>
                <div>
                  {location.province}, departamento de {location.department}
                </div>
                <div>{location.description}</div>
                {location.category !== "reference" && (
                  <div>{location.reports} reportes ilustrativos</div>
                )}
                <b>DEMO · No son datos epidemiológicos reales</b>
              </Popup>
            </CircleMarker>
          ))}

          {userLocation && (
            <CircleMarker
              center={userLocation}
              radius={8}
              bubblingMouseEvents={false}
              pathOptions={{
                color: "#ffffff",
                weight: 3,
                fillColor: "#1261a8",
                fillOpacity: 1,
              }}
            >
              <Popup>Tu ubicación actual (obtenida con permiso del navegador).</Popup>
            </CircleMarker>
          )}

          {selectedPoint && !userLocation && (
            <CircleMarker
              center={selectedPoint.coordinates}
              radius={7}
              bubblingMouseEvents={false}
              pathOptions={{
                color: "#ffffff",
                weight: 2,
                fillColor: "#7354b6",
                fillOpacity: 1,
              }}
            >
              <Popup>{selectedPoint.label}</Popup>
            </CircleMarker>
          )}
        </MapContainer>
      </div>
      {mode === "climate" ? (
        <>
          <Suspense fallback={null}>
            <DepartmentTemperatureLegend records={climateRecords} filters={climateFilters} />
          </Suspense>
          <div className="map-data-note" role="status">
            Polígonos departamentales coloreados por el promedio mensual de Open-Meteo en la
            ubicación provincial de referencia; no representa el promedio de todo el departamento.
            Las áreas sin registros quedan sin temperatura.
          </div>
        </>
      ) : (
        <>
          <div className="map-data-note">
            {visibleLocations.length
              ? `${visibleLocations.length} marcador${visibleLocations.length === 1 ? "" : "es"} DEMO visible${visibleLocations.length === 1 ? "" : "s"}.`
              : "No hay marcadores DEMO para esta área; la búsqueda geográfica sigue disponible."}{" "}
            Los indicadores epidemiológicos no provienen de un backend.
          </div>
          <div className="map-marker-legend" aria-label="Categorías de marcadores">
            <span>
              <i className="marker-alert" />
              Alerta DEMO
            </span>
            <span>
              <i className="marker-report" />
              Reporte DEMO
            </span>
            <span>
              <i className="marker-reference" />
              Referencia
            </span>
          </div>
        </>
      )}
    </section>
  );
}
