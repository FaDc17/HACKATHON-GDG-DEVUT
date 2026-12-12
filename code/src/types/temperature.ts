export type TemperatureRecord = {
  department: string;
  departmentCode?: string;
  temperature: number;
  date: string;
  period?: string;
  unit: "°C";
  updatedAt?: string;
  province?: string;
  provinceCode?: string;
  sourceLocation?: string;
};

export type TemperatureFilters = {
  department: string;
  year: string;
  month: string;
  period: string;
};
