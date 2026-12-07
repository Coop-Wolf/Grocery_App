# Kenzi's Groceries

A fast, self-hosted grocery list, pantry inventory, and recipe book built for mobile use over home Wi-Fi.

## Features

- **Grocery List**
  - Add items with an optional quantity, check them off while shopping, edit inline, or delete.
  - Checked items cross out and sort to the bottom.
  - **Bought → Pantry** moves checked items directly into your pantry inventory (incrementing existing items) and clears them from the list.
  - **Clear checked** removes checked items without moving them to the pantry.
- **Pantry / Inventory**
  - Track what you have at home with `−` / `+` quantity controls, optional units, and optional categories.
  - Set an optional **low-stock threshold** to highlight low items and add them to the grocery list in one tap.
- **Recipes**
  - Organize recipes by **Breakfast**, **Lunch**, and **Dinner** (name-only list for quick browsing).
  - Add or edit recipes with an optional source link, notes, and ingredient rows (`name`, `quantity`, `unit`).
  - Tap a recipe to open a popup with checkboxes for **Add selected to grocery list** or **Add all**, with automatic duplicate handling.
  - **"You have this" Flag:** Ingredients matching your pantry (case-insensitive, simple plurals) show a **You have this** badge and start unchecked, while still allowing you to tick and add them if you need more.
- **Live Sync & PWA**
  - Changes sync automatically across connected phones on your Wi-Fi via Server-Sent Events (`/api/events`).
  - Includes a web app manifest, icon, and service worker so it can be added to a phone's home screen.

## Tech Stack

- **Backend:** Node.js + Express
- **Database:** SQLite (`better-sqlite3`) stored locally in `data/grocery.db`
- **Frontend:** Vanilla HTML, CSS, and JavaScript (mobile-first, zero build step)
- **Real-Time Sync:** Server-Sent Events (SSE)

## Requirements

- **Node.js** (v20 or newer recommended) and **npm**
- **Linux build tools** *(only if `better-sqlite3` needs to compile a native addon)*: `build-essential` and `python3`

## How to Run

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start the server:
   ```bash
   npm start
   ```

3. Open the app:
   - On the same machine: `http://localhost:3000`
   - On a phone over the same Wi-Fi: use the `Network:` URL printed in the terminal (e.g. `http://192.168.1.50:3000`)

   *(Optional: set a custom port with `PORT=8080 npm start`.)*

## Permanent Linux Server Setup

For instructions on setting a static IP, opening the firewall, and starting the app automatically on boot with `systemd`, see [Info/LinuxInstall.txt](Info/LinuxInstall.txt).
