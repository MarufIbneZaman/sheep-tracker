// Storage Key
const STORAGE_KEY = 'sheepfarm_v1';
let sheepData = [];

// DOM Elements
const views = document.querySelectorAll('.view');
const navBtns = document.querySelectorAll('.nav-btn');
const grid = document.getElementById('sheep-grid');
const searchInput = document.getElementById('search');
const filterStatus = document.getElementById('filter-status');
const form = document.getElementById('sheep-form');

// Init
document.addEventListener('DOMContentLoaded', () => {
  loadData();
  renderDashboard();
  checkURLParam();
  
  // Nav routing
  navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      showView(btn.dataset.view);
      navBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      if(btn.dataset.view === 'dashboard') renderDashboard();
    });
  });

  // Form submit
  form.addEventListener('submit', saveSheep);
  
  // Search & filter
  searchInput.addEventListener('input', renderDashboard);
  filterStatus.addEventListener('change', renderDashboard);

  // Record buttons
  document.getElementById('edit-btn').addEventListener('click', editCurrentSheep);
  document.getElementById('delete-btn').addEventListener('click', deleteCurrentSheep);
  document.getElementById('print-qr-btn').addEventListener('click', printQR);
});

// Navigation
function showView(viewId) {
  views.forEach(v => v.classList.add('hidden'));
  document.getElementById(viewId).classList.remove('hidden');
  if(viewId === 'dashboard') {
    document.querySelectorAll('.nav-btn')[0].classList.add('active');
  } else if(viewId === 'add') {
    document.querySelectorAll('.nav-btn')[1].classList.add('active');
  } else if(viewId === 'backup') {
    document.querySelectorAll('.nav-btn')[2].classList.add('active');
  }
}

// CRUD
function loadData() {
  const stored = localStorage.getItem(STORAGE_KEY);
  sheepData = stored ? JSON.parse(stored) : [];
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(sheepData));
}

function saveSheep(e) {
  e.preventDefault();
  const id = document.getElementById('sheep-id').value.trim();
  if(!id) return alert('Sheep ID is required.');
  
  const lastShear = document.getElementById('last-shear').value;
  const dob = document.getElementById('dob').value;
  
  // Auto calculations
  const nextShear = lastShear ? addMonths(lastShear, 6) : '';
  const harvestReady = dob ? addMonths(dob, 8) : '';

  const sheep = {
    id,
    tag: document.getElementById('tag').value.trim(),
    dob,
    dam: document.getElementById('dam').value.trim(),
    siblings: document.getElementById('siblings').value.trim(),
    insemination: document.getElementById('insemination').value,
    lambing: document.getElementById('lambing').value,
    health: document.getElementById('health').value.trim(),
    vaccines: document.getElementById('vaccines').value.trim(),
    lastShear,
    nextShear,
    harvestReady,
    status: document.getElementById('status').value,
    updatedAt: new Date().toISOString()
  };

  const editId = document.getElementById('edit-id').value;
  if(editId) {
    const idx = sheepData.findIndex(s => s.id === editId);
    sheepData[idx] = sheep;
  } else {
    if(sheepData.some(s => s.id === id)) return alert('ID already exists!');
    sheepData.push(sheep);
  }

  saveData();
  showQR(id);
  alert('✅ Record saved successfully!');
  form.reset();
  document.getElementById('edit-id').value = '';
  document.getElementById('form-title').textContent = '➕ Add New Sheep';
}

function deleteSheep(id) {
  if(!confirm(`Delete ${id}? This cannot be undone.`)) return;
  sheepData = sheepData.filter(s => s.id !== id);
  saveData();
  renderDashboard();
  showView('dashboard');
}

// Rendering
function renderDashboard() {
  const term = searchInput.value.toLowerCase();
  const status = filterStatus.value;
  
  const filtered = sheepData.filter(s => {
    const matchTerm = s.id.toLowerCase().includes(term) || 
                      s.tag.toLowerCase().includes(term) || 
                      s.status.toLowerCase().includes(term);
    const matchStatus = status === 'all' || s.status === status;
    return matchTerm && matchStatus;
  });

  grid.innerHTML = '';
  document.getElementById('empty-msg').classList.toggle('hidden', filtered.length > 0);

  filtered.forEach(s => {
    const card = document.createElement('div');
    card.className = 'sheep-card';
    card.innerHTML = `
      <h3>${s.id} ${s.tag ? `(${s.tag})` : ''}</h3>
      <span class="status-badge status-${s.status}">${s.status}</span>
      <p>DOB: ${formatDate(s.dob)} | Dam: ${s.dam || 'N/A'}</p>
      <p>Next Shear: ${formatDate(s.nextShear)} | Harvest: ${formatDate(s.harvestReady)}</p>
    `;
    card.onclick = () => openRecord(s.id);
    grid.appendChild(card);
  });
}

function openRecord(id) {
  const s = sheepData.find(sh => sh.id === id);
  if(!s) return alert('Record not found.');
  
  document.getElementById('record-title').textContent = `🐑 ${s.id} ${s.tag ? `(${s.tag})` : ''}`;
  document.getElementById('record-details').innerHTML = Object.entries(s)
    .filter(([key]) => !['updatedAt'].includes(key))
    .map(([key, val]) => `<p><strong>${toTitle(key)}:</strong> ${val || 'Not recorded'}</p>`)
    .join('');
  
  showView('record');
}

function showQR(id) {
  const container = document.getElementById('qr-code');
  container.innerHTML = '';
  const url = `${window.location.href.split('?')[0]}?id=${encodeURIComponent(id)}`;
  new QRCode(container, { text: url, width: 180, height: 180 });
  document.getElementById('qr-container').classList.remove('hidden');
}

function printQR() {
  const id = document.getElementById('record-title').textContent.match(/\b\S+/)[0];
  const printDiv = document.getElementById('record-qr');
  printDiv.innerHTML = '';
  const url = `${window.location.href.split('?')[0]}?id=${encodeURIComponent(id)}`;
  new QRCode(printDiv, { text: url, width: 200, height: 200 });
  printDiv.classList.remove('hidden');
  setTimeout(() => window.print(), 300);
}

// Backup/Restore
function exportData() {
  const dataStr = JSON.stringify(sheepData, null, 2);
  const blob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sheep_backup_${new Date().toISOString().slice(0,10)}.json`;
  a.click();
}

function importData(input) {
  const file = input.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const imported = JSON.parse(e.target.result);
      if(!Array.isArray(imported)) throw new Error('Invalid format');
      sheepData = imported;
      saveData();
      renderDashboard();
      alert(`✅ Successfully imported ${imported.length} records.`);
    } catch(err) {
      alert('❌ Invalid file. Please export from this app first.');
    }
  };
  reader.readAsText(file);
}

// Helpers
function addMonths(dateStr, months) {
  const d = new Date(dateStr);
  d.setMonth(d.getMonth() + months);
  return d.toISOString().split('T')[0];
}
function formatDate(d) { return d ? new Date(d).toLocaleDateString() : 'N/A'; }
function toTitle(key) { return key.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase()); }
function checkURLParam() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');
  if(id) openRecord(decodeURIComponent(id));
}
function resetForm() { form.reset(); document.getElementById('edit-id').value = ''; }
function editCurrentSheep() {
  const id = document.getElementById('record-title').textContent.match(/\b\S+/)[0];
  const s = sheepData.find(sh => sh.id === id);
  if(!s) return;
  document.getElementById('edit-id').value = s.id;
  document.getElementById('sheep-id').value = s.id;
  document.getElementById('sheep-id').disabled = true;
  Object.keys(s).forEach(k => {
    const el = document.getElementById(k === 'dam' ? 'dam' : 
                                      k === 'lastShear' ? 'last-shear' : 
                                      k === 'nextShear' || k === 'harvestReady' || k === 'updatedAt' ? null : k);
    if(el && el.tagName !== 'BUTTON') el.value = s[k] || '';
  });
  document.getElementById('status').value = s.status;
  document.getElementById('form-title').textContent = `✏️ Edit ${s.id}`;
  showView('add');
}
function deleteCurrentSheep() {
  const id = document.getElementById('record-title').textContent.match(/\b\S+/)[0];
  if(confirm(`Delete ${id}?`)) {
    deleteSheep(id);
  }
}