export type EpidemiologyCase = {
  id: string;
  occurredAt: string;
  location: {
    district: string;
    province: string;
    department: string;
  };
  count: number;
  source: "historical" | "current";
};

export type ValidatedEpidemiologyPrediction = {
  periodStart: string;
  periodEnd: string;
  location: EpidemiologyCase["location"];
  expectedCount: number;
  modelVersion: string;
  validatedAt: string;
  validationMethod: string;
};

export type EpidemiologyDataset = {
  observations: EpidemiologyCase[];
  predictions: ValidatedEpidemiologyPrediction[];
};

export type EpidemiologyAnalysisRequest = {
  cases: EpidemiologyCase[];
  requestedAt: string;
};

export type EpidemiologyAnalysis = {
  summary: string;
  geographicFindings: Array<{
    district: string;
    province: string;
    department: string;
    interpretation: string;
  }>;
  generatedAt: string;
  model: string;
  kind: "interpretation";
};

export interface GemmaAnalysisTransport {
  analyze(
    request: EpidemiologyAnalysisRequest,
    signal?: AbortSignal,
  ): Promise<EpidemiologyAnalysis>;
}

export interface EpidemiologyAnalyzer {
  analyze(cases: EpidemiologyCase[], signal?: AbortSignal): Promise<EpidemiologyAnalysis>;
}

export function createEpidemiologyAnalyzer(
  transport: GemmaAnalysisTransport,
): EpidemiologyAnalyzer {
  return {
    analyze(cases, signal) {
      validateCases(cases);
      return transport.analyze({ cases, requestedAt: new Date().toISOString() }, signal);
    },
  };
}

function validateCases(cases: EpidemiologyCase[]) {
  for (const record of cases) {
    if (!record.id || !record.occurredAt || !Number.isFinite(Date.parse(record.occurredAt))) {
      throw new Error("Cada registro epidemiológico requiere un id y una fecha válida.");
    }
    if (
      !record.location.district ||
      !record.location.province ||
      !record.location.department ||
      !Number.isFinite(record.count) ||
      record.count < 0
    ) {
      throw new Error("Cada registro requiere ubicación completa y un conteo no negativo.");
    }
  }
}
