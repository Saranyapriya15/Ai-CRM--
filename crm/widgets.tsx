import React, { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Frown,
  Meh,
  Smile,
  X,
  Sparkles,
  Check,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  colors,
  stages,
  type Stage,
  classify,
  type Customer,
  type Rules,
  score,
  relative,
  money,
  type Sentiment,
} from "./model";
export type Open = (c: Customer, mode?: "details" | "edit" | "new" | "follow") => void;
export function Avatar({ c }: { c: Customer }) {
  const text = c.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
  return (
    <span aria-hidden className={"avatar a" + (c.id % 6)}>
      {text}
    </span>
  );
}
export function Contact({ c, subtitle }: { c: Customer; subtitle?: string }) {
  return (
    <span className="contact">
      <Avatar c={c} />
      <span>
        <strong>{c.name}</strong>
        <small>{subtitle ?? c.company}</small>
      </span>
    </span>
  );
}
export function StageTag({ stage }: { stage: Stage }) {
  return (
    <span className={"stage s" + stages.indexOf(stage)}>
      <i style={{ background: colors[stages.indexOf(stage)] }} />
      {stage}
    </span>
  );
}
export function Mood({ label }: { label: Sentiment }) {
  const Icon = { Positive: Smile, Neutral: Meh, Negative: Frown }[label];
  return (
    <span className={"mood " + label}>
      <Icon size={17} />
      {label}
    </span>
  );
}
export function Score({ value }: { value: number }) {
  return (
    <span className={"score " + (value >= 80 ? "hot" : value >= 50 ? "warm" : "cool")}>
      <strong>{value}</strong>
      <span>
        <i style={{ width: value + "%" }} />
      </span>
    </span>
  );
}
export function Select({
  children,
  icon,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { icon?: React.ReactNode }) {
  return (
    <span className={"select " + (icon ? "withIcon" : "")}>
      {icon}
      <select {...props}>{children}</select>
      <ChevronDown size={15} />
    </span>
  );
}
export function Modal({
  title,
  sub,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  sub?: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = el.current!;
    d.showModal();
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      d.close();
      document.body.style.overflow = before;
    };
  }, []);
  return (
    <dialog
      ref={el}
      className={wide ? "wide" : ""}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === el.current) onClose();
      }}
    >
      <div className="modalContent">
        <div className="modalTitle">
          <div>
            <h2>{title}</h2>
            {sub && <p>{sub}</p>}
          </div>
          <button aria-label="Close dialog" className="icon" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Pager({
  total,
  page,
  onPage,
  size = 12,
}: {
  total: number;
  page: number;
  onPage: (p: number) => void;
  size?: number;
}) {
  return total > size ? (
    <div className="pager">
      <span>
        {1 + size * page}–{Math.min(total, size * (page + 1))} of {total}
      </span>
      <button
        className="icon"
        aria-label="Previous page"
        disabled={!page}
        onClick={() => onPage(page - 1)}
      >
        <ChevronLeft />
      </button>
      <button
        className="icon"
        aria-label="Next page"
        disabled={size * (page + 1) >= total}
        onClick={() => onPage(page + 1)}
      >
        <ChevronRight />
      </button>
    </div>
  ) : null;
}
export function Table({
  rows,
  rules,
  open,
  full = false,
  empty = "No matching customers.",
}: {
  rows: Customer[];
  rules: Rules;
  open: Open;
  full?: boolean;
  empty?: string;
}) {
  return !rows.length ? (
    <div className="empty">{empty}</div>
  ) : (
    <div className={"dataGrid " + (full ? "fullGrid" : "")}>
      <div className="row labels">
        <span>Customer</span>
        <span>Stage</span>
        <span>Lead score</span>
        <span>Sentiment</span>
        {full && <span className="value">Deal value</span>}
        <span className="last">Last contact</span>
        <span>Action</span>
      </div>
      {rows.map((c) => (
        <div key={c.id} className="row record" onClick={() => open(c)}>
          <button
            className="contactButton"
            onClick={(e) => {
              e.stopPropagation();
              open(c);
            }}
          >
            <Contact c={c} />
          </button>
          <StageTag stage={c.stage} />
          <Score value={score(c, rules).total} />
          <Mood label={classify(c.last_message).label} />
          {full && <span className="value">{money(c.deal_value)}</span>}
          <span className="last">{relative(c.last_contact)}</span>
          <button
            className="btn subtle small"
            aria-label={"Follow up with " + c.name}
            onClick={(e) => {
              e.stopPropagation();
              open(c, "follow");
            }}
          >
            <Sparkles size={15} /> Follow up
          </button>
        </div>
      ))}
    </div>
  );
}
export function DatePicker({ days, onChange }: { days: number; onChange: (d: number) => void }) {
  return (
    <Select
      icon={<CalendarDays size={16} />}
      aria-label="Revenue period"
      value={days}
      onChange={(e) => onChange(+e.target.value)}
    >
      {[7, 30, 90].map((n) => (
        <option key={n} value={n}>
          Last {n} days
        </option>
      ))}
    </Select>
  );
}
export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      className="toggle"
      onClick={() => onChange(!checked)}
    >
      <span>{checked && <Check size={15} />}</span>
      {label}
    </button>
  );
}
