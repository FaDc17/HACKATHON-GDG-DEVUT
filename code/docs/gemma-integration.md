# Preparación para análisis con Gemma

El proyecto no cuenta actualmente con un backend epidemiológico ni con un modelo
Gemma desplegado. `src/services/epidemiology.ts` define los registros históricos
y actuales, valida la ubicación y las fechas, y expone un contrato
`GemmaAnalysisTransport` que se puede implementar detrás de un servicio propio.
La interfaz React no llama a modelos ni envía datos epidemiológicos a un tercero.
El contrato distingue observaciones históricas/actuales de predicciones
validadas; la aplicación no genera predicciones ni incluye resultados de ejemplo.

Para integrar un modelo posteriormente:

1. Implementa el transporte en un backend o servicio aprobado y configura allí
   la autenticación y las reglas de privacidad.
2. Adapta el formato de solicitud/respuesta de ese servicio al contrato tipado;
   esta aplicación no presupone una URL, endpoint, proveedor ni credenciales.
3. Inyecta el transporte en `createEpidemiologyAnalyzer` y valida la procedencia
   y calidad de los datos antes de generar interpretaciones.
4. Presenta las respuestas como interpretaciones del modelo y conserva por
   separado los registros históricos, actuales y cualquier predicción validada.

No se descargaron pesos ni se instaló Transformers: todavía no se ha elegido
entorno de ejecución, hardware, estrategia de despliegue o modelo concreto. Los
marcadores y cifras que muestra el mapa son datos de interfaz DEMO, no resultados
de Gemma ni datos epidemiológicos reales.
