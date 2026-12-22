import React from "react";
import { formatCurrency } from "../api.js";
import { Icons } from "../components/Icons.jsx";
import { LoadingState } from "../components/UI.jsx";

const DONUT_COLORS = ["#4f46e5", "#0ea5e9", "#10b981", "#f59e0b", "#ec4899"];

export default function AnalyticsPage({ stats, loading }) {
  if (loading && !stats) return <LoadingState label="Generating workforce analytics..." />;
  if (!stats) return null;

  const bands = stats.salary_bands || [];
  const maxBand = Math.max(...bands.map((b) => b.count), 1);

  const types = stats.employment_type_breakdown || [];
  const r = 46;
  const circ = 2 * Math.PI * r;
  let offsetAccum = 0;

  return (
    <div>
      <section className="card" style={{ marginBottom: 20 }}>
        <div className="card-head">
          <div>
            <h3>Analytics &amp; Reporting Center</h3>
            <p>Visual workforce insights generated directly from live database queries</p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <a href="/employees/export/" className="btn btn-secondary btn-sm">
              <Icons.download size={15} /> Employees CSV
            </a>
            <a href="/api/payroll/export/" className="btn btn-primary btn-sm">
              <Icons.download size={15} /> Payroll CSV
            </a>
          </div>
        </div>
      </section>

      <div className="grid-equal">
        {/* Salary Band Vertical Bar Chart */}
        <section className="card">
          <div className="card-head">
            <div>
              <h3>Salary Distribution</h3>
              <p>Number of employees per annual compensation band</p>
            </div>
          </div>
          <div className="card-body">
            <div className="vbars">
              {bands.map((b) => (
                <div key={b.label} className="vbar-col">
                  <span className="vbar-count tabular">{b.count}</span>
                  <div className="vbar-track">
                    <div
                      className="vbar-fill"
                      style={{ height: `${Math.round((b.count / maxBand) * 100)}%` }}
                    />
                  </div>
                  <span className="vbar-label">{b.label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Employment Type Donut Chart */}
        <section className="card">
          <div className="card-head">
            <div>
              <h3>Employment Type Mix</h3>
              <p>Full-time, contract, part-time, and intern share</p>
            </div>
          </div>
          <div className="card-body">
            <div className="ring-layout">
              <svg width="132" height="132" viewBox="0 0 132 132">
                <circle cx="66" cy="66" r={r} fill="none" stroke="#eef2f8" strokeWidth="18" />
                {types.map((t, i) => {
                  const seg = (t.percent / 100) * circ;
                  const dashOffset = -offsetAccum;
                  offsetAccum += seg;
                  return (
                    <circle
                      key={t.type}
                      cx="66"
                      cy="66"
                      r={r}
                      fill="none"
                      stroke={DONUT_COLORS[i % DONUT_COLORS.length]}
                      strokeWidth="18"
                      strokeDasharray={`${seg} ${circ - seg}`}
                      strokeDashoffset={dashOffset}
                      transform="rotate(-90 66 66)"
                    />
                  );
                })}
                <text x="66" y="64" textAnchor="middle" fontSize="22" fontWeight="800" fill="#0f172a">
                  {stats.total_employees}
                </text>
                <text x="66" y="80" textAnchor="middle" fontSize="10" fontWeight="700" fill="#64748b">
                  TOTAL
                </text>
              </svg>

              <div className="legend-list">
                {types.map((t, i) => (
                  <div key={t.type} className="legend-item">
                    <span className="legend-left">
                      <span className="legend-dot" style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }} />
                      {t.type}
                    </span>
                    <strong className="tabular">{t.count} ({t.percent}%)</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Department Average Salary Comparison */}
      <section className="card">
        <div className="card-head">
          <div>
            <h3>Average Salary by Department</h3>
            <p>Compensation benchmark across all active departments</p>
          </div>
        </div>
        <div className="card-body">
          <div className="bar-list">
            {(() => {
              const depts = [...(stats.department_breakdown || [])].sort((a, b) => b.avg_salary - a.avg_salary);
              const maxAvg = Math.max(...depts.map((d) => d.avg_salary), 1);
              return depts.map((d) => (
                <div key={d.id}>
                  <div className="bar-row-head">
                    <strong>{d.name}</strong>
                    <span className="tabular">{formatCurrency(d.avg_salary)} avg &middot; {d.employee_count} staff</span>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{ width: `${Math.round((d.avg_salary / maxAvg) * 100)}%` }}
                    />
                  </div>
                </div>
              ));
            })()}
          </div>
        </div>
      </section>
    </div>
  );
}
