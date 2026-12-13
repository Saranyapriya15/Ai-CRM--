"use client";
import React, { useState, useEffect, useRef } from "react";
import {
  LayoutDashboard,
  UsersRound,
  Columns3,
  MessageSquareText,
  SlidersHorizontal,
  Sparkles,
  ChartPie,
  Search,
  Bell,
  ChevronDown,
  Plus,
  Download,
  PanelLeft,
  Menu,
  X,
  Settings,
  Database,
  CircleHelp,
  CloudCheck,
  Check,
  LoaderCircle,
  RotateCcw,
  CalendarDays,
  ChevronRight,
} from "lucide-react";
import {
  type Customer,
  type Workspace,
  type Stage,
  type Rules,
  blank,
  isoDay,
  relative,
  score,
  classify,
} from "./model";
import { seed } from "./seed";
import { Modal, Contact, type Open } from "./widgets";
import Dashboard from "./dashboard";
import { Editor, RulePage } from "./details";
import { Customers, Pipeline, FollowUps, Insights, search } from "./sections";

const pages = [
  { name: "Dashboard", icon: LayoutDashboard, desc: "Welcome back, Nova. Here’s your sales overview." },
  { name: "Customers", icon: UsersRound, desc: "Find, review and update your customer records." },
  {
    name: "Pipeline",
    icon: Columns3,
    desc: "Drag deals between stages or use the stage menu on each card.",
  },
  {
    name: "Follow-ups",
    icon: MessageSquareText,
    desc: "Review due dates, prepare replies and mark conversations complete.",
  },
  { name: "AI insights", icon: Sparkles, desc: "Explore simulated sentiment and suggested next steps." },
  {
    name: "Scoring rules",
    icon: SlidersHorizontal,
    desc: "Adjust the weight of each factor to prioritize the right leads.",
  },
];
const endpoint = "/api/workspace";
async function request(data?: Workspace) {
  const res = await fetch(
    endpoint,
    data
      ? { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }
      : { cache: "no-store" },
  );
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { detail?: string } | null;
    throw new Error(err?.detail || "Could not access the database. Check your connection and retry.");
  }
  return res.json() as Promise<Partial<Workspace> & { revision: number }>;
}
async function loadData() {
  const current = await request();
  if (current.customers) return current as Workspace;
  const data = seed(isoDay());
  try {
    return { ...data, ...(await request(data)) } as Workspace;
  } catch (e) {
    const other = await request();
    if (other.customers) return other as Workspace;
    throw e;
  }
}
function download(text: string, type: string, file: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = file;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function exportCustomers(data: Workspace) {
  const records = data.customers.map((c) => ({
    ...c,
    lead_score: score(c, data.rules).total,
    sentiment: classify(c.last_message).label,
  }));
  const escape = (value: unknown) => {
    const s = String(value ?? "");
    return '"' + (/^[\s]*[=+@-]/.test(s) ? "'" : "") + s.replaceAll('"', '""') + '"';
  };
  download(
    "\uFEFF" +
      [
        Object.keys(records[0] || { ...blank(1), lead_score: 0, sentiment: "" }),
        ...records.map((r) => Object.values(r)),
      ]
        .map((row) => row.map(escape).join(","))
        .join("\r\n"),
    "text/csv;charset=utf-8",
    "Nova-CRM-" + isoDay() + ".csv",
  );
}
function Wave() {
  return (
    <svg className="wave" viewBox="0 0 240 190" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id="ribbon">
          <stop stopColor="#6650ff" />
          <stop offset=".55" stopColor="#ac8bff" />
          <stop offset="1" stopColor="#6147f7" />
        </linearGradient>
      </defs>
      {Array.from({ length: 33 }, (_, i) => (
        <path
          key={i}
          d={
            "M-20 " +
            (128 - i * 2.65) +
            " C 56 " +
            (146 - i * 4.2) +
            " 90 " +
            (8 + i * 6) +
            " 164 " +
            (73 + i * 1.5) +
            " S 269 " +
            (145 - i * 4.8) +
            " 274 " +
            (2 + i * 1.8)
          }
          fill="none"
          stroke="url(#ribbon)"
          strokeOpacity={0.6 - i * 0.012}
          strokeWidth=".85"
        />
      ))}
    </svg>
  );
}
function initialPage() {
  const route = location.hash.slice(1).replaceAll("%20", " ");
  return pages.some((p) => p.name === route) ? route : "Dashboard";
}
export default function CRM() {
  const [data, setData] = useState<Workspace | null>(null),
    [busy, setBusy] = useState(false);
  const [error, fail] = useState(""),
    [toast, say] = useState(""),
    [page, setPage] = useState("Dashboard");
  const [sheet, show] = useState(""),
    [contact, setContact] = useState<{
      c: Customer;
      mode: "details" | "new" | "follow" | "edit";
    } | null>(null);
  const [filters, setFilters] = useState({ stage: "", mood: "", q: "" }),
    [token, bump] = useState(0);
  const [preview, example] = useState(0);
  const [nav, menu] = useState(false),
    [narrow, collapse] = useState(false),
    [q, setQ] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  const lock = useRef(false);
  useEffect(() => {
    let active = true;
    setPage(initialPage());
    loadData()
      .then((x) => {
        if (active) setData(x);
      })
      .catch((e) => {
        if (active) fail(e.message);
      });
    function keyboard(e: KeyboardEvent) {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        show("Search");
        setQ("");
      }
      if (e.key === "Escape") menu(false);
    }
    const update = () => {
      setPage(initialPage());
      show("");
      setContact(null);
      menu(false);
      setFilters({ stage: "", mood: "", q: "" });
      bump((x) => x + 1);
      window.scrollTo(0, 0);
    };
    window.addEventListener("keydown", keyboard);
    window.addEventListener("popstate", update);
    return () => {
      active = false;
      window.removeEventListener("keydown", keyboard);
      window.removeEventListener("popstate", update);
    };
  }, []);
  useEffect(() => {
    if (sheet === "Search") searchInput.current?.focus();
  }, [sheet]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => say(""), 2900);
      return () => clearTimeout(t);
    }
  }, [toast]);
  function go(name: string, stage = "", mood = "", query = "") {
    if (name !== page) history.pushState(null, "", "#" + encodeURIComponent(name));
    setPage(name);
    menu(false);
    setContact(null);
    show("");
    setFilters({ stage, mood, q: query });
    bump((x) => x + 1);
    window.scrollTo(0, 0);
  }
  function modal(name: string) {
    menu(false);
    setQ("");
    show(name);
  }
  function close() {
    if (!busy) {
      show("");
      setContact(null);
      fail("");
    }
  }
  if (!data)
    return (
      <div className="loading">
        <img src="/favicon.svg" width="54" alt="Nova CRM" />
        {error ? (
          <>
            <p>{error}</p>
            <button className="btn" onClick={() => location.reload()}>
              Retry
            </button>
          </>
        ) : (
          <>
            <LoaderCircle className="spin" />
            Loading your workspace…
          </>
        )}
      </div>
    );
  const { customers, rules } = data;
  const due = customers
    .filter((c) => c.follow_up && c.follow_up <= isoDay())
    .sort((a, b) => a.follow_up!.localeCompare(b.follow_up!));
  const active = pages.find((p) => p.name === page)!;
  async function commit(next: Workspace, message: string) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    fail("");
    try {
      const result = await request(next);
      setData({ ...next, revision: result.revision });
      say(message);
      setContact(null);
      show("");
      if (message === "Demo data restored") {
        example(0);
        go("Dashboard");
      }
    } catch (e) {
      fail(e instanceof Error ? e.message : "Could not save. Please retry.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const open: Open = (c, mode = "details") => {
    if (!busy) {
      show("");
      fail("");
      setContact({ c, mode });
    }
  };
  const add = (s: Stage = "New lead") => {
    if (customers.length >= 500) {
      say("Demo limit reached. Export or delete records to continue.");
      return;
    }
    open(blank(1 + Math.max(0, ...customers.map((c) => c.id)), s), "new");
  };
  const save = (c: Customer, msg: string) =>
    commit(
      {
        ...data,
        customers: customers.some((x) => x.id === c.id)
          ? customers.map((x) => (x.id === c.id ? c : x))
          : [c, ...customers],
      },
      msg,
    );
  const shared = { customers, rules, open };
  const results = search(customers, q);
  const exportCSV = () => {
    exportCustomers(data);
    say("Customer CSV prepared");
  };
  const infoButton = (name: string, Icon: typeof Settings, display: string) => (
    <button className="navButton" onClick={() => modal(name)} title={display}>
      <Icon />
      <span>{display}</span>
    </button>
  );
  return (
    <div className={"shell " + (narrow ? "narrow " : "") + (nav ? "expanded" : "")}>
      {nav && <div className="scrim" onClick={() => menu(false)} />}
      <aside className="sidebar" aria-label="Workspace navigation">
        <div className="brand">
          <img src="/favicon.svg" width="38" height="38" alt="" />
          <span>
            Nova<span>CRM</span>
          </span>
          <button className="mobileOnly icon" aria-label="Close navigation" onClick={() => menu(false)}>
            <X />
          </button>
        </div>
        <nav aria-label="Main menu">
          {pages.map(({ name, icon: Icon }, i) => (
            <React.Fragment key={name}>
              {(i === 0 || i === 4) && (
                <div className="group">{i === 0 ? "Workspace" : "Intelligence"}</div>
              )}
              <button
                title={name}
                className={"navButton " + (page === name ? "active" : "")}
                aria-current={page === name ? "page" : undefined}
                onClick={() => {
                  if (name === "Scoring rules") example(0);
                  go(name);
                }}
              >
                <Icon />
                <span>{name}</span>
                {i === 3 && due.length > 0 && <b>{due.length}</b>}
              </button>
            </React.Fragment>
          ))}
        </nav>
        <div className="sidebarArt">
          <Wave />
        </div>
        <div className="bottomNav">
          {infoButton("Guide", CircleHelp, "Help & guide")}
          {infoButton("Settings", Settings, "Settings")}
        </div>
        <button className="workspace" title="Demo workspace settings" onClick={() => modal("Settings")}>
          <span className="dbIcon">
            <Database size={18} />
          </span>
          <span>
            <strong>Demo workspace</strong>
            <small>Fictional data</small>
          </span>
          <ChevronRight size={16} />
        </button>
      </aside>
      <div className="mainArea">
        <header>
          <div className="headerContent">
            <button
              className="icon desktopOnly"
              onClick={() => collapse(!narrow)}
              aria-label="Toggle sidebar"
            >
              <PanelLeft size={20} />
            </button>
            <button className="icon mobileOnly" onClick={() => menu(true)} aria-label="Open navigation">
              <Menu size={22} />
            </button>
            <div className="divider leftDivider" />
            <button
              className="globalSearch"
              onClick={() => modal("Search")}
              aria-label="Search customers"
            >
              <Search size={19} />
              <span>Search customers, companies...</span>
              <kbd>Ctrl K</kbd>
            </button>
            <div className="rightTools">
              {busy && <LoaderCircle className="spin" size={17} />}
              <button className="aiPill" onClick={() => modal("AI")}>
                <Sparkles size={16} />
                Simulated AI
              </button>
              <button
                className="icon bell"
                aria-label={"Notifications, " + due.length + " follow-ups due"}
                onClick={() => modal("Notifications")}
              >
                <Bell size={20} />
                {due.length > 0 && <i />}
              </button>
              <div className="divider" />
              <button
                className="account"
                onClick={() => modal("Settings")}
                aria-label="Workspace settings"
              >
                <span className="avatar">N</span>
                <span>Nova</span>
                <ChevronDown size={15} />
              </button>
            </div>
          </div>
        </header>
        <main>
          <div className="heading">
            <div>
              <h1>{active.name}</h1>
              <p>{active.desc}</p>
            </div>
            <div className="headButtons">
              {["Dashboard", "Customers"].includes(page) && (
                <button className="btn export" onClick={exportCSV}>
                  <Download />
                  Export CSV
                </button>
              )}
              {!["Scoring rules", "AI insights", "Follow-ups"].includes(page) && (
                <button className="btn primary" onClick={() => add()}>
                  <Plus size={19} />
                  Add customer
                </button>
              )}
              {page === "Follow-ups" && (
                <button className="btn primary" onClick={() => modal("Schedule")}>
                  <CalendarDays />
                  Schedule follow-up
                </button>
              )}
            </div>
          </div>
          {page === "Dashboard" && <Dashboard {...shared} go={go} filter={(s) => go("Customers", s)} />}
          {page === "Customers" && (
            <Customers
              {...shared}
              key={token}
              initialStage={filters.stage}
              initialMood={filters.mood}
              query={filters.q}
            />
          )}
          {page === "Pipeline" && <Pipeline {...shared} add={add} save={save} busy={busy} />}
          {page === "Follow-ups" && <FollowUps {...shared} save={save} busy={busy} />}
          {page === "AI insights" && (
            <Insights {...shared} filter={(m) => go("Customers", "", m)} go={go} />
          )}
          {page === "Scoring rules" && (
            <RulePage
              key={token}
              {...shared}
              preview={preview}
              busy={busy}
              save={(r) => commit({ ...data, rules: r }, "Scoring rules saved")}
            />
          )}
        </main>
      </div>
      {contact && (
        <Editor
          {...contact}
          {...shared}
          close={close}
          save={save}
          busy={busy}
          goRules={() => {
            example(contact.c.id);
            go("Scoring rules");
          }}
          remove={() =>
            commit(
              { ...data, customers: customers.filter((c) => c.id !== contact.c.id) },
              "Customer deleted",
            )
          }
        />
      )}
      {(sheet === "Search" || sheet === "Schedule") && (
        <Modal
          title={sheet === "Search" ? "Search customers" : "Schedule a follow-up"}
          sub={sheet === "Schedule" ? "Select a customer and choose a follow-up date." : undefined}
          onClose={close}
        >
          <div className="body stack">
            <div className="searchField">
              <Search size={18} />
              <input
                ref={searchInput}
                aria-label="Search by name, company, email or phone"
                value={q}
                placeholder="Name, company, email or phone"
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && results.length) {
                    e.preventDefault();
                    open(results[0], sheet === "Schedule" ? "follow" : "details");
                  }
                }}
              />
            </div>
            <div className="results">
              {results.slice(0, 10).map((c) => (
                <button key={c.id} onClick={() => open(c, sheet === "Schedule" ? "follow" : "details")}>
                  <Contact c={c} />
                  <ChevronRight size={17} />
                </button>
              ))}
              {!results.length && <p>No matching customers.</p>}
            </div>
            {sheet === "Search" && (
              <button className="textLink" onClick={() => go("Customers", "", "", q)}>
                View all results ({results.length})
              </button>
            )}
          </div>
        </Modal>
      )}
      {sheet === "Notifications" && (
        <Modal
          title="Follow-ups due"
          sub={due.length + " customers need your attention"}
          onClose={close}
        >
          <div className="body stack">
            <div className="results">
              {due.map((c) => (
                <button key={c.id} onClick={() => open(c, "follow")}>
                  <Contact c={c} />
                  <span className={c.follow_up! < isoDay() ? "red" : ""}>{relative(c.follow_up!)}</span>
                </button>
              ))}
              {!due.length && <p>No follow-ups due today.</p>}
            </div>
            <button className="textLink" onClick={() => go("Follow-ups")}>
              View all follow-ups
            </button>
          </div>
        </Modal>
      )}
      {sheet === "AI" && (
        <Modal title="Simulated AI" onClose={close}>
          <div className="body stack">
            <div className="hint">
              <Sparkles />
              No live AI model is connected. No API key or paid service is used.
            </div>
            <p>
              Lead scores come from editable weights. Sentiment uses English keywords in the latest
              customer message. Suggested replies are editable templates, and nothing is sent
              automatically.
            </p>
            <button className="btn primary" onClick={() => go("AI insights")}>
              Explore AI insights
            </button>
          </div>
        </Modal>
      )}
      {sheet === "Guide" && (
        <Modal title="Demo guide" onClose={close}>
          <div className="body stack">
            <h3>1. Review a lead</h3>
            <p>
              Search for Priya Sharma. Open her record to see why she ranks highly. Edit the latest
              message to “I am worried about the delay” and watch the sentiment and score change.
            </p>
            <h3>2. Progress a deal</h3>
            <p>
              Use Pipeline to drag the deal to Won or choose a stage on its card. That updates the
              revenue and open deal totals.
            </p>
            <h3>3. Plan a reply</h3>
            <p>
              Use Follow up to generate a template and save a draft with a date. Mark done records
              contact today and clears the due date.
            </p>
            <h3>4. Experiment</h3>
            <p>
              Adjust Scoring rules and preview the effect. Dashboard comparisons use the same rules on
              records open 30 days ago. Historical estimates use current record fields. The chart groups
              won deals by close date.
            </p>
            <button className="btn" onClick={() => modal("Settings")}>
              Manage demo data
            </button>
          </div>
        </Modal>
      )}
      {sheet === "Settings" && (
        <Modal title="Workspace settings" onClose={close}>
          <div className="body stack">
            <div className="split">
              <strong>Nova · Demo workspace</strong>
              <span className="saved">
                <CloudCheck size={17} />
                Saved
              </span>
            </div>
            <p>{customers.length} customers · Indian rupees (₹) · Simulated AI</p>
            <p>
              Use fictional data for demonstrations. Changes are stored in your private workspace. Reload
              to see changes made on another device.
            </p>
            <button className="btn" onClick={exportCSV}>
              <Download />
              Export customers as CSV
            </button>
            <button
              className="btn"
              onClick={() =>
                download(JSON.stringify(data, null, 2), "application/json", "Nova-CRM.json")
              }
            >
              <Database />
              Download workspace JSON
            </button>
            <button className="btn red" onClick={() => show("Reset")}>
              <RotateCcw />
              Reset demo data
            </button>
          </div>
        </Modal>
      )}
      {sheet === "Reset" && (
        <Modal title="Reset demo data?" onClose={close}>
          <div className="body">
            <p>
              Replace all customer records, drafts and rules with the original fictional data? Your
              changes will be lost.
            </p>
          </div>
          <div className="actions">
            <button className="btn" onClick={close}>
              Cancel
            </button>
            <button
              className="btn danger"
              disabled={busy}
              onClick={() =>
                commit({ ...seed(isoDay()), revision: data.revision }, "Demo data restored")
              }
            >
              Reset demo
            </button>
          </div>
        </Modal>
      )}
      {error && (
        <Modal title="Changes not saved" onClose={() => fail("")}>
          <div role="alert" className="body">
            {error}
          </div>
          <div className="actions">
            <button className="btn" onClick={() => fail("")}>
              Go back
            </button>
            <button className="btn primary" onClick={() => location.reload()}>
              Reload
            </button>
          </div>
        </Modal>
      )}
      {toast && (
        <div role="status" className="toast">
          <Check size={17} />
          {toast}
        </div>
      )}
    </div>
  );
}
