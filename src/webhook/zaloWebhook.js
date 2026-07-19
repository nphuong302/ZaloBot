/**
 * Zalo webhook intake: verifies signature (soft mode until formula confirmed),
 * acks 200 immediately, then processes the event async — Zalo penalizes slow webhooks.
 */
const express = require('express');
const { verify } = require('./zaloSignature');
const onFollow = require('./handlers/onFollow');
const onTextMessage = require('./handlers/onTextMessage');
const onImageMessage = require('./handlers/onImageMessage');

const router = express.Router();

router.post('/', express.raw({ type: '*/*', limit: '1mb' }), (req, res) => {
  const rawBody = req.body.toString('utf8');
  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return res.status(400).json({ error: 'invalid JSON' });
  }

  if (!verify(rawBody, req.headers, event.timestamp)) {
    return res.status(401).json({ error: 'invalid signature' });
  }

  res.json({ ok: true });

  processEvent(event).catch((e) => console.error(`[webhook] handler error for ${event.event_name}: ${e.stack}`));
});

// Zalo console verification pings may use GET.
router.get('/', (req, res) => res.json({ ok: true }));

async function processEvent(event) {
  const handlers = {
    follow: onFollow,
    user_send_text: onTextMessage,
    user_send_image: onImageMessage,
  };
  const handler = handlers[event.event_name];
  if (!handler) {
    console.log(`[webhook] ignoring event: ${event.event_name}`);
    return;
  }
  console.log(`[webhook] ${event.event_name} from ${event.sender?.id || event.follower?.id}`);
  await handler(event);
}

module.exports = router;
