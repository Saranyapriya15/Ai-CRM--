import React, { useEffect, useRef, useState } from "react";
import {
  Search,
  GripVertical,
  Plus,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  CalendarDays,
  SlidersHorizontal,
  Check,
} from "lucide-react";
import {
  type Customer,
  type Rules,
  type Stage,
  type Sentiment,
  stages,
  colors,
  priority,
  isOpen,
  score,
  classify,
  money,
  totalValue,
  move,
  isoDay,
  relative,
} from "./model";
import { Table, Contact, Select, Pager, Score, Mood, type Open } from "./widgets";
import { Donut } from "./dashboard";

type Props = { customers: Customer[]; rules: Rules; open: Open };
export const search = (cs: Customer[], q: string) =>
  cs.filter((c) =>
    [c.name, c.company, c.email, c.phone].join(" ").toLowerCase().includes(q.trim().toLowerCase()),
  );
export function Customers({
  customers: cs,
  rules,
  open,
  initialStage,
  initialMood,
  query,
}: { initialStage: string; initialMood: string; query: string } & Props) {
  const [q, setQ] = useState(query),
    [stage, setStage] = useState(initialStage),
    [sent, setSent] = useState(initialMood);
  const [sort, setSort] = useState("Lead score"),
    [page, setPage] = useState(0);
  const matches = search(cs, q).filter(
    (c) =>
      (!stage || stage === c.stage || (stage === "Open" && isOpen(c))) &&
      (!sent || sent === classify(c.last_message).label),
  );
  const rows =
    sort === "Lead score"
      ? priority(matches, rules)
      : matches.sort((a, b) =>
          sort === "Name"
            ? a.name.localeCompare(b.name)
            : sort === "Deal value"
              ? b.deal_value - a.deal_value
              : sort === "Newest"
                ? b.id - a.id
                : b.last_contact.localeCompare(a.last_contact),
        );
  const current = Math.min(page, Math.max(0, Math.ceil(rows.length / 12) - 1));
  return (
    <div className="panel">
      <div className="filters">
        <div className="searchField">
          <Search size={17} />
          <input
            aria-label="Filter customers"
            placeholder="Find a customer"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(0);
            }}
          />
        </div>
        <Select
          aria-label="Filter stage"
          value={stage}
          onChange={(e) => {
            setStage(e.target.value);
            setPage(0);
          }}
        >
          <option value="">All stages</option>
          <option value="Open">Open leads</option>
          {stages.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
        <Select
          aria-label="Filter sentiment"
          value={sent}
          onChange={(e) => {
            setSent(e.target.value);
            setPage(0);
          }}
        >
          <option value="">All sentiments</option>
          {["Positive", "Neutral", "Negative"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
        <Select
          aria-label="Sort by"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(0);
          }}
        >
          {["Lead score", "Latest contact", "Newest", "Deal value", "Name"].map((s) => (
            <option value={s} key={s}>
              Sort by {s.toLowerCase()}
            </option>
          ))}
        </Select>
        {(stage || q || sent) && (
          <button
            className="textLink"
            onClick={() => {
              setStage("");
              setQ("");
              setSent("");
              setPage(0);
            }}
          >
            Clear
          </button>
        )}
      </div>
      <Table full rows={rows.slice(current * 12, current * 12 + 12)} rules={rules} open={open} />
      <Pager page={current} total={rows.length} onPage={setPage} />
    </div>
  );
}
type Save = (c: Customer, msg: string) => void;
export function Pipeline({
  customers: cs,
  rules,
  open,
  save,
  add,
  busy,
}: { save: Save; add: (s: Stage) => void; busy: boolean } & Props) {
  const board = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<number | null>(null),
    [over, setOver] = useState<string | null>(null);
  const [q, setQ] = useState(""),
    [sort, setSort] = useState("Score");
  const rows = search(cs, q);
  const list =
    sort === "Score"
      ? priority(rows, rules)
      : rows.sort((a, b) => (sort === "Value" ? b.deal_value - a.deal_value : b.id - a.id));
  function advance(dir: number) {
    const el = board.current;
    if (el)
      el.scrollBy({ left: dir * ((el.firstElementChild?.clientWidth ?? 260) + 17), behavior: document.documentElement.dataset.motion==="no" || matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }
  useEffect(() => {
    const el = board.current;
    if (!el) return;
    const first = Array.from(el.children).find((x) => x.querySelector("article"));
    if (q && first) {
      const align = () => {
        el.scrollLeft += first.getBoundingClientRect().left - el.getBoundingClientRect().left;
      };
      align();
      const timer = requestAnimationFrame(align);
      return () => cancelAnimationFrame(timer);
    } else if (!q) el.scrollLeft = 0;
  }, [q]);
  function drop(c: Customer | undefined, s: Stage) {
    if (c && c.stage !== s && !busy) {
      save(move(c, s), c.name + " moved to " + s);
      const el = board.current,
        dest = el?.children[stages.indexOf(s)];
      if (el && dest) {
        const r = dest.getBoundingClientRect(),
          box = el.getBoundingClientRect();
        if (r.right > box.right || r.left < box.left)
          el.scrollBy({ left: r.left - box.left, behavior: document.documentElement.dataset.motion==="no" || matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      }
    }
    setDrag(null);
    setOver(null);
  }
  function hover(x: number, y: number) {
    const el = board.current!;
    const box = el.getBoundingClientRect();
    if (x < box.left + 45) el.scrollLeft -= 16;
    if (x > box.right - 45) el.scrollLeft += 16;
    const lane = document.elementFromPoint(x, y)?.closest("[data-stage]");
    setOver(lane?.getAttribute("data-stage") || null);
  }
  return (
    <div className="pipeline">
      <div className="pipeTools">
        <div className="searchField">
          <Search size={17} />
          <input
            placeholder="Search deals"
            aria-label="Search deals"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <Select aria-label="Sort deals" value={sort} onChange={(e) => setSort(e.target.value)}>
          {["Score", "Value", "Newest"].map((s) => (
            <option value={s} key={s}>
              Sort by {s.toLowerCase()}
            </option>
          ))}
        </Select>
        <div className="scrollButtons">
          <button className="btn" aria-label="Scroll left" onClick={() => advance(-1)}>
            <ChevronLeft />
          </button>
          <button className="btn" aria-label="Scroll right" onClick={() => advance(1)}>
            <ChevronRight />
          </button>
        </div>
      </div>
      <div
        className={"board " + (drag ? "moving" : "")}
        ref={board}
        onDragOver={(e) => {
          e.preventDefault();
          hover(e.clientX, e.clientY);
        }}
        onDragEnd={() => {
          setDrag(null);
          setOver(null);
        }}
      >
        {stages.map((s, k) => {
          const items = list.filter((c) => c.stage === s);
          return (
            <section
              key={s}
              className={"lane " + (drag !== null && over === s ? "dropping" : "")}
              data-stage={s}
              onDrop={(e) => {
                e.preventDefault();
                drop(
                  cs.find((c) => c.id === drag),
                  s,
                );
              }}
            >
              <div className="laneHeader">
                <div className="split">
                  <strong>
                    <i style={{ background: colors[k] }} />
                    {s}
                    <span>{items.length}</span>
                  </strong>
                  <button className="icon" aria-label={"Add to " + s} onClick={() => add(s)}>
                    <Plus size={17} />
                  </button>
                </div>
                <small>{money(totalValue(items))}</small>
              </div>
              <div className="deals">
                {items.map((c) => (
                  <article
                    className={"deal " + (drag === c.id ? "dragging" : "")}
                    key={c.id}
                    draggable={!busy}
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", String(c.id));
                      setDrag(c.id);
                    }}
                  >
                    <div className="split">
                      <button className="contactButton" onClick={() => open(c)}>
                        <Contact c={c} />
                      </button>
                      <span
                        className="grip"
                        title="Drag to move this deal"
                        onPointerDown={(e) => {
                          if (e.pointerType === "mouse") return;
                          e.currentTarget.setPointerCapture(e.pointerId);
                          setDrag(c.id);
                        }}
                        onPointerMove={(e) => {
                          if (e.pointerType !== "mouse" && drag === c.id) hover(e.clientX, e.clientY);
                        }}
                        onPointerUp={(e) => {
                          if (e.pointerType !== "mouse") {
                            if (over) drop(c, over as Stage);
                            setDrag(null);
                            setOver(null);
                          }
                        }}
                        onPointerCancel={() => {
                          setDrag(null);
                          setOver(null);
                        }}
                      >
                        <GripVertical size={18} />
                      </span>
                    </div>
                    <div className="split">
                      <strong>{money(c.deal_value)}</strong>
                      <Score value={score(c, rules).total} />
                    </div>
                    <div className="split">
                      <Mood label={classify(c.last_message).label} />
                      <button
                        className="icon purple"
                        aria-label={"Follow up with " + c.name}
                        onClick={() => open(c, "follow")}
                      >
                        <Sparkles size={17} />
                      </button>
                    </div>
                    <Select
                      value={s}
                      aria-label={"Move " + c.name + " to stage"}
                      disabled={busy}
                      onChange={(e) => drop(c, e.target.value as Stage)}
                    >
                      {stages.map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </Select>
                  </article>
                ))}
                {!items.length && <div className="empty">Drop a deal here</div>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
export function FollowUps({
  customers: cs,
  rules,
  open,
  save,
  busy,
}: Props & { save: Save; busy: boolean }) {
  const [tab, setTab] = useState("Due now"),
    [page, setPage] = useState(0);
  const now = isoDay();
  const groups: Record<string, Customer[]> = {
    "Due now": cs.filter((c) => c.follow_up && c.follow_up <= now),
    Upcoming: cs.filter((c) => c.follow_up && c.follow_up > now),
    Drafts: cs.filter((c) => c.draft),
  };
  const rows = groups[tab].sort((a, b) => (a.follow_up || "z").localeCompare(b.follow_up || "z"));
  const current = Math.min(page, Math.max(0, Math.ceil(rows.length / 12) - 1));
  return (
    <section className="panel">
      <div className="tabs">
        {Object.entries(groups).map(([t, items]) => (
          <button
            key={t}
            className={tab === t ? "selected" : ""}
            onClick={() => {
              setTab(t);
              setPage(0);
            }}
          >
            {t} <span>{items.length}</span>
          </button>
        ))}
      </div>
      {rows.slice(current * 12, current * 12 + 12).map((c) => (
        <div className="task" key={c.id}>
          <button className="contactButton" onClick={() => open(c)}>
            <Contact c={c} />
          </button>
          <span className={"due " + (c.follow_up && c.follow_up < now ? "red" : "")}>
            <CalendarDays size={16} />
            {c.follow_up ? relative(c.follow_up) : "Unscheduled"}
          </span>
          <Mood label={classify(c.last_message).label} />
          <Score value={score(c, rules).total} />
          <button className="btn subtle small" onClick={() => open(c, "follow")}>
            <Sparkles />
            {c.draft ? "Edit draft" : "Draft reply"}
          </button>
          <button
            disabled={!c.follow_up || busy}
            className="icon"
            title="Mark done"
            aria-label={"Complete follow-up with " + c.name}
            onClick={() => save({ ...c, follow_up: null, last_contact: now }, "Follow-up completed")}
          >
            <Check />
          </button>
        </div>
      ))}
      {!rows.length && (
        <div className="empty">
          {tab === "Drafts"
            ? "Use Follow up on a customer to save a draft."
            : tab === "Due now"
              ? "You’re all caught up."
              : "No upcoming follow-ups scheduled."}
        </div>
      )}
      <Pager page={current} total={rows.length} onPage={setPage} />
    </section>
  );
}
export function Insights({
  customers: cs,
  rules,
  open,
  filter,
  go,
}: Props & { filter: (s: Sentiment) => void; go: (p: string) => void }) {
  const values = (["Positive", "Neutral", "Negative"] as const).map((s, i) => ({
    name: s,
    color: ["#14b686", "#8b98b5", "#ef6b76"][i],
    n: cs.filter((c) => classify(c.last_message).label === s).length,
    onClick: () => filter(s),
  }));
  const leads = priority(cs.filter(isOpen), rules);
  const risk = leads.filter((c) => classify(c.last_message).label === "Negative");
  const ready = leads.filter((c) => score(c, rules).total >= 80);
  const [tab, choose] = useState("Needs attention"),
    [page, setPage] = useState(0);
  const rows = tab === "Needs attention" ? risk : ready;
  const current = Math.min(page, Math.max(0, Math.ceil(rows.length / 12) - 1));
  return (
    <>
      <div className="chartGrid insights">
        <section className="panel distribution">
          <div className="panelTop">
            <h2>Customer sentiment</h2>
          </div>
          <Donut values={values} caption="Customers" />
        </section>
        <section className="panel">
          <div className="panelTop">
            <h2>How it works</h2>
          </div>
          <div className="body stack">
            <div className="hint">
              <Sparkles size={18} />
              Simulated AI · No live model, external API or automatic email.
            </div>
            <p>
              English keywords in each latest message set the sentiment. “Interested” and “great” are
              positive. “Concerned” and “not interested” are negative. Negative matches take priority. No
              match is neutral.
            </p>
            <p>
              Templates use the deal stage, customer details and sentiment. Review each suggestion before
              using it.
            </p>
            <button className="textLink" onClick={() => go("Scoring rules")}>
              <SlidersHorizontal />
              Edit lead scoring
            </button>
          </div>
        </section>
      </div>
      <div className="panel">
        <div className="tabs">
          {["Needs attention", "High scores"].map((t) => (
            <button
              key={t}
              className={tab === t ? "selected" : ""}
              onClick={() => {
                choose(t);
                setPage(0);
              }}
            >
              {t}
              <span>{t === "Needs attention" ? risk.length : ready.length}</span>
            </button>
          ))}
        </div>
        <p className="inset">
          {tab === "Needs attention"
            ? "Open deals with negative feedback, highest score first."
            : "Open deals with a lead score of 80 or above."}
        </p>
        <Table rows={rows.slice(current * 12, current * 12 + 12)} rules={rules} open={open} />
        <Pager total={rows.length} page={current} onPage={setPage} />
      </div>
    </>
  );
}
