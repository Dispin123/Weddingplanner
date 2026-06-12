import { getDatabase } from "@netlify/database";

const validPlanId = value => /^[a-f0-9-]{32,64}$/i.test(value || "");
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "Content-Type": "application/json" },
});

export default async (request, context) => {
  const planId = context.params.planId;
  if (!validPlanId(planId)) return json({ error: "Invalid plan ID" }, 400);

  const db = getDatabase();

  if (request.method === "GET") {
    const [record] = await db.sql`
      SELECT state, updated_at
      FROM planner_states
      WHERE plan_id = ${planId}
    `;
    return record ? json(record) : json({ error: "Plan not found" }, 404);
  }

  if (request.method === "PUT") {
    const body = await request.json();
    if (!body?.state || typeof body.state !== "object") {
      return json({ error: "A state object is required" }, 400);
    }
    const serialized = JSON.stringify(body.state);
    if (serialized.length > 5_000_000) return json({ error: "Plan is too large" }, 413);

    const [record] = await db.sql`
      INSERT INTO planner_states (plan_id, state)
      VALUES (${planId}, ${serialized}::jsonb)
      ON CONFLICT (plan_id)
      DO UPDATE SET state = EXCLUDED.state, updated_at = NOW()
      RETURNING updated_at
    `;
    return json({ saved: true, updated_at: record.updated_at });
  }

  return json({ error: "Method not allowed" }, 405);
};

export const config = {
  path: "/api/planner-state/:planId",
  method: ["GET", "PUT"],
};
