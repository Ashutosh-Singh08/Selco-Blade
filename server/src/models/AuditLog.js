import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  actorName: { type: String, trim: true, default: '' },
  actorEmail: { type: String, trim: true, lowercase: true, default: '' },
  actorRole: { type: String, trim: true, default: 'SYSTEM', index: true },
  action: { type: String, required: true, trim: true, uppercase: true, index: true, maxlength: 120 },
  entityType: { type: String, required: true, trim: true, uppercase: true, index: true, maxlength: 80 },
  entityId: { type: String, required: true, trim: true, index: true, maxlength: 120 },
  entityLabel: { type: String, trim: true, default: '', maxlength: 240 },
  oldValue: { type: mongoose.Schema.Types.Mixed, default: null },
  newValue: { type: mongoose.Schema.Types.Mixed, default: null },
  note: { type: String, trim: true, default: '', maxlength: 1600 },
  metadata: { type: mongoose.Schema.Types.Mixed, default: null },
  ipAddress: { type: String, trim: true, default: '', maxlength: 100 }
}, { timestamps: true });

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
auditLogSchema.index({ actor: 1, createdAt: -1 });

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
