import React, { useCallback, useEffect, useState } from "react";
import { api } from "./api.js";
import { Icons } from "./components/Icons.jsx";
import { Avatar, ToastStack } from "./components/UI.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import EmployeesPage from "./pages/EmployeesPage.jsx";
import DepartmentsPage from "./pages/DepartmentsPage.jsx";
import AttendancePage from "./pages/AttendancePage.jsx";
import LeavesPage from "./pages/LeavesPage.jsx";
import PayrollPage from "./pages/PayrollPage.jsx";
import AnalyticsPage from "./pages/AnalyticsPage.jsx";
import OfficesPage from "./pages/OfficesPage.jsx";
import AccountsPage from "./pages/AccountsPage.jsx";

const ROUTE_META = {
  "/": { title: "Workforce Dashboard", subtitle: "Total employees, departments, attendance & payroll overview" },
  "/employees": { title: "Employee Directory", subtitle: "Add, view, update, delete and search employee records" },
  "/departments": { title: "Departments", subtitle: "Manage departments, designations and employee assignments" },
  "/attendance": { title: "Attendance Tracker", subtitle: "Track daily attendance, working hours and absences" },
  "/leaves": { title: "Leave Management", subtitle: "Apply for leave and approve or reject requests" },
  "/payroll": { title: "Payroll Center", subtitle: "Manage salaries, bonuses and deductions" },
  "/analytics": { title: "Analytics & Reports", subtitle: "Workforce charts and downloadable CSV reports" },
  "/accounts": { title: "Accounts & User Roles", subtitle: "Manage login, logout, registration and user roles" },
  "/offices": { title: "Offices & Quick Links", subtitle: "Headquarters address, regional hubs & company portals" },
};

function normalizePath(pathname) {
  if (pathname.startsWith("/employees")) return "/employees";
  if (ROUTE_META[pathname]) return pathname;
  return "/";
}

export default function App() {
  const [route, setRoute] = useState(() => normalizePath(window.location.pathname));
  const [stats, setStats] = useState(null);
  const [loadingStats, setLoadingStats] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [openAddSignal, setOpenAddSignal] = useState(0);

  const notify = useCallback((message, type = "info") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshStats = useCallback(async () => {
    try {
      const data = await api.getStats();
      setStats(data);
    } catch (err) {
      notify(err.message || "Could not load dashboard metrics.", "error");
    } finally {
      setLoadingStats(false);
    }
  }, [notify]);

  useEffect(() => {
    refreshStats();
    api.getMe().then((res) => setCurrentUser(res?.user || null)).catch(() => {});
  }, [refreshStats]);

  useEffect(() => {
    const onPop = () => setRoute(normalizePath(window.location.pathname));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = useCallback((path) => {
    const clean = normalizePath(path);
    if (window.location.pathname !== clean) {
      window.history.pushState({}, "", clean);
    }
    setRoute(clean);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleQuickAdd = useCallback(() => {
    navigate("/employees");
    setOpenAddSignal((n) => n + 1);
  }, [navigate]);

  const meta = ROUTE_META[route] || ROUTE_META["/"];
  const pendingLeaves = stats?.leave_summary?.pending || 0;

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`} aria-label="Main navigation">
        <div className="sidebar-brand" onClick={() => navigate("/")} role="button" tabIndex={0}>
          <div className="brand-logo">AW</div>
          <div className="brand-meta">
            <strong>ApexWorkforce</strong>
            <span>HR Management Suite</span>
          </div>
        </div>

        <nav className="sidebar-scroll">
          <div className="nav-group">
            <div className="nav-group-label">Core HR</div>
            <button type="button" className={`nav-item ${route === "/" ? "active" : ""}`} onClick={() => navigate("/")}>
              <Icons.dashboard /> Dashboard
            </button>
            <button type="button" className={`nav-item ${route === "/employees" ? "active" : ""}`} onClick={() => navigate("/employees")}>
              <Icons.users /> Employees
              {stats && <span className="nav-badge">{stats.total_employees}</span>}
            </button>
            <button type="button" className={`nav-item ${route === "/departments" ? "active" : ""}`} onClick={() => navigate("/departments")}>
              <Icons.building /> Departments
              {stats && <span className="nav-badge">{stats.departments}</span>}
            </button>
          </div>

          <div className="nav-group">
            <div className="nav-group-label">Workspace Apps</div>
            <button type="button" className={`nav-item ${route === "/attendance" ? "active" : ""}`} onClick={() => navigate("/attendance")}>
              <Icons.clock /> Attendance
            </button>
            <button type="button" className={`nav-item ${route === "/leaves" ? "active" : ""}`} onClick={() => navigate("/leaves")}>
              <Icons.calendar /> Leaves
              {pendingLeaves > 0 && <span className="nav-badge warn">{pendingLeaves}</span>}
            </button>
            <button type="button" className={`nav-item ${route === "/payroll" ? "active" : ""}`} onClick={() => navigate("/payroll")}>
              <Icons.wallet /> Payroll
            </button>
            <button type="button" className={`nav-item ${route === "/analytics" ? "active" : ""}`} onClick={() => navigate("/analytics")}>
              <Icons.chart /> Analytics
            </button>
            <button type="button" className={`nav-item ${route === "/accounts" ? "active" : ""}`} onClick={() => navigate("/accounts")}>
              <Icons.shield /> Accounts &amp; Roles
            </button>
          </div>

          <div className="nav-group">
            <div className="nav-group-label">Company &amp; Links</div>
            <button type="button" className={`nav-item ${route === "/offices" ? "active" : ""}`} onClick={() => navigate("/offices")}>
              <Icons.mapPin /> Offices &amp; Links
            </button>
            <a className="nav-item" href="/api/employees/" target="_blank" rel="noopener noreferrer">
              <Icons.code /> REST API
            </a>
            <a className="nav-item" href="/employees/export/">
              <Icons.download /> Export CSV
            </a>
            <a className="nav-item" href="/admin/">
              <Icons.briefcase /> Admin Portal
            </a>
          </div>
        </nav>

        {/* Dummy Headquarters Address & Quick Links inside Sidebar (Footer Removed) */}
        <div className="sidebar-office-card">
          <div className="sidebar-office-head">
            <Icons.mapPin size={12} /> Headquarters
          </div>
          <address>
            742 Innovation Parkway, Suite 400<br />
            Bellandur, Bengaluru 560103
          </address>
          <div className="sidebar-office-links">
            <button type="button" onClick={() => navigate("/offices")}>Offices</button>
            <a href="mailto:hr@apexworkforce.example">Email HR</a>
            <a href="tel:+918055501200">Call</a>
            <a href="https://maps.google.com/?q=Bellandur+Bengaluru+560103" target="_blank" rel="noopener noreferrer">Maps</a>
          </div>
        </div>
      </aside>
      <div className={`sidebar-backdrop ${sidebarOpen ? "open" : ""}`} onClick={() => setSidebarOpen(false)} />

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button type="button" className="mobile-toggle" onClick={() => setSidebarOpen((o) => !o)} aria-label="Toggle sidebar">
              <Icons.menu size={19} />
            </button>
            <div className="page-heading">
              <h1>{meta.title}</h1>
              <span>{meta.subtitle}</span>
            </div>
          </div>

          <div className="topbar-actions">
            {currentUser ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ padding: "4px 10px 4px 5px", borderRadius: 999 }}
                onClick={() => navigate("/accounts")}
              >
                <Avatar initials={currentUser.initials} deptCode={currentUser.department?.code || "ENG"} size="sm" />
                <span style={{ fontSize: 12.5 }}>{currentUser.username} · {currentUser.role}</span>
              </button>
            ) : (
              <button type="button" className="btn btn-soft btn-sm" onClick={() => navigate("/accounts")}>
                <Icons.shield size={15} /> Sign In / Roles
              </button>
            )}
            <button type="button" className="btn btn-primary btn-sm" onClick={handleQuickAdd}>
              <Icons.plus size={15} /> Add Employee
            </button>
          </div>
        </header>

        <main className="page-container">
          {route === "/" && (
            <DashboardPage stats={stats} loading={loadingStats} navigate={navigate} onQuickAdd={handleQuickAdd} currentUser={currentUser} />
          )}
          {route === "/employees" && (
            <EmployeesPage notify={notify} onDataChanged={refreshStats} openAddSignal={openAddSignal} suggestedCode={stats?.suggested_code} />
          )}
          {route === "/departments" && (
            <DepartmentsPage notify={notify} onDataChanged={refreshStats} />
          )}
          {route === "/attendance" && (
            <AttendancePage notify={notify} onDataChanged={refreshStats} />
          )}
          {route === "/leaves" && (
            <LeavesPage notify={notify} onDataChanged={refreshStats} />
          )}
          {route === "/payroll" && <PayrollPage notify={notify} />}
          {route === "/analytics" && <AnalyticsPage stats={stats} loading={loadingStats} />}
          {route === "/accounts" && (
            <AccountsPage currentUser={currentUser} onAuthChange={setCurrentUser} notify={notify} />
          )}
          {route === "/offices" && <OfficesPage navigate={navigate} />}
        </main>
      </div>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
