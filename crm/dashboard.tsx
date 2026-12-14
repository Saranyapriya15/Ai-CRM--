import {Counter} from "./Experience";
import { useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  UsersRound,
  Trophy,
  Target,
  IndianRupee,
} from "lucide-react";
import {
  stages,
  colors,
  series,
  dayLabel,
  shift,
  type Customer,
  type Rules,
  type Stage,
  priority,
  isOpen,
  score,
  compact,
  money,
  totalValue,
  isoDay,
} from "./model";
import { Table, DatePicker, type Open } from "./widgets";

function curve(points: number[][]) {
  return points
    .map(([x, y], i) => {
      if (!i) return "M" + x + " " + y;
      const [px, py] = points[i - 1],
        a = points[i - 2] || [px, py],
        b = points[i + 1] || [x, y];
      const limit = (v: number) => Math.max(Math.min(y, py), Math.min(Math.max(y, py), v));
      const dx = (x - px) * 0.4;
      return (
        " C" +
        (px + dx) +
        " " +
        limit(py + (y - a[1]) * 0.18) +
        " " +
        (x - dx) +
        " " +
        limit(y - (b[1] - py) * 0.18) +
        " " +
        x +
        " " +
        y
      );
    })
    .join("");
}
function Spark({ values, color, id }: { values: number[]; color: string; id: string }) {
  const min = Math.min(...values),
    range = Math.max(...values) - min || 1;
  const line = curve(
    values.map((v, i) => [(i * 98) / (values.length - 1) + 1, 34 - ((v - min) / range) * 28]),
  );
  return (
    <svg className="spark" viewBox="0 0 100 42" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity=".23" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={line + " V42 H1 Z"} fill={"url(#" + id + ")"} />
      <path
        d={line}
        stroke={color}
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
function Metrics({ customers, rules, today }: { customers: Customer[]; rules: Rules; today: string }) {
  const snapshots = Array.from({ length: 16 }, (_, i) => {
    const t = shift(today, -30 + 2 * i);
    const all = customers.filter((c) => c.created_at <= t);
    const active = all.filter((c) => !c.won_at || c.won_at > t);
    const avg = active.reduce((v, c) => v + score(c, rules).total, 0) / (active.length || 1);
    return [all.length, totalValue(active), all.length - active.length, avg];
  });
  const cards = [
    {
      label: "Total customers",
      icon: UsersRound,
      color: "#7357f5",
      title: "Customers added",
      format: (n: number) => String(n),
    },
    {
      label: "Pipeline value",
      icon: IndianRupee,
      color: "#2484f5",
      title: "Open deal value",
      format: compact,
    },
    {
      label: "Deals won",
      icon: Trophy,
      color: "#0eb385",
      title: "Revenue won",
      format: (n: number) => String(n),
    },
    {
      label: "Avg. lead score",
      icon: Target,
      color: "#fa9629",
      title: "Average score of newly added leads, or all open leads if none added",
      format: (n: number) => String(Math.round(n)),
    },
  ];
  const buckets = series(customers, today, 30);
  return (
    <div className="metrics">
      {cards.map(({ label, icon: Icon, color, title, format }, index) => {
        const now = snapshots[15][index],
          prev = snapshots[0][index],
          delta = prev ? ((now - prev) / prev) * 100 : 0;
        const trend = buckets.map((b, i) => {
          const added = customers.filter((c) => c.created_at >= b.from && c.created_at <= b.to);
          return [
            added.length,
            totalValue(added),
            b.value,
            added.length
              ? added.reduce((sum, c) => sum + score(c, rules).total, 0) / added.length
              : snapshots[i + 1][3],
          ][index];
        });
        const Arrow = delta < 0 ? ArrowDownRight : ArrowUpRight;
        return (
          <section
            className={"panel metric m" + index}
            key={label}
            title={
              label +
              ": " +
              (index === 1 ? money(now) : format(now)) +
              ". Compared with 30 days ago. Trend: " +
              title +
              " over 30 days."
            }
          >
            <div className="metricLabel">
              <span style={{ color, backgroundColor: color + "17" }}>
                <Icon size={19} />
              </span>
              {label}
            </div>
            <div className="stat">
              <Counter value={now} format={format}/>
              {index === 3 && <small>/100</small>}
            </div>
            <div className="delta">
              <span className={delta < 0 ? "down" : ""}>
                {prev ? (
                  <>
                    <Arrow size={14} strokeWidth={2.5} />
                    {Math.abs(delta).toFixed(1)}%
                  </>
                ) : (
                  "New"
                )}
              </span>
              vs last month
            </div>
            <Spark values={trend} id={"spark" + index} color={color} />
          </section>
        );
      })}
    </div>
  );
}
function Revenue({ customers, today }: { customers: Customer[]; today: string }) {
  const [days, period] = useState(30),
    [hover, setHover] = useState<number | null>(null);
  const current = series(customers, today, days),
    prev = series(customers, today, days, true);
  const max = Math.max(...[...current, ...prev].map((v) => v.value), 1);
  const step = Math.pow(10, Math.floor(Math.log10(max / 4)));
  const cap =
    ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5, 8, 10].find((v) => v * step * 4 >= max) ?? 10) * step * 4;
  const x = (i: number) => (i * 600) / (current.length - 1);
  const y = (v: number) => 198 - (v / cap) * 194;
  const line = (values: typeof current) => curve(values.map(({ value }, i) => [x(i), y(value)]));
  const pos = hover ?? current.length - 1;
  const desc = (i: number) =>
    dayLabel(current[i].from) +
    (current[i].to === current[i].from ? "" : " – " + dayLabel(current[i].to)) +
    ": " +
    money(current[i].value) +
    ", previous " +
    money(prev[i].value);
  return (
    <section className="panel revenue">
      <div className="panelTop">
        <h2>Revenue overview</h2>
        <DatePicker
          days={days}
          onChange={(d) => {
            setHover(null);
            period(d);
          }}
        />
      </div>
      <div className="key">
        <span>
          <i />
          Current period
        </span>
        <span>
          <i />
          Previous period
        </span>
      </div>
      <div className="plotArea">
        <div className="yaxis">
          {[4, 3, 2, 1, 0].map((k) => (
            <span key={k}>{compact((k * cap) / 4)}</span>
          ))}
        </div>
        <div
          className="plot"
          tabIndex={0}
          role="slider"
          aria-label="Revenue from won deals. Use left and right keys to explore."
          aria-valuemin={1}
          aria-valuemax={current.length}
          aria-valuenow={pos + 1}
          aria-valuetext={desc(pos)}
          onFocus={() => setHover(pos)}
          onBlur={() => setHover(null)}
          onPointerLeave={() => setHover(null)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              setHover(
                Math.max(0, Math.min(current.length - 1, pos + (e.key === "ArrowLeft" ? -1 : 1))),
              );
            }
            if (e.key === "Escape") setHover(null);
          }}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setHover(
              Math.max(
                0,
                Math.min(
                  current.length - 1,
                  Math.round(((e.clientX - r.left) / r.width) * (current.length - 1)),
                ),
              ),
            );
          }}
        >
          <svg key={days} viewBox="0 0 600 200" preserveAspectRatio="none" aria-hidden>
            <defs>
              <linearGradient id="violet" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#7159ff" stopOpacity=".24" />
                <stop offset="1" stopColor="#816bff" stopOpacity=".015" />
              </linearGradient>
            </defs>
            {[0, 1, 2, 3, 4].map((k) => (
              <path
                key={k}
                d={"M0 " + y((cap * k) / 4) + " H600"}
                fill="none"
                stroke="#e6e7f0"
                strokeDasharray="4 4"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <path d={line(current) + " V198 H0 Z"} fill="url(#violet)" />
            <path
              d={line(prev)}
              fill="none"
              stroke="#b7adff"
              strokeWidth="2.3"
              strokeDasharray="5 6"
              vectorEffect="non-scaling-stroke"
              strokeLinecap="round"
            />
            <path
              d={line(current)}
              fill="none"
              stroke="#6c54f6"
              strokeWidth="3"
              vectorEffect="non-scaling-stroke"
              strokeLinecap="round"
            />
          </svg>
          <div className={"xaxis " + (days === 7 ? "short" : "long")}>
            {current.map((v, i) =>
              i % 2 === 0 || days === 7 ? (
                <span key={i} style={{ left: x(i) / 6 + "%" }}>
                  {dayLabel(i === 0 ? v.from : v.to)}
                </span>
              ) : null,
            )}
          </div>
          <span
            className="marker"
            style={{ left: x(pos) / 6 + "%", top: y(current[pos].value) / 2 + "%" }}
          />
          {hover !== null && (
            <>
              <div className="cross" style={{ left: x(pos) / 6 + "%" }} />
              <div
                className={"tooltip " + (pos >= current.length / 2 ? "flip" : "")}
                style={{ left: x(pos) / 6 + "%" }}
              >
                <b>
                  {dayLabel(current[pos].from)}
                  {days > 7 ? " – " + dayLabel(current[pos].to) : ""}
                </b>
                <span>Won {money(current[pos].value)}</span>
                <span>Prior {money(prev[pos].value)}</span>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
export function Donut({
  values,
  caption,
  format = String,
}: {
  values: { name: string; n: number; color: string; onClick: () => void }[];
  caption: string;
  format?: (n: number) => string;
}) {
  const [focus, set] = useState<number | null>(null);
  const sum = values.reduce((v, x) => v + x.n, 0);
  return (
    <div className="donutWrap">
      <div className="donut">
        <svg viewBox="0 0 160 160" aria-label={sum + " " + caption}>
          <circle
            cx="80"
            cy="80"
            r="68"
            stroke={sum ? "transparent" : "#f2f2f8"}
            strokeWidth="20"
            fill="none"
          />
          {values.map(({ name, color, n, onClick }, i) => {
            const length = sum ? (100 * n) / sum : 0,
              start = sum ? (100 * values.slice(0, i).reduce((v, x) => v + x.n, 0)) / sum : 0;
            const gap = length < 100 ? Math.min(0.79, length / 3) : 0;
            return (
              n > 0 && (
                <circle
                  key={name}
                  cx="80"
                  cy="80"
                  r="68"
                  pathLength={100}
                  stroke={color}
                  strokeWidth={focus === i ? 23 : 20}
                  strokeDasharray={length - gap + " " + (100 - length + gap)}
                  strokeDashoffset={-start - gap / 2}
                  transform="rotate(-90 80 80)"
                  fill="none"
                  style={{ cursor: "pointer", opacity: focus !== null && focus !== i ? 0.48 : 1 }}
                  onPointerEnter={() => set(i)}
                  onPointerLeave={() => set(null)}
                  onClick={onClick}
                />
              )
            );
          })}
        </svg>
        <div>
          <strong>{format(focus === null ? sum : values[focus].n)}</strong>
          <span>{focus === null ? caption : values[focus].name}</span>
        </div>
      </div>
      <div className="legend">
        {values.map(({ name, color, n, onClick }, i) => (
          <button
            key={name}
            onPointerEnter={() => set(i)}
            onPointerLeave={() => set(null)}
            onClick={onClick}
          >
            <i style={{ background: color }} />
            {name}
            <b>{n}</b>
          </button>
        ))}
      </div>
    </div>
  );
}
export default function Dashboard({
  goal,
  customers,
  rules,
  open,
  go,
  filter,
}: {
  customers: Customer[];
  rules: Rules;
  open: Open;
  goal: React.ReactNode;
  go: (p: string) => void;
  filter: (s: Stage | "Open") => void;
}) {
  const today = isoDay();
  const leads = priority(customers.filter(isOpen), rules);
  const values = stages
    .slice(0, -1)
    .map((s, i) => ({
      name: s,
      color: colors[i],
      n: leads.filter((c) => c.stage === s).length,
      onClick: () => filter(s),
    }));
  return (
    <>
      <Metrics customers={customers} rules={rules} today={today} />
      <div className="chartGrid">
        <Revenue customers={customers} today={today} />
        <section className="panel distribution">
          <div className="panelTop">
            <h2>Sales pipeline</h2>
            <button className="textLink" onClick={() => go("Pipeline")}>
              View pipeline
            </button>
          </div>
          <Donut values={values} caption="Open deals" />
        </section>
      </div>
      {goal}
      <section className="panel">
        <div className="panelTop">
          <h2>Top leads</h2>
          <button className="textLink" onClick={() => filter("Open")}>
            View all leads
          </button>
        </div>
        <Table
          rows={leads.slice(0, 5)}
          rules={rules}
          open={open}
          empty="Add a new lead to start building your pipeline."
        />
      </section>
    </>
  );
}
