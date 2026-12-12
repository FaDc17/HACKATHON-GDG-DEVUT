import { useMemo, useState } from "react";
import {
  DomEvent,
  type LatLng,
  type Layer,
  type LeafletMouseEvent,
  type PathOptions,
} from "leaflet";
import { GeoJSON, Popup } from "react-leaflet";
import { DEPARTMENT_BOUNDARY_SOURCE, PERU_DEPARTMENTS } from "../data/peruDepartments";
import type { TemperatureFilters, TemperatureRecord } from "../types/temperature";
import {
  filterTemperatureRecords,
  formatRecordPeriod,
  formatTemperature,
  getDepartmentDisplayName,
  getTemperatureColor,
  getTemperatureForDepartment,
  getTemperatureRange,
  getValidTemperatureRecords,
  normalizeName,
  type DepartmentFeature,
} from "../utils/departmentTemperatures";
import "./DepartmentTemperatureLayer.css";

type DepartmentTemperatureLayerProps = {
  records: readonly TemperatureRecord[];
  filters: TemperatureFilters;
  selectedDepartment: string;
  onDepartmentSelect: (department: string) => void;
};

function isDepartmentFeature(feature: GeoJSON.Feature): feature is DepartmentFeature {
  return typeof feature.properties?.shapeName === "string";
}

function formatUpdatedAt(value?: string) {
  if (!value) return "No disponible";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("es-PE");
}

export function DepartmentTemperatureLayer({
  records,
  filters,
  selectedDepartment,
  onDepartmentSelect,
}: DepartmentTemperatureLayerProps) {
  const [selectedFeature, setSelectedFeature] = useState<{
    name: string;
    position: LatLng;
  } | null>(null);

  const visibleRecords = useMemo(
    () => filterTemperatureRecords(getValidTemperatureRecords(records), filters),
    [filters, records],
  );
  const departmentRecords = useMemo(
    () =>
      PERU_DEPARTMENTS.features.flatMap((feature) => {
        const record = getTemperatureForDepartment(feature, visibleRecords);
        return record ? [record] : [];
      }),
    [visibleRecords],
  );
  const temperatureRange = getTemperatureRange(departmentRecords);

  const styleFeature = (feature?: GeoJSON.Feature): PathOptions => {
    if (!feature || !isDepartmentFeature(feature)) return {};

    const record = getTemperatureForDepartment(feature, visibleRecords);
    const isSelected =
      selectedDepartment.length > 0 &&
      normalizeName(feature.properties.shapeName) === normalizeName(selectedDepartment);
    const hasSelection = selectedDepartment.length > 0;

    return {
      color: isSelected ? "#0b2847" : "#ffffff",
      weight: isSelected ? 3 : 1.4,
      opacity: hasSelection && !isSelected ? 0.55 : 1,
      fillColor: record
        ? getTemperatureColor(record.temperature, temperatureRange.minimum, temperatureRange.maximum)
        : "#dce4ea",
      fillOpacity: hasSelection && !isSelected ? 0.25 : record ? 0.82 : 0.72,
    };
  };

  const onEachFeature = (feature: GeoJSON.Feature, layer: Layer) => {
    if (!isDepartmentFeature(feature)) return;
    const name = getDepartmentDisplayName(feature.properties.shapeName);

    layer.on("click", (event: LeafletMouseEvent) => {
      DomEvent.stopPropagation(event.originalEvent);
      onDepartmentSelect(name);
      if ("getBounds" in layer && typeof layer.getBounds === "function") {
        setSelectedFeature({ name, position: layer.getBounds().getCenter() });
      }
    });
  };

  const selectedBoundary = selectedFeature
    ? PERU_DEPARTMENTS.features.find(
        (feature) =>
          normalizeName(feature.properties.shapeName) === normalizeName(selectedFeature.name),
      )
    : undefined;
  const selectedRecord = selectedBoundary
    ? getTemperatureForDepartment(selectedBoundary, visibleRecords)
    : undefined;

  return (
    <>
      <GeoJSON
        data={PERU_DEPARTMENTS}
        style={styleFeature}
        onEachFeature={onEachFeature}
      />
      {selectedFeature && (
        <Popup position={selectedFeature.position} closeButton>
          <div className="department-temperature-popup">
            <strong>{selectedFeature.name}</strong>
            {selectedRecord ? (
              <>
                {selectedRecord.province && (
                  <div>Provincia de referencia: {selectedRecord.province}</div>
                )}
                {selectedRecord.sourceLocation && (
                  <div>Ubicación de referencia: {selectedRecord.sourceLocation}</div>
                )}
                <div>
                  Temperatura: {formatTemperature(selectedRecord.temperature)} {selectedRecord.unit}
                </div>
                <div>Periodo: {formatRecordPeriod(selectedRecord)}</div>
                <div>Último dato incluido: {selectedRecord.date}</div>
                <div>Actualización: {formatUpdatedAt(selectedRecord.updatedAt)}</div>
              </>
            ) : (
              <>
                <div>Temperatura: No disponible</div>
                <div>Periodo: No disponible</div>
                <div>Unidad: °C</div>
                <div>Actualización: No disponible</div>
              </>
            )}
          </div>
        </Popup>
      )}
      <div className="temperature-map-attribution">{DEPARTMENT_BOUNDARY_SOURCE}</div>
    </>
  );
}

export function DepartmentTemperatureLegend({
  records,
  filters,
}: {
  records: readonly TemperatureRecord[];
  filters: TemperatureFilters;
}) {
  const visibleRecords = filterTemperatureRecords(getValidTemperatureRecords(records), filters);
  const departmentRecords = PERU_DEPARTMENTS.features.flatMap((feature) => {
    const record = getTemperatureForDepartment(feature, visibleRecords);
    return record ? [record] : [];
  });

  if (departmentRecords.length === 0) {
    return (
      <div className="temperature-legend" aria-label="Leyenda de temperaturas">
        <span>
          <i className="temperature-no-data" />
          Sin datos para los filtros seleccionados
        </span>
      </div>
    );
  }

  const { minimum, maximum } = getTemperatureRange(departmentRecords);
  const midpoint = (minimum + maximum) / 2;

  return (
    <div className="temperature-legend" aria-label="Leyenda de temperaturas en °C">
      <span>
        <i className="temperature-no-data" />
        Sin datos
      </span>
      <div className="temperature-gradient">
        <span>{formatTemperature(minimum)} °C</span>
        <i />
        <span>{formatTemperature(midpoint)} °C</span>
        <i />
        <span>{formatTemperature(maximum)} °C</span>
      </div>
    </div>
  );
}
