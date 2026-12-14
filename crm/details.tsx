import React, { useState } from "react";
import {
  Check,
  Copy,
  Pencil,
  Sparkles,
  Trash2,
  RotateCcw,
  CalendarCheck,
} from "lucide-react";
import {
  stages,
  factors,
  labels,
  classify,
  isoDay,
  money,
  move,
  score,
  suggestion,
  type Stage,
  type Customer,
  type Rules,
  type Factor,
  defaults,
  relative,
} from "./model";
import { Modal, Contact, Mood, Select, StageTag, Toggle } from "./widgets";

const descriptions: Record<Factor, string> = {
  stage: "New lead 0%, Contacted 25%, Qualified 50%, Proposal 75%, Negotiation and Won 100%.",
  engagement: "Uses the engagement percentage entered on the customer record.",
  value: "Deal value divided by your target amount, capped at 100%.",
  sentiment: "Positive 100%, Neutral 50%, Negative 0%. Based on the latest message.",
  authority: "100% for a confirmed decision maker, otherwise 0%.",
};
function Breakdown({ c, rules }: { c: Customer; rules: Rules }) {
  const result = score(c, rules);
  return (
    <div className="breakdown">
      <div className="split">
        <h3>Lead score</h3>
        <b>
          {result.total}
          <small> / 100</small>
        </b>
      </div>
      {factors.map((f, i) => (
        <div key={f} title={descriptions[f]}>
          <span>{labels[f]}</span>
          <meter max={1} value={result.ratios[f]} aria-label={labels[f]} />
          <strong>{+result.points[i].toFixed(1)} pts</strong>
        </div>
      ))}
      <small>Points are weighted, added and rounded to the nearest whole number.</small>
    </div>
  );
}
type EditorProps = {
  c: Customer;
  rules: Rules;
  mode: "new" | "details" | "edit" | "follow";
  close: () => void;
  save: (c: Customer, message: string) => void;
  remove: () => void;
  goRules: () => void;
  busy: boolean;
  customers: Customer[];
};
export function Editor({ c, rules, mode, close, save, remove, goRules, busy, customers }: EditorProps) {
  const [view, setView] = useState<string>(mode);
  const [form, setForm] = useState(c);
  const [tone, setTone] = useState(() =>
    c.draft.startsWith("Dear ") ? "Formal" : c.draft === suggestion(c, "Brief") ? "Brief" : "Friendly",
  );
  const [text, setText] = useState(() => c.draft || suggestion(c));
  const [date, setDate] = useState(c.follow_up || "");
  const [copied, copy] = useState("Copy message");
  const [error, setError] = useState("");
  const set = (key: keyof Customer, value: string | number | boolean | null) =>
    setForm({ ...form, [key]: value });
  const mood = classify(form.last_message);
  const back = () => {
    setForm(c);
    setError("");
    if (mode === "details") setView("details");
    else close();
  };
  const today = isoDay();
  if (view === "delete")
    return (
      <Modal title="Delete customer?" onClose={() => setView("details")}>
        <div className="body">
          <p>Delete {c.name}, their deal and any saved follow-up? This action can’t be undone.</p>
        </div>
        <div className="actions">
          <button className="btn" onClick={() => setView("details")}>
            Cancel
          </button>
          <button className="btn danger" disabled={busy} onClick={remove}>
            Delete customer
          </button>
        </div>
      </Modal>
    );
  if (view === "details")
    return (
      <Modal title="Customer details" onClose={close}>
        <div className="body stack">
          <div className="split">
            <Contact c={c} />
            <StageTag stage={c.stage} />
          </div>
          <div className="detailGrid">
            {[
              ["Email", c.email],
              ["Phone", c.phone || "—"],
              ["Deal value", money(c.deal_value)],
              ["Last contact", relative(c.last_contact)],
              ["Follow-up", c.follow_up ? relative(c.follow_up) : "Not scheduled"],
              ["Decision maker", c.decision_maker ? "Yes" : "No"],
            ].map(([k, v]) => (
              <div key={k}>
                <small>{k}</small>
                {v}
              </div>
            ))}
          </div>
          <div className="message">
            <div className="split">
              <h3>Latest message</h3>
              <Mood label={mood.label} />
            </div>
            <p>{c.last_message || "No message recorded."}</p>
            <small>Simulated AI · {mood.reason}</small>
          </div>
          {c.notes && (
            <div className="message">
              <h3>Notes</h3>
              <p>{c.notes}</p>
            </div>
          )}
          <Breakdown c={c} rules={rules} />
          <button className="textLink" onClick={goRules}>
            Edit scoring rules
          </button>
        </div>
        <div className="actions">
          <button
            className="icon red push"
            title="Delete customer"
            aria-label="Delete customer"
            onClick={() => setView("delete")}
          >
            <Trash2 size={18} />
          </button>
          <button className="btn" onClick={() => setView("edit")}>
            <Pencil /> Edit
          </button>
          <button className="btn primary" onClick={() => setView("follow")}>
            <Sparkles />
            Follow up
          </button>
        </div>
      </Modal>
    );
  if (view === "follow")
    return (
      <Modal title="Suggested follow-up" onClose={close}>
        <div className="body stack">
          <div className="split">
            <Contact c={c} />
            <Mood label={mood.label} />
          </div>
          {c.last_message && (
            <div className="message">
              <small>Latest message</small>
              <p>{c.last_message}</p>
            </div>
          )}
          <div className="hint">
            <Sparkles size={18} />
            Simulated AI uses templates based on stage and sentiment. Nothing is sent.
          </div>
          <div className="split">
            <strong>{c.draft ? "Saved draft" : "Message draft"}</strong>
            <Select
              aria-label="Message tone"
              value={tone}
              onChange={(e) => {
                setTone(e.target.value);
                setText(suggestion(c, e.target.value));
                copy("Copy message");
              }}
            >
              {["Friendly", "Formal", "Brief"].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </div>
          <textarea
            rows={7}
            aria-label="Message draft"
            maxLength={2500}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              copy("Copy message");
            }}
          />
          <div className="split">
            <button
              className="textLink"
              onClick={() => {
                setText(suggestion(c, tone));
                copy("Copy message");
              }}
            >
              <RotateCcw />
              Regenerate
            </button>
            <button
              className="textLink"
              disabled={!text}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(text);
                  copy("Copied");
                } catch {
                  copy("Select text to copy");
                }
              }}
            >
              {copied === "Copied" ? <Check /> : <Copy />}
              {copied}
            </button>
          </div>
          <label>
            Follow-up date
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} max="9999-12-31" />
          </label>
        </div>
        <div className="actions">
          {c.follow_up ? (
            <button
              className="btn push"
              disabled={busy}
              onClick={() =>
                save({ ...c, draft: text, follow_up: null, last_contact: today }, "Follow-up completed")
              }
            >
              <CalendarCheck /> Mark done
            </button>
          ) : (
            <button className="btn" onClick={back}>
              Cancel
            </button>
          )}
          <button
            className="btn primary"
            disabled={busy}
            onClick={() => save({ ...c, draft: text, follow_up: date || null }, "Follow-up saved")}
          >
            Save draft
          </button>
        </div>
      </Modal>
    );
  const isNew = view === "new";
  return (
    <Modal title={isNew ? "Add customer" : "Edit customer"} wide onClose={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!form.name.trim() || !form.company.trim()) return setError("Enter a name and company.");
          if (
            customers.some(
              (x) => x.id !== form.id && x.email.toLowerCase() === form.email.trim().toLowerCase(),
            )
          )
            return setError("This email is already in use.");
          const number=form.phone.replace(/\D/g,"").replace(/^(?:91|0)(?=\d{10}$)/,"");
          if(number.length>=7 && customers.some(x=>x.id!==form.id && x.phone.replace(/\D/g,"").replace(/^(?:91|0)(?=\d{10}$)/,"")===number))
            return setError("This phone number is already in use.");
          save(
            { ...form, name: form.name.trim(), email: form.email.trim(), company: form.company.trim() },
            isNew ? "Customer added" : "Customer updated",
          );
        }}
      >
        <div className="body formGrid">
          <label>
            Full name *
            <input
              maxLength={100}
              autoComplete="off"
              required
              placeholder="Customer name"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
            />
          </label>
          <label>
            Company *
            <input
              maxLength={100}
              required
              placeholder="Company name"
              value={form.company}
              onChange={(e) => set("company", e.target.value)}
            />
          </label>
          <label>
            Email *
            <input
              maxLength={180}
              type="email"
              pattern=".+@.+[.].+"
              required
              placeholder="name@example.com"
              value={form.email}
              onChange={(e) => set("email", e.target.value)}
            />
          </label>
          <label>
            Phone
            <input
              maxLength={40}
              type="tel"
              placeholder="Optional"
              value={form.phone}
              onChange={(e) => set("phone", e.target.value)}
            />
          </label>
          <label>
            Stage
            <Select
              value={form.stage}
              onChange={(e) =>
                setForm({
                  ...form,
                  ...(e.target.value === c.stage
                    ? { stage: c.stage, won_at: c.won_at }
                    : move(form, e.target.value as Stage)),
                })
              }
            >
              {stages.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </label>
          <label>
            Deal value (₹)
            <input
              type="number"
              min={0}
              max={999999999}
              value={form.deal_value}
              placeholder="0"
              onFocus={(e) => e.target.select()}
              onChange={(e) => set("deal_value", +e.target.value)}
            />
          </label>
          <label>
            Last contact
            <input
              required
              type="date"
              max={today}
              value={form.last_contact}
              onChange={(e) => set("last_contact", e.target.value)}
            />
          </label>
          <label>
            Next follow-up
            <input
              type="date"
              value={form.follow_up || ""}
              max="9999-12-31"
              onChange={(e) => set("follow_up", e.target.value || null)}
            />
          </label>
          <label>
            Engagement · {form.engagement}%
            <input
              type="range"
              min={0}
              max={100}
              value={form.engagement}
              onChange={(e) => set("engagement", +e.target.value)}
            />
          </label>
          <Toggle
            checked={form.decision_maker}
            label="Decision maker"
            onChange={(v) => set("decision_maker", v)}
          />
          <label className="span">
            Latest customer message
            <textarea
              maxLength={1500}
              rows={3}
              placeholder="Paste or type their latest reply for sentiment analysis"
              value={form.last_message}
              onChange={(e) => set("last_message", e.target.value)}
            />
          </label>
          <div className="split span">
            <span className="muted">Simulated AI · {mood.reason}</span>
            <Mood label={mood.label} />
          </div>
          <label className="span">
            Notes
            <textarea
              maxLength={2000}
              rows={2}
              value={form.notes}
              placeholder="Conversation notes or next steps"
              onChange={(e) => set("notes", e.target.value)}
            />
          </label>
          {error && (
            <div role="alert" className="span red">
              {error}
            </div>
          )}
        </div>
        <div className="actions">
          <strong className="push scorePreview">Score {score(form, rules).total}/100</strong>
          <button type="button" className="btn" onClick={back}>
            Cancel
          </button>
          <button className="btn primary" disabled={busy}>
            {isNew ? "Add customer" : "Save changes"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
export function RulePage({
  customers,
  rules,
  save,
  busy,
  preview,
}: {
  customers: Customer[];
  rules: Rules;
  save: (r: Rules) => void;
  busy: boolean;
  preview: number;
}) {
  const [r, set] = useState(rules);
  const [id, choose] = useState(preview || customers[0]?.id);
  const current = customers.find((x) => x.id === id) ?? customers[0];
  const total = factors.reduce((v, f) => v + r[f], 0);
  return (
    <div className="twoCol">
      <form
        className="panel"
        onSubmit={(e) => {
          e.preventDefault();
          if (total > 0) save(r);
        }}
      >
        <div className="panelTop">
          <h2>Scoring weights</h2>
          <button type="button" className="textLink" onClick={() => set(defaults)}>
            <RotateCcw />
            Use defaults
          </button>
        </div>
        <div className="body stack weights">
          {factors.map((f) => (
            <div key={f} className="factor">
              <div className="split">
                <label htmlFor={f}>{labels[f]}</label>
                <b>{total ? ((100 * r[f]) / total).toFixed(1) : 0}%</b>
              </div>
              <p>{descriptions[f]}</p>
              <div className="range">
                <input
                  type="range"
                  aria-label={labels[f] + " slider"}
                  min={0}
                  max={100}
                  value={r[f]}
                  onChange={(e) => set({ ...r, [f]: +e.target.value })}
                />
                <input
                  id={f}
                  aria-label={labels[f] + " weight"}
                  type="number"
                  min={0}
                  max={100}
                  required
                  value={r[f]}
                  onChange={(e) => set({ ...r, [f]: +e.target.value })}
                />
              </div>
              {f === "value" && (
                <label>
                  Target amount (₹)
                  <input
                    type="number"
                    required
                    min={1}
                    max={999999999}
                    value={r.target || ""}
                    onChange={(e) => set({ ...r, target: +e.target.value })}
                  />
                </label>
              )}
            </div>
          ))}
          {!total && (
            <p role="alert" className="red">
              Give at least one factor a positive weight.
            </p>
          )}
        </div>
        <div className="actions">
          <button className="btn" type="button" onClick={() => set(rules)}>
            Discard
          </button>
          <button className="btn primary" disabled={busy || !total}>
            Save rules
          </button>
        </div>
      </form>
      <div className="panel preview">
        <div className="panelTop">
          <h2>Live preview</h2>
        </div>
        <div className="body stack">
          {current ? (
            <>
              <label>
                Example customer
                <Select value={current.id} onChange={(e) => choose(+e.target.value)}>
                  {customers.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name} · {x.company}
                    </option>
                  ))}
                </Select>
              </label>
              <Breakdown c={current} rules={{ ...r, target: r.target || 1 }} />
              <div className="split">
                <span>Current saved score</span>
                <strong>{score(current, rules).total} / 100</strong>
              </div>
            </>
          ) : (
            <p>Add a customer to preview scores.</p>
          )}
          <div className="message">
            <h3>How scoring works</h3>
            <p>
              Each factor earns its weight multiplied by its completion percentage. Divide total earned
              points by the sum of weights, multiply by 100 and round. A zero weight disables a factor.
            </p>
          </div>
          <div className="hint">
            <Sparkles size={18} />
            Scoring uses your rules. No live AI model or paid API is connected.
          </div>
        </div>
      </div>
    </div>
  );
}
