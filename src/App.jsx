import React, { useState, useEffect, useRef } from "react";
import store from "./store";

// ── Design tokens: "locker-room scoreboard" ──────────────────────────
const C = {
  bg: "#F0EFEA", ink: "#16171B", card: "#FFFFFF", dark: "#16171B",
  amber: "#FFC400", muted: "#6E6E68", line: "#DCDBD3",
  protein: "#FF5A3C", carbs: "#FFB020", fat: "#7C6BFF", fiber: "#20A18E", sugar: "#F04E98",
  good: "#20A18E", ok: "#FFB020", off: "#FF5A3C",
};

const GOALS = {
  cut:      { label: "Cutting",  note: "losing fat, keeping muscle" },
  maintain: { label: "Maintain", note: "holding steady" },
  bulk:     { label: "Bulking",  note: "building muscle" },
};

const todayKey = () => new Date().toISOString().slice(0, 10);
const shiftDay = (key, delta) => {
  const d = new Date(key + "T00:00:00");
  d.setDate(d.getDate() + delta);
  return d.toISOString().slice(0, 10);
};
const prettyDay = (key) => {
  const d = new Date(key + "T00:00:00");
  if (key === todayKey()) return "Today";
  if (key === shiftDay(todayKey(), -1)) return "Yesterday";
  return d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
};

const getLocation = () =>
  new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 60000 }
    );
  });

export default function App() {
  const [goal, setGoal] = useState("cut");
  const [target, setTarget] = useState(2000);
  const [selectedDate, setSelectedDate] = useState(todayKey());
  const [meals, setMeals] = useState([]);
  const [dayView, setDayView] = useState("calories");
  const [image, setImage] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [logging, setLogging] = useState(false);
  const [error, setError] = useState(null);
  const fileRef = useRef(null);

  useEffect(() => {
    const s = store.get("settings");
    if (s) { if (s.goal) setGoal(s.goal); if (s.target) setTarget(s.target); }
  }, []);

  useEffect(() => {
    setMeals(store.get(`meals:${selectedDate}`) || []);
  }, [selectedDate]);

  const saveSettings = (next) => store.set("settings", { goal, target, ...next });
  const writeDay = (dateKey, list) => store.set(`meals:${dateKey}`, list);

  const onPick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null); setAnalysis(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      const media_type = dataUrl.substring(dataUrl.indexOf(":") + 1, dataUrl.indexOf(";"));
      setImage({ dataUrl, media_type });
    };
    reader.readAsDataURL(file);
  };

  const analyze = async () => {
    if (!image) return;
    setLoading(true); setError(null); setAnalysis(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          base64: image.dataUrl.split(",")[1],
          media_type: image.media_type,
          goal, target,
        }),
      });
      if (!res.ok) throw new Error("bad response");
      setAnalysis(await res.json());
    } catch (e) {
      setError("Couldn't read that plate. Try a clearer, top-down photo in good light.");
    } finally { setLoading(false); }
  };

  const logMeal = async () => {
    if (!analysis) return;
    setLogging(true);
    const location = await getLocation();
    const now = new Date();
    const entry = {
      id: Date.now(),
      date: todayKey(),
      time: now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
      loggedAt: now.toISOString(),
      location,
      items: analysis.items || [],
      total: analysis.total || {},
      goalFit: analysis.goalFit,
    };
    const next = [entry, ...(store.get(`meals:${todayKey()}`) || [])];
    writeDay(todayKey(), next);
    setSelectedDate(todayKey());
    setMeals(next);
    setImage(null); setAnalysis(null); setLogging(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  const removeMeal = (id) => {
    const next = meals.filter((m) => m.id !== id);
    setMeals(next);
    writeDay(selectedDate, next);
  };

  const sum = (k) => meals.reduce((a, m) => a + (m.total?.[k] || 0), 0);
  const day = { calories: sum("calories"), protein: sum("protein"), carbs: sum("carbs"), fat: sum("fat"), fiber: sum("fiber"), sugar: sum("sugar") };
  const isToday = selectedDate === todayKey();

  return (
    <div style={{ background: C.bg, color: C.ink, minHeight: "100%", fontFamily: "Inter, system-ui, sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700;800&family=Inter:wght@400;500;600&display=swap');
        .disp { font-family: 'Barlow Condensed', sans-serif; letter-spacing: .01em; }
        .tap { transition: transform .06s ease, opacity .15s ease; }
        .tap:active { transform: scale(.97); }
        input[type=number]:focus { outline: 2px solid ${C.amber}; outline-offset: 1px; }
      `}</style>

      <div style={{ maxWidth: 520, margin: "0 auto", padding: "22px 18px 40px" }}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 18 }}>
          <h1 className="disp" style={{ fontSize: 34, fontWeight: 800, lineHeight: .95, textTransform: "uppercase", margin: 0 }}>Plate<br />Check</h1>
          <span className="disp" style={{ fontSize: 13, fontWeight: 600, color: C.muted, textTransform: "uppercase", letterSpacing: ".08em" }}>Post-gym fuel log</span>
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          <div style={{ flex: 1, background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, padding: "10px 12px" }}>
            <div style={{ fontSize: 11, color: C.muted, textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 6 }}>Goal</div>
            <div style={{ display: "flex", gap: 4 }}>
              {Object.keys(GOALS).map((g) => (
                <button key={g} className="tap" onClick={() => { setGoal(g); saveSettings({ goal: g }); }}
                  style={{ flex: 1, border: "none", borderRadius: 8, padding: "7px 0", cursor: "pointer",
                    fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: 14, textTransform: "uppercase",
                    background: goal === g ? C.ink : "transparent", color: goal === g ? C.amber : C.muted }}>
                  {GOALS[g].label}
                </button>
              ))}
            </div>
          </div>
          <div style={{ width: 118, background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, padding: "10px 12px" }}>
            <div style={{ fontSize: 11, color: C.muted, textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 6 }}>Daily kcal</div>
            <input type="number" value={target} onChange={(e) => setTarget(Number(e.target.value))} onBlur={() => saveSettings({ target })}
              className="disp" style={{ width: "100%", border: "none", background: "transparent", fontSize: 24, fontWeight: 700, color: C.ink }} />
          </div>
        </div>

        <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={onPick} style={{ display: "none" }} />
        {!image && (
          <button className="tap" onClick={() => fileRef.current?.click()}
            style={{ width: "100%", border: `2px dashed ${C.ink}`, borderRadius: 16, background: C.amber, padding: "34px 16px", cursor: "pointer", marginBottom: 16 }}>
            <div className="disp" style={{ fontSize: 26, fontWeight: 800, textTransform: "uppercase" }}>Snap your plate</div>
            <div style={{ fontSize: 13, color: C.ink, opacity: .7, marginTop: 2 }}>Top-down, good light works best</div>
          </button>
        )}

        {image && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ position: "relative", borderRadius: 16, overflow: "hidden", border: `1px solid ${C.line}` }}>
              <img src={image.dataUrl} alt="Your plate" style={{ width: "100%", display: "block", maxHeight: 300, objectFit: "cover" }} />
              <button className="tap" onClick={() => { setImage(null); setAnalysis(null); if (fileRef.current) fileRef.current.value = ""; }}
                style={{ position: "absolute", top: 10, right: 10, border: "none", borderRadius: 20, background: "rgba(22,23,27,.8)", color: "#fff", padding: "6px 12px", fontSize: 13, cursor: "pointer" }}>Retake</button>
            </div>
            {!analysis && (
              <button className="tap" onClick={analyze} disabled={loading}
                style={{ width: "100%", marginTop: 10, border: "none", borderRadius: 12, background: C.ink, color: C.amber, padding: "15px 0",
                  cursor: loading ? "default" : "pointer", opacity: loading ? .7 : 1,
                  fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: 19, textTransform: "uppercase", letterSpacing: ".03em" }}>
                {loading ? "Reading your plate…" : "Analyze meal"}
              </button>
            )}
          </div>
        )}

        {error && (
          <div style={{ background: "#FDECEA", border: `1px solid ${C.off}`, color: C.ink, borderRadius: 12, padding: "12px 14px", fontSize: 14, marginBottom: 16 }}>{error}</div>
        )}

        {analysis && (
          <div style={{ marginBottom: 20 }}>
            <VerdictCard a={analysis} />
            <MacroBlock total={analysis.total} />
            {analysis.items?.length > 0 && (
              <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 14, padding: "12px 14px", marginTop: 10 }}>
                <div style={{ fontSize: 11, color: C.muted, textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 8 }}>On the plate</div>
                {analysis.items.map((it, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", fontSize: 15, borderTop: i ? `1px solid ${C.line}` : "none" }}>
                    <span>{it.name}</span>
                    <span className="disp" style={{ fontWeight: 700 }}>{Math.round(it.calories)}<span style={{ fontSize: 11, color: C.muted }}> kcal</span></span>
                  </div>
                ))}
              </div>
            )}
            <button className="tap" onClick={logMeal} disabled={logging}
              style={{ width: "100%", marginTop: 10, border: `2px solid ${C.ink}`, borderRadius: 12, background: C.amber, color: C.ink, padding: "14px 0",
                cursor: logging ? "default" : "pointer", opacity: logging ? .7 : 1,
                fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 800, fontSize: 19, textTransform: "uppercase" }}>
              {logging ? "Saving + tagging location…" : "Log this meal →"}
            </button>
          </div>
        )}

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
          <button className="tap" onClick={() => setSelectedDate(shiftDay(selectedDate, -1))}
            style={{ border: `1px solid ${C.line}`, background: C.card, borderRadius: 10, width: 40, height: 40, fontSize: 20, cursor: "pointer" }}>‹</button>
          <div style={{ textAlign: "center" }}>
            <div className="disp" style={{ fontSize: 22, fontWeight: 800, textTransform: "uppercase" }}>{prettyDay(selectedDate)}</div>
            {!isToday && <button onClick={() => setSelectedDate(todayKey())} style={{ border: "none", background: "transparent", color: C.muted, fontSize: 12, cursor: "pointer" }}>jump to today</button>}
          </div>
          <button className="tap" onClick={() => !isToday && setSelectedDate(shiftDay(selectedDate, 1))} disabled={isToday}
            style={{ border: `1px solid ${C.line}`, background: C.card, borderRadius: 10, width: 40, height: 40, fontSize: 20, cursor: isToday ? "default" : "pointer", opacity: isToday ? .35 : 1 }}>›</button>
        </div>

        <div style={{ display: "flex", gap: 4, background: C.card, border: `1px solid ${C.line}`, borderRadius: 10, padding: 4, marginBottom: 12 }}>
          {["calories", "macros"].map((v) => (
            <button key={v} className="tap" onClick={() => setDayView(v)}
              style={{ flex: 1, border: "none", borderRadius: 7, padding: "8px 0", cursor: "pointer",
                fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: 15, textTransform: "uppercase",
                background: dayView === v ? C.ink : "transparent", color: dayView === v ? C.amber : C.muted }}>
              {v}
            </button>
          ))}
        </div>

        {dayView === "calories" ? (
          <div style={{ background: C.dark, borderRadius: 14, padding: "16px", color: "#fff", marginBottom: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
              <div>
                <div className="disp" style={{ fontSize: 44, fontWeight: 800, lineHeight: 1, color: C.amber }}>{Math.round(day.calories)}</div>
                <div style={{ fontSize: 12, color: "#9A9A94", marginTop: 2 }}>of {target} kcal · {meals.length} meal{meals.length === 1 ? "" : "s"}</div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div className="disp" style={{ fontSize: 26, fontWeight: 700, color: C.protein }}>{Math.round(day.protein)}g</div>
                <div style={{ fontSize: 12, color: "#9A9A94" }}>protein</div>
              </div>
            </div>
            <div style={{ height: 6, background: "#2C2D33", borderRadius: 4, marginTop: 12, overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${Math.min(100, (day.calories / target) * 100)}%`, background: day.calories > target ? C.off : C.amber, borderRadius: 4 }} />
            </div>
          </div>
        ) : (
          <div style={{ marginBottom: 12 }}><MacroBlock total={day} /></div>
        )}

        {meals.length === 0 ? (
          <div style={{ textAlign: "center", color: C.muted, fontSize: 14, padding: "18px 0" }}>
            {isToday ? "No meals logged yet. Snap your first plate above." : "Nothing logged this day."}
          </div>
        ) : meals.map((m) => (
          <div key={m.id} style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, padding: "11px 13px", marginBottom: 8, display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 8, height: 44, borderRadius: 4, background: C[m.goalFit] || C.muted }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 15, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {m.items?.map((i) => i.name).join(", ") || "Meal"}
              </div>
              <div style={{ fontSize: 12, color: C.muted, marginTop: 1, display: "flex", gap: 8, alignItems: "center" }}>
                <span>{m.time} · {Math.round(m.total?.protein || 0)}p / {Math.round(m.total?.carbs || 0)}c / {Math.round(m.total?.fat || 0)}f</span>
                {m.location && (
                  <a href={`https://maps.google.com/?q=${m.location.lat},${m.location.lng}`} target="_blank" rel="noreferrer"
                    style={{ color: C.fiber, textDecoration: "none" }}>📍 map</a>
                )}
              </div>
            </div>
            <div className="disp" style={{ fontWeight: 700, fontSize: 18 }}>{Math.round(m.total?.calories || 0)}</div>
            <button onClick={() => removeMeal(m.id)} className="tap" style={{ border: "none", background: "transparent", color: C.muted, fontSize: 20, cursor: "pointer", lineHeight: 1, padding: "0 2px" }}>×</button>
          </div>
        ))}
      </div>
    </div>
  );
}

function VerdictCard({ a }) {
  const fit = { good: "On target", ok: "Close enough", off: "Off target" }[a.goalFit] || "—";
  const fitColor = C[a.goalFit] || C.muted;
  return (
    <div style={{ background: C.dark, borderRadius: 16, padding: "18px 18px 16px", color: "#fff" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div style={{ fontSize: 11, color: "#9A9A94", textTransform: "uppercase", letterSpacing: ".06em" }}>Estimated</div>
          <div className="disp" style={{ fontSize: 52, fontWeight: 800, lineHeight: .95, color: C.amber }}>
            {Math.round(a.total?.calories || 0)}<span style={{ fontSize: 18, color: "#9A9A94" }}> kcal</span>
          </div>
        </div>
        {a.confidence && (
          <span style={{ fontSize: 11, color: "#9A9A94", border: "1px solid #3A3B41", borderRadius: 20, padding: "3px 9px", textTransform: "capitalize" }}>{a.confidence} confidence</span>
        )}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
        <Badge color={a.balanced ? C.good : C.off} label={a.balanced ? "Balanced" : "Unbalanced"} />
        <Badge color={fitColor} label={fit} />
      </div>
      {(a.balanceReason || a.goalReason) && (
        <div style={{ fontSize: 13.5, color: "#C9C9C4", marginTop: 12, lineHeight: 1.45 }}>{a.goalReason || a.balanceReason}</div>
      )}
    </div>
  );
}

function Badge({ color, label }) {
  return <span className="disp" style={{ background: color, color: "#16171B", fontWeight: 700, fontSize: 14, textTransform: "uppercase", padding: "4px 12px", borderRadius: 20 }}>{label}</span>;
}

function MacroBlock({ total = {} }) {
  const p = total.protein || 0, c = total.carbs || 0, f = total.fat || 0;
  const pc = p * 4, cc = c * 4, fc = f * 9, s = pc + cc + fc || 1;
  const segs = [{ w: (pc / s) * 100, color: C.protein }, { w: (cc / s) * 100, color: C.carbs }, { w: (fc / s) * 100, color: C.fat }];
  const stats = [
    { k: "Protein", v: p, color: C.protein }, { k: "Carbs", v: c, color: C.carbs }, { k: "Fat", v: f, color: C.fat },
    { k: "Fiber", v: total.fiber || 0, color: C.fiber }, { k: "Sugar", v: total.sugar || 0, color: C.sugar },
  ];
  return (
    <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 14, padding: "14px" }}>
      <div style={{ display: "flex", height: 12, borderRadius: 6, overflow: "hidden", marginBottom: 14 }}>
        {segs.map((seg, i) => <div key={i} style={{ width: `${seg.w}%`, background: seg.color }} />)}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 6, textAlign: "center" }}>
        {stats.map((st) => (
          <div key={st.k}>
            <div className="disp" style={{ fontSize: 22, fontWeight: 700, color: st.color, lineHeight: 1 }}>{Math.round(st.v)}<span style={{ fontSize: 11, color: C.muted }}>g</span></div>
            <div style={{ fontSize: 10.5, color: C.muted, textTransform: "uppercase", letterSpacing: ".04em", marginTop: 3 }}>{st.k}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
