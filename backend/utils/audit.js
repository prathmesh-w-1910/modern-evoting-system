const crypto = require('crypto');
const AuditLog = require('../models/AuditLog');

function computeHash(payload) {
  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

async function logAudit({
  actorId,
  actorRole,
  action,
  entity,
  entityId = null,
  metadata = {},
  ip = '',
  userAgent = ''
}) {
  const lastLog = await AuditLog.findOne().sort({ createdAt: -1 }).lean();
  const prevHash = lastLog?.hash || '';

  const payload = {
    actorId: actorId.toString(),
    actorRole,
    action,
    entity,
    entityId,
    metadata,
    ip,
    userAgent,
    prevHash,
    createdAt: new Date().toISOString()
  };

  const hash = computeHash(payload);

  const log = new AuditLog({
    actorId,
    actorRole,
    action,
    entity,
    entityId,
    metadata,
    ip,
    userAgent,
    prevHash,
    hash
  });

  await log.save();
  return log;
}

module.exports = {
  logAudit
};
