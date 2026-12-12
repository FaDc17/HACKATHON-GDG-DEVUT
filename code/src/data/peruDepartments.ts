import type { FeatureCollection, Geometry } from "geojson";
import source from "./peru-departments.geo.json";

export type DepartmentBoundaryProperties = {
  shapeName: string;
  shapeISO: string;
  shapeID: string;
  shapeGroup: string;
  shapeType: string;
};

export const PERU_DEPARTMENTS = source as FeatureCollection<
  Geometry,
  DepartmentBoundaryProperties
>;

export const DEPARTMENT_BOUNDARY_SOURCE =
  "geoBoundaries (gbOpen), Peru ADM1, 2008; public-domain boundaries.";
