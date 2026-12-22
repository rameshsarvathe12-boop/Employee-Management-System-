import React, { useCallback, useEffect, useState } from "react";
import { api, formatCurrency } from "../api.js";
import { Icons } from "../components/Icons.jsx";
import { Avatar, DeptBadge, EmptyState, LoadingState, Modal, StatusBadge } from "../components/UI.jsx";

export default function PayrollPage({ notify }) {
  const [period, setPeriod] = useState(new Date().toISOString().slice(0, 7));
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [data, setData] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    employee: "",
    pay_period: new Date().toISOString().slice(0, 7),
    base_salary: "",
    bonus: "0.00",
    deductions: "0.00",
    status: "Draft",
    notes: "",
  });
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [payRes, empRes] = await Promise.all([
        api.getPayroll({ period, status: statusFilter, q: search }),
        api.getEmployees({}),
      ]);
      setData(payRes);
      setEmployees(empRes.results || []);
    } catch (e) {
      notify(e.message, "error");
    } finally {
      setLoading(false);
    }
  }, [period, statusFilter, search, notify]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    const first = employees[0];
    setEditing(null);
    setForm({
      employee: first ? String(first.id) : "",
      pay_period: period || new Date().toISOString().slice(0, 7),
      base_salary: first ? (Number(first.salary) / 12).toFixed(2) : "",
      bonus: "0.00",
      deductions: first ? ((Number(first.salary) / 12) * 0.15).toFixed(2) : "0.00",
      status: "Draft",
      notes: "",
    });
    setErr("");
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      employee: String(row.employee),
      pay_period: row.pay_period,
      base_salary: Number(row.base_salary).toFixed(2),
      bonus: Number(row.bonus).toFixed(2),
      deductions: Number(row.deductions).toFixed(2),
      status: row.status,
      notes: row.notes || "",
    });
    setErr("");
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErr("");
    try {
      if (editing) {
        await api.updatePayrollEntry(editing.id, {
          base_salary: form.base_salary,
          bonus: form.bonus,
          deductions: form.deductions,
          status: form.status,
          notes: form.notes,
        });
        notify(`Updated payroll for ${editing.full_name}.`, "success");
      } else {
        await api.savePayrollEntry({
          ...form,
          employee: Number(form.employee),
        });
        notify("Payroll entry saved.", "success");
      }
      setModalOpen(false);
      await load();
    } catch (error) {
      setErr(error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleGenerate = async () => {
    try {
      const res = await api.generatePayroll(period || new Date().toISOString().slice(0, 7));
      notify(res.message, "success");
      await load();
    } catch (e) {
      notify(e.message, "error");
    }
  };

  const handleMarkPaid = async (row) => {
    try {
      await api.updatePayrollEntry(row.id, { status: "Paid" });
      notify(`Marked ${row.full_name} as Paid.`, "success");
      await load();
    } catch (e) {
      notify(e.message, "error");
    }
  };

  const handleDelete = async (row) => {
    try {
      await api.deletePayrollEntry(row.id);
      notify(`Removed payroll entry for ${row.full_name}.`, "info");
      await load();
    } catch (e) {
      notify(e.message, "error");
    }
  };

  const s = data?.summary || {};
  const previewNet =
    (parseFloat(form.base_salary) || 0) +
    (parseFloat(form.bonus) || 0) -
    (parseFloat(form.deductions) || 0);

  return (
    <div>
      <section className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Base Salaries</div>
            <div className="kpi-value tabular">{formatCurrency(s.total_base)}</div>
            <div className="kpi-sub">{s.headcount || 0} entries for {period || "all"}</div>
          </div>
          <div className="kpi-icon indigo"><Icons.wallet size={22} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Bonuses</div>
            <div className="kpi-value tabular" style={{ color: "#059669" }}>+{formatCurrency(s.total_bonus)}</div>
            <div className="kpi-sub">Performance &amp; incentives</div>
          </div>
          <div className="kpi-icon emerald"><Icons.sparkles size={22} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Deductions</div>
            <div className="kpi-value tabular" style={{ color: "#dc2626" }}>-{formatCurrency(s.total_deductions)}</div>
            <div className="kpi-sub">Tax &amp; statutory withholdings</div>
          </div>
          <div className="kpi-icon rose"><Icons.shield size={22} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Net Payout</div>
            <div className="kpi-value tabular">{formatCurrency(s.total_net)}</div>
            <div className="kpi-sub">{s.paid_count || 0} paid &middot; {s.draft_count || 0} draft</div>
          </div>
          <div className="kpi-icon violet"><Icons.check size={22} /></div>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <h3>Payroll — Salaries, Bonuses &amp; Deductions</h3>
            <p>Edit individual bonuses/deductions, mark salaries paid, or generate a full month</p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="btn btn-soft btn-sm" onClick={handleGenerate}>
              <Icons.sparkles size={15} /> Generate {period}
            </button>
            <a href={`/api/payroll/export/${period ? `?period=${period}` : ""}`} className="btn btn-secondary btn-sm">
              <Icons.download size={15} /> Export CSV
            </a>
            <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
              <Icons.plus size={15} /> Add Entry
            </button>
          </div>
        </div>

        <div className="toolbar">
          <div className="search-box">
            <Icons.search size={16} />
            <input
              className="form-control"
              placeholder="Search employee or notes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <input
            type="month"
            className="form-control compact"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          />
          <select className="form-control compact" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="Draft">Draft</option>
            <option value="Processed">Processed</option>
            <option value="Paid">Paid</option>
          </select>
        </div>

        {loading ? (
          <LoadingState label="Loading payroll entries..." />
        ) : (data?.results || []).length === 0 ? (
          <EmptyState
            icon={Icons.wallet}
            title={`No payroll entries for ${period}`}
            description="Generate entries for all active employees in one click."
            action={
              <button type="button" className="btn btn-primary btn-sm" onClick={handleGenerate}>
                Generate Payroll for {period}
              </button>
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Period</th>
                  <th style={{ textAlign: "right" }}>Base Salary</th>
                  <th style={{ textAlign: "right" }}>Bonus</th>
                  <th style={{ textAlign: "right" }}>Deductions</th>
                  <th style={{ textAlign: "right" }}>Net Pay</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.results.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div className="person-cell">
                        <Avatar initials={row.initials} deptCode={row.department_code} size="sm" />
                        <div>
                          <span className="person-name" style={{ cursor: "default" }}>{row.full_name}</span>
                          <span className="person-sub">{row.employee_code} &middot; {row.job_title}</span>
                        </div>
                      </div>
                    </td>
                    <td><DeptBadge code={row.department_code} name={row.department_name} /></td>
                    <td className="mono">{row.pay_period}</td>
                    <td className="tabular" style={{ textAlign: "right" }}>{formatCurrency(row.base_salary, 2)}</td>
                    <td className="tabular" style={{ textAlign: "right", color: "#059669" }}>+{formatCurrency(row.bonus, 2)}</td>
                    <td className="tabular" style={{ textAlign: "right", color: "#dc2626" }}>-{formatCurrency(row.deductions, 2)}</td>
                    <td className="tabular" style={{ textAlign: "right", fontWeight: 700 }}>{formatCurrency(row.net_pay, 2)}</td>
                    <td><StatusBadge value={row.status === "Paid" ? "Approved" : row.status === "Processed" ? "Remote" : "Pending"} /></td>
                    <td>
                      <div className="actions-cell">
                        {row.status !== "Paid" && (
                          <button type="button" className="icon-btn success" title="Mark Paid" onClick={() => handleMarkPaid(row)}>
                            <Icons.check size={16} />
                          </button>
                        )}
                        <button type="button" className="icon-btn" title="Edit salary, bonus & deductions" onClick={() => openEdit(row)}>
                          <Icons.edit size={16} />
                        </button>
                        <button type="button" className="icon-btn danger" title="Delete entry" onClick={() => handleDelete(row)}>
                          <Icons.trash size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        open={modalOpen}
        size="md"
        title={editing ? `Edit Payroll — ${editing.full_name}` : "Add Payroll Entry"}
        subtitle="Manage monthly base salary, performance bonus, and deductions."
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" form="payrollForm" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : "Save Payroll Entry"}
            </button>
          </>
        }
      >
        {err && <div className="error-banner">{err}</div>}
        <form id="payrollForm" onSubmit={handleSave}>
          <div className="form-grid">
            {!editing && (
              <div className="field span-2">
                <label>Employee <span className="req">*</span></label>
                <select
                  className="form-control"
                  value={form.employee}
                  onChange={(e) => {
                    const emp = employees.find((x) => String(x.id) === e.target.value);
                    setForm((f) => ({
                      ...f,
                      employee: e.target.value,
                      base_salary: emp ? (Number(emp.salary) / 12).toFixed(2) : f.base_salary,
                    }));
                  }}
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>{emp.employee_code} — {emp.full_name}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="field">
              <label>Pay Period</label>
              <input type="month" className="form-control" disabled={Boolean(editing)} value={form.pay_period} onChange={(e) => setForm((f) => ({ ...f, pay_period: e.target.value }))} />
            </div>
            <div className="field">
              <label>Status</label>
              <select className="form-control" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
                <option value="Draft">Draft</option>
                <option value="Processed">Processed</option>
                <option value="Paid">Paid</option>
              </select>
            </div>
            <div className="field">
              <label>Base Salary (USD) <span className="req">*</span></label>
              <input type="number" step="0.01" min="0" required className="form-control tabular" value={form.base_salary} onChange={(e) => setForm((f) => ({ ...f, base_salary: e.target.value }))} />
            </div>
            <div className="field">
              <label>Bonus (USD)</label>
              <input type="number" step="0.01" min="0" className="form-control tabular" value={form.bonus} onChange={(e) => setForm((f) => ({ ...f, bonus: e.target.value }))} />
            </div>
            <div className="field">
              <label>Deductions (USD)</label>
              <input type="number" step="0.01" min="0" className="form-control tabular" value={form.deductions} onChange={(e) => setForm((f) => ({ ...f, deductions: e.target.value }))} />
            </div>
            <div className="field">
              <label>Calculated Net Pay</label>
              <div className="form-control tabular" style={{ background: "#eef2ff", fontWeight: 800, color: "#312e81" }}>
                {formatCurrency(previewNet, 2)}
              </div>
            </div>
            <div className="field span-2">
              <label>Notes</label>
              <input className="form-control" placeholder="e.g., Q4 performance bonus, tax adjustment..." value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
