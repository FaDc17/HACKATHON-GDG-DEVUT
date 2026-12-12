import { useEffect, useState, type ReactNode } from "react";
import InteractiveMap from "./components/InteractiveMap";
import { consultarAlarmaTemprana, type EarlyWarningResult } from "./services/earlyWarning";
import { consultarGraficos, type GraphicsData } from "./services/analytics";
import { EarlyWarningDashboard } from "./components/EarlyWarningDashboard";
import { guardarReporteLocal } from "./services/localDatabase";
import { sincronizarReportesPendientes } from "./services/syncReports";
import type { TemperatureRecord } from "./types/temperature";

type Screen =
  | "login"
  | "register"
  | "home"
  | "climate"
  | "risk"
  | "trends"
  | "learn"
  | "article"
  | "assistant"
  | "profile"
  | "reports"
  | "admin";

const iconPaths: Record<string, ReactNode> = {
  home: <><path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10M9 20v-6h6v6"/></>,
  cloud: <><path d="M6 18h11a4 4 0 0 0 .7-7.9A6 6 0 0 0 6.2 9 4.5 4.5 0 0 0 6 18Z"/><path d="M8 21v-1m4 1v-1m4 1v-1"/></>,
  pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
  chart: <><path d="M4 19V9m6 10V5m6 14v-7m4 7H2"/></>,
  book: <><path d="M4 5a3 3 0 0 1 3-3h5v18H7a3 3 0 0 0-3 3Z"/><path d="M20 5a3 3 0 0 0-3-3h-5v18h5a3 3 0 0 1 3 3Z"/></>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></>,
  user: <><circle cx="12" cy="8" r="4"/><path d="M4 22a8 8 0 0 1 16 0"/></>,
  arrow: <path d="m9 18 6-6-6-6"/>,
  back: <><path d="m15 18-6-6 6-6"/><path d="M9 12h11"/></>,
  mosquito: <><path d="M12 8v11m-3-8 3-3 3 3m-3 2-5 5m5-5 5 5"/><ellipse cx="7" cy="8" rx="4" ry="2" transform="rotate(30 7 8)"/><ellipse cx="17" cy="8" rx="4" ry="2" transform="rotate(-30 17 8)"/><circle cx="12" cy="5" r="1.5"/></>,
  spark: <><path d="m12 3 1.3 4.2L17 9l-3.7 1.8L12 15l-1.3-4.2L7 9l3.7-1.8Z"/><path d="m19 15 .7 2.3L22 18l-2.3.7L19 21l-.7-2.3L16 18l2.3-.7Z"/></>,
  eye: <><path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/></>,
  camera: <><path d="M4 7h4l2-3h4l2 3h4v13H4Z"/><circle cx="12" cy="13" r="4"/></>,
  check: <path d="m4 12 5 5L20 6"/>,
  send: <><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></>,
  menu: <><path d="M4 6h16M4 12h16M4 18h16"/></>,
  logout: <><path d="M10 4H4v16h6m5-4 4-4-4-4m4 4H9"/></>,
  shield: <><path d="M12 22s8-3 8-10V5l-8-3-8 3v7c0 7 8 10 8 10Z"/><path d="m9 12 2 2 4-5"/></>,
  upload: <><path d="M12 16V3m-5 5 5-5 5 5"/><path d="M4 15v6h16v-6"/></>,
  search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
  users: <><circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 5a3 3 0 0 1 0 6m1 3a5 5 0 0 1 4 5"/></>,
};

function Icon({ name, size = 22, className = "" }: { name: string; size?: number; className?: string }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{iconPaths[name]}</svg>;
}

const navItems = [
  ["home", "Inicio", "home"],
  ["cloud", "Clima", "climate"],
  ["pin", "Riesgo", "risk"],
  ["chart", "Tendencias", "trends"],
  ["book", "Infórmate", "learn"],
] as const;

function Logo({ compact = false }: { compact?: boolean }) {
  return <div className="logo"><div className="logo-mark"><Icon name="mosquito" size={compact ? 22 : 30}/></div><div><strong>Rupa Unquy</strong>{!compact && <span>Vigilancia que protege</span>}</div></div>;
}

function BottomNav({ screen, go }: { screen: Screen; go: (s: Screen) => void }) {
  return <nav className="bottom-nav" aria-label="Navegación principal">{navItems.map(([icon, label, target]) => <button key={target} onClick={() => go(target)} className={screen === target || (screen === "article" && target === "learn") ? "active" : ""}><Icon name={icon} size={20}/><span>{label}</span></button>)}</nav>;
}

function Header({ title, onBack, onProfile, action }: { title?: string; onBack?: () => void; onProfile?: () => void; action?: ReactNode }) {
  return <header className="mobile-header">{onBack ? <button className="icon-btn" onClick={onBack} aria-label="Volver"><Icon name="back"/></button> : <Logo compact/>}<h1>{title}</h1><div className="header-action">{action || (onProfile && <button className="avatar small" onClick={onProfile} aria-label="Perfil">AM</button>)}</div></header>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

function Login({ go, login }: { go: (s: Screen) => void; login: (admin: boolean) => void }) {
  const [dni, setDni] = useState("");
  const [pass, setPass] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const submit = () => {
    if (!dni || !pass) return setError("Ingresa tu DNI y contraseña para continuar.");
    login(dni === "123456" && pass === "123456");
  };
  return <main className="auth-shell">
    <section className="auth-art">
      <div className="auth-copy"><Logo/><p>Información clara para prevenir, reportar y actuar a tiempo.</p></div>
      <div className="orbit one"/><div className="orbit two"/>
      <div className="health-card"><div className="pulse"><Icon name="chart" size={28}/></div><div><b>Vigilancia comunitaria</b><span>Conectando reportes y prevención</span></div></div>
    </section>
    <section className="auth-panel"><div className="auth-form">
      <div className="auth-mobile-logo"><Logo/></div>
      <div className="eyebrow">Bienvenido</div><h1>Protegemos nuestra comunidad</h1><p className="muted">Inicia sesión para conocer el riesgo en tu zona.</p>
      <Field label="DNI"><input value={dni} onChange={e => {setDni(e.target.value); setError("");}} inputMode="numeric" placeholder="Número de documento"/></Field>
      <Field label="Contraseña"><div className="password"><input value={pass} onChange={e => {setPass(e.target.value); setError("");}} type={show ? "text" : "password"} placeholder="Tu contraseña"/><button onClick={() => setShow(!show)} aria-label="Mostrar contraseña"><Icon name="eye" size={19}/></button></div></Field>
      {error && <div className="form-error">{error}</div>}
      <button className="primary wide" onClick={submit}>Iniciar sesión <Icon name="arrow" size={18}/></button>
      <button className="text-link" onClick={() => go("register")}>¿No tienes una cuenta? <b>Crear cuenta</b></button>
      <div className="demo-note"><Icon name="shield" size={18}/><span>Demo administrador: <b>123456</b> / <b>123456</b></span></div>
    </div></section>
  </main>;
}

function Register({ go }: { go: (s: Screen) => void }) {
  const [admin, setAdmin] = useState(false);
  const [sent, setSent] = useState(false);
  if (sent) return <main className="center-page"><div className="success-card"><div className="success-icon"><Icon name="check" size={34}/></div><h2>Cuenta creada</h2><p>Tu cuenta está lista. La solicitud de rol administrador quedará pendiente de verificación.</p><button className="primary wide" onClick={() => go("home")}>Ir al inicio</button></div></main>;
  return <main className="register-page"><div className="register-wrap"><Header title="Crear cuenta" onBack={() => go("login")}/><div className="register-content">
    <div className="step-label"><span>1</span> Datos personales</div>
    <div className="form-grid"><Field label="Nombre completo"><input placeholder="Ej. Ana Mendoza"/></Field><Field label="DNI"><input placeholder="8 dígitos" inputMode="numeric"/></Field><Field label="Correo electrónico"><input placeholder="nombre@correo.com" type="email"/></Field><Field label="Contraseña"><input placeholder="Mínimo 8 caracteres" type="password"/></Field><Field label="Confirmar contraseña"><input placeholder="Repite tu contraseña" type="password"/></Field></div>
    <button className={`admin-toggle ${admin ? "on" : ""}`} onClick={() => setAdmin(!admin)}><div><Icon name="shield"/><span><b>Solicitar cuenta de administrador</b><small>Requiere validación de identidad</small></span></div><i><em/></i></button>
    {admin && <div className="verification"><div className="verification-head"><Icon name="shield"/><div><b>Verificación institucional</b><p>Adjunta documentos claros y vigentes. Serán revisados de forma segura.</p></div></div><div className="uploads"><button><Icon name="upload"/><span><b>Acreditación</b><small>Documento PDF</small></span></button><button><Icon name="camera"/><span><b>DNI anverso</b><small>JPG o PNG</small></span></button><button><Icon name="camera"/><span><b>DNI reverso</b><small>JPG o PNG</small></span></button></div></div>}
    <label className="check-row"><input type="checkbox"/> Acepto los términos y la política de privacidad.</label>
    <div className="button-row"><button className="secondary" onClick={() => go("login")}>Cancelar</button><button className="primary" onClick={() => setSent(true)}>{admin ? "Enviar solicitud" : "Crear cuenta"}</button></div>
  </div></div></main>;
}

function Home({ go, openReport }: { go: (s: Screen) => void; openReport: () => void }) {
  return <div className="phone-page">
    <div className="home-top"><div className="home-user"><button className="avatar" onClick={() => go("profile")}>AM</button><div><span>Martes, 14 de mayo</span><h1>Hola, Ana</h1></div></div><button className="icon-btn notification"><Icon name="bell"/><i/></button></div>
    <div className="home-content"><div className="location-pill"><Icon name="pin" size={16}/> San Juan de Lurigancho, Lima</div><h2>¿Qué veremos hoy?</h2><p className="muted">Conoce el estado de tu zona o envía un reporte.</p>
      <button className="report-hero" onClick={openReport}><div className="mosquito-orb"><Icon name="mosquito" size={54}/></div><div><span>Ayuda a tu comunidad</span><strong>Reportar un caso</strong><small>Toma menos de 3 minutos</small></div><div className="round-arrow"><Icon name="arrow"/></div></button>
      <div className="section-title"><h3>Explora Rupa Unquy</h3><span>Información actualizada</span></div>
      <div className="quick-grid">
        <button className="quick climate" onClick={() => go("climate")}><div className="quick-icon"><Icon name="cloud"/></div><b>Mapa climático</b><span>29 °C · 68% humedad</span><Icon name="arrow" size={17}/></button>
        <button className="quick risk" onClick={() => go("risk")}><div className="quick-icon"><Icon name="pin"/></div><b>Mapa de riesgo</b><span><i/> Riesgo alto en tu zona</span><Icon name="arrow" size={17}/></button>
        <button className="quick learn" onClick={() => go("learn")}><div className="quick-icon"><Icon name="book"/></div><b>Infórmate</b><span>Prevención y señales</span><Icon name="arrow" size={17}/></button>
        <button className="quick ai" onClick={() => go("assistant")}><div className="quick-icon"><Icon name="spark"/></div><b>Asistente de IA</b><span>Te guiamos paso a paso</span><Icon name="arrow" size={17}/></button>
      </div>
      <div className="alert-card"><div className="alert-icon">!</div><div><b>Alerta preventiva</b><p>Esta semana elimina recipientes con agua acumulada en casa.</p></div><Icon name="arrow" size={18}/></div>
    </div><BottomNav screen="home" go={go}/>
  </div>;
}

function ReportModal({ close }: { close: () => void }) {
  const [step, setStep] = useState(0);
  const [gps, setGps] = useState<boolean | null>(null);
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [sent, setSent] = useState(false);
  const [saving, setSaving] = useState(false);
  const symptomList = ["Fiebre alta", "Dolor de cabeza intenso", "Dolor detrás de los ojos", "Dolor muscular y articular", "Erupciones en la piel", "Náuseas o vómitos", "Sangrado de nariz o encías"];
  const submitReport = async () => {
    setSaving(true);
    const id = globalThis.crypto?.randomUUID?.() ?? `RU-${Date.now()}`;
    await guardarReporteLocal({
      id,
      distrito: "San Juan de Lurigancho",
      provincia: "Lima",
      departamento: "Lima",
      sintomas: symptoms,
      fechaInicioSintomas: new Date().toISOString().slice(0, 10),
    });
    await sincronizarReportesPendientes();
    setSaving(false);
    setSent(true);
  };
  if (sent) return <div className="modal-backdrop"><div className="report-sheet confirmation"><div className="success-icon"><Icon name="check" size={36}/></div><h2>Reporte enviado</h2><p>Tu reporte <b>#RU-2048</b> fue guardado correctamente.</p><div className="status-timeline"><i/><div><b>Enviado</b><span>El equipo de vigilancia lo recibirá en breve.</span></div></div><button className="primary wide" onClick={close}>Volver al inicio</button></div></div>;
  return <div className="modal-backdrop"><div className="report-sheet">
    <div className="sheet-handle"/><div className="sheet-head"><div><span>Paso {step + 1} de 3</span><h2>Reportar posible caso</h2></div><button onClick={close}>×</button></div><div className="progress"><i style={{width: `${(step + 1) * 33.33}%`}}/></div>
    {step === 0 && <div className="sheet-body"><div className="question-icon"><Icon name="pin" size={28}/></div><h3>¿Deseas utilizar tu ubicación actual?</h3><p className="muted">Esto ayuda a identificar zonas de riesgo. Puedes cambiarla antes de enviar.</p><button className={`location-choice ${gps === true ? "selected" : ""}`} onClick={() => setGps(true)}><Icon name="pin"/><div><b>Sí, usar mi ubicación</b><span>Av. Próceres 1250, SJL</span></div><Icon name="check" size={18}/></button><button className={`location-choice ${gps === false ? "selected" : ""}`} onClick={() => setGps(false)}><Icon name="search"/><div><b>Ingresar manualmente</b><span>Busca una dirección o distrito</span></div></button>{gps === false && <input className="manual-input" placeholder="Escribe una dirección"/>}<button className="primary wide" disabled={gps === null} onClick={() => setStep(1)}>Continuar</button></div>}
    {step === 1 && <div className="sheet-body scroll"><Field label="Fecha de inicio de síntomas"><input type="date" defaultValue="2025-05-12"/></Field><div className="field"><span>Síntomas que presenta</span><small>Selecciona todos los que correspondan</small><div className="symptoms">{symptomList.map(s => <label key={s} className={symptoms.includes(s) ? "checked" : ""}><input type="checkbox" onChange={() => setSymptoms(x => x.includes(s) ? x.filter(i => i !== s) : [...x, s])}/><i><Icon name="check" size={15}/></i>{s}</label>)}</div></div><Field label="¿Quién es el afectado?"><select defaultValue="Yo"><option>Yo</option><option>Familiar</option><option>Otra persona</option></select></Field><div className="button-row"><button className="secondary" onClick={() => setStep(0)}>Atrás</button><button className="primary" onClick={() => setStep(2)}>Continuar</button></div></div>}
     {step === 2 && <div className="sheet-body scroll"><div className="field"><span>Fotografía <small>Opcional</small></span><button className="photo-upload"><Icon name="camera" size={28}/><b>Tomar o seleccionar foto</b><small>JPG o PNG · Máx. 10 MB</small></button></div><Field label="Comentarios adicionales"><textarea rows={4} placeholder="Cuéntanos cualquier detalle que pueda ayudar..."/></Field><div className="offline-note"><Icon name="shield" size={18}/><span>Si pierdes conexión, el reporte quedará guardado y se sincronizará después.</span></div><div className="button-row"><button className="secondary" onClick={() => setStep(1)}>Atrás</button><button className="primary" disabled={saving} onClick={() => void submitReport()}>{saving ? "Guardando…" : "Enviar reporte"}</button></div></div>}
  </div></div>;
}

function MapGraphic({
  climate = false,
  temperatureRecords,
}: {
  climate?: boolean;
  temperatureRecords?: readonly TemperatureRecord[];
}) {
  const [defaultTemperatureRecords, setDefaultTemperatureRecords] = useState<
    readonly TemperatureRecord[]
  >([]);
  const [temperatureDataError, setTemperatureDataError] = useState("");

  useEffect(() => {
    if (!climate || temperatureRecords !== undefined) {
      setTemperatureDataError("");
      return;
    }

    let cancelled = false;
    void import("./data/temperature-by-department.json")
      .then(({ default: records }) => {
        if (cancelled) return;
        setDefaultTemperatureRecords(records.map((record) => ({ ...record, unit: "°C" })));
        setTemperatureDataError("");
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setTemperatureDataError(
          error instanceof Error
            ? `No se pudieron cargar los datos de temperatura. ${error.message}`
            : "No se pudieron cargar los datos de temperatura.",
        );
      });

    return () => {
      cancelled = true;
    };
  }, [climate, temperatureRecords]);

  return (
    <InteractiveMap
      mode={climate ? "climate" : "risk"}
      temperatureRecords={
        temperatureRecords ?? (climate ? defaultTemperatureRecords : undefined)
      }
      temperatureDataError={temperatureDataError}
    />
  );
}

function Climate({ go }: { go: (s: Screen) => void }) {
  return <div className="phone-page"><Header title="Mapa climático" onBack={() => go("home")}/><div className="screen-content">
    <MapGraphic climate/>
    <div className="section-title"><h3>Predicción climática</h3><span>Datos demostrativos</span></div>
    <div className="filter-row"><input type="date" defaultValue="2025-05-15"/></div>
    <div className="weather-card"><div className="weather-head"><div><span>Mañana · San Juan de Lurigancho</span><strong>29°</strong><small>Parcialmente nublado · DEMO</small></div><div className="weather-symbol"><Icon name="cloud" size={34}/></div></div><div className="weather-stats"><div><span>Mañana</span><b>24°</b></div><div><span>Tarde</span><b>29°</b></div><div><span>Noche</span><b>22°</b></div><div><span>Humedad</span><b>68%</b></div></div></div>
    <div className="info-strip"><span>i</span><p>La combinación de calor y humedad puede favorecer la presencia del mosquito.</p></div>
  </div><BottomNav screen="climate" go={go}/></div>;
}

function Risk({ go }: { go: (s: Screen) => void }) {
  const [open, setOpen] = useState(true);
  return <div className="phone-page"><Header title="Mapa de riesgo" onBack={() => go("home")}/><div className="risk-screen"><div className="risk-map-wrap"><MapGraphic/></div>
     <div className={`risk-sheet ${open ? "expanded" : ""}`}><button className="sheet-toggle" onClick={() => setOpen(!open)}><i/><span>{open ? "Contraer análisis" : "Ver análisis de la zona"}</span></button><div className="risk-summary"><div><span>San Juan de Lurigancho · Datos DEMO</span><h2>Riesgo alto</h2></div><b className="risk-badge">DEMO</b></div><div className="metric-grid"><div><Icon name="chart"/><span><b>18 casos</b>esta semana · DEMO</span></div><div><Icon name="arrow"/><span><b>+40%</b>vs. semana anterior · DEMO</span></div><div><Icon name="cloud"/><span><b>29 °C</b>temperatura · DEMO</span></div><div><Icon name="pin"/><span><b>68%</b>humedad · DEMO</span></div></div><div className="warning"><b>Indicadores demostrativos</b><p>No son datos epidemiológicos oficiales ni predicciones generadas por IA.</p></div><div className="mini-trend"><div><b>Evolución del riesgo · DEMO</b><span>Datos de ejemplo</span></div><svg viewBox="0 0 320 70"><path className="area" d="M0 62 C45 55 60 58 95 43 S150 49 185 28 S250 35 320 8 V70 H0Z"/><path d="M0 62 C45 55 60 58 95 43 S150 49 185 28 S250 35 320 8"/></svg></div><EarlyWarningPanel /></div>
   </div>
    <BottomNav screen="risk" go={go}/></div>;
}

function EarlyWarningPanel() {
  const [result, setResult] = useState<EarlyWarningResult | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    consultarAlarmaTemprana()
      .then(setResult)
      .catch((requestError: unknown) =>
        setError(requestError instanceof Error ? requestError.message : "No se pudo cargar la alerta."),
      );
  }, []);

  return <div className="warning early-warning-panel">
    <b>Alerta temprana · vigilancia histórica</b>
    {error ? <p>{error}</p> : !result ? <p>Consultando registros de Kaggle…</p> : <>
      <p><strong>{result.señal.existe ? "Señal histórica detectada" : "Sin señal histórica"}</strong> · {result.señal.avisos} avisos en {result.señal.registros} registros.</p>
      <p>{result.summary}</p>
      <small>Interpretación: {result.model}. No es diagnóstico ni predicción oficial.</small>
    </>}
  </div>;
}

function LineChart() {
  return <svg className="line-chart" viewBox="0 0 330 150"><g className="grid-lines"><path d="M35 15v110M35 125h285M35 90h285M35 55h285M35 20h285"/></g><path className="line secondary-line" d="M35 105 70 92 105 96 140 75 175 82 210 57 245 61 280 44 320 49"/><path className="line main-line" d="M35 112 70 102 105 108 140 91 175 72 210 80 245 46 280 55 320 24"/><circle cx="320" cy="24" r="4"/><g className="axis"><text x="32" y="144">2016</text><text x="125" y="144">2019</text><text x="215" y="144">2022</text><text x="295" y="144">2025</text></g></svg>;
}

function Trends({ go }: { go: (s: Screen) => void }) {
  const [period, setPeriod] = useState("10 años");
  const [data, setData] = useState<GraphicsData | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    consultarGraficos().then(setData).catch((requestError: unknown) => {
      setError(requestError instanceof Error ? requestError.message : "No se pudieron cargar los gráficos.");
    });
  }, []);
  const totalCasos = data?.casosPorAnio.reduce((total, item) => total + Number(item.casos), 0) ?? 0;
  return <div className="phone-page"><Header title="Tendencias" onBack={() => go("home")}/><div className="screen-content">
     <div className="filter-panel"><div><Icon name="pin" size={18}/><select><option>Lima · S. J. Lurigancho</option><option>Piura · Castilla</option></select></div><div className="chips">{["10 años", "2024", "2025"].map(p => <button className={period === p ? "active" : ""} onClick={() => setPeriod(p)} key={p}>{p}</button>)}</div></div>
     {error && <div className="warning"><b>No se pudieron cargar los datos</b><p>{error}</p></div>}
     {!data && !error && <div className="info-strip"><span>i</span><p>Cargando registros de vigilancia desde la base de datos…</p></div>}
     {data && <><div className="trend-hero"><span>Casos registrados en la base de datos</span><div><strong>{totalCasos.toLocaleString("es-PE")}</strong><b>{data.casosPorAnio.length} años</b></div><small>Fuente: vigilancia abierta de dengue 2000–2025</small></div>
     <div className="chart-card"><div className="chart-head"><div><b>Evolución histórica real</b><span>Registros de dengue por año</span></div></div><DataLineChart values={data.casosPorAnio}/><div className="chart-legend"><span><i/>Casos registrados en Neon</span></div></div>
     <div className="chart-card"><div className="chart-head"><div><b>Casos por departamento</b><span>Conteo de registros epidemiológicos</span></div></div><div className="bar-chart">{data.casosPorDepartamento.slice(0, 8).map((item) => { const maximum = data.casosPorDepartamento[0]?.casos || 1; return <div key={item.departamento}><span>{item.departamento}</span><i><em style={{width: `${(item.casos / maximum) * 100}%`}}/></i><b>{item.casos.toLocaleString("es-PE")}</b></div>; })}</div></div></>}
     </div><BottomNav screen="trends" go={go}/></div>;
}

function DataLineChart({ values }: { values: Array<{ anio: number; casos: number }> }) {
  if (!values.length) return <div className="info-strip"><span>i</span><p>No hay registros para graficar.</p></div>;
  const maximum = Math.max(...values.map((item) => item.casos), 1);
  const points = values.map((item, index) => {
    const x = 35 + (index * 285) / Math.max(values.length - 1, 1);
    const y = 125 - (item.casos / maximum) * 105;
    return `${x},${y}`;
  }).join(" ");
  return <svg className="line-chart" viewBox="0 0 330 150" role="img" aria-label="Casos de dengue por año">
    <g className="grid-lines"><path d="M35 15v110M35 125h285M35 90h285M35 55h285M35 20h285"/></g>
    <polyline className="line main-line" points={points} fill="none"/>
    {values.map((item, index) => { const x = 35 + (index * 285) / Math.max(values.length - 1, 1); const y = 125 - (item.casos / maximum) * 105; return <circle key={item.anio} cx={x} cy={y} r="3"><title>{item.anio}: {item.casos} casos</title></circle>; })}
    <g className="axis"><text x="32" y="144">{values[0].anio}</text><text x="280" y="144">{values[values.length - 1].anio}</text></g>
  </svg>;
}

const articles = [
  { title: "Elimina los criaderos", tag: "Prevención", desc: "Acciones sencillas para evitar agua acumulada en casa.", image: true },
  { title: "Reconoce los síntomas", tag: "Salud", desc: "Identifica las señales frecuentes y cuándo pedir ayuda.", color: "orange" },
  { title: "Señales de alarma", tag: "Importante", desc: "Conoce cuándo acudir inmediatamente a un centro de salud.", color: "red" },
  { title: "¿Qué es el dengue?", tag: "Aprende", desc: "Información clara sobre transmisión y prevención.", color: "blue" },
];

function Learn({ go }: { go: (s: Screen) => void }) {
  return <div className="phone-page"><Header title="Infórmate" onBack={() => go("home")}/><div className="screen-content learn-screen"><div className="search-box"><Icon name="search" size={19}/><input placeholder="Buscar temas de prevención..."/></div><div className="featured-article" onClick={() => go("article")}><img src="/dengue-prevention.png" alt="Trabajadora de salud elimina agua de un recipiente"/><div><span>GUÍA DESTACADA</span><h2>7 acciones para prevenir el dengue</h2><button>Leer guía <Icon name="arrow" size={17}/></button></div></div><div className="section-title"><h3>Aprende y previene</h3><span>Ver todo</span></div><div className="article-list">{articles.slice(1).map((a,i) => <button key={a.title} onClick={() => go("article")}><div className={`article-thumb ${a.color}`}><Icon name={i === 0 ? "mosquito" : i === 1 ? "shield" : "book"} size={28}/></div><div><span>{a.tag}</span><b>{a.title}</b><p>{a.desc}</p></div><Icon name="arrow" size={18}/></button>)}</div></div><BottomNav screen="learn" go={go}/></div>;
}

function Article({ go }: { go: (s: Screen) => void }) {
  return <div className="phone-page"><Header title="Guía de prevención" onBack={() => go("learn")}/><article className="article-detail"><img src="/dengue-prevention.png" alt="Prevención comunitaria del dengue"/><div className="article-body"><span className="article-tag">PREVENCIÓN</span><h1>7 acciones para prevenir el dengue en casa</h1><p className="lead">El mosquito se reproduce en recipientes con agua. Una revisión semanal puede proteger a toda tu familia.</p><div className="tip-list">{["Tapa los recipientes donde almacenas agua.", "Lava y cepilla tanques y baldes cada semana.", "Elimina objetos que puedan acumular lluvia.", "Cambia diariamente el agua de floreros y mascotas."].map((t,i) => <div key={t}><span>{i+1}</span><p>{t}</p></div>)}</div><div className="medical-note"><Icon name="shield"/><p><b>Recuerda:</b> ante fiebre, dolor intenso o sangrado, acude al establecimiento de salud. No te automediques.</p></div></div></article><BottomNav screen="article" go={go}/></div>;
}

function Assistant({ go }: { go: (s: Screen) => void }) {
  const [messages, setMessages] = useState<string[]>([]);
  const [text, setText] = useState("");
  const send = () => { if (text.trim()) { setMessages([...messages, text]); setText(""); }};
  return <div className="phone-page assistant-page"><Header title="Asistente Rupa" onBack={() => go("home")} action={<div className="online-dot">En línea</div>}/><div className="chat-body"><div className="assistant-intro"><div className="ai-avatar"><Icon name="spark"/></div><b>Hola, soy Rupa</b><p>Puedo ayudarte a usar la app y resolver dudas generales sobre prevención del dengue.</p></div><div className="message bot">¿Qué te gustaría saber hoy?<span>10:24</span></div><div className="suggestions">{["¿Cómo reporto un caso?", "¿Qué significa riesgo alto?", "Síntomas del dengue"].map(s => <button key={s} onClick={() => setText(s)}>{s}</button>)}</div>{messages.map((m,i) => <div key={i}><div className="message user">{m}<span>Ahora</span></div><div className="message bot">Gracias por tu consulta. Puedo brindarte orientación preventiva, pero no reemplazo a un profesional de salud.<span>Ahora</span></div></div>)}</div><div className="chat-input"><input value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === "Enter" && send()} placeholder="Escribe tu pregunta..."/><button onClick={send}><Icon name="send" size={19}/></button></div></div>;
}

function Profile({ go }: { go: (s: Screen) => void }) {
  return <div className="phone-page"><Header title="Mi perfil" onBack={() => go("home")}/><div className="screen-content"><div className="profile-card"><div className="avatar xl">AM</div><button className="camera-btn"><Icon name="camera" size={15}/></button><h2>Ana Mendoza</h2><span>Cuenta ciudadana verificada</span><div className="profile-data"><div><span>DNI</span><b>•••• 4821</b></div><div><span>Correo</span><b>ana.mendoza@email.pe</b></div></div></div><div className="profile-menu"><button><Icon name="user"/><span><b>Editar perfil</b><small>Actualiza tus datos personales</small></span><Icon name="arrow"/></button><button onClick={() => go("reports")}><Icon name="chart"/><span><b>Mis reportes</b><small>3 reportes · 1 en revisión</small></span><span className="menu-count">3</span><Icon name="arrow"/></button><button><Icon name="shield"/><span><b>Seguridad</b><small>Cambiar contraseña</small></span><Icon name="arrow"/></button></div><button className="logout-btn" onClick={() => go("login")}><Icon name="logout"/> Cerrar sesión</button><p className="version">Rupa Unquy · Versión 1.0 prototipo</p></div></div>;
}

function Reports({ go }: { go: (s: Screen) => void }) {
  const [selected, setSelected] = useState<number | null>(null);
  const reports = [{id:"RU-2048",date:"14 may 2025",place:"S. J. Lurigancho",status:"En revisión",type:"review"},{id:"RU-1832",date:"02 may 2025",place:"S. J. Lurigancho",status:"Recibido",type:"received"},{id:"RU-1604",date:"18 abr 2025",place:"Comas",status:"Enviado",type:"sent"}];
  return <div className="phone-page"><Header title="Mis reportes" onBack={() => selected === null ? go("profile") : setSelected(null)}/><div className="screen-content">{selected === null ? <><div className="report-count"><b>3 reportes enviados</b><span>Últimos 90 días</span></div><div className="reports-list">{reports.map((r,i) => <button onClick={() => setSelected(i)} key={r.id}><div className="report-status-icon"><Icon name="mosquito"/></div><div><span>{r.id} · {r.date}</span><b>{r.place}</b><small>Fiebre alta, dolor muscular +2</small></div><em className={r.type}>{r.status}</em><Icon name="arrow" size={18}/></button>)}</div></> : <div className="report-detail"><div className="report-detail-head"><span>Reporte {reports[selected].id}</span><em className={reports[selected].type}>{reports[selected].status}</em><h2>Posible caso de dengue</h2><p>{reports[selected].date} · 10:35 a. m.</p></div><div className="detail-section"><span>Ubicación</span><b><Icon name="pin" size={18}/> Av. Próceres 1250, San Juan de Lurigancho</b></div><div className="detail-section"><span>Síntomas reportados</span><div className="tag-cloud"><i>Fiebre alta</i><i>Dolor muscular</i><i>Náuseas</i></div></div><div className="admin-response"><span>Respuesta del equipo de vigilancia</span><p>Hemos recibido tu reporte. Un especialista está revisando la información. Si los síntomas empeoran, acude al centro de salud más cercano.</p><small>Respondido hoy · 12:08 p. m.</small></div></div>}</div></div>;
}

const adminNav = [["home","Resumen"],["chart","Reportes"],["pin","Mapa de riesgo"],["cloud","Análisis climático y tendencias"],["bell","Alertas tempranas"],["users","Usuarios"]];

function Admin({ logout }: { logout: () => void }) {
  const [section, setSection] = useState("Resumen");
  const [selected, setSelected] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const reports = [["María Torres","San Juan de Lurigancho","Fiebre, dolor ocular","En revisión"],["Luis Paredes","Comas","Fiebre, náuseas","Pendiente"],["Rosa Huamán","Carabayllo","Dolor muscular, fiebre","Recibido"],["Jorge Díaz","Ate","Erupciones, fiebre","Pendiente"]];
  return <div className="admin-shell"><div className={`sidebar-backdrop ${menuOpen ? "visible" : ""}`} onClick={() => setMenuOpen(false)}/><aside className={`admin-sidebar ${menuOpen ? "open" : ""}`}><div className="sidebar-top"><Logo/><button className="sidebar-close" onClick={() => setMenuOpen(false)}>×</button></div><div className="admin-org"><Icon name="shield"/><span><small>Institución</small><b>DIRIS Lima Centro</b></span></div><nav>{adminNav.map(([icon,label]) => <button className={section === label ? "active" : ""} onClick={() => {setSection(label); setSelected(false); setMenuOpen(false);}} key={label}><Icon name={icon}/><span>{label}</span>{label === "Reportes" && <i>8</i>}</button>)}</nav><div className="admin-user"><div className="avatar small">JR</div><span><b>Javier Rojas</b><small>Administrador</small></span><button onClick={logout}><Icon name="logout" size={19}/></button></div></aside><main className="admin-main"><header><button className="admin-menu-button" onClick={() => setMenuOpen(true)} aria-label="Abrir menú"><Icon name="menu"/></button><div><span>Panel administrativo</span><h1>{section}</h1></div><div className="admin-header-actions"><div className="last-update">Última actualización <b>Hoy, 10:15</b></div><button className="icon-btn notification"><Icon name="bell"/><i/></button></div></header>
    {section === "Resumen" && <div className="admin-content"><div className="welcome-banner"><div><span>Martes, 14 de mayo</span><h2>Buenos días, Javier</h2><p>Esta es la situación general de los reportes ciudadanos.</p></div><Icon name="shield" size={52}/></div><div className="stat-cards">{[["Reportes totales","248","+12%","blue"],["Pendientes","8","Requieren atención","orange"],["Revisados","196","79% del total","green"],["Distritos activos","14","Lima Metropolitana","purple"]].map(([l,v,s,c]) => <div className={c} key={l}><span>{l}</span><strong>{v}</strong><small>{s}</small><Icon name={l === "Distritos activos" ? "pin" : "chart"}/></div>)}</div><div className="admin-grid"><div className="admin-card wide-card"><div className="admin-card-head"><div><b>Evolución de reportes</b><span>Últimos 30 días</span></div><select><option>30 días</option><option>7 días</option></select></div><LineChart/></div><div className="admin-card"><div className="admin-card-head"><div><b>Por nivel de riesgo</b><span>Reportes clasificados</span></div></div><div className="donut"><div><strong>248</strong><span>Total</span></div></div><div className="donut-legend"><span><i/>Crítico <b>18</b></span><span><i/>Alto <b>74</b></span><span><i/>Medio <b>96</b></span><span><i/>Bajo <b>60</b></span></div></div></div><div className="admin-card"><div className="admin-card-head"><div><b>Reportes recientes</b><span>Actividad ciudadana en tiempo real</span></div><button onClick={() => setSection("Reportes")}>Ver todos</button></div><ReportTable rows={reports.slice(0,3)} onSelect={() => {setSection("Reportes");setSelected(true);}}/></div></div>}
    {section === "Reportes" && <div className="admin-content">{selected ? <AdminReportDetail back={() => setSelected(false)}/> : <><div className="toolbar"><div className="search-box"><Icon name="search"/><input placeholder="Buscar por nombre, DNI o ubicación"/></div><select><option>Todos los estados</option><option>Pendiente</option><option>En revisión</option></select><input type="date" defaultValue="2025-05-14"/><button className="primary">Exportar</button></div><div className="admin-card"><ReportTable rows={reports} onSelect={() => setSelected(true)}/></div></>}</div>}
    {section === "Mapa de riesgo" && <div className="admin-content"><div className="module-intro"><div><span>VIGILANCIA EPIDEMIOLÓGICA</span><h2>Distribución territorial de casos</h2><p>Concentración de reportes ciudadanos y clasificación de riesgo por distrito.</p></div><div className="risk-key"><span><i/>Bajo</span><span><i/>Medio</span><span><i/>Alto</span><span><i/>Crítico</span></div></div><div className="admin-map-layout"><div className="admin-map"><MapGraphic/><div className="cluster c1">12</div><div className="cluster c2">7</div><div className="cluster c3">4</div><button className="case-marker m1"><Icon name="pin" size={16}/></button><button className="case-marker m2"><Icon name="pin" size={16}/></button><button className="case-marker m3"><Icon name="pin" size={16}/></button></div><div className="admin-card map-panel"><b>Concentración de reportes</b><p>Selecciona una zona o marcador para revisar sus reportes asociados.</p>{[["S. J. Lurigancho","18 reportes","Alto"],["Comas","11 reportes","Medio"],["Carabayllo","7 reportes","Medio"]].map(x => <button key={x[0]}><i/><span><b>{x[0]}</b><small>{x[1]}</small></span><em>{x[2]}</em></button>)}</div></div></div>}
    {section === "Análisis climático y tendencias" && <div className="admin-content climate-analysis"><div className="module-intro"><div><span>CONDICIONES AMBIENTALES Y EPIDEMIOLOGÍA</span><h2>Análisis climático y tendencias</h2><p>Relaciona condiciones ambientales con el comportamiento histórico. El mapa climático no representa niveles de riesgo.</p></div></div><div className="toolbar climate-filters"><select><option>Departamento: Lima</option><option>Piura</option></select><select><option>Provincia: Lima</option></select><select><option>Distrito: S. J. Lurigancho</option><option>Comas</option></select><select><option>Periodo: 12 meses</option><option>Últimos 10 años</option></select><input type="date" defaultValue="2025-05-14"/><button className="primary">Aplicar filtros</button></div><div className="climate-overview"><div className="admin-card admin-climate-map"><div className="admin-card-head"><div><b>Mapa climático</b><span>Temperatura estimada por zonas · no representa riesgo epidemiológico</span></div><b className="environment-label">AMBIENTAL</b></div><div className="map-frame"><MapGraphic climate/></div><div className="legend temperature"><span><i/>18 °C</span><span><i/>22 °C</span><span><i/>26 °C</span><span><i/>30 °C+</span></div></div><div className="admin-card zone-climate"><div className="admin-card-head"><div><b>San Juan de Lurigancho</b><span>Lima, Lima · actualización 10:15</span></div></div><div className="current-weather"><strong>29°</strong><div><b>Parcialmente nublado</b><span>Humedad relativa 68%</span></div><Icon name="cloud" size={35}/></div><div className="forecast-admin"><div><span>Mañana</span><b>24°</b></div><div><span>Tarde</span><b>29°</b></div><div><span>Noche</span><b>22°</b></div></div><div className="climate-note"><Icon name="spark" size={18}/><p><b>Predicción para mañana</b> Condiciones cálidas con humedad moderada. Valores demostrativos.</p></div></div></div><div className="analysis-heading"><div><span>ANÁLISIS EPIDEMIOLÓGICO</span><h3>Tendencias del dengue</h3></div><div className="unusual-alert"><b>Incremento inusual</b><span>+12.4% frente al promedio habitual</span></div></div><div className="admin-grid"><div className="admin-card wide-card"><div className="admin-card-head"><div><b>Evolución histórica y predicción</b><span>Casos por año · línea segmentada representa proyección</span></div></div><LineChart/><div className="chart-legend"><span><i/>Casos históricos</span><span><i/>Promedio / predicción</span></div></div><div className="admin-card"><div className="admin-card-head"><div><b>Casos por distrito</b><span>Comparación del periodo</span></div></div><div className="bar-chart">{[["SJL",88],["Comas",66],["Ate",54],["VMT",42]].map(([n,v]) => <div key={n}><span>{n}</span><i><em style={{width:`${v}%`}}/></i><b>{v}</b></div>)}</div></div></div></div>}
    {section === "Usuarios" && <div className="admin-content"><div className="stat-cards users-stats"><div className="blue"><span>Usuarios registrados</span><strong>1,842</strong><small>+64 este mes</small></div><div className="purple"><span>Administradores</span><strong>24</strong><small>5 instituciones</small></div><div className="orange"><span>Solicitudes pendientes</span><strong>6</strong><small>Requieren verificación</small></div></div><div className="admin-card"><div className="admin-card-head"><div><b>Solicitudes administrativas</b><span>Documentos pendientes de validar</span></div></div><ReportTable rows={[["Carlos Ramos","MINSA Lima","Acreditación adjunta","Pendiente"],["Lucía Salazar","Centro de Salud SJL","DNI verificado","Pendiente"]]} onSelect={() => {}}/></div></div>}
    {section === "Alertas tempranas" && <div className="admin-content"><EarlyWarningDashboard/></div>}
  </main></div>;
}

function ReportTable({ rows, onSelect }: { rows: string[][]; onSelect: () => void }) {
  return <div className="table-wrap"><table><thead><tr><th>Ciudadano</th><th>Ubicación</th><th>Detalle</th><th>Estado</th><th/></tr></thead><tbody>{rows.map((r,i) => <tr key={i} onClick={onSelect}><td><div className="table-user">{r[0].split(" ").map(x => x[0]).join("").slice(0,2)}<span><b>{r[0]}</b><small>DNI •••• {4821+i*137}</small></span></div></td><td>{r[1]}</td><td>{r[2]}</td><td><em className={r[3] === "Pendiente" ? "pending" : r[3] === "Recibido" ? "received" : "review"}>{r[3]}</em></td><td><button><Icon name="arrow" size={18}/></button></td></tr>)}</tbody></table></div>;
}

function AdminReportDetail({ back }: { back: () => void }) {
  const [received, setReceived] = useState(false);
  return <div className="admin-detail"><button className="back-link" onClick={back}><Icon name="back" size={18}/> Volver a reportes</button><div className="detail-title"><div><span>REPORTE #RU-2048</span><h2>Posible caso de dengue</h2><p>Enviado el 14 de mayo de 2025 · 10:35</p></div><em className={received ? "received" : "review"}>{received ? "Recibido" : "En revisión"}</em></div><div className="admin-detail-grid"><div className="admin-card"><h3>Información del ciudadano</h3><div className="citizen"><div className="avatar">MT</div><div><b>María Torres</b><span>DNI •••• 4821 · maria@email.pe</span></div></div><h3>Datos del reporte</h3><dl><div><dt>Ubicación</dt><dd>Av. Próceres 1250, San Juan de Lurigancho</dd></div><div><dt>Persona afectada</dt><dd>Familiar</dd></div><div><dt>Inicio de síntomas</dt><dd>12 de mayo de 2025</dd></div><div><dt>Síntomas</dt><dd>Fiebre alta, dolor detrás de los ojos, dolor muscular, náuseas</dd></div><div><dt>Comentarios</dt><dd>Los síntomas comenzaron por la noche y la fiebre continúa.</dd></div></dl></div><div><div className="admin-card mini-map-card"><MapGraphic/><button><Icon name="pin" size={17}/> Abrir ubicación</button></div><div className="admin-card response-box"><h3>Responder al ciudadano</h3><textarea rows={4} placeholder="Escribe una orientación o comentario..."/><label><input type="checkbox" defaultChecked/> Notificar al ciudadano</label><div className="button-row"><button className="secondary" onClick={() => setReceived(true)}>Marcar recibido</button><button className="primary" onClick={() => setReceived(true)}>Enviar respuesta</button></div></div></div></div></div>;
}

export default function App() {
  const [screen, setScreen] = useState<Screen>("login");
  const [reportOpen, setReportOpen] = useState(false);
  const go = (s: Screen) => { setScreen(s); window.scrollTo(0, 0); };
  if (screen === "admin") return <Admin logout={() => go("login")}/>;
  return <>
    {screen === "login" && <Login go={go} login={admin => go(admin ? "admin" : "home")}/>}
    {screen === "register" && <Register go={go}/>}
    {screen === "home" && <Home go={go} openReport={() => setReportOpen(true)}/>}
    {screen === "climate" && <Climate go={go}/>}
    {screen === "risk" && <Risk go={go}/>}
    {screen === "trends" && <Trends go={go}/>}
    {screen === "learn" && <Learn go={go}/>}
    {screen === "article" && <Article go={go}/>}
    {screen === "assistant" && <Assistant go={go}/>}
    {screen === "profile" && <Profile go={go}/>}
    {screen === "reports" && <Reports go={go}/>}
    {reportOpen && <ReportModal close={() => setReportOpen(false)}/>}
  </>;
}
