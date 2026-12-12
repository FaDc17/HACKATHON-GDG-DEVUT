# Rupa Unquy

## Información del proyecto

- **Equipo:** DevUT
- **Proyecto:** Rupa Unquy — prevención y vigilancia temprana del dengue en Perú
- **Repositorio:** [github.com/FaDc17/HACKATHON-GDG-DEVUT](https://github.com/FaDc17/HACKATHON-GDG-DEVUT)
- **Demostración:** [hackathon-gdg-devut.onrender.com](https://hackathon-gdg-devut.onrender.com/)

Rupa Unquy es un prototipo de vigilancia comunitaria que combina reportes ciudadanos, datos históricos de dengue, variables climáticas y análisis para ayudar a priorizar acciones de prevención. La aplicación no reemplaza el diagnóstico médico ni constituye un sistema oficial de pronóstico.

## El problema

El dengue es un problema de salud pública en el Perú. La temperatura, la humedad y las lluvias pueden generar condiciones favorables para el mosquito transmisor, pero la situación cambia de un año a otro y de una zona a otra.

El reto no es únicamente observar cuántos casos existen. Los registros epidemiológicos pueden llegar con retraso y, cuando un aumento aparece claramente en las cifras oficiales, el brote puede estar cerca de su punto más alto. Ese tiempo perdido dificulta eliminar criaderos, reforzar la vigilancia y comunicar medidas preventivas.

Además, la información suele estar separada: los casos epidemiológicos, el clima, los reportes de la ciudadanía y la información para el personal de salud no siempre están disponibles en un mismo flujo de trabajo.

## La solución

Rupa Unquy reúne tres componentes:

### 1. Experiencia ciudadana

- Registro e inicio de sesión con validación.
- Mapa histórico de riesgo epidemiológico.
- Mapa climático con datos de temperatura de Open-Meteo.
- Información sobre prevención y señales de alarma.
- Reporte de posibles casos con ubicación, síntomas y comentarios.
- Consulta del estado de los reportes enviados.
- Almacenamiento local y sincronización automática cuando vuelve la conexión.

### 2. Panel para personal de salud

- Resumen de reportes recibidos.
- Revisión y detalle de reportes ciudadanos.
- Mapa de riesgo.
- Tendencias epidemiológicas históricas.
- Análisis climático.
- Alertas tempranas y resultados del análisis retrospectivo.
- Gestión de usuarios y solicitudes administrativas.

El panel administrador permanece separado del flujo ciudadano y cuenta con su propia navegación.

### 3. Motor de alerta temprana

El detector compara cada semana con el historial disponible y combina tres señales:

1. Los casos superan el umbral histórico de la semana.
2. Los casos aumentan durante tres semanas consecutivas.
3. La temperatura y la humedad presentan condiciones compatibles con mayor riesgo.

Las reglas estadísticas determinan si existe una señal y su severidad. Gemma 4, cuando está disponible, solamente redacta una explicación y una recomendación a partir de cifras ya calculadas. No modifica las etiquetas, no inventa el resultado y no se presenta como un predictor validado.

## Cómo funciona la aplicación

```text
Usuario ciudadano
       │
       ├── Registro / inicio de sesión
       ├── Mapas y prevención
       └── Reporte de posible caso
                    │
                    ▼
       Frontend React + Vite
                    │
       ┌────────────┴────────────┐
       ▼                         ▼
  API Node/Express          SQLite local
       │                    (modo offline)
       ▼                         │
  Neon PostgreSQL           Sincronización
       │
       ├── Casos de dengue
       ├── Temperaturas
       ├── Usuarios
       ├── Reportes
       └── Indicadores demográficos

Datos históricos Kaggle ──► reglas de alerta ──► explicación opcional de Gemma
Datos Open-Meteo ─────────► mapa y análisis climático
```

## Arquitectura

- **Frontend:** React 19, TypeScript, Vite y CSS responsive.
- **Aplicación móvil/offline:** Capacitor y `@capacitor-community/sqlite`.
- **Backend:** Node.js, Express y PostgreSQL.
- **Base de datos cloud:** Neon PostgreSQL.
- **Base local:** SQLite en dispositivo; `localStorage` como respaldo en navegador.
- **Despliegue:** Render.
- **Datos epidemiológicos:** dataset de vigilancia de dengue usado en Kaggle y sus archivos derivados.
- **Datos climáticos:** Open-Meteo y series históricas integradas.
- **Interpretación:** Gemma 4 mediante un endpoint compatible/Ollama cuando está configurado.

Las credenciales y variables de entorno no se incluyen en el repositorio. En producción se configuran en Render:

- `DATABASE_URL` para el backend.
- `CLIENT_ORIGIN` para CORS.
- `VITE_API_URL` para que el frontend consuma la API.

## Datos y metodología

La aplicación trabaja con:

- Casos semanales de dengue por departamento.
- Mediana histórica de la misma semana y umbral de anomalía.
- Temperatura, temperatura normal y humedad.
- Episodios históricos y semanas de anticipación.
- Temperaturas mensuales de referencia por departamento/provincia.
- Indicadores demográficos importados desde proyecciones oficiales.

La sección **Tendencias** muestra los casos y umbrales disponibles para el periodo seleccionado. Los gráficos se generan a partir de los registros cargados y no de valores visuales fijos.

La proyección futura incluida en la aplicación es un **escenario de planificación** basado en la distribución histórica mensual. Sus totales son supuestos y se muestran con sus errores de validación; no deben interpretarse como una predicción oficial.

## Impacto potencial

- Reducir el tiempo entre la aparición de señales y la acción preventiva.
- Ayudar a priorizar visitas, control de criaderos y comunicación comunitaria.
- Facilitar que la ciudadanía participe en la vigilancia.
- Integrar casos, clima y análisis histórico en una misma herramienta.
- Permitir el uso en zonas con conectividad intermitente.
- Hacer más comprensible la información técnica para equipos de salud y ciudadanía.

## Limitaciones y uso responsable

- La alerta es una señal de vigilancia retrospectiva, no un diagnóstico ni un pronóstico oficial.
- Los datos históricos tienen fecha de corte y pueden no representar la situación actual.
- La cobertura y calidad dependen de las fuentes públicas disponibles.
- Una coincidencia entre casos y clima no demuestra causalidad.
- Las recomendaciones deben ser revisadas por personal de salud.
- Gemma es una capa de explicación; la lógica estadística permanece separada y verificable.

## Ejecución local

### Frontend

```bash
cd code
npm install
npm run dev
```

### Backend

```bash
cd code/backend
npm install
npm start
```

Configura `DATABASE_URL` y `CLIENT_ORIGIN` en el entorno del backend. Para el frontend, configura `VITE_API_URL` con la URL de la API o utiliza el proxy local de Vite.

## Documentación del writeup

El informe ampliado del proyecto está en [`KAGGLE_WRITEUP.md`](./KAGGLE_WRITEUP.md).
