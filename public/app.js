// Tab navigation elements
const tabButtons = document.querySelectorAll('.tab-btn');
const grocerySection = document.getElementById('grocery-section');
const pantrySection = document.getElementById('pantry-section');

// Grocery list elements
const form = document.getElementById('grocery-form');
const nameInput = document.getElementById('item-name');
const qtyInput = document.getElementById('item-qty');
const listEl = document.getElementById('grocery-list');
const countEl = document.getElementById('list-count');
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

// Switch between Grocery List and Pantry tabs
tabButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    tabButtons.forEach((b) => b.classList.toggle('active', b === btn));
    grocerySection.hidden = target !== 'grocery';
    pantrySection.hidden = target !== 'pantry';

    if (target === 'grocery') {
      loadGroceryList();
    } else {
      loadPantry();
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
    deleteBtn.addEventListener('click', () => deletePantryItem(item.id));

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
