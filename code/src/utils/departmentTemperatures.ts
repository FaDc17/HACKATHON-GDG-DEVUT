import type { Feature, Geometry } from "geojson";
import type { DepartmentBoundaryProperties } from "../data/peruDepartments";
import type { TemperatureFilters, TemperatureRecord } from "../types/temperature";

export type DepartmentFeature = Feature<Geometry, DepartmentBoundaryProperties>;

const TEMPERATURE_COLORS = [
  [42, 111, 176],
  [42, 156, 122],
  [229, 193, 64],
  [232, 126, 54],
  [196, 57, 57],
] as const;

export function normalizeName(value: string) {
  const name = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

  if (name === "municipalidad metropolitana de lima") return "lima metropolitana";
  if (name === "el callao") return "callao";
  return name;
}

export function getDepartmentDisplayName(value: string) {
  if (value === "Municipalidad Metropolitana de Lima") return "Lima Metropolitana";
  if (value === "El Callao") return "Callao";
  if (value === "Ancash") return "Áncash";
  return value;
}

export function isValidTemperatureRecord(record: TemperatureRecord) {
  return (
    record.department.trim().length > 0 &&
    Number.isFinite(record.temperature) &&
    record.unit === "°C" &&
    Number.isFinite(Date.parse(record.date))
  );
}

export function getValidTemperatureRecords(records: readonly TemperatureRecord[]) {
  return records.filter(isValidTemperatureRecord);
}

export function filterTemperatureRecords(
  records: readonly TemperatureRecord[],
  filters: TemperatureFilters,
) {
  return records.filter((record) => {
    if (filters.year && record.date.slice(0, 4) !== filters.year) return false;
    if (filters.month && record.date.slice(5, 7) !== filters.month) return false;
    if (filters.period && record.period !== filters.period) return false;
    return true;
  });
}

export function getTemperatureForDepartment(
  feature: DepartmentFeature,
  records: readonly TemperatureRecord[],
) {
  const properties = feature.properties;
  const featureCode = properties.shapeISO.replace(/\*$/, "").toUpperCase();
  const featureName = normalizeName(properties.shapeName);
  const matchingRecords = records.filter((record) => {
    if (record.departmentCode) {
      const recordCode = record.departmentCode.replace(/\*$/, "").toUpperCase();
      if (featureCode && recordCode && recordCode === featureCode) return true;
    }

    return normalizeName(record.department) === featureName;
  });

  return matchingRecords.sort(
    (first, second) => Date.parse(second.date) - Date.parse(first.date),
  )[0];
}

export function getTemperatureColor(value: number, minimum: number, maximum: number) {
  const position =
    minimum === maximum ? 0.5 : Math.max(0, Math.min(1, (value - minimum) / (maximum - minimum)));
  const segment = position * (TEMPERATURE_COLORS.length - 1);
  const index = Math.min(Math.floor(segment), TEMPERATURE_COLORS.length - 2);
  const fraction = segment - index;
  const color = TEMPERATURE_COLORS[index].map((channel, channelIndex) =>
    Math.round(channel + (TEMPERATURE_COLORS[index + 1][channelIndex] - channel) * fraction),
  );

  return `rgb(${color.join(", ")})`;
}

export function getTemperatureRange(records: readonly TemperatureRecord[]) {
  const values = records.map((record) => record.temperature);
  return {
    minimum: Math.min(...values),
    maximum: Math.max(...values),
  };
}

export function formatTemperature(value: number) {
  return new Intl.NumberFormat("es-PE", {
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatRecordPeriod(record: TemperatureRecord) {
  return record.period || record.date.slice(0, 10);
}
