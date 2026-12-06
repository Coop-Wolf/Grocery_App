const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

// Make sure the data folder exists before opening the database file
const dataDir = path.join(__dirname, 'data');
fs.mkdirSync(dataDir, { recursive: true });

// Open (or create) the SQLite database file
const dbPath = path.join(dataDir, 'grocery.db');
const db = new Database(dbPath);

// Enable WAL mode for better performance and foreign keys for cascading deletes
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Create tables on startup if they don't exist yet
db.exec(`
  -- 1. Grocery List
  CREATE TABLE IF NOT EXISTS grocery_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    quantity TEXT DEFAULT '',
    checked INTEGER NOT NULL DEFAULT 0, -- 0 = unchecked, 1 = checked
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- 2. Pantry / Inventory
  CREATE TABLE IF NOT EXISTS pantry_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    quantity REAL NOT NULL DEFAULT 1,
    unit TEXT DEFAULT '',               -- e.g. "cans", "lbs", or blank
    category TEXT DEFAULT '',
    low_threshold REAL DEFAULT NULL,    -- NULL = no low-stock alert
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- 3. Recipes
  CREATE TABLE IF NOT EXISTS recipes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    meal_type TEXT NOT NULL CHECK(meal_type IN ('breakfast', 'lunch', 'dinner')),
    source_url TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- 4. Recipe Ingredients
  CREATE TABLE IF NOT EXISTS recipe_ingredients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    recipe_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    quantity TEXT DEFAULT '',
    unit TEXT DEFAULT '',
    FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE
  );
`);

module.exports = db;
