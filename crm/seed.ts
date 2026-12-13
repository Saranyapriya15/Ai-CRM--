import { blank, defaults, shift, stages, type Customer, type Workspace } from "./model.ts";

const first =
  "Aarav Meera Rohan Sneha Vikram Zoya Aditya Neha Aditi Kabir Divya Rohit Zara Surya Ananya Hari Tara Kavya Varun Ishaan Maya Dev Karthik Leena Tanvi Siddharth Sana Pranav Nisha Jai".split(
    " ",
  );
const last =
  "Iyer Shah Kumar Pillai Patel Rao Nair Mehta Sharma Gupta Singh Das Reddy Kapoor Verma Sen Anand Menon Bose Krishnan Jain Roy".split(
    " ",
  );
const brands =
  "Summit Crest Bloom Drift Vivid Pine Cloud Cedar Bridge Silver Core Rise Bright North Blue Cedar Amber Clear Oak Peak Tide Aster Mint Cedar Fern Lime Slate Lake Aero Sun Nova Sky Vale".split(
    " ",
  );
const sectors =
  "Logistics Labs Studio Analytics Retail Networks Wellness Foods Media Systems Motors Ventures Digital Technologies".split(
    " ",
  );
const messages = [
  "The demo was great. We are ready to discuss the next steps.",
  "Please send the updated timeline to our operations team.",
  "We are concerned about the delays and need a response soon.",
  "I’m very interested. Can we book time next week?",
  "The finance team will review the quote on Thursday.",
  "Looks good! Can we discuss onboarding?",
  "The setup is too expensive for our current budget.",
  "Thank you for the walkthrough. We would love to learn more.",
  "Can you share your pricing options?",
  "Our team is happy with the proposal. Please share the agreement.",
];
const featured = [
  [
    "Priya Sharma",
    "Lumina Tech",
    "Negotiation",
    "We loved the demo! The budget is approved. Can we start next week?",
    85000,
    84,
    0,
  ],
  [
    "Arjun Mehta",
    "Vertex Solutions",
    "Proposal",
    "The proposal looks great. Can you include training for our team?",
    120000,
    94,
    1,
  ],
  [
    "Ananya Rao",
    "Bloom Studio",
    "Negotiation",
    "Please send the updated contract so our legal team can review it.",
    65000,
    94,
    2,
  ],
  [
    "Rohan Iyer",
    "Orbit Labs",
    "Qualified",
    "Excellent presentation. We are interested in a pilot for 20 users.",
    54000,
    94,
    0,
  ],
  [
    "Sneha Patel",
    "Northstar Foods",
    "Proposal",
    "We are concerned about the setup fee. Can you help us with pricing?",
    92000,
    100,
    3,
  ],
] as const;
// Number of contacts created per two-day bucket, oldest first.
const creationDays = [1, 2, 1, 3, 2, 2, 4, 2, 1, 2, 3, 2, 2, 3, 3].flatMap((count, i) =>
  Array.from({ length: count }, (_, k) => 28 - 2 * i + (k % 2)),
);
const revenue = [
  32, 48, 43, 70, 51, 64, 95, 77, 82, 119, 94, 111, 89, 132, 149, 18, 24, 36, 28, 40, 30, 49, 61, 47, 69,
  55, 74, 58, 83, 94,
];
export function seed(today: string): Workspace {
  const customers: Customer[] = [];
  for (let i = 0; i < 128; i++) {
    const j = i - 86,
      won = j >= 0;
    const demo = featured[i];
    const stage =
      demo?.[2] ?? (won ? "Won" : stages[i < 33 ? 0 : i < 54 ? 1 : i < 70 ? 2 : i < 80 ? 3 : 4]);
    const name = demo?.[0] ?? first[i % 30] + " " + last[(Math.floor(i / 30) + i * 7) % last.length];
    const company =
      demo?.[1] ??
      brands[(i * 7) % brands.length] +
        " " +
        sectors[(Math.floor(i / brands.length) + i * 5) % sectors.length];
    const wonAge = j < 30 ? (j < 15 ? 29 : 59) - 2 * (j % 15) - (j % 2) : 63 + (j - 30) * 9;
    const createdAge = won
      ? wonAge + 35 + ((j * 11) % 18)
      : i < 33
        ? creationDays[(i * 7 + 32) % 33]
        : 31 + ((i * 17) % 96);
    const contactAge = Math.min(createdAge, demo?.[6] ?? (won ? wonAge : (i * 7) % 19));
    const value =
      demo?.[4] ?? (won ? (revenue[j] ?? 30 + ((j * 11) % 70)) * 1000 : (12 + ((i * 37) % 57)) * 1000);
    const c: Customer = {
      ...blank(i + 1, stage, today),
      name,
      company,
      email: name.toLowerCase().replace(" ", ".") + "." + (i + 1) + "@example.com",
      phone: "",
      deal_value: value,
      engagement: demo?.[5] ?? (won ? 95 : 25 + ((i * 23) % 55)),
      decision_maker: !!demo || won || i % 4 === 0,
      last_message:
        demo?.[3] ??
        (won ? "Thanks, our team has signed the agreement." : messages[i % messages.length]),
      notes: demo ? "Discuss implementation dates and confirm the number of users." : "",
      last_contact: shift(today, -contactAge),
      created_at: shift(today, -createdAge),
      won_at: won ? shift(today, -wonAge) : null,
      follow_up:
        i < 6
          ? shift(today, [0, 0, -1, 0, -2, 0][i])
          : won || i % 2
            ? null
            : shift(today, 1 + ((i * 11) % 15)),
    };
    customers.push(c);
  }
  return { customers, rules: { ...defaults }, revision: 0 };
}
