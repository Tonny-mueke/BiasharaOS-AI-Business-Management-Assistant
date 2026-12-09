export async function audit(db, { actorId, businessId = null, action, details = null }) {
  await db.execute(
    'INSERT INTO audit_logs (actor_user_id, business_id, action, details) VALUES (?, ?, ?, ?)',
    [actorId, businessId, action, details],
  )
}
