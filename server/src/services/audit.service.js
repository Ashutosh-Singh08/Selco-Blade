import { AuditLog } from '../models/AuditLog.js';

function compact(value) {
  if (value === undefined) return null;
  if (value === null) return null;
  if (typeof value !== 'object') return value;
  const plain = value.toObject ? value.toObject() : value;
  return JSON.parse(JSON.stringify(plain));
}

export async function logAudit(req, { action, entityType, entityId, entityLabel = '', oldValue = null, newValue = null, note = '', metadata = null }) {
  try {
    const forwarded = String(req?.headers?.['x-forwarded-for'] || '').split(',')[0].trim();
    await AuditLog.create({
      actor: req?.user?._id || null,
      actorName: req?.user?.name || '',
      actorEmail: req?.user?.email || '',
      actorRole: req?.user?.role || 'SYSTEM',
      action,
      entityType,
      entityId: String(entityId || ''),
      entityLabel,
      oldValue: compact(oldValue),
      newValue: compact(newValue),
      note,
      metadata: compact(metadata),
      ipAddress: forwarded || req?.ip || ''
    });
  } catch (error) {
    // Audit logging must never break the business action. Surface in server logs instead.
    console.error('[audit] Failed to write audit log:', error.message);
  }
}
