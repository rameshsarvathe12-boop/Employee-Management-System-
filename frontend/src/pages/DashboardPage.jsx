import React from "react";
import { formatCurrency, formatDate } from "../api.js";
import { Icons } from "../components/Icons.jsx";
import { Avatar, DeptBadge, LoadingState, StatusBadge } from "../components/UI.jsx";

export default function DashboardPage({ stats, loading, navigate, onQuickAdd, currentUser }) {
  if (loading && !stats) return <LoadingState label="Loading workforce overview..." />;
  if (!stats) return null;

  const att = stats.attendance_snapshot || {};
  const leave = stats.leave_summary || {};
  const ringRadius = 46;
  const circumference = 2 * Math.PI * ringRadius;
  const rateOffset = circumference - ((att.rate || 0) / 100) * circumference;

  return (
    <div>
      {/* Executive Hero Banner */}
      <section className="hero-banner">
        <div>
          <div className="hero-eyebrow">
            <Icons.sparkles size={13} /> ApexWorkforce People Suite
          </div>
          <h2>Good day, {currentUser ? currentUser.first_name || currentUser.username : "HR Admin"}</h2>
          <p>
            Manage {stats.total_employees} employees across {stats.departments} departments,
            track live attendance, approve leave requests, and review payroll in one workspace.
          </p>
        </div>
        <div className="hero-actions">
          <button type="button" className="btn btn-hero" onClick={onQuickAdd}>
            <Icons.userPlus size={16} /> Add Employee
          </button>
          <button type="button" className="btn btn-hero-ghost" onClick={() => navigate("/attendance")}>
            <Icons.clock size={16} /> Attendance
          </button>
          <button type="button" className="btn btn-hero-ghost" onClick={() => navigate("/offices")}>
            <Icons.mapPin size={16} /> Offices
          </button>
        </div>
      </section>

      {/* Primary KPI Cards */}
      <section className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Employees</div>
            <div className="kpi-value tabular">{stats.total_employees}</div>
            <div className="kpi-sub">{stats.active_employees} active &middot; {stats.on_leave_employees} on leave</div>
          </div>
          <div className="kpi-icon indigo"><Icons.users size={22} /></div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Attendance Rate</div>
            <div className="kpi-value tabular">{att.rate || 0}%</div>
            <div className="kpi-sub">{att.present || 0} in office &middot; {att.remote || 0} remote</div>
          </div>
          <div className="kpi-icon emerald"><Icons.clock size={22} /></div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Pending Leaves</div>
            <div className="kpi-value tabular">{leave.pending || 0}</div>
            <div className="kpi-sub">{leave.approved || 0} approved requests</div>
          </div>
          <div className="kpi-icon amber"><Icons.calendar size={22} /></div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Monthly Payroll</div>
            <div className="kpi-value tabular">{formatCurrency(stats.monthly_payroll)}</div>
            <div className="kpi-sub">Avg {formatCurrency(stats.average_salary)} / year</div>
          </div>
          <div className="kpi-icon violet"><Icons.wallet size={22} /></div>
        </div>
      </section>

      {/* Quick Apps Launcher */}
      <section className="quick-apps" aria-label="Workspace Apps">
        <button type="button" className="quick-app-tile" onClick={() => navigate("/employees")}>
          <div className="kpi-icon indigo"><Icons.users size={20} /></div>
          <div>
            <strong>Employee Directory</strong>
            <span>CRUD &amp; full profiles</span>
          </div>
        </button>
        <button type="button" className="quick-app-tile" onClick={() => navigate("/attendance")}>
          <div className="kpi-icon emerald"><Icons.clock size={20} /></div>
          <div>
            <strong>Attendance Tracker</strong>
            <span>Daily check-in &amp; bulk mark</span>
          </div>
        </button>
        <button type="button" className="quick-app-tile" onClick={() => navigate("/leaves")}>
          <div className="kpi-icon amber"><Icons.calendar size={20} /></div>
          <div>
            <strong>Leave Approvals</strong>
            <span>{leave.pending || 0} awaiting review</span>
          </div>
        </button>
        <button type="button" className="quick-app-tile" onClick={() => navigate("/payroll")}>
          <div className="kpi-icon sky"><Icons.wallet size={20} /></div>
          <div>
            <strong>Payroll &amp; Reports</strong>
            <span>Base, tax &amp; CSV export</span>
          </div>
        </button>
      </section>

      {/* Main Analytics Split */}
      <div className="grid-2">
        <section className="card">
          <div className="card-head">
            <div>
              <h3>Recent Hires</h3>
              <p>Newest team members across the organization</p>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate("/employees")}>
              View All <Icons.arrowRight size={14} />
            </button>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Hire Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(stats.recent_employees || []).map((emp) => (
                  <tr key={emp.id}>
                    <td>
                      <div className="person-cell">
                        <Avatar initials={emp.initials} deptCode={emp.department.code} size="sm" />
                        <div>
                          <button
                            type="button"
                            className="person-name"
                            onClick={() => navigate("/employees")}
                          >
                            {emp.full_name}
                          </button>
                          <span className="person-sub">{emp.job_title}</span>
                        </div>
                      </div>
                    </td>
                    <td><DeptBadge code={emp.department.code} name={emp.department.name} /></td>
                    <td className="tabular">{formatDate(emp.hire_date)}</td>
                    <td><StatusBadge value={emp.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <div>
              <h3>Attendance Snapshot</h3>
              <p>Latest log: {formatDate(att.date)}</p>
            </div>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => navigate("/attendance")}>
              Open Log
            </button>
          </div>
          <div className="card-body">
            <div className="ring-layout">
              <svg width="116" height="116" viewBox="0 0 116 116" aria-label={`Attendance rate ${att.rate}%`}>
                <circle cx="58" cy="58" r={ringRadius} fill="none" stroke="#e9eef7" strokeWidth="11" />
                <circle
                  cx="58"
                  cy="58"
                  r={ringRadius}
                  fill="none"
                  stroke="url(#attGrad)"
                  strokeWidth="11"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={rateOffset}
                  transform="rotate(-90 58 58)"
                />
                <defs>
                  <linearGradient id="attGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#4f46e5" />
                    <stop offset="100%" stopColor="#10b981" />
                  </linearGradient>
                </defs>
                <text x="58" y="55" textAnchor="middle" fontSize="22" fontWeight="800" fill="#0f172a">
                  {att.rate || 0}%
                </text>
                <text x="58" y="72" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#64748b">
                  ON DUTY
                </text>
              </svg>

              <div className="legend-list">
                <div className="legend-item">
                  <span className="legend-left"><span className="legend-dot" style={{ background: "#10b981" }} /> Present</span>
                  <strong className="tabular">{att.present || 0}</strong>
                </div>
                <div className="legend-item">
                  <span className="legend-left"><span className="legend-dot" style={{ background: "#0ea5e9" }} /> Remote</span>
                  <strong className="tabular">{att.remote || 0}</strong>
                </div>
                <div className="legend-item">
                  <span className="legend-left"><span className="legend-dot" style={{ background: "#f59e0b" }} /> Late / Half Day</span>
                  <strong className="tabular">{(att.late || 0) + (att.half_day || 0)}</strong>
                </div>
                <div className="legend-item">
                  <span className="legend-left"><span className="legend-dot" style={{ background: "#ef4444" }} /> Absent</span>
                  <strong className="tabular">{att.absent || 0}</strong>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Department Payroll Breakdown */}
      <section className="card">
        <div className="card-head">
          <div>
            <h3>Department Headcount &amp; Payroll</h3>
            <p>Annual compensation allocation across teams</p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate("/departments")}>
            Manage Departments
          </button>
        </div>
        <div className="card-body">
          <div className="bar-list">
            {(stats.department_breakdown || []).map((dept) => (
              <div key={dept.id}>
                <div className="bar-row-head">
                  <strong>{dept.name} <span className="mono" style={{ fontWeight: 500 }}>({dept.code})</span></strong>
                  <span className="tabular">
                    {dept.employee_count} staff &middot; {formatCurrency(dept.total_payroll)} ({dept.percent}%)
                  </span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${Math.max(dept.percent, dept.employee_count ? 4 : 0)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
