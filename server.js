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

// --- Live Sync (Server-Sent Events) ---
const syncClients = new Set();

app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  syncClients.add(res);
  req.on('close', () => {
    syncClients.delete(res);
  });
});

// Notify all connected phones when data changes
function notifySync(scope) {
  const payload = `data: ${JSON.stringify({ scope })}\n\n`;
  for (const client of syncClients) {
    client.write(payload);
  }
}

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

  notifySync('grocery');
  res.status(201).json(created);
});

// Bulk add items to grocery list (used by Recipes), avoiding duplicates on unchecked items
app.post('/api/grocery/bulk', (req, res) => {
  const incoming = Array.isArray(req.body?.items) ? req.body.items : [];
  if (incoming.length === 0) {
    return res.status(400).json({ error: 'No items provided.' });
  }

  const getUnchecked = db.prepare('SELECT * FROM grocery_items WHERE checked = 0');
  const insertItem = db.prepare('INSERT INTO grocery_items (name, quantity) VALUES (?, ?)');
  const updateQty = db.prepare('UPDATE grocery_items SET quantity = ? WHERE id = ?');

  const summary = db.transaction(() => {
    const existingByName = new Map();
    for (const row of getUnchecked.all()) {
      existingByName.set(row.name.trim().toLowerCase(), row);
    }

    let added = 0;
    let updated = 0;
    let skipped = 0;

    for (const raw of incoming) {
      const name = (raw?.name || '').trim();
      if (!name) continue;

      const qty = (raw?.quantity || '').toString().trim();
      const key = name.toLowerCase();
      const existing = existingByName.get(key);

      if (!existing) {
        const result = insertItem.run(name, qty);
        existingByName.set(key, { id: result.lastInsertRowid, name, quantity: qty });
        added++;
        continue;
      }

      // If both quantities are plain numbers, bump by adding them together
      const oldNum = existing.quantity !== '' ? Number(existing.quantity) : NaN;
      const newNum = qty !== '' ? Number(qty) : NaN;

      if (Number.isFinite(oldNum) && Number.isFinite(newNum)) {
        const bumped = String(oldNum + newNum);
        updateQty.run(bumped, existing.id);
        existing.quantity = bumped;
        updated++;
      } else if (!existing.quantity && qty) {
        updateQty.run(qty, existing.id);
        existing.quantity = qty;
        updated++;
      } else {
        skipped++;
      }
    }

    return { added, updated, skipped };
  })();

  notifySync('grocery');
  res.status(201).json(summary);
});

// Parse a grocery quantity string like "2" or "3 cans" into { qty, unit }
function parseGroceryQty(raw) {
  const text = (raw || '').trim();
  const match = text.match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
  if (!match) return { qty: 1, unit: text };
  return { qty: Number(match[1]), unit: match[2].trim() };
}

// Move all checked grocery items into the pantry and clear them from the list
app.post('/api/grocery/move-to-pantry', (req, res) => {
  const checkedItems = db.prepare('SELECT * FROM grocery_items WHERE checked = 1').all();
  if (checkedItems.length === 0) {
    return res.json({ moved: 0 });
  }

  const findPantry = db.prepare(
    'SELECT * FROM pantry_items WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) LIMIT 1'
  );
  const updatePantry = db.prepare(
    'UPDATE pantry_items SET quantity = quantity + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
  );
  const insertPantry = db.prepare(
    'INSERT INTO pantry_items (name, quantity, unit) VALUES (?, ?, ?)'
  );

  db.transaction(() => {
    for (const item of checkedItems) {
      const { qty, unit } = parseGroceryQty(item.quantity);
      const existing = findPantry.get(item.name);

      if (existing) {
        updatePantry.run(qty, existing.id);
      } else {
        insertPantry.run(item.name.trim(), qty, unit);
      }
    }

    db.prepare('DELETE FROM grocery_items WHERE checked = 1').run();
  })();

  notifySync('all');
  res.json({ moved: checkedItems.length });
});

// Clear all checked grocery items (must come before /:id)
app.delete('/api/grocery/checked', (req, res) => {
  const result = db.prepare('DELETE FROM grocery_items WHERE checked = 1').run();
  notifySync('grocery');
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
  notifySync('grocery');
  res.json(updated);
});

// Delete a single grocery item
app.delete('/api/grocery/:id', (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare('DELETE FROM grocery_items WHERE id = ?').run(id);

  if (result.changes === 0) {
    return res.status(404).json({ error: 'Item not found.' });
  }

  notifySync('grocery');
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

  notifySync('pantry');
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
  notifySync('pantry');
  res.json(updated);
});

// Delete a pantry item
app.delete('/api/pantry/:id', (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare('DELETE FROM pantry_items WHERE id = ?').run(id);

  if (result.changes === 0) {
    return res.status(404).json({ error: 'Pantry item not found.' });
  }

  notifySync('pantry');
  res.json({ deleted: id });
});

// --- Recipes API ---

const VALID_MEAL_TYPES = new Set(['breakfast', 'lunch', 'dinner']);

// Helper to fetch a single recipe with its ingredients
function getRecipeWithIngredients(id) {
  const recipe = db.prepare('SELECT * FROM recipes WHERE id = ?').get(id);
  if (!recipe) return null;
  recipe.ingredients = db
    .prepare('SELECT * FROM recipe_ingredients WHERE recipe_id = ? ORDER BY id ASC')
    .all(id);
  return recipe;
}

// Get all recipes with their ingredients
app.get('/api/recipes', (req, res) => {
  const recipes = db
    .prepare('SELECT * FROM recipes ORDER BY name COLLATE NOCASE ASC')
    .all();
  const ingStmt = db.prepare(
    'SELECT * FROM recipe_ingredients WHERE recipe_id = ? ORDER BY id ASC'
  );

  for (const recipe of recipes) {
    recipe.ingredients = ingStmt.all(recipe.id);
  }

  res.json(recipes);
});

// Add a new recipe and its ingredients
app.post('/api/recipes', (req, res) => {
  const name = (req.body.name || '').trim();
  const mealType = (req.body.meal_type || '').trim().toLowerCase();
  const sourceUrl = (req.body.source_url || '').trim();
  const notes = (req.body.notes || '').trim();
  const ingredients = Array.isArray(req.body.ingredients) ? req.body.ingredients : [];

  if (!name) {
    return res.status(400).json({ error: 'Recipe name is required.' });
  }
  if (!VALID_MEAL_TYPES.has(mealType)) {
    return res.status(400).json({ error: 'Meal type must be breakfast, lunch, or dinner.' });
  }

  const insertRecipe = db.prepare(
    'INSERT INTO recipes (name, meal_type, source_url, notes) VALUES (?, ?, ?, ?)'
  );
  const insertIng = db.prepare(
    'INSERT INTO recipe_ingredients (recipe_id, name, quantity, unit) VALUES (?, ?, ?, ?)'
  );

  const createTx = db.transaction(() => {
    const result = insertRecipe.run(name, mealType, sourceUrl, notes);
    const recipeId = result.lastInsertRowid;

    for (const ing of ingredients) {
      const ingName = (ing?.name || '').trim();
      if (!ingName) continue;
      insertIng.run(
        recipeId,
        ingName,
        (ing?.quantity || '').toString().trim(),
        (ing?.unit || '').trim()
      );
    }

    return recipeId;
  });

  const newId = createTx();
  notifySync('recipes');
  res.status(201).json(getRecipeWithIngredients(newId));
});

// Edit an existing recipe and optionally replace its ingredients
app.patch('/api/recipes/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM recipes WHERE id = ?').get(id);

  if (!existing) {
    return res.status(404).json({ error: 'Recipe not found.' });
  }

  const name =
    req.body.name !== undefined ? String(req.body.name).trim() : existing.name;
  if (!name) {
    return res.status(400).json({ error: 'Recipe name cannot be empty.' });
  }

  const mealType =
    req.body.meal_type !== undefined
      ? String(req.body.meal_type).trim().toLowerCase()
      : existing.meal_type;
  if (!VALID_MEAL_TYPES.has(mealType)) {
    return res.status(400).json({ error: 'Meal type must be breakfast, lunch, or dinner.' });
  }

  const sourceUrl =
    req.body.source_url !== undefined ? String(req.body.source_url).trim() : existing.source_url;
  const notes = req.body.notes !== undefined ? String(req.body.notes).trim() : existing.notes;
  const hasIngredients = Array.isArray(req.body.ingredients);

  const updateTx = db.transaction(() => {
    db.prepare(
      'UPDATE recipes SET name = ?, meal_type = ?, source_url = ?, notes = ? WHERE id = ?'
    ).run(name, mealType, sourceUrl, notes, id);

    if (hasIngredients) {
      db.prepare('DELETE FROM recipe_ingredients WHERE recipe_id = ?').run(id);
      const insertIng = db.prepare(
        'INSERT INTO recipe_ingredients (recipe_id, name, quantity, unit) VALUES (?, ?, ?, ?)'
      );
      for (const ing of req.body.ingredients) {
        const ingName = (ing?.name || '').trim();
        if (!ingName) continue;
        insertIng.run(
          id,
          ingName,
          (ing?.quantity || '').toString().trim(),
          (ing?.unit || '').trim()
        );
      }
    }
  });

  updateTx();
  notifySync('recipes');
  res.json(getRecipeWithIngredients(id));
});

// Delete a recipe (ingredients are removed via ON DELETE CASCADE)
app.delete('/api/recipes/:id', (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare('DELETE FROM recipes WHERE id = ?').run(id);

  if (result.changes === 0) {
    return res.status(404).json({ error: 'Recipe not found.' });
  }

  notifySync('recipes');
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
