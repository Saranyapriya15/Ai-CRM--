import { getDb } from "@/db";
import { workspaces } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { stages } from "@/crm/model";

export const dynamic = "force-dynamic";
const day = z.string().date();
const weight = z.number().int().min(0).max(100);
const name = z.string().trim().min(1).max(100);
const schema = z.object({
  revision: z.number().nonnegative().int(),
  customers: z
    .array(
      z
        .object({
          id: z.number().int().positive(),
          name,
          company: name,
          email: z.string().max(180).email(),
          phone: z.string().max(40),
          stage: z.enum(stages),
          deal_value: z.number().int().min(0).max(999999999),
          engagement: weight,
          decision_maker: z.boolean(),
          last_message: z.string().max(1500),
          notes: z.string().max(2000),
          created_at: day,
          last_contact: day,
          won_at: day.nullable(),
          follow_up: day.nullable(),
          draft: z.string().max(2500),
        })
        .refine((c) => (c.stage === "Won") === !!c.won_at),
    )
    .max(500)
    .refine(
      (cs) =>
        new Set(cs.map((c) => c.id)).size === cs.length &&
        new Set(cs.map((c) => c.email.toLowerCase())).size === cs.length,
    ),
  rules: z
    .object({
      stage: weight,
      engagement: weight,
      value: weight,
      sentiment: weight,
      authority: weight,
      target: z.number().int().positive().max(999999999),
    })
    .refine((r) => r.stage + r.engagement + r.value + r.sentiment + r.authority > 0),
});
const reply = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
const identity = (req: Request) =>
  req.headers.get("oai-authenticated-user-id") ||
  (process.env.NODE_ENV === "development" ? "local-demo" : null);
export async function GET(req: Request) {
  const owner = identity(req);
  if (!owner) return reply({ detail: "Sign in to access this workspace." }, 401);
  const row = await getDb().select().from(workspaces).where(eq(workspaces.owner, owner)).get();
  return reply(row ? { ...JSON.parse(row.contents), revision: row.revision } : { revision: 0 });
}
export async function PUT(req: Request) {
  const owner = identity(req);
  if (!owner) return reply({ detail: "Sign in to save changes." }, 401);
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return reply({ detail: "Expected JSON." }, 415);
  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > 1500000)
    return reply({ detail: "Workspace storage limit reached. Export your records." }, 413);
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return reply({ detail: "Invalid JSON." }, 400);
  }
  const parsed = schema.safeParse(payload);
  if (!parsed.success)
    return reply({ detail: "Check your customer details, email addresses and scoring rules." }, 400);
  const { revision, ...body } = parsed.data,
    contents = JSON.stringify(body);
  const db = getDb();
  const updated =
    revision === 0
      ? await db
          .insert(workspaces)
          .values({ owner, contents, revision: 1 })
          .onConflictDoNothing()
          .returning({ revision: workspaces.revision })
      : await db
          .update(workspaces)
          .set({ contents, revision: revision + 1 })
          .where(and(eq(workspaces.owner, owner), eq(workspaces.revision, revision)))
          .returning({ revision: workspaces.revision });
  return updated.length
    ? reply(updated[0])
    : reply({ detail: "The workspace changed in another tab. Reload to get the latest records." }, 409);
}
