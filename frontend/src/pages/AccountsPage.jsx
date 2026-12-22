import React, { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { Icons } from "../components/Icons.jsx";
import { Avatar, ConfirmModal, LoadingState, StatusBadge } from "../components/UI.jsx";

const ROLE_COLORS = {
  Admin: "badge-dept",
  "HR Manager": "badge-approved",
  Employee: "badge-neutral",
};

export default function AccountsPage({ currentUser, onAuthChange, notify }) {
  const [tab, setTab] = useState(currentUser ? "roles" : "login");
  const [users, setUsers] = useState([]);
  const [summary, setSummary] = useState({});
  const [departments, setDepartments] = useState([]);
  const [roleFilter, setRoleFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loadingUsers, setLoadingUsers] = useState(true);

  const [loginForm, setLoginForm] = useState({ username: "", password: "" });
  const [regForm, setRegForm] = useState({
    username: "",
    email: "",
    first_name: "",
    last_name: "",
    role: "Employee",
    department: "",
    title: "",
    phone: "",
    password: "",
    confirm_password: "",
  });
  const [authErr, setAuthErr] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [delTarget, setDelTarget] = useState(null);

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const [uRes, dRes] = await Promise.all([
        api.getUsers({ role: roleFilter, q: search }),
        api.getDepartments(),
      ]);
      setUsers(uRes.results || []);
      setSummary(uRes.summary || {});
      setDepartments(dRes.results || []);
    } catch (e) {
      notify(e.message, "error");
    } finally {
      setLoadingUsers(false);
    }
  }, [roleFilter, search, notify]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setAuthErr("");
    try {
      const res = await api.login(loginForm);
      notify(res.message, "success");
      onAuthChange(res.user);
      setLoginForm({ username: "", password: "" });
      setTab("roles");
    } catch (err) {
      setAuthErr(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setAuthErr("");
    setFieldErrors({});
    try {
      const payload = {
        ...regForm,
        department: regForm.department ? Number(regForm.department) : null,
      };
      const res = await api.register(payload);
      notify(res.message, "success");
      onAuthChange(res.user);
      setRegForm({
        username: "",
        email: "",
        first_name: "",
        last_name: "",
        role: "Employee",
        department: "",
        title: "",
        phone: "",
        password: "",
        confirm_password: "",
      });
      await loadUsers();
      setTab("roles");
    } catch (err) {
      setAuthErr(err.message);
      if (err.details) setFieldErrors(err.details);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
      onAuthChange(null);
      notify("Signed out successfully.", "info");
      setTab("login");
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const updateRole = async (user, newRole) => {
    try {
      const res = await api.updateUser(user.id, { role: newRole });
      notify(`${user.username} is now ${newRole}.`, "success");
      if (currentUser?.id === user.id) onAuthChange(res.user);
      await loadUsers();
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const toggleActive = async (user) => {
    try {
      await api.updateUser(user.id, { is_active: !user.is_active });
      notify(`${user.username} ${user.is_active ? "deactivated" : "activated"}.`, "success");
      await loadUsers();
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const handleDeleteUser = async () => {
    if (!delTarget) return;
    try {
      await api.deleteUser(delTarget.id);
      notify(`Deleted account '${delTarget.username}'.`, "success");
      setDelTarget(null);
      await loadUsers();
    } catch (err) {
      notify(err.message, "error");
      setDelTarget(null);
    }
  };

  const fillDemo = (username, password) => {
    setLoginForm({ username, password });
    setAuthErr("");
  };

  return (
    <div>
      {/* KPI Summary */}
      <section className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Accounts</div>
            <div className="kpi-value tabular">{summary.total || 0}</div>
            <div className="kpi-sub">{summary.active || 0} active users</div>
          </div>
          <div className="kpi-icon indigo"><Icons.shield size={22} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Admins</div>
            <div className="kpi-value tabular">{summary.admins || 0}</div>
            <div className="kpi-sub">Full system access</div>
          </div>
          <div className="kpi-icon violet"><Icons.sparkles size={22} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">HR Managers</div>
            <div className="kpi-value tabular">{summary.hr_managers || 0}</div>
            <div className="kpi-sub">People, payroll &amp; leaves</div>
          </div>
          <div className="kpi-icon emerald"><Icons.users size={22} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Employees</div>
            <div className="kpi-value tabular">{summary.employees || 0}</div>
            <div className="kpi-sub">Self-service accounts</div>
          </div>
          <div className="kpi-icon sky"><Icons.briefcase size={22} /></div>
        </div>
      </section>

      {/* Active Session Banner */}
      {currentUser && (
        <section className="card" style={{ marginBottom: 20 }}>
          <div className="card-body" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <Avatar initials={currentUser.initials} deptCode={currentUser.department?.code || "ENG"} size="md" />
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <strong style={{ fontSize: 15.5 }}>{currentUser.full_name}</strong>
                  <span className={ROLE_COLORS[currentUser.role] || "badge-neutral"}>{currentUser.role}</span>
                </div>
                <span className="person-sub">@{currentUser.username} &middot; {currentUser.email}</span>
              </div>
            </div>
            <button type="button" className="btn btn-danger-soft btn-sm" onClick={handleLogout}>
              <Icons.x size={15} /> Sign Out
            </button>
          </div>
        </section>
      )}

      {/* Tabs Header */}
      <div className="card">
        <div className="card-head">
          <div>
            <h3>Accounts, Authentication &amp; Roles</h3>
            <p>Manage sign in, logout, registration, and role-based access levels</p>
          </div>
          <div className="pill-tabs">
            <button type="button" className={`pill-tab ${tab === "login" ? "active" : ""}`} onClick={() => { setAuthErr(""); setTab("login"); }}>
              Sign In
            </button>
            <button type="button" className={`pill-tab ${tab === "register" ? "active" : ""}`} onClick={() => { setAuthErr(""); setTab("register"); }}>
              Register
            </button>
            <button type="button" className={`pill-tab ${tab === "roles" ? "active" : ""}`} onClick={() => setTab("roles")}>
              User Roles ({summary.total || 0})
            </button>
          </div>
        </div>

        {/* Sign In Tab */}
        {tab === "login" && (
          <div className="card-body">
            <div className="grid-equal" style={{ alignItems: "start", marginBottom: 0 }}>
              <form onSubmit={handleLogin} style={{ display: "grid", gap: 14, maxWidth: 440 }}>
                <h4 style={{ margin: 0, fontSize: 17 }}>Sign in to your account</h4>
                {authErr && <div className="error-banner" style={{ marginBottom: 0 }}>{authErr}</div>}
                <div className="field">
                  <label>Username or Email</label>
                  <input
                    className="form-control"
                    required
                    placeholder="admin"
                    value={loginForm.username}
                    onChange={(e) => setLoginForm((f) => ({ ...f, username: e.target.value }))}
                  />
                </div>
                <div className="field">
                  <label>Password</label>
                  <input
                    type="password"
                    className="form-control"
                    required
                    placeholder="••••••••"
                    value={loginForm.password}
                    onChange={(e) => setLoginForm((f) => ({ ...f, password: e.target.value }))}
                  />
                </div>
                <div style={{ display: "flex", gap: 10 }}>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? "Signing in..." : "Sign In"}
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => setTab("register")}>
                    Create Account
                  </button>
                </div>
              </form>

              <div className="dept-card" style={{ background: "#f8fafd" }}>
                <h4 style={{ margin: "0 0 4px" }}>Quick Demo Credentials</h4>
                <p style={{ marginBottom: 10 }}>Click any role below to auto-fill sign-in details:</p>
                <div style={{ display: "grid", gap: 8 }}>
                  <button type="button" className="link-card" onClick={() => fillDemo("admin", "Admin@123")}>
                    <span className="badge-dept">Admin</span>
                    <div><strong>admin</strong><span>Password: Admin@123</span></div>
                  </button>
                  <button type="button" className="link-card" onClick={() => fillDemo("hr", "Hr@12345")}>
                    <span className="badge badge-approved">HR Manager</span>
                    <div><strong>hr</strong><span>Password: Hr@12345</span></div>
                  </button>
                  <button type="button" className="link-card" onClick={() => fillDemo("employee", "Emp@12345")}>
                    <span className="badge-neutral">Employee</span>
                    <div><strong>employee</strong><span>Password: Emp@12345</span></div>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Register Tab */}
        {tab === "register" && (
          <div className="card-body">
            {authErr && <div className="error-banner">{authErr}</div>}
            <form onSubmit={handleRegister} noValidate style={{ maxWidth: 760 }}>
              <div className="form-grid">
                <div className="field">
                  <label>Username <span className="req">*</span></label>
                  <input className={`form-control ${fieldErrors.username ? "invalid" : ""}`} value={regForm.username} placeholder="rahul.dev" onChange={(e) => setRegForm((f) => ({ ...f, username: e.target.value }))} />
                  {fieldErrors.username && <span className="field-error">{fieldErrors.username}</span>}
                </div>
                <div className="field">
                  <label>Email Address <span className="req">*</span></label>
                  <input type="email" className={`form-control ${fieldErrors.email ? "invalid" : ""}`} value={regForm.email} placeholder="rahul@apexworkforce.example" onChange={(e) => setRegForm((f) => ({ ...f, email: e.target.value }))} />
                  {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
                </div>
                <div className="field">
                  <label>First Name</label>
                  <input className="form-control" value={regForm.first_name} placeholder="Rahul" onChange={(e) => setRegForm((f) => ({ ...f, first_name: e.target.value }))} />
                </div>
                <div className="field">
                  <label>Last Name</label>
                  <input className="form-control" value={regForm.last_name} placeholder="Verma" onChange={(e) => setRegForm((f) => ({ ...f, last_name: e.target.value }))} />
                </div>
                <div className="field">
                  <label>User Role <span className="req">*</span></label>
                  <select className="form-control" value={regForm.role} onChange={(e) => setRegForm((f) => ({ ...f, role: e.target.value }))}>
                    <option value="Employee">Employee</option>
                    <option value="HR Manager">HR Manager</option>
                    <option value="Admin">Admin</option>
                  </select>
                </div>
                <div className="field">
                  <label>Department</label>
                  <select className="form-control" value={regForm.department} onChange={(e) => setRegForm((f) => ({ ...f, department: e.target.value }))}>
                    <option value="">Optional...</option>
                    {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Password <span className="req">*</span></label>
                  <input type="password" className={`form-control ${fieldErrors.password ? "invalid" : ""}`} value={regForm.password} placeholder="Min 8 characters" onChange={(e) => setRegForm((f) => ({ ...f, password: e.target.value }))} />
                  {fieldErrors.password && <span className="field-error">{fieldErrors.password}</span>}
                </div>
                <div className="field">
                  <label>Confirm Password <span className="req">*</span></label>
                  <input type="password" className={`form-control ${fieldErrors.confirm_password ? "invalid" : ""}`} value={regForm.confirm_password} placeholder="Repeat password" onChange={(e) => setRegForm((f) => ({ ...f, confirm_password: e.target.value }))} />
                  {fieldErrors.confirm_password && <span className="field-error">{fieldErrors.confirm_password}</span>}
                </div>
              </div>
              <div style={{ marginTop: 18, display: "flex", gap: 10 }}>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? "Creating..." : "Create Account & Sign In"}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setTab("login")}>
                  Back to Sign In
                </button>
              </div>
            </form>
          </div>
        )}

        {/* User Roles Management Tab */}
        {tab === "roles" && (
          <>
            <div className="toolbar">
              <div className="search-box">
                <Icons.search size={16} />
                <input
                  className="form-control"
                  placeholder="Search username, name, email..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <select className="form-control compact" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
                <option value="">All Roles</option>
                <option value="Admin">Admin</option>
                <option value="HR Manager">HR Manager</option>
                <option value="Employee">Employee</option>
              </select>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setTab("register")}>
                <Icons.plus size={15} /> Register User
              </button>
            </div>
            {loadingUsers ? (
              <LoadingState label="Loading user accounts..." />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Role</th>
                      <th>Department</th>
                      <th>Status</th>
                      <th style={{ textAlign: "right" }}>Role &amp; Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td>
                          <div className="person-cell">
                            <Avatar initials={u.initials} deptCode={u.department?.code || "OPS"} size="sm" />
                            <div>
                              <span className="person-name" style={{ cursor: "default" }}>
                                {u.full_name} {currentUser?.id === u.id && <span className="badge-dept" style={{ marginLeft: 6, fontSize: 10 }}>You</span>}
                              </span>
                              <span className="person-sub">@{u.username} &middot; {u.email}</span>
                            </div>
                          </div>
                        </td>
                        <td><span className={ROLE_COLORS[u.role] || "badge-neutral"}>{u.role}</span></td>
                        <td>{u.department?.name || "—"}</td>
                        <td><StatusBadge value={u.is_active ? "Active" : "Inactive"} /></td>
                        <td>
                          <div className="actions-cell" style={{ alignItems: "center" }}>
                            <select
                              className="form-control"
                              style={{ width: 126, padding: "5px 8px", fontSize: 12 }}
                              value={u.role}
                              onChange={(e) => updateRole(u, e.target.value)}
                            >
                              <option value="Admin">Admin</option>
                              <option value="HR Manager">HR Manager</option>
                              <option value="Employee">Employee</option>
                            </select>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => toggleActive(u)}
                            >
                              {u.is_active ? "Disable" : "Enable"}
                            </button>
                            <button
                              type="button"
                              className="icon-btn danger"
                              title="Delete account"
                              onClick={() => setDelTarget(u)}
                            >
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
          </>
        )}
      </div>

      <ConfirmModal
        open={Boolean(delTarget)}
        title="Delete User Account"
        message={delTarget ? `Permanently delete user account '@${delTarget.username}'?` : ""}
        confirmLabel="Delete Account"
        onCancel={() => setDelTarget(null)}
        onConfirm={handleDeleteUser}
      />
    </div>
  );
}
