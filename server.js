const express = require('express');
const os = require('os');
const path = require('path');
const db = require('./db'); // Initializes SQLite and creates tables on startup

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0'; // Listen on all network interfaces so phones on Wi-Fi can connect

// Parse incoming JSON request bodies
app.use(express.json());

// Serve static frontend files from the public/ folder
app.use(express.static(path.join(__dirname, 'public')));

// Simple health check route to verify the server and database are running
app.get('/api/health', (req, res) => {
  const row = db.prepare('SELECT 1 AS ok').get();
  res.json({ ok: row.ok === 1, app: "Kenzi's Groceries" });
});

// Helper to print local Wi-Fi IPv4 addresses on startup
function getLocalIPs() {
  const interfaces = os.networkInterfaces();
  const addresses = [];

  for (const iface of Object.values(interfaces)) {
    for (const info of iface || []) {
      if (info.family === 'IPv4' && !info.internal) {
        addresses.push(info.address);
      }
    }
  }

  return addresses;
}

app.listen(PORT, HOST, () => {
  console.log(`Kenzi's Groceries is running!`);
  console.log(`  Local:   http://localhost:${PORT}`);
  for (const ip of getLocalIPs()) {
    console.log(`  Network: http://${ip}:${PORT}`);
  }
});
