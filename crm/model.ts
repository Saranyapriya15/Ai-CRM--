export const stages = ["New lead", "Contacted", "Qualified", "Proposal", "Negotiation", "Won"] as const;
export const colors = ["#7461f5", "#4996fc", "#21bcac", "#ffb547", "#f17ca7", "#0aa376"];
export type Stage = (typeof stages)[number];
export type Sentiment = "Positive" | "Neutral" | "Negative";
export type Customer = {
  id: number;
  name: string;
  company: string;
  email: string;
  phone: string;
  stage: Stage;
  deal_value: number;
  engagement: number;
  decision_maker: boolean;
  last_message: string;
  notes: string;
  created_at: string;
  last_contact: string;
  won_at: string | null;
  follow_up: string | null;
  draft: string;
};
export const defaults = {
  stage: 30,
  engagement: 25,
  value: 20,
  sentiment: 15,
  authority: 10,
  target: 50000,
};
export type Rules = typeof defaults;
export type Workspace = { revision: number; customers: Customer[]; rules: Rules };
export const factors = ["stage", "engagement", "value", "sentiment", "authority"] as const;
export type Factor = (typeof factors)[number];
export const labels: Record<Factor, string> = {
  stage: "Sales stage",
  engagement: "Engagement",
  value: "Deal value",
  sentiment: "Sentiment",
  authority: "Decision maker",
};
export const isOpen = (c: Customer) => c.stage !== "Won";
export const pad = (v: number) => String(v).padStart(2, "0");
export const isoDay = (d = new Date()) =>
  [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
export function shift(date: string, days: number) {
  const d = new Date(date + "T12:00:00");
  d.setDate(d.getDate() + days);
  return isoDay(d);
}
export const dayLabel = (date: string) =>
  new Date(date + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
export function relative(date: string, today = isoDay()) {
  if (date === today) return "Today";
  if (date === shift(today, -1)) return "Yesterday";
  if (date === shift(today, 1)) return "Tomorrow";
  const days = Math.round((Date.parse(today) - Date.parse(date)) / 86400000);
  return days > 0 && days < 15 ? days + " days ago" : dayLabel(date);
}
export const money = (n: number) => "₹" + n.toLocaleString("en-IN");
export function compact(n: number) {
  const short = (size: number) => (n / size).toFixed(2).replace(/\.?0+$/, "");
  return n >= 1e7
    ? "₹" + short(1e7) + "Cr"
    : n >= 1e5
      ? "₹" + short(1e5) + "L"
      : n >= 1000
        ? "₹" + short(1000) + "K"
        : money(n);
}
const negative =
  /\b(not (?:happy|interested|ready|satisfied|good|helpful|great)|unhappy|disappointed|expensive|costly|delay(?:ed|s)?|upset|angry|concern(?:s|ed)?|problem(?:s)?|poor|bad|cancel(?:led)?|frustrat\w+|issue(?:s)?|unacceptable|refund|hate|terrible|unresolved|too high|broken|worried)\b/i;
const positive =
  /\b(love(?:d)?|happy|excited|great|excellent|interested|perfect|impressed|good|ready|approved|agree|helpful|positive|pleased|satisfied|works well|looks good|go ahead|let.s proceed|thank(?:s| you)|looking forward|fantastic|amazing)\b/i;
export function classify(msg: string): { label: Sentiment; reason: string } {
  const bad = msg.match(negative)?.[0],
    good = msg.match(positive)?.[0];
  return {
    label: bad ? "Negative" : good ? "Positive" : "Neutral",
    reason: bad || good ? "Matched “" + (bad || good) + "”" : "No matching keywords",
  };
}
export function score(c: Customer, r: Rules) {
  const sentiment = classify(c.last_message).label;
  const ratios = {
    stage: [0, 0.25, 0.5, 0.75, 1, 1][stages.indexOf(c.stage)],
    engagement: c.engagement / 100,
    value: Math.min(1, c.deal_value / r.target),
    sentiment: { Negative: 0, Neutral: 0.5, Positive: 1 }[sentiment],
    authority: Number(c.decision_maker),
  };
  const weight = Math.max(
    1,
    factors.reduce((s, f) => s + r[f], 0),
  );
  const points = factors.map((f) => (100 * ratios[f] * r[f]) / weight);
  return {
    points,
    ratios,
    total: Math.max(0, Math.min(100, Math.round(points.reduce((a, b) => a + b, 0)))),
  };
}
export function move(c: Customer, stage: Stage, today = isoDay()): Customer {
  if (stage === c.stage) return c;
  return { ...c, stage, won_at: stage === "Won" ? today : null };
}
export function suggestion(c: Customer, tone = "Friendly") {
  const first = c.name.split(" ")[0],
    mood = classify(c.last_message).label;
  const greeting = tone === "Formal" ? "Dear " + c.name + "," : "Hi " + first + ",";
  const opening =
    mood === "Negative"
      ? "I’m sorry this hasn’t gone as expected. I’d like to understand your concerns and work through them with you."
      : mood === "Positive"
        ? "I’m glad to hear the positive feedback from " + c.company + "!"
        : "I wanted to check in with you and the team at " + c.company + ".";
  const next = {
    "New lead": "Could we set up a short call to explore what your team needs?",
    Contacted: "Would a 15-minute walkthrough this week be useful?",
    Qualified: "Would you like a tailored demo or a pricing breakdown as the next step?",
    Proposal:
      "Have you had a chance to review the " +
      (c.deal_value ? money(c.deal_value) + " " : "") +
      "proposal? I can clarify the scope or pricing.",
    Negotiation: "Would you like to go over the final terms together this week?",
    Won: "Can we schedule an onboarding call and agree on the first steps?",
  }[c.stage];
  const ask =
    mood === "Negative" ? "Would you be available for a short call to discuss a solution?" : next;
  return (
    greeting +
    "\n\n" +
    (tone === "Brief" && mood !== "Negative" ? "" : opening + " ") +
    ask +
    "\n\n" +
    (tone === "Formal" ? "Kind regards," : "Best,") +
    "\nNova"
  );
}
export function blank(id: number, stage: Stage = "New lead", today = isoDay()): Customer {
  return {
    id,
    name: "",
    company: "",
    email: "",
    phone: "",
    stage,
    deal_value: 0,
    engagement: 50,
    decision_maker: false,
    last_message: "",
    notes: "",
    created_at: today,
    last_contact: today,
    won_at: stage === "Won" ? today : null,
    follow_up: shift(today, 1),
    draft: "",
  };
}
export const totalValue = (cs: Customer[]) => cs.reduce((v, c) => v + c.deal_value, 0);
export const priority = (cs: Customer[], r: Rules) =>
  [...cs].sort(
    (a, b) =>
      score(b, r).total - score(a, r).total ||
      b.last_contact.localeCompare(a.last_contact) ||
      a.id - b.id,
  );
export function series(cs: Customer[], today: string, days: number, previous = false) {
  const start = shift(today, 1 - days * (previous ? 2 : 1));
  const span = days === 7 ? 1 : days === 30 ? 2 : 6;
  return Array.from({ length: days / span }, (_, i) => {
    const from = shift(start, span * i),
      to = shift(from, span - 1);
    const rows = cs.filter((c) => c.won_at && c.won_at >= from && c.won_at <= to);
    return { from, to, value: totalValue(rows), count: rows.length };
  });
}
