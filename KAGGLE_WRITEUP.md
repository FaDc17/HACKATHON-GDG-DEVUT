# Kaggle Writeup — Rupa Unquy

## Equipo y proyecto

- **Nombre del equipo:** DevUT
- **Nombre del proyecto:** Rupa Unquy — prevención y vigilancia temprana del dengue en Perú
- **Repositorio:** [github.com/FaDc17/HACKATHON-GDG-DEVUT](https://github.com/FaDc17/HACKATHON-GDG-DEVUT)
- **Demo:** [https://hackathon-gdg-devut.onrender.com/](https://hackathon-gdg-devut.onrender.com/)

## Problema identificado

El dengue representa un desafío permanente de salud pública en el Perú. Su comportamiento cambia según la zona y el año, y variables como temperatura, humedad y lluvias pueden favorecer la presencia del mosquito transmisor.

La vigilancia enfrenta dos dificultades principales:

1. Los casos epidemiológicos pueden incorporarse con retraso. Cuando el aumento es evidente, el brote puede estar cerca de su máximo.
2. La información está distribuida entre registros epidemiológicos, datos climáticos, reportes ciudadanos y herramientas de gestión.

Esto reduce el tiempo disponible para eliminar criaderos, reforzar la vigilancia territorial y orientar a la población. Rupa Unquy aborda el problema integrando esas señales en una experiencia ciudadana y un panel de apoyo para personal de salud.

## Solución propuesta

Rupa Unquy es una aplicación web responsive con capacidad de uso móvil y modo offline. La solución:

- Permite crear cuentas e iniciar sesión.
- Ofrece mapas de riesgo y clima.
- Explica medidas de prevención.
- Recibe reportes ciudadanos de posibles casos.
- Guarda reportes localmente cuando no hay conexión y los sincroniza después.
- Presenta tendencias históricas de casos y variables climáticas.
- Permite al personal autorizado revisar reportes, usuarios y análisis.
- Calcula señales de alerta temprana con reglas reproducibles.
- Usa Gemma 4 únicamente para interpretar los resultados calculados en lenguaje sencillo.

## Cómo funciona la alerta temprana

Para cada departamento y semana, el detector revisa:

1. **Anomalía de casos:** comparación con la mediana histórica de la misma semana y un umbral mínimo.
2. **Tendencia ascendente:** incremento durante tres intervalos semanales consecutivos.
3. **Condiciones climáticas:** temperatura y humedad comparadas con referencias históricas.

La alerta se activa cuando las tres señales coinciden. El código determina la severidad y las cifras mostradas. Gemma recibe esos hechos y puede generar un título, una explicación y una recomendación; si el modelo no está disponible, la señal estadística continúa visible.

Este enfoque separa el cálculo verificable de la generación de texto. Por eso la salida se presenta como apoyo a la vigilancia y no como diagnóstico o predicción oficial.

## Arquitectura de la solución

```text
React/Vite + TypeScript
        │
        ├── autenticación y reportes ciudadanos
        ├── mapas Leaflet
        ├── tendencias y clima
        └── panel administrador
                 │
                 ▼
          API Node.js/Express
                 │
        ┌────────┴────────┐
        ▼                 ▼
 Neon PostgreSQL    SQLite/LocalStorage
        │                 │
        └──── sincronización offline

Kaggle / vigilancia dengue ──► reglas estadísticas ──► alerta
Open-Meteo / clima ───────────► capas climáticas y contexto
Gemma 4 opcional ─────────────► explicación en lenguaje natural
```

### Persistencia

Neon almacena usuarios, reportes, episodios epidemiológicos, temperaturas, casos de dengue e indicadores demográficos. En dispositivos compatibles se utiliza SQLite para mantener reportes y datos locales; en navegador se utiliza `localStorage` como respaldo. Los reportes pendientes se sincronizan al recuperar la conexión.

## Tecnologías utilizadas

- React 19 y TypeScript.
- Vite y CSS responsive.
- Leaflet y React Leaflet para mapas.
- Capacitor y `@capacitor-community/sqlite`.
- Node.js y Express.
- PostgreSQL administrado por Neon.
- Render para despliegue.
- Kaggle y notebooks para preparación/evaluación de datos.
- Open-Meteo para datos climáticos.
- Gemma 4 mediante Ollama o un endpoint compatible.

## Datos utilizados

- Serie histórica de vigilancia de dengue por departamento y semana.
- Casos confirmados y probables agregados.
- Temperatura media, temperatura normal y humedad.
- Episodios epidemiológicos históricos.
- Datos climáticos históricos de Open-Meteo.
- Indicadores demográficos y proyecciones importados desde archivos oficiales.

Cada vista debe mostrar su periodo y fuente. Cuando falta información, se muestra como dato no disponible; no se reemplaza por valores inventados.

## Funcionamiento de la app

### Ciudadanía

1. Se registra con nombre, DNI, correo y contraseña.
2. Inicia sesión mediante la API.
3. Explora mapa de riesgo, mapa climático y tendencias.
4. Consulta información de prevención.
5. Envía un reporte con síntomas, ubicación y comentarios.
6. Puede consultar sus reportes posteriormente.

### Personal administrador

El panel administrador conserva una navegación independiente para:

- Resumen.
- Reportes.
- Mapa de riesgo.
- Análisis climático y tendencias.
- Alertas tempranas.
- Usuarios y solicitudes.

La cuenta administradora no se crea automáticamente desde el registro ciudadano; las solicitudes de administración quedan sujetas a verificación.

## Impacto potencial

Rupa Unquy puede ayudar a:

- Ganar tiempo para las acciones de control vectorial.
- Priorizar zonas con señales simultáneas de casos, tendencia y clima.
- Mejorar la comunicación preventiva.
- Incorporar información de la comunidad.
- Mantener la continuidad operativa en lugares con conectividad limitada.
- Reducir la separación entre datos técnicos y decisiones de campo.

## Evaluación y límites

El análisis retrospectivo permite medir cómo se habría comportado el detector sobre periodos históricos. Estos resultados no equivalen a validación clínica ni garantizan anticipación futura.

Las principales limitaciones son:

- La fecha de corte de las fuentes históricas.
- La disponibilidad desigual de registros por departamento.
- El uso de referencias climáticas agregadas.
- La posible modificación de los datos por actualizaciones oficiales.
- Las proyecciones de planificación no son predicciones de casos.
- Las recomendaciones generadas por IA requieren revisión humana.

## Enlaces

- [Código fuente](https://github.com/FaDc17/HACKATHON-GDG-DEVUT)
- [Demostración desplegada](https://hackathon-gdg-devut.onrender.com/)
