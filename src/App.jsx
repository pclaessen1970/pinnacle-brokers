import { useState, useMemo } from "react";

/* ──────────────────────────────────────────────────
   ACTUAL MONTHLY DATA FROM PINNACLE SPREADSHEET
   FY2025: Jul 2024 – Jun 2025
   Months 0-6 (Jul-Jan) = ACTUALS
   Months 7-11 (Feb-Jun) = FORECAST
   ────────────────────────────────────────────────── */
const ACTUAL_RENEWALS = [131874, 41917, 191910, 105545, 91275, 211010, 107299, 270491, 214419, 119408, 193500, 847475];
const ACTUAL_NEW_BIZ = [23571, 12622, 6029, 5382, 20188, 24830, 18327]; // Jul-Jan actuals only
const ACTUALS_COUNT = 7;
const OPENING_BOOK = 1746856;

const DEFAULTS = {
  commissionRate: 13.46,
  pfRate: 10.32,
  annualChurnRate: 1.0,
  feeIncomeMonth: 0,
  newBizMonth: 30000,
  newBizGrowthRate: 0,
  melSalary: 120000,
  ashikSalary: 90000,
  paulSalary: 45000,
  claimsPersonSalary: 40000,
  claimsStartMonth: 5,
  adminSalary: 69600,
  adminStartMonth: 8,
  vaMonthly: 3675,
  vaEndMonth: 7,
  superRate: 12,
  rentH1: 1000,
  rentH2: 1750,
  insurance: 800,
  software: 1200,
  marketing: 500,
  phoneInternet: 400,
  compliance: 600,
  otherExpenses: 732,
};

function fmt(n) { return (n < 0 ? "-$" : "$") + Math.abs(Math.round(n)).toLocaleString(); }
function fmtK(n) { return (n < 0 ? "-$" : "$") + (Math.abs(n) / 1000).toFixed(0) + "k"; }
function pct(n) { return (n * 100).toFixed(1) + "%"; }

const FY = ["Jul","Aug","Sep","Oct","Nov","Dec","Jan","Feb","Mar","Apr","May","Jun"];

function Slider({ label, value, onChange, min, max, step = 1, format = "number", suffix = "", prefix = "" }) {
  let display;
  if (format === "dollar") display = fmt(value);
  else if (format === "dollarK") display = fmtK(value);
  else if (format === "pct") display = value + "%";
  else display = prefix + value.toLocaleString() + suffix;

  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4, gap: 8 }}>
        <span style={{ color: "#64748b", minWidth: 0 }}>{label}</span>
        <span style={{ fontWeight: 600, color: "#1e293b", whiteSpace: "nowrap" }}>{display}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(parseFloat(e.target.value))} />
    </div>
  );
}

function Card({ title, children, color = "#3b82f6" }) {
  return (
    <div style={{ background: "#fff", borderRadius: 10, padding: "16px 18px", border: "1px solid #e2e8f0", marginBottom: 16, boxShadow: "0 1px 3px rgba(0,0,0,0.04)" }}>
      <h3 style={{ margin: "0 0 12px 0", fontSize: 13, fontWeight: 700, color, textTransform: "uppercase", letterSpacing: 0.5 }}>{title}</h3>
      {children}
    </div>
  );
}

function Metric({ label, value, sub, highlight, small }) {
  return (
    <div style={{ textAlign: "center", padding: small ? "6px 4px" : "10px 8px" }}>
      <div style={{ fontSize: small ? 16 : 24, fontWeight: 700, color: highlight ? (typeof value === "number" && value < 0 ? "#dc2626" : "#16a34a") : "#1e293b" }}>
        {typeof value === "string" ? value : fmt(value)}
      </div>
      <div style={{ fontSize: 10, color: "#94a3b8", marginTop: 2 }}>{label}</div>
      {sub && <div style={{ fontSize: 10, color: typeof value === "number" && value < 0 ? "#dc2626" : "#16a34a", marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

function DeltaBar({ label, base, scenario, max: maxOverride }) {
  const delta = scenario - base;
  const barMax = maxOverride || Math.max(Math.abs(base), Math.abs(scenario), 1) * 1.2;
  const baseW = Math.min(Math.abs(base) / barMax * 100, 100);
  const scenW = Math.min(Math.abs(scenario) / barMax * 100, 100);
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 3, gap: 4 }}>
        <span style={{ color: "#64748b" }}>{label}</span>
        <span style={{ color: delta > 0 ? "#16a34a" : delta < 0 ? "#dc2626" : "#64748b", fontWeight: 600, whiteSpace: "nowrap" }}>
          {delta > 0 ? "+" : ""}{fmt(delta)}
        </span>
      </div>
      <div style={{ position: "relative", height: 18, background: "#f1f5f9", borderRadius: 4, overflow: "hidden" }}>
        <div style={{ position: "absolute", height: "100%", width: baseW + "%", background: "#cbd5e1", borderRadius: 4, opacity: 0.6 }} />
        <div style={{ position: "absolute", height: "100%", width: scenW + "%", background: delta >= 0 ? "#86efac" : "#fca5a5", borderRadius: 4, opacity: 0.8 }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "#94a3b8", marginTop: 1 }}>
        <span>Base: {fmt(base)}</span>
        <span>Scenario: {fmt(scenario)}</span>
      </div>
    </div>
  );
}

function WaterfallChart({ items }) {
  const maxVal = Math.max(...items.map(i => Math.abs(i.value)), 1) * 1.3;
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 4, height: 130, padding: "0 2px" }}>
      {items.map((item, i) => {
        const h = Math.max(Math.abs(item.value) / maxVal * 110, 4);
        const isPos = item.value >= 0;
        return (
          <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", minWidth: 0 }}>
            <div style={{ fontSize: 9, fontWeight: 600, color: item.total ? "#1e293b" : isPos ? "#16a34a" : "#dc2626", marginBottom: 2, whiteSpace: "nowrap" }}>
              {item.value >= 0 ? "+" : ""}{Math.abs(item.value) > 999 ? fmtK(item.value) : fmt(item.value)}
            </div>
            <div style={{ width: "100%", height: h, background: item.total ? "#0ea5e9" : isPos ? "#86efac" : "#fca5a5", borderRadius: 3 }} />
            <div style={{ fontSize: 8, color: "#64748b", marginTop: 3, textAlign: "center", lineHeight: 1.2, whiteSpace: "pre-line" }}>{item.label}</div>
          </div>
        );
      })}
    </div>
  );
}

/* ──────────────────────────────────────────────────
   COMPUTE ENGINE - Matches actual spreadsheet logic

   Income = Commission + PF Income + Fees
   Commission = Net Premium x Commission Rate
   PF Income = Commission x PF Rate (NOT on premium!)
   Net Premium = GWP - Churn
   GWP = Renewal Premium + New Business
   ────────────────────────────────────────────────── */
function compute(s) {
  const commRate = s.commissionRate / 100;
  const pfRate = s.pfRate / 100;
  const monthlyChurn = s.annualChurnRate / 100 / 12;

  let totalIncome = 0, totalNewBiz = 0, totalGWP = 0, totalNetPrem = 0, totalChurnAmt = 0;
  let totalCommission = 0, totalPF = 0;
  const months = [];
  let book = OPENING_BOOK;

  for (let m = 0; m < 12; m++) {
    const renewal = ACTUAL_RENEWALS[m];

    let newBiz;
    if (m < ACTUALS_COUNT) {
      newBiz = ACTUAL_NEW_BIZ[m];
    } else {
      const forecastIdx = m - ACTUALS_COUNT;
      newBiz = s.newBizMonth * Math.pow(1 + s.newBizGrowthRate / 100, forecastIdx);
    }

    const gwp = renewal + newBiz;
    const churnAmt = gwp * monthlyChurn;
    const netPrem = gwp - churnAmt;
    const commission = netPrem * commRate;
    const pfIncome = commission * pfRate;
    const feeIncome = s.feeIncomeMonth;
    const income = commission + pfIncome + feeIncome;

    totalNewBiz += newBiz;
    totalGWP += gwp;
    totalChurnAmt += churnAmt;
    totalNetPrem += netPrem;
    totalCommission += commission;
    totalPF += pfIncome;
    totalIncome += income;

    // Book tracking (separate from P&L churn)
    const bookChurn = book * monthlyChurn;
    book = book + newBiz - bookChurn;

    months.push({ renewal, newBiz, gwp, churnAmt, netPrem, commission, pfIncome, income });
  }

  const closingBook = book;
  const bookGrowth = (closingBook - OPENING_BOOK) / OPENING_BOOK;

  // Effective margin on net premium (commission + PF combined)
  const effectiveMargin = totalNetPrem > 0 ? totalIncome / totalNetPrem : 0;

  // Wages - computed month by month to match staggered starts
  let totalWages = 0, totalVA = 0;
  for (let m = 0; m < 12; m++) {
    let mWage = (s.melSalary + s.ashikSalary + s.paulSalary) / 12;
    if (m + 1 >= s.claimsStartMonth) mWage += s.claimsPersonSalary / 12;
    if (m + 1 >= s.adminStartMonth) mWage += s.adminSalary / 12;
    if (m + 1 <= s.vaEndMonth) { mWage += s.vaMonthly; totalVA += s.vaMonthly; }
    totalWages += mWage;
  }

  const superableWages = totalWages - totalVA;
  const superAmount = superableWages * (s.superRate / 100);
  const totalPeopleCost = totalWages + superAmount;

  // Overheads
  const totalRent = (s.rentH1 * 6) + (s.rentH2 * 6);
  const totalOverheads = totalRent + (s.insurance + s.software + s.marketing + s.phoneInternet + s.compliance + s.otherExpenses) * 12;

  const totalExpenses = totalPeopleCost + totalOverheads;
  const netProfit = totalIncome - totalExpenses;
  const netMargin = totalIncome > 0 ? netProfit / totalIncome : 0;
  const totalOwnerIncome = s.melSalary + (s.melSalary * s.superRate / 100) + netProfit;

  const avgMonthlyExpenses = totalExpenses / 12;
  const breakEvenPremiumMonth = effectiveMargin > 0 ? avgMonthlyExpenses / effectiveMargin : 0;

  const peoplePctIncome = totalIncome > 0 ? totalPeopleCost / totalIncome : 0;
  const overheadPctIncome = totalIncome > 0 ? totalOverheads / totalIncome : 0;

  const claimsMonths = Math.max(0, 13 - s.claimsStartMonth);
  const adminMonths = Math.max(0, 13 - s.adminStartMonth);
  const vaMonths = Math.min(s.vaEndMonth, 12);
  const fteCount = 3 + (claimsMonths > 0 ? 1 : 0) + (adminMonths > 0 ? 1 : 0);
  const incomePerFTE = totalIncome / fteCount;

  return {
    totalIncome, totalNewBiz, totalGWP, totalNetPrem, totalChurnAmt,
    totalCommission, totalPF, effectiveMargin,
    closingBook, bookGrowth,
    totalWages, superAmount, totalPeopleCost, totalVA,
    totalOverheads, totalRent, totalExpenses,
    netProfit, netMargin, totalOwnerIncome,
    avgMonthlyExpenses, breakEvenPremiumMonth,
    peoplePctIncome, overheadPctIncome,
    fteCount, incomePerFTE,
    claimsMonths, adminMonths, vaMonths,
    months,
  };
}

export default function App() {
  const [v, setV] = useState(DEFAULTS);
  const [tab, setTab] = useState("book");
  const set = (key) => (val) => setV(prev => ({ ...prev, [key]: val }));

  const base = useMemo(() => compute(DEFAULTS), []);
  const scenario = useMemo(() => compute(v), [v]);

  const profitDelta = scenario.netProfit - base.netProfit;

  const resetAll = () => setV(DEFAULTS);

  const tabs = [
    { id: "book", label: "Book & Revenue" },
    { id: "team", label: "Team & Wages" },
    { id: "overheads", label: "Overheads" },
  ];

  const waterfall = [
    { label: "New\nBiz", value: scenario.months.reduce((s, m, i) => s + (i >= ACTUALS_COUNT ? m.income : 0), 0) - base.months.reduce((s, m, i) => s + (i >= ACTUALS_COUNT ? m.income : 0), 0) },
    { label: "Comm\nRate", value: (scenario.effectiveMargin - base.effectiveMargin) * base.totalNetPrem },
    { label: "Churn", value: (base.totalChurnAmt - scenario.totalChurnAmt) * scenario.effectiveMargin },
    { label: "People", value: -(scenario.totalPeopleCost - base.totalPeopleCost) },
    { label: "Over-\nheads", value: -(scenario.totalOverheads - base.totalOverheads) },
    { label: "NET\nIMPACT", value: profitDelta, total: true },
  ];

  const insights = [];
  if (scenario.peoplePctIncome > 0.85) insights.push({ text: "People costs at " + pct(scenario.peoplePctIncome) + " of income - need revenue growth or team restructure before adding headcount", type: "risk" });
  if (scenario.peoplePctIncome <= 0.7) insights.push({ text: "People costs at " + pct(scenario.peoplePctIncome) + " of income - healthy ratio, room to invest in growth", type: "positive" });
  if (scenario.netProfit < 0) insights.push({ text: "Business is loss-making at " + fmt(scenario.netProfit) + " - focus on new business volume or cost reduction", type: "risk" });
  if (scenario.netProfit > 0 && base.netProfit < 0) insights.push({ text: "This scenario moves the business to profitability - " + fmt(scenario.netProfit) + " net profit", type: "positive" });
  if (v.newBizMonth > DEFAULTS.newBizMonth) insights.push({ text: "Each additional $10k/month new biz adds ~" + fmt(10000 * 12 * scenario.effectiveMargin) + "/yr to income at current margins", type: "positive" });
  if (scenario.bookGrowth > 0.15) insights.push({ text: "Strong book growth at " + pct(scenario.bookGrowth) + " - the compounding effect will accelerate income next FY", type: "positive" });
  if (v.commissionRate > DEFAULTS.commissionRate) insights.push({ text: "Commission rate increase of " + (v.commissionRate - DEFAULTS.commissionRate).toFixed(1) + "pp flows through entire book - high leverage move", type: "positive" });
  if (v.annualChurnRate > 3) insights.push({ text: "Churn at " + v.annualChurnRate + "% is eroding the book - retention should be a priority", type: "risk" });
  if (scenario.totalOwnerIncome < 100000) insights.push({ text: "Mel's total owner income is only " + fmt(scenario.totalOwnerIncome) + " - below market for a principal broker", type: "risk" });
  if (v.newBizMonth < 30000 && scenario.netProfit < 0) {
    const neededNewBiz = (scenario.totalExpenses - (ACTUAL_RENEWALS.reduce((a,b)=>a+b,0) + ACTUAL_NEW_BIZ.reduce((a,b)=>a+b,0)) * scenario.effectiveMargin) / (5 * scenario.effectiveMargin);
    if (neededNewBiz > 0) insights.push({ text: "Need ~" + fmtK(neededNewBiz) + "/month new business (forecast months) to break even at current cost structure", type: "opportunity" });
  }
  if (insights.length === 0) insights.push({ text: "Adjust the levers to explore different scenarios", type: "neutral" });

  const effectiveMarginPct = (v.commissionRate * (1 + v.pfRate / 100)).toFixed(2);

  return (
    <div style={{ fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif", background: "#f8fafc", minHeight: "100vh" }}>
      <style>{`
        * { margin: 0; padding: 0; box-sizing: border-box; }
        input[type="range"] { -webkit-appearance: none; appearance: none; width: 100%; height: 6px; background: #e2e8f0; border-radius: 3px; outline: none; cursor: pointer; }
        input[type="range"]::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 18px; height: 18px; border-radius: 50%; background: #0ea5e9; cursor: pointer; border: 2px solid #fff; box-shadow: 0 1px 3px rgba(0,0,0,0.2); }
        input[type="range"]::-moz-range-thumb { width: 18px; height: 18px; border-radius: 50%; background: #0ea5e9; cursor: pointer; border: 2px solid #fff; box-shadow: 0 1px 3px rgba(0,0,0,0.2); }
        button { transition: opacity 0.15s; }
        button:hover { opacity: 0.85; }
        .main-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
        .kpi-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; }
        .mix-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
        .be-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
        @media (max-width: 840px) {
          .main-grid { grid-template-columns: 1fr !important; }
        }
        @media (max-width: 600px) {
          .kpi-grid { grid-template-columns: repeat(3, 1fr) !important; }
          .kpi-hide-mobile { display: none !important; }
          .mix-grid { grid-template-columns: repeat(2, 1fr) !important; }
        }
      `}</style>

      <div style={{ maxWidth: 920, margin: "0 auto", padding: "16px 12px" }}>

        {/* Header */}
        <div style={{ background: "linear-gradient(135deg, #0c4a6e 0%, #0ea5e9 100%)", borderRadius: 12, padding: "20px 22px", color: "#fff", marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
            <div>
              <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>Pinnacle Insurance Brokerage</h1>
              <p style={{ margin: "4px 0 0", fontSize: 12, opacity: 0.8 }}>Profit Scenario Planner - FY2025 Coaching Tool</p>
            </div>
            <button onClick={resetAll} style={{ background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.3)", color: "#fff", padding: "7px 14px", borderRadius: 6, fontSize: 12, cursor: "pointer", fontWeight: 600 }}>
              Reset to Base
            </button>
          </div>

          <div className="kpi-grid" style={{ marginTop: 16 }}>
            {[
              { label: "Total Income", val: scenario.totalIncome, delta: scenario.totalIncome - base.totalIncome },
              { label: "People Costs", val: scenario.totalPeopleCost, delta: scenario.totalPeopleCost - base.totalPeopleCost, invert: true },
              { label: "Net Profit", val: scenario.netProfit, delta: scenario.netProfit - base.netProfit },
              { label: "Net Margin", val: pct(scenario.netMargin), delta: scenario.netMargin - base.netMargin, isPct: true, className: "kpi-hide-mobile" },
              { label: "Owner Income", val: scenario.totalOwnerIncome, delta: scenario.totalOwnerIncome - base.totalOwnerIncome },
            ].map((kpi, i) => (
              <div key={i} className={kpi.className || ""} style={{ background: "rgba(255,255,255,0.1)", borderRadius: 8, padding: "10px 6px", textAlign: "center" }}>
                <div style={{ fontSize: 17, fontWeight: 700 }}>{typeof kpi.val === "string" ? kpi.val : fmt(kpi.val)}</div>
                <div style={{ fontSize: 9, opacity: 0.7, marginTop: 2 }}>{kpi.label}</div>
                {kpi.delta !== 0 && (
                  <div style={{ fontSize: 10, marginTop: 3, fontWeight: 500,
                    color: kpi.isPct
                      ? (kpi.delta >= 0 ? "#86efac" : "#fca5a5")
                      : kpi.invert
                        ? (kpi.delta <= 0 ? "#86efac" : "#fca5a5")
                        : (kpi.delta >= 0 ? "#86efac" : "#fca5a5")
                  }}>
                    {kpi.isPct ? ((kpi.delta >= 0 ? "+" : "") + (kpi.delta * 100).toFixed(1) + "pp") : ((kpi.delta >= 0 ? "+" : "") + fmt(kpi.delta))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Main grid */}
        <div className="main-grid">

          {/* Left - Controls */}
          <div>
            <div style={{ display: "flex", gap: 4, marginBottom: 14 }}>
              {tabs.map(t => (
                <button key={t.id} onClick={() => setTab(t.id)}
                  style={{ flex: 1, padding: "9px 4px", fontSize: 12, fontWeight: 600, border: "none", borderRadius: 6, cursor: "pointer",
                    background: tab === t.id ? "#0ea5e9" : "#e2e8f0", color: tab === t.id ? "#fff" : "#64748b" }}>
                  {t.label}
                </button>
              ))}
            </div>

            {tab === "book" && (
              <>
                <Card title="Commission & Margins" color="#0ea5e9">
                  <Slider label="Commission rate (on net premium)" value={v.commissionRate} onChange={set("commissionRate")} min={8} max={20} step={0.25} format="pct" />
                  <Slider label="Premium funding rate (on commission)" value={v.pfRate} onChange={set("pfRate")} min={0} max={20} step={0.25} format="pct" />
                  <div style={{ fontSize: 12, color: "#64748b", borderTop: "1px solid #f1f5f9", marginTop: 4, paddingTop: 6 }}>
                    Commission: <strong>{v.commissionRate}%</strong> | PF on commission: <strong>{v.pfRate}%</strong> | Effective margin: <strong>{effectiveMarginPct}%</strong>
                  </div>
                </Card>
                <Card title="New Business (Forecast: Feb-Jun)" color="#8b5cf6">
                  <div style={{ fontSize: 11, color: "#94a3b8", marginBottom: 10, padding: "6px 10px", background: "#f8fafc", borderRadius: 6, lineHeight: 1.4 }}>
                    Jul-Jan actual new biz is locked from the spreadsheet. These sliders adjust the Feb-Jun forecast months only.
                  </div>
                  <Slider label="New business / month (forecast)" value={v.newBizMonth} onChange={set("newBizMonth")} min={0} max={80000} step={5000} format="dollarK" />
                  <Slider label="Monthly growth rate" value={v.newBizGrowthRate} onChange={set("newBizGrowthRate")} min={0} max={10} step={0.5} format="pct" />
                  <div style={{ fontSize: 12, color: "#64748b", borderTop: "1px solid #f1f5f9", marginTop: 4, paddingTop: 6 }}>
                    FY new business: <strong>{fmtK(scenario.totalNewBiz)}</strong> | Book growth: <strong>{pct(scenario.bookGrowth)}</strong>
                  </div>
                </Card>
                <Card title="Retention & Fees" color="#f59e0b">
                  <Slider label="Annual churn rate" value={v.annualChurnRate} onChange={set("annualChurnRate")} min={0} max={10} step={0.5} format="pct" />
                  <Slider label="Fee income / month" value={v.feeIncomeMonth} onChange={set("feeIncomeMonth")} min={0} max={5000} step={250} format="dollar" />
                  <div style={{ fontSize: 12, color: "#64748b", borderTop: "1px solid #f1f5f9", marginTop: 4, paddingTop: 6 }}>
                    FY churn (P&L): <strong>{fmt(scenario.totalChurnAmt)}</strong> | Net premium: <strong>{fmtK(scenario.totalNetPrem)}</strong>
                  </div>
                </Card>
              </>
            )}

            {tab === "team" && (
              <>
                <Card title="Core Team (Full Year)" color="#0ea5e9">
                  <Slider label="Mel (Principal)" value={v.melSalary} onChange={set("melSalary")} min={80000} max={200000} step={10000} format="dollar" />
                  <Slider label="Ashik (Broker)" value={v.ashikSalary} onChange={set("ashikSalary")} min={0} max={130000} step={5000} format="dollar" />
                  <Slider label="Paul (Support)" value={v.paulSalary} onChange={set("paulSalary")} min={0} max={80000} step={5000} format="dollar" />
                  <Slider label="Super rate" value={v.superRate} onChange={set("superRate")} min={11} max={15} step={0.5} format="pct" />
                </Card>
                <Card title="Hires & Contractors" color="#8b5cf6">
                  <Slider label="Claims person salary" value={v.claimsPersonSalary} onChange={set("claimsPersonSalary")} min={0} max={80000} step={5000} format="dollar" />
                  <Slider label="Claims start month" value={v.claimsStartMonth} onChange={set("claimsStartMonth")} min={1} max={12} step={1}
                    suffix={" (" + FY[v.claimsStartMonth - 1] + ")"} />
                  <Slider label="Admin assistant salary" value={v.adminSalary} onChange={set("adminSalary")} min={0} max={100000} step={5000} format="dollar" />
                  <Slider label="Admin start month" value={v.adminStartMonth} onChange={set("adminStartMonth")} min={1} max={12} step={1}
                    suffix={" (" + FY[v.adminStartMonth - 1] + ")"} />
                  <Slider label="VA monthly cost" value={v.vaMonthly} onChange={set("vaMonthly")} min={0} max={8000} step={250} format="dollar" />
                  <Slider label="VA months (from Jul)" value={v.vaEndMonth} onChange={set("vaEndMonth")} min={0} max={12} step={1} />
                  <div style={{ fontSize: 12, color: "#64748b", borderTop: "1px solid #f1f5f9", marginTop: 4, paddingTop: 6 }}>
                    Total people cost: <strong>{fmtK(scenario.totalPeopleCost)}</strong> | FTEs: <strong>{scenario.fteCount}</strong> | Income/FTE: <strong>{fmtK(scenario.incomePerFTE)}</strong>
                  </div>
                </Card>
              </>
            )}

            {tab === "overheads" && (
              <>
                <Card title="Office Rent" color="#0ea5e9">
                  <Slider label="Monthly rent (Jul-Dec)" value={v.rentH1} onChange={set("rentH1")} min={0} max={5000} step={250} format="dollar" />
                  <Slider label="Monthly rent (Jan-Jun)" value={v.rentH2} onChange={set("rentH2")} min={0} max={5000} step={250} format="dollar" />
                  <div style={{ fontSize: 12, color: "#64748b", borderTop: "1px solid #f1f5f9", marginTop: 4, paddingTop: 6 }}>
                    Annual rent: <strong>{fmt(v.rentH1 * 6 + v.rentH2 * 6)}</strong>
                  </div>
                </Card>
                <Card title="Operating Expenses" color="#f59e0b">
                  <Slider label="Insurance" value={v.insurance} onChange={set("insurance")} min={0} max={2000} step={50} format="dollar" suffix="/mo" />
                  <Slider label="Software & subscriptions" value={v.software} onChange={set("software")} min={0} max={3000} step={100} format="dollar" suffix="/mo" />
                  <Slider label="Marketing & advertising" value={v.marketing} onChange={set("marketing")} min={0} max={3000} step={100} format="dollar" suffix="/mo" />
                  <Slider label="Phone & internet" value={v.phoneInternet} onChange={set("phoneInternet")} min={0} max={1000} step={50} format="dollar" suffix="/mo" />
                  <Slider label="Compliance & licensing" value={v.compliance} onChange={set("compliance")} min={0} max={1500} step={50} format="dollar" suffix="/mo" />
                  <Slider label="Other expenses" value={v.otherExpenses} onChange={set("otherExpenses")} min={0} max={2000} step={50} format="dollar" suffix="/mo" />
                  <div style={{ fontSize: 12, color: "#64748b", borderTop: "1px solid #f1f5f9", marginTop: 4, paddingTop: 6 }}>
                    Total annual overheads: <strong>{fmtK(scenario.totalOverheads)}</strong>
                  </div>
                </Card>
              </>
            )}
          </div>

          {/* Right - Analysis */}
          <div>
            <Card title="Profit Bridge - What Changed?" color="#1e293b">
              <WaterfallChart items={waterfall} />
            </Card>

            <Card title="Revenue vs Cost (Annual)" color="#0ea5e9">
              <DeltaBar label="Total Income" base={base.totalIncome} scenario={scenario.totalIncome} max={Math.max(base.totalIncome, base.totalExpenses) * 1.5} />
              <DeltaBar label="People Costs" base={base.totalPeopleCost} scenario={scenario.totalPeopleCost} max={Math.max(base.totalIncome, base.totalExpenses) * 1.5} />
              <DeltaBar label="Overheads" base={base.totalOverheads} scenario={scenario.totalOverheads} max={Math.max(base.totalIncome, base.totalExpenses) * 1.5} />
            </Card>

            <Card title="Income Breakdown" color="#8b5cf6">
              <div className="mix-grid">
                <Metric small label="Net Premium" value={fmtK(scenario.totalNetPrem)} />
                <Metric small label="Commission" value={fmtK(scenario.totalCommission)} />
                <Metric small label="PF Income" value={fmtK(scenario.totalPF)} />
              </div>
              <div style={{ borderTop: "1px solid #e2e8f0", marginTop: 8, paddingTop: 6 }}>
                <div className="mix-grid">
                  <Metric small label="Opening Book" value={fmtK(OPENING_BOOK)} />
                  <Metric small label="Closing Book" value={fmtK(scenario.closingBook)} />
                  <Metric small label="Book Growth" value={pct(scenario.bookGrowth)} />
                </div>
              </div>
            </Card>

            <Card title="Efficiency Ratios" color="#10b981">
              <div className="mix-grid">
                <Metric small label="People % of Income" value={pct(scenario.peoplePctIncome)}
                  sub={scenario.peoplePctIncome > 0.85 ? "Too high" : scenario.peoplePctIncome > 0.7 ? "Watch" : "Healthy"} highlight />
                <Metric small label="Overhead % of Income" value={pct(scenario.overheadPctIncome)} />
                <Metric small label="Income / FTE" value={fmtK(scenario.incomePerFTE)} />
              </div>
            </Card>

            <Card title="Break-Even Analysis" color="#f59e0b">
              <div className="be-grid">
                <Metric small label="Avg Monthly Expenses" value={scenario.avgMonthlyExpenses} />
                <Metric small label="Break-Even Premium/Mo" value={fmtK(scenario.breakEvenPremiumMonth)} />
              </div>
              <div style={{ marginTop: 8, padding: "8px 12px", borderRadius: 6,
                background: scenario.netProfit >= 0 ? "#f0fdf4" : "#fef2f2",
                textAlign: "center", fontSize: 12, fontWeight: 600,
                color: scenario.netProfit >= 0 ? "#16a34a" : "#dc2626" }}>
                {scenario.netProfit >= 0
                  ? fmt(scenario.netProfit) + " annual surplus"
                  : fmt(Math.abs(scenario.netProfit)) + " annual shortfall - need " + fmtK((Math.abs(scenario.netProfit) / scenario.effectiveMargin / 12)) + "/mo more premium"}
              </div>
            </Card>

            <Card title="Owner Income" color="#0c4a6e">
              <div className="mix-grid">
                <Metric small label="Mel's Salary" value={v.melSalary} />
                <Metric small label="Super" value={v.melSalary * v.superRate / 100} />
                <Metric small label="Net Profit" value={scenario.netProfit} highlight />
              </div>
              <div style={{ borderTop: "1px solid #e2e8f0", marginTop: 8, paddingTop: 6, textAlign: "center" }}>
                <Metric label="Total Owner Income" value={scenario.totalOwnerIncome} highlight />
              </div>
            </Card>

            <Card title="Coaching Insights" color="#8b5cf6">
              {insights.map((ins, i) => (
                <div key={i} style={{ padding: "8px 12px", marginBottom: 6, borderRadius: 6, fontSize: 12, lineHeight: 1.5,
                  background: ins.type === "risk" ? "#fef2f2" : ins.type === "opportunity" ? "#fffbeb" : ins.type === "positive" ? "#f0fdf4" : "#f8fafc",
                  color: ins.type === "risk" ? "#991b1b" : ins.type === "opportunity" ? "#92400e" : ins.type === "positive" ? "#166534" : "#475569",
                  borderLeft: "3px solid " + (ins.type === "risk" ? "#ef4444" : ins.type === "opportunity" ? "#f59e0b" : ins.type === "positive" ? "#22c55e" : "#94a3b8") }}>
                  {ins.text}
                </div>
              ))}
            </Card>
          </div>
        </div>

        <div style={{ textAlign: "center", padding: "16px 0 8px", fontSize: 11, color: "#94a3b8" }}>
          Pinnacle Insurance Brokerage - Profit Scenario Planner | Paul Claessen Consulting
        </div>
      </div>
    </div>
  );
}
