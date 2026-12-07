// Tab navigation elements
const tabButtons = document.querySelectorAll('.tab-btn');
const grocerySection = document.getElementById('grocery-section');
const pantrySection = document.getElementById('pantry-section');
const recipesSection = document.getElementById('recipes-section');

// Grocery list elements
const form = document.getElementById('grocery-form');
const nameInput = document.getElementById('item-name');
const qtyInput = document.getElementById('item-qty');
const listEl = document.getElementById('grocery-list');
const countEl = document.getElementById('list-count');
const moveToPantryBtn = document.getElementById('move-to-pantry-btn');
const clearBtn = document.getElementById('clear-checked-btn');
const emptyEl = document.getElementById('empty-state');

// Pantry elements
const pantryForm = document.getElementById('pantry-form');
const pantryNameInput = document.getElementById('pantry-name');
const pantryQtyInput = document.getElementById('pantry-qty');
const pantryUnitInput = document.getElementById('pantry-unit');
const pantryCategoryInput = document.getElementById('pantry-category');
const pantryLowInput = document.getElementById('pantry-low');
const pantryListEl = document.getElementById('pantry-list');
const pantryCountEl = document.getElementById('pantry-count');
const pantryEmptyEl = document.getElementById('pantry-empty');

// Switch between Grocery List, Pantry, and Recipes tabs
tabButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    tabButtons.forEach((b) => b.classList.toggle('active', b === btn));
    grocerySection.hidden = target !== 'grocery';
    pantrySection.hidden = target !== 'pantry';
    recipesSection.hidden = target !== 'recipes';

    if (target === 'grocery') {
      loadGroceryList();
    } else if (target === 'pantry') {
      loadPantry();
    } else {
      loadRecipes();
    }
  });
});

let editingGroceryId = null;

// Fetch all grocery items from the backend and render them
async function loadGroceryList() {
  const res = await fetch('/api/grocery');
  const items = await res.json();
  renderGroceryList(items);
}

// Render the list of grocery items safely into the DOM
function renderGroceryList(items) {
  listEl.innerHTML = '';

  const checkedCount = items.filter((item) => item.checked).length;
  const remainingCount = items.length - checkedCount;

  countEl.textContent = `${remainingCount} remaining`;
  moveToPantryBtn.hidden = checkedCount === 0;
  clearBtn.hidden = checkedCount === 0;
  emptyEl.hidden = items.length > 0;

  for (const item of items) {
    const li = document.createElement('li');
    li.className = item.checked ? 'grocery-item checked' : 'grocery-item';

    if (editingGroceryId === item.id) {
      li.appendChild(createGroceryEditForm(item));
      listEl.appendChild(li);
      continue;
    }

    // Label wraps checkbox + text so tapping anywhere on the item toggles it
    const label = document.createElement('label');
    label.className = 'grocery-toggle';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'grocery-checkbox';
    checkbox.checked = Boolean(item.checked);
    checkbox.addEventListener('change', () => toggleItem(item.id, checkbox.checked));

    const textWrap = document.createElement('span');
    textWrap.className = 'grocery-text';

    const nameSpan = document.createElement('span');
    nameSpan.className = 'grocery-name';
    nameSpan.textContent = item.name;
    textWrap.appendChild(nameSpan);

    if (item.quantity) {
      const qtySpan = document.createElement('span');
      qtySpan.className = 'grocery-qty';
      qtySpan.textContent = item.quantity;
      textWrap.appendChild(qtySpan);
    }

    label.appendChild(checkbox);
    label.appendChild(textWrap);

    const actions = document.createElement('div');
    actions.className = 'item-actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn-edit';
    editBtn.setAttribute('aria-label', `Edit ${item.name}`);
    editBtn.textContent = '✎';
    editBtn.addEventListener('click', () => {
      editingGroceryId = item.id;
      renderGroceryList(items);
    });

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn-delete';
    deleteBtn.setAttribute('aria-label', `Delete ${item.name}`);
    deleteBtn.textContent = '×';
    deleteBtn.addEventListener('click', () => deleteItem(item.id));

    actions.appendChild(editBtn);
    actions.appendChild(deleteBtn);

    li.appendChild(label);
    li.appendChild(actions);
    listEl.appendChild(li);
  }
}

// Build an inline edit form for a grocery item
function createGroceryEditForm(item) {
  const editForm = document.createElement('form');
  editForm.className = 'grocery-edit-form';

  const row = document.createElement('div');
  row.className = 'input-row';

  const editName = document.createElement('input');
  editName.type = 'text';
  editName.value = item.name;
  editName.required = true;
  editName.setAttribute('aria-label', 'Edit item name');

  const editQty = document.createElement('input');
  editQty.type = 'text';
  editQty.className = 'qty-input';
  editQty.value = item.quantity || '';
  editQty.placeholder = 'Qty';
  editQty.setAttribute('aria-label', 'Edit quantity');

  row.appendChild(editName);
  row.appendChild(editQty);

  const btnRow = document.createElement('div');
  btnRow.className = 'edit-actions';

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'btn-secondary';
  cancelBtn.textContent = 'Cancel';
  cancelBtn.addEventListener('click', () => {
    editingGroceryId = null;
    loadGroceryList();
  });

  const saveBtn = document.createElement('button');
  saveBtn.type = 'submit';
  saveBtn.className = 'btn-primary';
  saveBtn.textContent = 'Save';

  btnRow.appendChild(cancelBtn);
  btnRow.appendChild(saveBtn);

  editForm.appendChild(row);
  editForm.appendChild(btnRow);

  editForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = editName.value.trim();
    const quantity = editQty.value.trim();
    if (!name) return;

    await fetch(`/api/grocery/${item.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, quantity }),
    });

    editingGroceryId = null;
    await loadGroceryList();
  });

  // Focus the name input after rendering
  setTimeout(() => editName.focus(), 0);
  return editForm;
}

// Add a new item to the grocery list
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = nameInput.value.trim();
  const quantity = qtyInput.value.trim();
  if (!name) return;

  await fetch('/api/grocery', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, quantity }),
  });

  nameInput.value = '';
  qtyInput.value = '';
  nameInput.focus();
  await loadGroceryList();
});

// Toggle checked state
async function toggleItem(id, checked) {
  await fetch(`/api/grocery/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ checked }),
  });
  await loadGroceryList();
}

// Delete a single item
async function deleteItem(id) {
  await fetch(`/api/grocery/${id}`, { method: 'DELETE' });
  await loadGroceryList();
}

// Move all checked items into the pantry and clear them from the list
moveToPantryBtn.addEventListener('click', async () => {
  await fetch('/api/grocery/move-to-pantry', { method: 'POST' });
  await loadGroceryList();
});

// Clear all checked items
clearBtn.addEventListener('click', async () => {
  await fetch('/api/grocery/checked', { method: 'DELETE' });
  await loadGroceryList();
});

// Initial load
loadGroceryList();

// --- Pantry Logic ---

// Fetch all pantry items and render them
async function loadPantry() {
  const res = await fetch('/api/pantry');
  const items = await res.json();
  renderPantry(items);
}

// Render pantry items with +/- quantity controls and low-stock "Add to list" button
function renderPantry(items) {
  pantryListEl.innerHTML = '';
  pantryCountEl.textContent = `${items.length} ${items.length === 1 ? 'item' : 'items'}`;
  pantryEmptyEl.hidden = items.length > 0;

  for (const item of items) {
    const isLow = item.low_threshold !== null && item.quantity <= item.low_threshold;

    const li = document.createElement('li');
    li.className = isLow ? 'pantry-item low-stock' : 'pantry-item';

    // Top row: name, optional category, low-stock badge, and delete button
    const topRow = document.createElement('div');
    topRow.className = 'pantry-top';

    const info = document.createElement('div');
    info.className = 'pantry-info';

    const nameSpan = document.createElement('span');
    nameSpan.className = 'pantry-name';
    nameSpan.textContent = item.name;
    info.appendChild(nameSpan);

    if (item.category) {
      const catSpan = document.createElement('span');
      catSpan.className = 'badge-category';
      catSpan.textContent = item.category;
      info.appendChild(catSpan);
    }

    if (isLow) {
      const lowSpan = document.createElement('span');
      lowSpan.className = 'badge-low';
      lowSpan.textContent = 'Low stock';
      info.appendChild(lowSpan);
    }

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn-delete';
    deleteBtn.setAttribute('aria-label', `Delete ${item.name}`);
    deleteBtn.textContent = '×';
    deleteBtn.addEventListener('click', () => {
      if (!confirm(`Remove "${item.name}" from your pantry?`)) return;
      deletePantryItem(item.id);
    });

    topRow.appendChild(info);
    topRow.appendChild(deleteBtn);

    // Bottom row: +/- quantity stepper and optional "Add to list" button
    const controls = document.createElement('div');
    controls.className = 'pantry-controls';

    const stepper = document.createElement('div');
    stepper.className = 'qty-stepper';

    const minusBtn = document.createElement('button');
    minusBtn.type = 'button';
    minusBtn.className = 'btn-step';
    minusBtn.setAttribute('aria-label', `Decrease ${item.name} quantity`);
    minusBtn.textContent = '−';
    minusBtn.addEventListener('click', () =>
      updatePantryQty(item.id, Math.max(0, item.quantity - 1))
    );

    const qtyLabel = document.createElement('span');
    qtyLabel.className = 'pantry-qty-label';
    qtyLabel.textContent = item.unit ? `${item.quantity} ${item.unit}` : `${item.quantity}`;

    const plusBtn = document.createElement('button');
    plusBtn.type = 'button';
    plusBtn.className = 'btn-step';
    plusBtn.setAttribute('aria-label', `Increase ${item.name} quantity`);
    plusBtn.textContent = '+';
    plusBtn.addEventListener('click', () => updatePantryQty(item.id, item.quantity + 1));

    stepper.appendChild(minusBtn);
    stepper.appendChild(qtyLabel);
    stepper.appendChild(plusBtn);
    controls.appendChild(stepper);

    if (isLow) {
      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'btn-add-low';
      addBtn.textContent = 'Add to list';
      addBtn.addEventListener('click', async () => {
        await fetch('/api/grocery', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: item.name }),
        });
        addBtn.textContent = 'Added ✓';
        setTimeout(() => {
          addBtn.textContent = 'Add to list';
        }, 1500);
      });
      controls.appendChild(addBtn);
    }

    li.appendChild(topRow);
    li.appendChild(controls);
    pantryListEl.appendChild(li);
  }
}

// Add a new pantry item
pantryForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = pantryNameInput.value.trim();
  if (!name) return;

  const body = {
    name,
    quantity: pantryQtyInput.value === '' ? 1 : Number(pantryQtyInput.value),
    unit: pantryUnitInput.value.trim(),
    category: pantryCategoryInput.value.trim(),
    low_threshold: pantryLowInput.value === '' ? null : Number(pantryLowInput.value),
  };

  await fetch('/api/pantry', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  pantryNameInput.value = '';
  pantryQtyInput.value = '1';
  pantryUnitInput.value = '';
  pantryCategoryInput.value = '';
  pantryLowInput.value = '';
  pantryNameInput.focus();
  await loadPantry();
});

// Update pantry item quantity
async function updatePantryQty(id, quantity) {
  await fetch(`/api/pantry/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ quantity }),
  });
  await loadPantry();
}

// Delete a pantry item
async function deletePantryItem(id) {
  await fetch(`/api/pantry/${id}`, { method: 'DELETE' });
  await loadPantry();
}

// --- Recipes Logic ---

const toggleRecipeFormBtn = document.getElementById('toggle-recipe-form-btn');
const recipeForm = document.getElementById('recipe-form');
const recipeFormTitle = document.getElementById('recipe-form-title');
const recipeNameInput = document.getElementById('recipe-name');
const recipeMealSelect = document.getElementById('recipe-meal-type');
const recipeSourceInput = document.getElementById('recipe-source');
const recipeNotesInput = document.getElementById('recipe-notes');
const ingredientRowsEl = document.getElementById('ingredient-rows');
const addIngredientBtn = document.getElementById('add-ingredient-btn');
const cancelRecipeBtn = document.getElementById('cancel-recipe-btn');
const recipesByMealEl = document.getElementById('recipes-by-meal');
const recipesEmptyEl = document.getElementById('recipes-empty');

let editingRecipeId = null;

// Add one ingredient input row (name, quantity, unit, remove button)
function addIngredientRow(ing = { name: '', quantity: '', unit: '' }) {
  const row = document.createElement('div');
  row.className = 'ingredient-row';

  const nameEl = document.createElement('input');
  nameEl.type = 'text';
  nameEl.className = 'ing-name';
  nameEl.placeholder = 'Ingredient';
  nameEl.value = ing.name || '';
  nameEl.setAttribute('aria-label', 'Ingredient name');

  const qtyEl = document.createElement('input');
  qtyEl.type = 'text';
  qtyEl.className = 'ing-qty';
  qtyEl.placeholder = 'Qty';
  qtyEl.value = ing.quantity || '';
  qtyEl.setAttribute('aria-label', 'Ingredient quantity');

  const unitEl = document.createElement('input');
  unitEl.type = 'text';
  unitEl.className = 'ing-unit';
  unitEl.placeholder = 'Unit';
  unitEl.value = ing.unit || '';
  unitEl.setAttribute('aria-label', 'Ingredient unit');

  const removeBtn = document.createElement('button');
  removeBtn.type = 'button';
  removeBtn.className = 'btn-delete';
  removeBtn.textContent = '×';
  removeBtn.setAttribute('aria-label', 'Remove ingredient');
  removeBtn.addEventListener('click', () => {
    row.remove();
    if (ingredientRowsEl.children.length === 0) {
      addIngredientRow();
    }
  });

  row.appendChild(nameEl);
  row.appendChild(qtyEl);
  row.appendChild(unitEl);
  row.appendChild(removeBtn);
  ingredientRowsEl.appendChild(row);
}

function openRecipeForm(recipe = null) {
  editingRecipeId = recipe ? recipe.id : null;
  recipeFormTitle.textContent = recipe ? 'Edit Recipe' : 'Add Recipe';
  recipeNameInput.value = recipe ? recipe.name : '';
  recipeMealSelect.value = recipe ? recipe.meal_type : 'dinner';
  recipeSourceInput.value = recipe ? recipe.source_url || '' : '';
  recipeNotesInput.value = recipe ? recipe.notes || '' : '';

  ingredientRowsEl.innerHTML = '';
  const ings = recipe && recipe.ingredients.length > 0 ? recipe.ingredients : [{}];
  for (const ing of ings) {
    addIngredientRow(ing);
  }

  recipeForm.hidden = false;
  toggleRecipeFormBtn.hidden = true;
  recipeNameInput.focus();
}

function closeRecipeForm() {
  editingRecipeId = null;
  recipeForm.hidden = true;
  toggleRecipeFormBtn.hidden = false;
}

toggleRecipeFormBtn.addEventListener('click', () => openRecipeForm());
cancelRecipeBtn.addEventListener('click', closeRecipeForm);
addIngredientBtn.addEventListener('click', () => addIngredientRow());

// Save new or edited recipe
recipeForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = recipeNameInput.value.trim();
  if (!name) return;

  const ingredients = Array.from(ingredientRowsEl.querySelectorAll('.ingredient-row'))
    .map((row) => ({
      name: row.querySelector('.ing-name').value.trim(),
      quantity: row.querySelector('.ing-qty').value.trim(),
      unit: row.querySelector('.ing-unit').value.trim(),
    }))
    .filter((ing) => ing.name.length > 0);

  const payload = {
    name,
    meal_type: recipeMealSelect.value,
    source_url: recipeSourceInput.value.trim(),
    notes: recipeNotesInput.value.trim(),
    ingredients,
  };

  const url = editingRecipeId ? `/api/recipes/${editingRecipeId}` : '/api/recipes';
  const method = editingRecipeId ? 'PATCH' : 'POST';

  await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  closeRecipeForm();
  await loadRecipes();
});

// Fetch all recipes and render them grouped by meal type
async function loadRecipes() {
  const res = await fetch('/api/recipes');
  const recipes = await res.json();
  renderRecipes(recipes);
}

function renderRecipes(recipes) {
  recipesByMealEl.innerHTML = '';
  recipesEmptyEl.hidden = recipes.length > 0;

  const mealGroups = [
    { key: 'breakfast', label: 'Breakfast' },
    { key: 'lunch', label: 'Lunch' },
    { key: 'dinner', label: 'Dinner' },
  ];

  for (const group of mealGroups) {
    const groupRecipes = recipes.filter((r) => r.meal_type === group.key);
    if (groupRecipes.length === 0) continue;

    const section = document.createElement('div');
    const heading = document.createElement('h3');
    heading.className = 'meal-group-title';
    heading.textContent = group.label;
    section.appendChild(heading);

    const ul = document.createElement('ul');
    ul.className = 'item-list';

    for (const recipe of groupRecipes) {
      const li = document.createElement('li');
      li.className = 'recipe-item';

      const nameBtn = document.createElement('button');
      nameBtn.type = 'button';
      nameBtn.className = 'recipe-name-btn';
      nameBtn.textContent = recipe.name;
      nameBtn.addEventListener('click', () => openRecipeModal(recipe));

      const actions = document.createElement('div');
      actions.className = 'item-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn-edit';
      editBtn.setAttribute('aria-label', `Edit ${recipe.name}`);
      editBtn.textContent = '✎';
      editBtn.addEventListener('click', () => openRecipeForm(recipe));

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn-delete';
      deleteBtn.setAttribute('aria-label', `Delete ${recipe.name}`);
      deleteBtn.textContent = '×';
      deleteBtn.addEventListener('click', () => {
        if (!confirm(`Delete "${recipe.name}"?`)) return;
        deleteRecipe(recipe.id);
      });

      actions.appendChild(editBtn);
      actions.appendChild(deleteBtn);

      li.appendChild(nameBtn);
      li.appendChild(actions);
      ul.appendChild(li);
    }

    section.appendChild(ul);
    recipesByMealEl.appendChild(section);
  }
}

async function deleteRecipe(id) {
  await fetch(`/api/recipes/${id}`, { method: 'DELETE' });
  await loadRecipes();
}

// --- Recipe Popup Modal ---

const recipeModal = document.getElementById('recipe-modal');
const modalTitle = document.getElementById('modal-recipe-title');
const modalSource = document.getElementById('modal-source-link');
const modalNotes = document.getElementById('modal-notes');
const modalIngredientsEl = document.getElementById('modal-ingredients');
const modalNoIngredientsEl = document.getElementById('modal-no-ingredients');
const closeModalBtn = document.getElementById('close-modal-btn');
const addSelectedBtn = document.getElementById('add-selected-btn');
const addAllBtn = document.getElementById('add-all-btn');

let activeModalRecipe = null;

function formatIngredientQty(ing) {
  return [ing.quantity, ing.unit].filter(Boolean).join(' ').trim();
}

// Build normalized name variants for case-insensitive, trimmed, simple plural matching
function getNameVariants(name) {
  const clean = (name || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!clean) return [];

  const variants = new Set([clean]);
  if (clean.endsWith('ies') && clean.length > 4) {
    variants.add(clean.slice(0, -3) + 'y');
  }
  if (clean.endsWith('es') && clean.length > 3) {
    variants.add(clean.slice(0, -2));
  }
  if (clean.endsWith('s') && clean.length > 2) {
    variants.add(clean.slice(0, -1));
  }
  return Array.from(variants);
}

function hasPantryMatch(ingredientName, pantryVariantSet) {
  return getNameVariants(ingredientName).some((v) => pantryVariantSet.has(v));
}

async function openRecipeModal(recipe) {
  activeModalRecipe = recipe;
  modalTitle.textContent = recipe.name;

  if (recipe.source_url) {
    modalSource.href = recipe.source_url;
    modalSource.hidden = false;
  } else {
    modalSource.hidden = true;
  }

  if (recipe.notes) {
    modalNotes.textContent = recipe.notes;
    modalNotes.hidden = false;
  } else {
    modalNotes.hidden = true;
  }

  // Fetch current pantry items (with qty > 0) to flag ingredients already on hand
  const pantryRes = await fetch('/api/pantry');
  const pantryItems = await pantryRes.json();
  const pantryVariantSet = new Set();
  for (const p of pantryItems) {
    if (p.quantity > 0) {
      for (const variant of getNameVariants(p.name)) {
        pantryVariantSet.add(variant);
      }
    }
  }

  modalIngredientsEl.innerHTML = '';
  const ingredients = recipe.ingredients || [];
  modalNoIngredientsEl.hidden = ingredients.length > 0;
  addSelectedBtn.hidden = ingredients.length === 0;
  addAllBtn.hidden = ingredients.length === 0;

  for (const ing of ingredients) {
    const inPantry = hasPantryMatch(ing.name, pantryVariantSet);

    const li = document.createElement('li');
    li.className = 'modal-ing-item';

    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'grocery-checkbox';
    // Matched pantry items start unchecked; everything else starts checked
    checkbox.checked = !inPantry;
    checkbox.dataset.name = ing.name;
    checkbox.dataset.quantity = formatIngredientQty(ing);

    const textWrap = document.createElement('span');
    textWrap.className = 'grocery-text';

    const nameSpan = document.createElement('span');
    nameSpan.className = 'grocery-name';
    nameSpan.textContent = ing.name;
    textWrap.appendChild(nameSpan);

    const qtyText = formatIngredientQty(ing);
    if (qtyText) {
      const qtySpan = document.createElement('span');
      qtySpan.className = 'grocery-qty';
      qtySpan.textContent = qtyText;
      textWrap.appendChild(qtySpan);
    }

    if (inPantry) {
      const badge = document.createElement('span');
      badge.className = 'badge-have';
      badge.textContent = 'You have this';
      textWrap.appendChild(badge);
    }

    label.appendChild(checkbox);
    label.appendChild(textWrap);
    li.appendChild(label);
    modalIngredientsEl.appendChild(li);
  }

  recipeModal.hidden = false;
}

function closeRecipeModal() {
  activeModalRecipe = null;
  recipeModal.hidden = true;
}

async function addItemsToGroceryList(items) {
  if (items.length === 0) return;
  await fetch('/api/grocery/bulk', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items }),
  });
  closeRecipeModal();
  await loadGroceryList();
}

closeModalBtn.addEventListener('click', closeRecipeModal);
recipeModal.addEventListener('click', (e) => {
  if (e.target === recipeModal) closeRecipeModal();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !recipeModal.hidden) closeRecipeModal();
});

addSelectedBtn.addEventListener('click', () => {
  const checked = Array.from(modalIngredientsEl.querySelectorAll('input[type="checkbox"]:checked'));
  const items = checked.map((cb) => ({
    name: cb.dataset.name,
    quantity: cb.dataset.quantity,
  }));
  addItemsToGroceryList(items);
});

addAllBtn.addEventListener('click', () => {
  if (!activeModalRecipe) return;
  const items = (activeModalRecipe.ingredients || []).map((ing) => ({
    name: ing.name,
    quantity: formatIngredientQty(ing),
  }));
  addItemsToGroceryList(items);
});

// Register service worker for PWA support
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

// Live sync between phones via Server-Sent Events
if (typeof EventSource !== 'undefined') {
  const events = new EventSource('/api/events');
  events.onmessage = (e) => {
    const { scope } = JSON.parse(e.data || '{}');
    // Skip overwriting if the user is mid-inline-edit on a grocery item
    if ((scope === 'grocery' || scope === 'all') && editingGroceryId === null) {
      loadGroceryList();
    }
    if (scope === 'pantry' || scope === 'all') {
      loadPantry();
    }
    if (scope === 'recipes' || scope === 'all') {
      loadRecipes();
    }
  };
}
