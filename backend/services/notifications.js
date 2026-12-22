const { Notification } = require('../models');

async function createNotification({ user, type, title, message, link, dedupeKey }) {
  const options = {
    user,
    type,
    title,
    message,
    ...(link ? { link } : {}),
    ...(dedupeKey ? { dedupeKey } : {})
  };
  if (!dedupeKey) return Notification.create(options);

  const result = await Notification.updateOne(
    { user, dedupeKey },
    { $setOnInsert: options },
    { upsert: true }
  );
  return { created: result.upsertedCount === 1 };
}

module.exports = { createNotification };
