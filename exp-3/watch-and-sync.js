const fs = require('fs');
const path = require('path');
const { syncUpdateToReactJsx } = require('./sync-react.js');

const EXP3_DB = path.resolve(__dirname, 'data', 'registrations.json');
const EXP2_DB = path.resolve(__dirname, '..', 'exp-2', 'bookings.json');
const EXPRESS_JS_DB = path.resolve(__dirname, '..', 'express.js', 'registrations.json');

// Run initial sync
syncUpdateToReactJsx();

// File system watchers
[EXP3_DB, EXP2_DB, EXPRESS_JS_DB].forEach((file) => {
  if (fs.existsSync(file)) {
    try {
      fs.watch(file, (eventType) => {
        syncUpdateToReactJsx();
      });
    } catch (_) {}
  }
});

// Periodic polling every 500ms for instant real-time synchronization
setInterval(syncUpdateToReactJsx, 500);

console.log('[Auto-Watcher] Watching registrations.json and bookings.json. Any change updates react.jsx automatically!');
