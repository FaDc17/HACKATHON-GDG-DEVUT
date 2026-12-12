# Rupa Unquy: alerta temprana de dengue en Perú

Proyecto para la hackathon de GDG Lima con Gemma 4 y Kaggle.

Rupa Unquy detecta señales tempranas de brotes de dengue con reglas transparentes y usa Gemma para explicar cada alerta en lenguaje simple al personal de salud.

> **Estimación, no es un pronóstico oficial.** Las recomendaciones están escritas por un modelo de lenguaje y deben ser validadas por personal de salud.

---

## Cómo funciona

1. **Python con reglas detecta la alerta.** Gemma no calcula ni predice nada.
2. Una semana se marca como alerta cuando se cumplen tres condiciones a la vez:
   - Los casos superan lo normal: más de 1.5 veces la mediana de esa misma semana en los 10 años anteriores, y al menos 20 casos.
   - Los casos llevan 3 semanas seguidas subiendo.
   - El clima es favorable al mosquito (temperatura y humedad).
3. La **severidad** la calcula el código, no Gemma:
   - `grave`: 3 veces la mediana o más **y** 100 casos o más.
   - `moderada`: 2 veces la mediana o más.
   - `leve`: el resto.
4. **Gemma redacta** el título, la explicación y la recomendación a partir de cifras ya calculadas. Un verificador revisa que no haya inventado números (`numeros_no_respaldados`).
5. **La app no calcula nada en vivo.** Solo lee los archivos de resultados de este repositorio.

---

## Archivos del repositorio

| Archivo | Para qué sirve en la app |
|---|---|
| `alerta_final.csv` | Tarjetas de **alertas tempranas** con el texto de Gemma |
| `episodios_2010_2023.csv` | **Historial de brotes** y cuántas semanas antes se avisó |
| `df_dengue_clima.csv` | Casos y clima semanales por departamento, para los **gráficos** |
| Notebook `.ipynb` | Código de Kaggle que genera todo lo anterior (evidencia) |

---

## Diccionario de columnas

### `alerta_final.csv` (una fila por alerta)

| Columna | Qué es |
|---|---|
| `departamento` | Departamento de la alerta (PIURA, LAMBAYEQUE, LA LIBERTAD, LIMA, TUMBES) |
| `anio` | Año de la alerta |
| `semana` | Semana de corte de la alerta |
| `zona` | Igual que `departamento` (columna repetida, la usa el prompt de Gemma) |
| `semana_epidemiologica` | Igual que `semana` (columna repetida) |
| `casos_semana` | Casos de esa semana (diagnóstico confirmado y probable) |
| `mediana_historica` | Mediana de casos de esa misma semana en los 10 años anteriores |
| `veces_la_mediana` | `casos_semana` dividido entre `mediana_historica` |
| `semanas_de_aumento_seguidas_minimo` | Siempre 3. Es la regla del detector, no una medición |
| `temperatura_vs_normal_C` | Diferencia en °C entre la temperatura de la semana y la normal de esa semana |
| `humedad_pct` | Humedad relativa media de la semana, en % |
| `severidad` | `leve`, `moderada` o `grave` (ver reglas arriba) |
| `confianza` | `alta` o `moderada`, según cuántas señales de clima coincidieron |
| `brote_ya_en_curso` | `True` si el detector indica que el brote ya había empezado cuando saltó la alerta |
| `titulo` | Título de la alerta, escrito por Gemma |
| `explicacion` | Por qué se activó, escrita por Gemma |
| `recomendacion` | Acción sugerida según la severidad, escrita por Gemma |
| `aviso` | **Texto obligatorio.** Mostrarlo siempre junto a cada alerta |
| `numeros_no_respaldados` | Lista de cifras del texto que no estaban en los datos. `[]` significa que Gemma no inventó cifras |

### `episodios_2010_2023.csv` (una fila por brote)

| Columna | Qué es |
|---|---|
| `departamento` | Departamento del brote |
| `anio` | Año del brote |
| `semana_inicio` | Semana en que el brote alcanzó carga alta (100 casos o más y 3 veces la mediana o más) |
| `casos_esa_semana` | Casos en esa semana |
| `avisó` | `True` si hubo alerta en las 8 semanas anteriores al inicio |
| `semanas_de_anticipacion` | Cuántas semanas antes saltó la alerta. Vacío si no avisó. El máximo es 8 (tope de la ventana) |

### `df_dengue_clima.csv` (una fila por departamento y semana, 2000 a 2023)

| Columna | Qué es |
|---|---|
| `provincia` | **Es el departamento** (el nombre es un arrastre del código) |
| `anio` | Año |
| `semana_epi` | Semana 1 a 52 (la semana 53 se suma a la 52) |
| `casos` | Casos confirmados y probables de esa semana |
| `temperatura` | Temperatura media semanal, en °C |
| `humedad` | Humedad relativa media semanal, en % |
| `lluvia_mm` | Lluvia acumulada semanal, en mm |

---

## Ejemplo de una alerta (formato JSON)

```json
{
  "departamento": "TUMBES",
  "anio": 2023,
  "semana": 9,
  "casos_semana": 25,
  "mediana_historica": 16.0,
  "veces_la_mediana": 1.56,
  "temperatura_vs_normal_C": 0.2,
  "humedad_pct": 83.4,
  "severidad": "leve",
  "confianza": "alta",
  "brote_ya_en_curso": false,
  "titulo": "TUMBES: Vigilancia Reforzada por aumento de casos",
  "recomendacion": "Mantener vigilancia reforzada. Enfocarse en el control del mosquito y sus criaderos, y asegurar la atención temprana de personas con fiebre.",
  "aviso": "Estimación, no es un pronóstico oficial. Recomendación a validar por personal de salud."
}
```

## Cómo usarlo desde la app

- **Opción rápida:** el backend lee los CSV tal cual y los devuelve como JSON; el frontend los dibuja. No hace falta base de datos para la demo.
- **Opción con base de datos:** cargar cada CSV como una tabla de PostgreSQL con las mismas columnas.
- Mostrar siempre el campo `aviso` junto a cada alerta.
- Los textos de Gemma ya están guardados. La app **no llama a Gemma** al abrir una pantalla.

---

## Resultados de la evaluación (retrospectiva, 2010 a 2023)

- El detector avisó en **19 de 28 brotes** (68 %), con una **mediana de 5 semanas de anticipación** (rango 1 a 8; el 8 es el tope de la ventana de evaluación).
- En 2018, un año casi sin dengue, **no dio ninguna alerta**.
- En 2023, las primeras alertas útiles (La Libertad y Tumbes) saltaron entre 3 y 5 semanas antes del inicio del brote. En Lambayeque y Lima saltaron la misma semana en que empezó.

## Limitaciones

- **No es un sistema en vivo.** Los datos semanales públicos llegan hasta 2023, así que la app muestra una **demostración retrospectiva**: cómo habría avisado el sistema en el pasado.
- **No predice** cuántos casos habrá. Avisa que las señales de un brote ya están apareciendo.
- Solo **5 departamentos**: Piura, Lambayeque, La Libertad, Lima y Tumbes. El clima es de un solo punto por departamento.
- Los datos son los **definitivos**, no los de tiempo real. En la vida real las últimas semanas llegan incompletas.
- Los umbrales (1.5 veces la mediana, 20 casos, carga alta de 100 casos, ventana de 8 semanas, severidad) los eligió el equipo; no son un estándar oficial. Algunos se fijaron después de ver 2023.
- Las alertas incluidas son un ejemplo de la **semana 9 de 2023** (3 alertas: La Libertad, Piura y Tumbes).
- Las recomendaciones las escribe un modelo y el verificador solo comprueba cifras, no afirmaciones.
- Reportes ciudadanos: pendiente. Si se incluyen, serán **simulados** y se marcarán como tales.

## Fuentes de datos

- Casos: datos abiertos de vigilancia de dengue del CDC-Minsa (datosabiertos.gob.pe, buscar "vigilancia dengue"). El archivo original pesa unos 78 MB y **no está en este repositorio**.
- Clima: Open-Meteo (archivo histórico).
