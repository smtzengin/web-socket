/**
 * Simple WebSocket chat server for local development
 * - Run: npm install ws
 * - Then: npm run ws-server
 *
 * Behavior:
 * - Keeps a small in-memory history buffer (MAX_HISTORY) and sends
 *   all recent messages to a client immediately upon connection.
 * - After sending history messages, it sends a special meta message:
 *   { __meta: 'history', count: N } so clients know how many
 *   history messages were delivered and can show a confirmation.
 *
 * Notes:
 * - This is intended for development only. For production use a
 *   durable store (Redis, DB) and a Pub/Sub model if you run multiple
 *   server instances.
 */

const WebSocket = require('ws');

const PORT = 8080;
const PATH = '/chat';

const wss = new WebSocket.Server({ port: PORT, path: PATH }, () => {
  console.log(`WebSocket server listening on ws://127.0.0.1:${PORT}${PATH}`);
});

// Simple in-memory history buffer. In production, replace with a DB or Redis list.
const MAX_HISTORY = 200; // keep last 200 messages
const history = [];

// Broadcast helper
function broadcast(data, sender) {
  wss.clients.forEach(client => {
    if (client !== sender && client.readyState === WebSocket.OPEN) {
      client.send(data);
    }
  });
}

wss.on('connection', (ws, req) => {
  console.log('Client connected', req.socket.remoteAddress);

  // Send recent history to the newly connected client
  try {
    for (const msg of history) {
      ws.send(JSON.stringify(msg));
    }
    // Notify client that history sending is complete
    ws.send(JSON.stringify({ __meta: 'history', count: history.length }));
  } catch (err) {
    console.error('Failed to send history to client', err);
  }

  ws.on('message', (message) => {
    const text = message.toString();
    console.log('Received:', text);

    // Try to parse as JSON chat message. Expected shape: { user, message, timestamp }
    let chatMsg;
    try {
      const parsed = JSON.parse(text);
      // Ensure timestamp exists
      if (!parsed.timestamp) parsed.timestamp = new Date().toISOString();
      chatMsg = parsed;
    } catch (err) {
      // Not JSON — wrap as a simple message
      chatMsg = {
        user: 'unknown',
        message: text,
        timestamp: new Date().toISOString()
      };
    }

    // Store to history (trim to MAX_HISTORY)
    history.push(chatMsg);
    if (history.length > MAX_HISTORY) history.shift();

    // Broadcast the canonical JSON string to other clients
    const out = JSON.stringify(chatMsg);
    broadcast(out, ws);
  });

  ws.on('close', (code, reason) => {
    console.log('Client disconnected', code, reason && reason.toString());
  });

  ws.on('error', (err) => {
    console.error('Socket error', err);
  });
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('Shutting down WebSocket server...');
  wss.close(() => process.exit(0));
});
