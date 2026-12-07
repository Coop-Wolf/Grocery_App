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

// --- Grocery List API ---

// Get all grocery items (unchecked first, checked sorted to the bottom)
app.get('/api/grocery', (req, res) => {
  const items = db
    .prepare('SELECT * FROM grocery_items ORDER BY checked ASC, id DESC')
    .all();
  res.json(items);
});

// Add a new grocery item (name required, quantity optional)
app.post('/api/grocery', (req, res) => {
  const name = (req.body.name || '').trim();
  const quantity = (req.body.quantity || '').trim();

  if (!name) {
    return res.status(400).json({ error: 'Item name is required.' });
  }

  const result = db
    .prepare('INSERT INTO grocery_items (name, quantity) VALUES (?, ?)')
    .run(name, quantity);

  const created = db
    .prepare('SELECT * FROM grocery_items WHERE id = ?')
    .get(result.lastInsertRowid);

  res.status(201).json(created);
});

// Clear all checked grocery items (must come before /:id)
app.delete('/api/grocery/checked', (req, res) => {
  const result = db.prepare('DELETE FROM grocery_items WHERE checked = 1').run();
  res.json({ deleted: result.changes });
});

// Update a grocery item (checked state, name, and/or quantity)
app.patch('/api/grocery/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM grocery_items WHERE id = ?').get(id);

  if (!existing) {
    return res.status(404).json({ error: 'Item not found.' });
  }

  let name = existing.name;
  if (req.body?.name !== undefined) {
    name = String(req.body.name).trim();
    if (!name) {
      return res.status(400).json({ error: 'Item name cannot be empty.' });
    }
  }

  const quantity =
    req.body?.quantity !== undefined ? String(req.body.quantity).trim() : existing.quantity;

  const nextChecked =
    typeof req.body?.checked === 'boolean'
      ? req.body.checked ? 1 : 0
      : existing.checked;

  db.prepare('UPDATE grocery_items SET name = ?, quantity = ?, checked = ? WHERE id = ?').run(
    name,
    quantity,
    nextChecked,
    id
  );

  const updated = db.prepare('SELECT * FROM grocery_items WHERE id = ?').get(id);
  res.json(updated);
});

// Delete a single grocery item
app.delete('/api/grocery/:id', (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare('DELETE FROM grocery_items WHERE id = ?').run(id);

  if (result.changes === 0) {
    return res.status(404).json({ error: 'Item not found.' });
  }

  res.json({ deleted: id });
});

// --- Pantry / Inventory API ---

// Parse an optional numeric field; returns null if blank or invalid
function parseOptionalNumber(val) {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

// Get all pantry items sorted alphabetically
app.get('/api/pantry', (req, res) => {
  const items = db
    .prepare('SELECT * FROM pantry_items ORDER BY name COLLATE NOCASE ASC')
    .all();
  res.json(items);
});

// Add a new pantry item
app.post('/api/pantry', (req, res) => {
  const name = (req.body.name || '').trim();
  if (!name) {
    return res.status(400).json({ error: 'Item name is required.' });
  }

  const parsedQty = parseOptionalNumber(req.body.quantity);
  const quantity = parsedQty !== null ? parsedQty : 1;
  const unit = (req.body.unit || '').trim();
  const category = (req.body.category || '').trim();
  const lowThreshold = parseOptionalNumber(req.body.low_threshold);

  const result = db
    .prepare(
      `INSERT INTO pantry_items (name, quantity, unit, category, low_threshold)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(name, quantity, unit, category, lowThreshold);

  const created = db
    .prepare('SELECT * FROM pantry_items WHERE id = ?')
    .get(result.lastInsertRowid);

  res.status(201).json(created);
});

// Update a pantry item (quantity, name, unit, category, or low_threshold)
app.patch('/api/pantry/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM pantry_items WHERE id = ?').get(id);

  if (!existing) {
    return res.status(404).json({ error: 'Pantry item not found.' });
  }

  const name =
    req.body.name !== undefined ? String(req.body.name).trim() || existing.name : existing.name;
  const parsedQty = parseOptionalNumber(req.body.quantity);
  const quantity = req.body.quantity !== undefined && parsedQty !== null ? parsedQty : existing.quantity;
  const unit = req.body.unit !== undefined ? String(req.body.unit).trim() : existing.unit;
  const category =
    req.body.category !== undefined ? String(req.body.category).trim() : existing.category;
  const lowThreshold =
    req.body.low_threshold !== undefined
      ? parseOptionalNumber(req.body.low_threshold)
      : existing.low_threshold;

  db.prepare(
    `UPDATE pantry_items
     SET name = ?, quantity = ?, unit = ?, category = ?, low_threshold = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  ).run(name, quantity, unit, category, lowThreshold, id);

  const updated = db.prepare('SELECT * FROM pantry_items WHERE id = ?').get(id);
  res.json(updated);
});

// Delete a pantry item
app.delete('/api/pantry/:id', (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare('DELETE FROM pantry_items WHERE id = ?').run(id);

  if (result.changes === 0) {
    return res.status(404).json({ error: 'Pantry item not found.' });
  }

  res.json({ deleted: id });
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
