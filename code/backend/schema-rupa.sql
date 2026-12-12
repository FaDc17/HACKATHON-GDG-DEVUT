CREATE TABLE IF NOT EXISTS rupa_alerts (
  departamento text NOT NULL, anio integer NOT NULL, semana integer NOT NULL, zona text,
  semana_epidemiologica integer, casos_semana integer NOT NULL, mediana_historica numeric,
  veces_la_mediana numeric, semanas_de_aumento_seguidas_minimo integer,
  temperatura_vs_normal_c numeric, humedad_pct numeric, severidad text, confianza text,
  brote_ya_en_curso boolean, titulo text, explicacion text, recomendacion text,
  aviso text, numeros_no_respaldados text,
  PRIMARY KEY (departamento, anio, semana)
);
CREATE TABLE IF NOT EXISTS rupa_weekly_series (
  departamento text NOT NULL, anio integer NOT NULL, semana_epi integer NOT NULL,
  casos integer NOT NULL, mediana numeric, veces_la_mediana numeric, temperatura numeric,
  temp_normal numeric, humedad numeric, alerta boolean, confianza text,
  brote_ya_en_curso boolean, umbral numeric,
  PRIMARY KEY (departamento, anio, semana_epi)
);
CREATE TABLE IF NOT EXISTS rupa_episodes (
  departamento text NOT NULL, anio integer NOT NULL, semana_inicio integer NOT NULL,
  casos_esa_semana integer NOT NULL, aviso boolean NOT NULL, semanas_de_anticipacion numeric,
  PRIMARY KEY (departamento, anio, semana_inicio)
);
CREATE INDEX IF NOT EXISTS rupa_series_department_period_idx ON rupa_weekly_series (departamento, anio, semana_epi);
CREATE INDEX IF NOT EXISTS rupa_episode_department_year_idx ON rupa_episodes (departamento, anio);
