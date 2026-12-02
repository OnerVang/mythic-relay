const WebSocket = require('ws');
const port = process.env.PORT || 8080;
const wss = new WebSocket.Server({ port });

const rooms = new Map();

wss.on('connection', ws => {
  let currentRoom = null;

  ws.on('message', raw => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.room) {
        if (currentRoom !== msg.room) {
          if (currentRoom && rooms.has(currentRoom)) rooms.get(currentRoom).delete(ws);
          currentRoom = msg.room;
          if (!rooms.has(currentRoom)) rooms.set(currentRoom, new Set());
          rooms.get(currentRoom).add(ws);
        }
        for (const client of rooms.get(currentRoom)) {
          if (client !== ws && client.readyState === WebSocket.OPEN) {
            client.send(raw.toString());
          }
        }
      }
    } catch (e) {}
  });

  ws.on('close', () => {
    if (currentRoom && rooms.has(currentRoom)) {
      rooms.get(currentRoom).delete(ws);
      if (rooms.get(currentRoom).size === 0) rooms.delete(currentRoom);
    }
  });
});

console.log('Mythic Relay running on port', port);
