import React from "react";
import { Icons } from "../components/Icons.jsx";

const BRANCH_OFFICES = [
  {
    city: "San Francisco Hub",
    role: "North America Operations",
    address: "548 Market Street, Suite 720, San Francisco, CA 94104, USA",
    phone: "+1 (415) 555-0192",
    email: "sf-office@apexworkforce.example",
    hours: "Mon – Fri · 9:00 AM – 6:00 PM PST",
    mapUrl: "https://maps.google.com/?q=548+Market+Street+San+Francisco+CA",
  },
  {
    city: "New York Studio",
    role: "Design & Client Success",
    address: "350 Fifth Avenue, Floor 41, New York, NY 10118, USA",
    phone: "+1 (212) 555-0148",
    email: "ny-office@apexworkforce.example",
    hours: "Mon – Fri · 9:00 AM – 6:00 PM EST",
    mapUrl: "https://maps.google.com/?q=350+Fifth+Avenue+New+York+NY",
  },
  {
    city: "Pune Engineering Center",
    role: "Platform & QA Labs",
    address: "Tower B, Magarpatta Cybercity, Hadapsar, Pune, MH 411013, India",
    phone: "+91 20 5550 8840",
    email: "pune-eng@apexworkforce.example",
    hours: "Mon – Fri · 9:30 AM – 6:30 PM IST",
    mapUrl: "https://maps.google.com/?q=Magarpatta+City+Pune",
  },
];

export default function OfficesPage({ navigate }) {
  return (
    <div>
      {/* Global Headquarters Dummy Address + Quick Links */}
      <div className="office-hero">
        <section className="office-hq-card">
          <span className="hero-eyebrow"><Icons.mapPin size={13} /> Global Headquarters</span>
          <h2>ApexWorkforce Technologies Pvt. Ltd.</h2>
          <address>
            742 Innovation Parkway, Tower 3, Suite 400<br />
            Outer Ring Road, Bellandur, Bengaluru<br />
            Karnataka 560103, India
          </address>

          <div className="office-contact-row">
            <a href="mailto:hr@apexworkforce.example"><Icons.mail size={15} /> hr@apexworkforce.example</a>
            <a href="tel:+918055501200"><Icons.phone size={15} /> +91 80 5550 1200</a>
            <a href="https://maps.google.com/?q=Bellandur+Bengaluru+560103" target="_blank" rel="noopener noreferrer">
              <Icons.external size={15} /> Open in Maps
            </a>
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <a
              href="https://maps.google.com/?q=Bellandur+Bengaluru+560103"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-hero btn-sm"
            >
              <Icons.mapPin size={15} /> Get Directions
            </a>
            <a href="mailto:support@apexworkforce.example" className="btn btn-hero-ghost btn-sm">
              <Icons.headphones size={15} /> Contact HR Helpdesk
            </a>
          </div>
        </section>

        {/* Quick Links Panel */}
        <section className="card">
          <div className="card-head">
            <div>
              <h3>Quick Links &amp; Resources</h3>
              <p>Direct portals, exports, and company documentation</p>
            </div>
          </div>
          <div className="card-body">
            <div className="link-grid">
              <button type="button" className="link-card" onClick={() => navigate("/employees")}>
                <div className="kpi-icon indigo" style={{ width: 38, height: 38 }}><Icons.users size={18} /></div>
                <div><strong>Directory</strong><span>All employee records</span></div>
              </button>
              <button type="button" className="link-card" onClick={() => navigate("/attendance")}>
                <div className="kpi-icon emerald" style={{ width: 38, height: 38 }}><Icons.clock size={18} /></div>
                <div><strong>Attendance</strong><span>Daily check-in logs</span></div>
              </button>
              <a className="link-card" href="/api/employees/" target="_blank" rel="noopener noreferrer">
                <div className="kpi-icon sky" style={{ width: 38, height: 38 }}><Icons.code size={18} /></div>
                <div><strong>REST API</strong><span>Live JSON endpoints</span></div>
              </a>
              <a className="link-card" href="/admin/">
                <div className="kpi-icon violet" style={{ width: 38, height: 38 }}><Icons.shield size={18} /></div>
                <div><strong>Admin Panel</strong><span>Django management</span></div>
              </a>
              <a className="link-card" href="/employees/export/">
                <div className="kpi-icon amber" style={{ width: 38, height: 38 }}><Icons.download size={18} /></div>
                <div><strong>Employee CSV</strong><span>Download directory</span></div>
              </a>
              <a className="link-card" href="/api/payroll/export/">
                <div className="kpi-icon rose" style={{ width: 38, height: 38 }}><Icons.wallet size={18} /></div>
                <div><strong>Payroll CSV</strong><span>Monthly sheet</span></div>
              </a>
            </div>
          </div>
        </section>
      </div>

      {/* Regional Branch Offices */}
      <section className="grid-3" style={{ marginBottom: 20 }}>
        {BRANCH_OFFICES.map((office) => (
          <div key={office.city} className="dept-card">
            <div className="dept-card-top">
              <div>
                <span className="badge-dept" style={{ marginBottom: 8 }}>{office.role}</span>
                <h4>{office.city}</h4>
              </div>
              <div className="kpi-icon indigo" style={{ width: 38, height: 38 }}>
                <Icons.building size={18} />
              </div>
            </div>
            <p style={{ lineHeight: 1.6 }}>{office.address}</p>
            <div style={{ fontSize: 12.5, color: "#475569", display: "grid", gap: 4 }}>
              <span style={{ display: "inline-flex", gap: 7, alignItems: "center" }}>
                <Icons.phone size={13} /> <a href={`tel:${office.phone}`}>{office.phone}</a>
              </span>
              <span style={{ display: "inline-flex", gap: 7, alignItems: "center" }}>
                <Icons.mail size={13} /> <a href={`mailto:${office.email}`}>{office.email}</a>
              </span>
              <span style={{ display: "inline-flex", gap: 7, alignItems: "center", color: "#64748b" }}>
                <Icons.clock size={13} /> {office.hours}
              </span>
            </div>
            <div style={{ paddingTop: 10, borderTop: "1px solid #e5eaf2" }}>
              <a href={office.mapUrl} target="_blank" rel="noopener noreferrer" className="btn btn-soft btn-sm">
                <Icons.external size={14} /> View Location Map
              </a>
            </div>
          </div>
        ))}
      </section>

      {/* External & Internal Company Portals */}
      <section className="card">
        <div className="card-head">
          <div>
            <h3>Company Portals &amp; Policies</h3>
            <p>Useful dummy links for employees, HR teams, and engineering staff</p>
          </div>
        </div>
        <div className="card-body">
          <div className="grid-3">
            <a className="link-card" href="https://docs.djangoproject.com/" target="_blank" rel="noopener noreferrer">
              <div className="kpi-icon indigo" style={{ width: 38, height: 38 }}><Icons.book size={18} /></div>
              <div><strong>Employee Handbook</strong><span>Policies &amp; code of conduct</span></div>
            </a>
            <a className="link-card" href="https://react.dev/" target="_blank" rel="noopener noreferrer">
              <div className="kpi-icon sky" style={{ width: 38, height: 38 }}><Icons.briefcase size={18} /></div>
              <div><strong>Internal Careers</strong><span>Open roles &amp; referrals</span></div>
            </a>
            <a className="link-card" href="mailto:it-helpdesk@apexworkforce.example">
              <div className="kpi-icon emerald" style={{ width: 38, height: 38 }}><Icons.headphones size={18} /></div>
              <div><strong>IT Support Desk</strong><span>it-helpdesk@apexworkforce.example</span></div>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
