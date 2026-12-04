import { useEffect, useState } from "react";
import { NavLink, Outlet, Route, Routes } from "react-router-dom";
import { API_BASE, api } from "./api";
import OverviewPage from "./pages/OverviewPage";
import RosterPage from "./pages/RosterPage";
import TeamPage from "./pages/TeamPage";
import AddDataPage from "./pages/AddDataPage";
import MasterDataPage from "./pages/MasterDataPage";
import AutomationPage from "./pages/AutomationPage";
import { Icon } from "./components/ui";

type Health = "checking" | "ok" | "down";

const NAV = [
  { to: "/", label: "Overview", icon: "grid" as const, end: true },
  { to: "/team", label: "Team", icon: "users" as const, end: false },
  { to: "/add", label: "Add data", icon: "plus" as const, end: false },
  { to: "/master", label: "Master data", icon: "database" as const, end: false },
  { to: "/automation", label: "Automation", icon: "bolt" as const, end: false },
];

function Layout() {
  const [health, setHealth] = useState<Health>("checking");
  const [detail, setDetail] = useState("");

  useEffect(() => {
    let cancelled = false;
    api
      .health()
      .then(() => {
        if (!cancelled) setHealth("ok");
      })
      .catch(() => {
        if (!cancelled) setHealth("down");
        if (!cancelled) setDetail("Host unreachable or waking up");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brandmark">
          <div className="logo">DS</div>
          <div>
            <div className="brand-name">Datastraw</div>
            <div className="brand-sub">Smart roster</div>
          </div>
        </div>

        <nav className="nav">
          <div className="nav-section">Workspace</div>
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
            >
              <Icon name={item.icon} />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className="api-row">
            <span className={`api-dot ${health === "ok" ? "ok" : health === "down" ? "down" : ""}`} />
            {health === "ok" ? "API connected" : health === "down" ? "API unavailable" : "Checking API…"}
          </div>
          <div className="mono">{API_BASE}</div>
          {health === "down" && detail ? <div>{detail}</div> : null}
        </div>
      </aside>

      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}

function NotFound() {
  return (
    <div className="card">
      <div className="empty">
        <div className="empty-title">Page not found</div>
        Use the sidebar to get back to the workspace.
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<OverviewPage />} />
        <Route path="rosters/:rosterId" element={<RosterPage />} />
        <Route path="team" element={<TeamPage />} />
        <Route path="add" element={<AddDataPage />} />
        <Route path="master" element={<MasterDataPage />} />
        <Route path="automation" element={<AutomationPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
