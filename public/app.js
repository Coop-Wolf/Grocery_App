// Verify the backend and database are responding on page load
async function checkHealth() {
  const statusEl = document.getElementById('status');

  try {
    const res = await fetch('/api/health');
    const data = await res.json();
    if (data.ok) {
      statusEl.textContent = 'Server and database connected.';
    } else {
      statusEl.textContent = 'Server responded, but database check failed.';
    }
  } catch (err) {
    statusEl.textContent = 'Could not reach server.';
  }
}

checkHealth();
