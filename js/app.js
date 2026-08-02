/* ============================================================================
   app.js — the React application.
   Loaded by index.html as <script type="text/babel" src="js/app.js">, so
   Babel Standalone compiles this file's JSX in the browser before it runs.

   File map (search these labels to navigate):
     1. CONFIG            — API key + endpoints
     2. useWeather HOOK    — data fetching + state, reused by the whole app
     3. SMALL COMPONENTS   — Header, StatusBanner, CurrentCard
     4. TemperatureChart   — Chart.js wrapped as a React component
     5. DaysStrip          — 5-day outlook cards
     6. App                — wires everything together and mounts to #root
   ============================================================================ */

const { useState, useEffect, useRef, useCallback } = React;

/* ============================================================================
   1. CONFIG
   ============================================================================
   NOTE ON THE API KEY: this key lives in client-side code, so it's visible
   to anyone who views the page source or the Network tab. That's fine for
   a personal project or local demo, but once this site is hosted publicly,
   anyone can copy the key and use your API quota. The fix is to put a tiny
   backend (a serverless function works well) in front of OpenWeather: the
   browser calls your backend, your backend calls OpenWeather with the key,
   and the key never ships to the client. Keeping it here for now so the
   site works immediately with no server to set up. */
const API_KEY = "421a6d20b27ab0e4713a6daafebcdc3c";
const CURRENT_URL  = "https://api.openweathermap.org/data/2.5/weather";
const FORECAST_URL = "https://api.openweathermap.org/data/2.5/forecast";

const degSymbol = (unit) => (unit === "metric" ? "°C" : "°F");
const windUnit  = (unit) => (unit === "metric" ? "m/s" : "mph");

/* ============================================================================
   2. useWeather — custom hook owning all data-fetching state for a given
   { query, unit } pair. Re-runs automatically whenever either changes.
   ============================================================================ */
function useWeather(query, unit) {
  const [current, setCurrent] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!query) return;

    // Guards against a race condition: if the user searches a new city
    // before the previous request resolves, the stale response is ignored.
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const buildUrl = (base) => {
          const url = new URL(base);
          if (query.type === "city") {
            url.searchParams.set("q", query.value);
          } else {
            url.searchParams.set("lat", query.value.lat);
            url.searchParams.set("lon", query.value.lon);
          }
          url.searchParams.set("units", unit);
          url.searchParams.set("appid", API_KEY);
          return url;
        };

        // Current conditions + forecast fetched in parallel, not sequentially.
        const [curRes, fcRes] = await Promise.all([
          fetch(buildUrl(CURRENT_URL)),
          fetch(buildUrl(FORECAST_URL)),
        ]);

        if (!curRes.ok) {
          const body = await curRes.json().catch(() => ({}));
          throw new Error(body.message || `Request failed (${curRes.status})`);
        }
        if (!fcRes.ok) {
          const body = await fcRes.json().catch(() => ({}));
          throw new Error(body.message || `Request failed (${fcRes.status})`);
        }

        const [curData, fcData] = await Promise.all([curRes.json(), fcRes.json()]);

        if (!cancelled) {
          setCurrent(curData);
          setForecast(fcData);
        }
      } catch (err) {
        if (!cancelled) setError(err.message || "Something went wrong — try another city.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; }; // cleanup: invalidate this run if a new one starts
  }, [query, unit]);

  return { current, forecast, loading, error };
}

/* ============================================================================
   3. SMALL COMPONENTS
   ============================================================================ */

/* Header: brand + search form + geolocation + unit toggle. Reports user
   actions up via props rather than owning app-level state itself. */
function Header({ onSearch, onLocate, unit, onToggleUnit }) {
  const [input, setInput] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    const city = input.trim();
    if (!city) return;
    onSearch(city);
  };

  return (
    <header className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
      <div className="brand fs-4 d-flex align-items-center gap-2">
        <span className="dot"></span> Isobar
      </div>

      <form className="input-group flex-grow-1" style={{ maxWidth: 420, minWidth: 220 }} onSubmit={handleSubmit}>
        <input
          type="text"
          className="form-control"
          placeholder="Search a city…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          aria-label="City name"
        />
        <button className="btn btn-sun" type="submit">Search</button>
      </form>

      <div className="d-flex gap-2">
        <button className="btn btn-outline-light" type="button" onClick={onLocate} title="Use my location">
          📍 Locate
        </button>
        <button className="btn btn-outline-light" type="button" onClick={onToggleUnit} title="Toggle °C / °F">
          {degSymbol(unit)}
        </button>
      </div>
    </header>
  );
}

/* StatusBanner: Bootstrap spinner while loading, Bootstrap alert on error,
   nothing otherwise — safe to render unconditionally from the parent. */
function StatusBanner({ loading, error }) {
  if (loading) {
    return (
      <div className="d-flex align-items-center gap-2 text-cloud-dim mb-3">
        <div className="spinner-border spinner-border-sm text-warning" role="status" aria-hidden="true"></div>
        <span>Fetching weather…</span>
      </div>
    );
  }
  if (error) {
    return <div className="alert alert-danger mb-3" role="alert">{error}</div>;
  }
  return null;
}

/* CurrentCard: hero panel — city, date, temperature, condition, plus the
   4 stat "gauges" (humidity/wind/pressure/visibility). */
function CurrentCard({ data, unit }) {
  if (!data) return null;

  const dateStr = new Date().toLocaleDateString(undefined, {
    weekday: "long", month: "long", day: "numeric",
  });

  const stats = [
    { label: "Humidity", value: `${data.main.humidity}%` },
    { label: "Wind", value: `${data.wind.speed} ${windUnit(unit)}` },
    { label: "Pressure", value: `${data.main.pressure} hPa` },
    { label: "Visibility", value: data.visibility != null ? `${(data.visibility / 1000).toFixed(1)} km` : "—" },
  ];

  return (
    <div className="card card-sky text-light p-4 mb-4">
      <div className="row g-4 align-items-center">
        <div className="col-12 col-lg-7">
          <div className="city-display">{data.name}{data.sys?.country ? `, ${data.sys.country}` : ""}</div>
          <div className="text-cloud-dim small mb-2">{dateStr}</div>
          <div className="d-flex align-items-end gap-3 mt-2">
            <div className="temp-display">{Math.round(data.main.temp)}{degSymbol(unit)}</div>
            <div className="pb-2">
              <div className="text-capitalize fw-medium">{data.weather?.[0]?.description || "—"}</div>
              <div className="mono text-cloud-dim small">feels like {Math.round(data.main.feels_like)}{degSymbol(unit)}</div>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-5">
          <div className="row row-cols-2 g-2">
            {stats.map((s) => (
              <div className="col" key={s.label}>
                <div className="card card-sky-soft p-2 px-3 h-100">
                  <div className="text-uppercase text-cloud-dim" style={{ fontSize: ".7rem", letterSpacing: ".06em" }}>
                    {s.label}
                  </div>
                  <div className="mono text-rain fs-6 mt-1">{s.value}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   4. TemperatureChart — wraps Chart.js (an imperative, non-React library)
   using refs + useEffect: canvasRef points at the DOM node, chartRef holds
   the live Chart instance across re-renders, and useEffect is where React's
   data (forecast/unit) gets synchronized into that outside world.
   ============================================================================ */
function TemperatureChart({ forecast, unit }) {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);

  useEffect(() => {
    if (!forecast || !canvasRef.current) return;

    const points = forecast.list;
    const labels = points.map((p) =>
      new Date(p.dt * 1000).toLocaleString(undefined, { weekday: "short", hour: "numeric" })
    );
    const temps = points.map((p) => Math.round(p.main.temp * 10) / 10);

    // Destroy the previous chart first, or Chart.js stacks canvases on
    // every re-render instead of replacing the old one.
    if (chartRef.current) chartRef.current.destroy();

    chartRef.current = new Chart(canvasRef.current, {
      type: "line",
      data: {
        labels,
        datasets: [{
          label: `Temperature (${degSymbol(unit)})`,
          data: temps,
          borderColor: "#f4a340",
          backgroundColor: "rgba(244,163,64,0.15)",
          pointRadius: 0,
          tension: 0.35,
          fill: true,
          borderWidth: 2,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: { backgroundColor: "#0f2440", titleColor: "#eef2f8", bodyColor: "#eef2f8", borderColor: "#24405f", borderWidth: 1 },
        },
        scales: {
          x: { ticks: { color: "#a7b6cc", maxTicksLimit: 8, autoSkip: true }, grid: { color: "rgba(36,64,95,0.4)" } },
          y: { ticks: { color: "#a7b6cc", callback: (v) => `${v}°` }, grid: { color: "rgba(36,64,95,0.4)" } },
        },
      },
    });

    // Cleanup: destroy the chart on unmount or before the effect re-runs.
    return () => { if (chartRef.current) chartRef.current.destroy(); };
  }, [forecast, unit]);

  if (!forecast) return null;

  return (
    <div className="card card-sky text-light p-4 mb-4">
      <h2 className="fs-6 fw-semibold mb-0">Temperature forecast</h2>
      <div className="text-cloud-dim small mb-3">Next 5 days, in 3-hour steps</div>
      <div className="chart-holder">
        <canvas ref={canvasRef}></canvas>
      </div>
    </div>
  );
}

/* ============================================================================
   5. DaysStrip — 5-day outlook. Groups the forecast's 3-hour entries by
   calendar date and takes the min/max temp for each day.
   ============================================================================ */
function DaysStrip({ forecast }) {
  if (!forecast) return null;

  const byDate = {};
  forecast.list.forEach((p) => {
    const key = new Date(p.dt * 1000).toDateString();
    if (!byDate[key]) byDate[key] = { min: p.main.temp, max: p.main.temp, dt: p.dt };
    byDate[key].min = Math.min(byDate[key].min, p.main.temp);
    byDate[key].max = Math.max(byDate[key].max, p.main.temp);
  });
  const days = Object.values(byDate).slice(0, 5);

  return (
    <div className="card card-sky text-light p-4 mb-4">
      <h2 className="fs-6 fw-semibold mb-0">5-day outlook</h2>
      <div className="text-cloud-dim small mb-3">Daily high / low</div>
      <div className="row row-cols-5 g-2 text-center">
        {days.map((d) => (
          <div className="col" key={d.dt}>
            <div className="card card-sky-soft p-2">
              <div className="text-cloud-dim small">
                {new Date(d.dt * 1000).toLocaleDateString(undefined, { weekday: "short" })}
              </div>
              <div className="mono mt-1">
                <span className="text-warning">{Math.round(d.max)}°</span>{" "}
                <span className="text-rain">{Math.round(d.min)}°</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ============================================================================
   6. App — top-level component. Owns { query, unit } (what to show),
   delegates fetching to useWeather (how to get it), and lays out the
   child components with Bootstrap's container/grid classes.
   ============================================================================ */
function App() {
  // Default city so the page shows real data immediately on first load.
  const [query, setQuery] = useState({ type: "city", value: "Dhaka" });
  const [unit, setUnit] = useState("metric"); // "metric" = °C, "imperial" = °F

  const { current, forecast, loading, error } = useWeather(query, unit);

  const handleSearch = useCallback((city) => {
    setQuery({ type: "city", value: city });
  }, []);

  const handleLocate = useCallback(() => {
    if (!navigator.geolocation) {
      alert("Geolocation isn't supported in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => setQuery({ type: "coords", value: { lat: pos.coords.latitude, lon: pos.coords.longitude } }),
      () => alert("Couldn't access your location — check browser permissions.")
    );
  }, []);

  const handleToggleUnit = useCallback(() => {
    setUnit((u) => (u === "metric" ? "imperial" : "metric"));
  }, []);

  return (
    <div className="container py-4 py-md-5" style={{ maxWidth: 960 }}>
      <Header onSearch={handleSearch} onLocate={handleLocate} unit={unit} onToggleUnit={handleToggleUnit} />
      <StatusBanner loading={loading} error={error} />
      {!error && (
        <React.Fragment>
          <CurrentCard data={current} unit={unit} />
          <TemperatureChart forecast={forecast} unit={unit} />
          <DaysStrip forecast={forecast} />
        </React.Fragment>
      )}
      <footer className="text-center text-cloud-dim small mt-4">
        Weather data from <a href="https://openweathermap.org/" target="_blank" rel="noopener" className="text-rain">OpenWeather</a>
      </footer>
    </div>
  );
}

// Mount the React tree into <div id="root"> (declared in index.html).
const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(<App />);