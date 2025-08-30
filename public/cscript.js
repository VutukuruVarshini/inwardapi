

let token = localStorage.getItem('token') || null;

// Utility: Show one page and hide others
function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
  document.getElementById(id).classList.remove('hidden');
}

// LOGIN
async function login() {
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value.trim();
  if (!email || !password) { alert('Email and password required'); return; }

  try {
    const res = await fetch('/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (data.success) { token = data.token; localStorage.setItem('token', token); await loadInwards(); showPage('dashboardPage'); }
    else alert(data.message || 'Login failed');
  } catch (err) { alert('Error during login'); console.error(err); }
}

// REGISTER
async function register() {
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const mobile = document.getElementById('regMobile').value.trim();
  const password = document.getElementById('regPassword').value.trim();
  if (!name || !email || !mobile || !password) { alert('All fields required'); return; }

  try {
    const res = await fetch('/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name,email,mobile,password }) });
    const data = await res.json();
    if (data.success) { alert('Registered successfully. Login now.'); showPage('loginPage'); }
    else alert(data.message || 'Registration failed');
  } catch (err) { alert('Error during registration'); console.error(err); }
}

// LOAD INWARDS
async function loadInwards() {
  if (!token) { showPage('loginPage'); return; }
  try {
    const res = await fetch('/inward/list', { headers: { Authorization: `Bearer ${token}` } });
    if (res.status === 401 || res.status === 403) { alert('Session expired'); logout(); return; }

    const data = await res.json();
    const tbody = document.querySelector('#inwardTable tbody');
    tbody.innerHTML = '';

    data.forEach(row => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${row.gatein_number}</td>
        <td>${row.supplier_name}</td>
        <td>${row.entry_date}</td>
        <td class="actions">
          <button onclick="viewInward(${row.id})">View</button>
          <a href="/inward/pdf/${row.id}?token=${token}" target="_blank">PDF</a>
          <button onclick="editInward(${row.id})">Edit</button>
        </td>`;
      tbody.appendChild(tr);
    });
  } catch (err) { alert('Error loading inward list'); console.error(err); }
}

// SHOW NEW INWARD FORM
async function showNewInwardForm() {
  if (!token) { alert('Login required'); showPage('loginPage'); return; }
  try {
    const res = await fetch('/inward/next', { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    // Reset form
    ['gateinNumber','entryDate','vehicleNumber','vehicleTime','supplierName','supplierCode','purchaseOrder','poType','invoiceNumber','invoiceDate','enteredBy','remarks','editId'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('gateinNumber').value = data.gatein_number;
    document.getElementById('entryDate').value = data.entry_date;
    showPage('newInwardPage');
  } catch (err) { alert('Error loading new inward form'); console.error(err); }
}

// EDIT EXISTING INWARD
async function editInward(id) {
  if (!token) { alert('Login required'); showPage('loginPage'); return; }
  try {
    const res = await fetch(`/inward/view/${id}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) { alert('Inward not found'); return; }
    const inward = await res.json();



    // Fill form with ALL fields
    document.getElementById('gateinNumber').value = inward.gatein_number;
    document.getElementById('entryDate').value = inward.entry_date;
    document.getElementById('vehicleNumber').value = inward.vehicle_number;
    document.getElementById('vehicleTime').value = inward.vehicle_in_time;
    document.getElementById('supplierName').value = inward.supplier_name;
    document.getElementById('supplierCode').value = inward.supplier_code || '';
    document.getElementById('purchaseOrder').value = inward.purchase_order || '';
    document.getElementById('poType').value = inward.po_type || '';
    document.getElementById('invoiceNumber').value = inward.invoice_number || '';
    document.getElementById('invoiceDate').value = inward.invoice_date || '';
    document.getElementById('enteredBy').value = inward.entered_by || '';
    document.getElementById('remarks').value = inward.remarks || '';
    document.getElementById('editId').value = inward.id;

    showPage('newInwardPage');
  } catch (err) { alert('Error loading inward'); console.error(err); }
}

// SAVE OR UPDATE INWARD
async function saveInwardOrUpdateInwards() {
  if (!token) { alert('Login required'); showPage('loginPage'); return; }

  const id = document.getElementById('editId').value;
  const payload = {
    gatein_number: document.getElementById('gateinNumber').value,
    entry_date: document.getElementById('entryDate').value,
    vehicle_number: document.getElementById('vehicleNumber').value.trim(),
    vehicle_in_time: document.getElementById('vehicleTime').value.trim(),
    supplier_name: document.getElementById('supplierName').value.trim(),
    supplier_code: document.getElementById('supplierCode').value.trim(),
    purchase_order: document.getElementById('purchaseOrder').value.trim(),
    po_type: document.getElementById('poType').value.trim(),
    invoice_number: document.getElementById('invoiceNumber').value.trim(),
    invoice_date: document.getElementById('invoiceDate').value.trim(),
    entered_by: document.getElementById('enteredBy').value.trim(),
    remarks: document.getElementById('remarks').value.trim()
  };

  // validate required fields
  const required = ['gatein_number','entry_date','vehicle_number','vehicle_in_time','supplier_name'];
  for (const f of required) if (!payload[f]) { alert('Required fields missing'); return; }

  const url = id ? `/inward/update/${id}` : '/inward/save';
  const method = id ? 'PUT' : 'POST';

  try {
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(payload) });
    const data = await res.json();
    if (data.success) { alert(id ? 'Updated' : 'Saved'); document.getElementById('editId').value=''; await loadInwards(); showPage('inwardListPage'); }
    else alert(data.message || 'Failed');
  } catch (err) { alert('Error saving inward'); console.error(err); }
}

// VIEW INWARD DETAILS
async function viewInward(id) {
  if (!token) { alert('Login required'); showPage('loginPage'); return; }
  try {
    const res = await fetch(`/inward/view/${id}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) { alert('Inward not found'); return; }
    const inward = await res.json();

    // Display ALL fields dynamically
    let html = '';
    for (const [key,value] of Object.entries(inward)) {
      if(key==='id') continue;
      const label = key.replace(/_/g,' ').replace(/\b\w/g,l=>l.toUpperCase());
      html += `<li>${label}: ${value || '-'}</li>`;
    }
    document.getElementById('inwardDetails').innerHTML = html;
    document.getElementById('pdfDownload').href = `/inward/pdf/${id}?token=${token}`;
    showPage('viewInwardPage');
  } catch (err) { alert('Error loading inward'); console.error(err); }
}

// LOGOUT
function logout() { localStorage.removeItem('token'); token=null; showPage('loginPage'); }

// AUTO LOAD
window.addEventListener('DOMContentLoaded', () => {
  if(token) { loadInwards(); showPage('dashboardPage'); }
  else showPage('loginPage');
});








// Global cache for inwards
let inwardData = [];

// Override loadInwards to cache data
async function loadInwards() {
  if (!token) { showPage('loginPage'); return; }
  try {
    const res = await fetch('/inward/list', { headers: { Authorization: `Bearer ${token}` } });
    if (res.status === 401 || res.status === 403) { alert('Session expired'); logout(); return; }

    const data = await res.json();
    inwardData = data;  // ✅ cache data
    displayInwards(data);
  } catch (err) { alert('Error loading inward list'); console.error(err); }
}

// Reusable display function
function displayInwards(data) {
  const tbody = document.querySelector('#inwardTable tbody');
  const noDataMessage = document.getElementById("noDataMessage");

  tbody.innerHTML = "";

  if (data.length === 0) {
    noDataMessage.style.display = "block";
    noDataMessage.textContent = "No data found with given filters.";
    return;
  }

  noDataMessage.style.display = "none";

  data.forEach(row => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${row.gatein_number}</td>
      <td>${row.supplier_name}</td>
      <td>${row.entry_date}</td>
      <td class="actions">
        <button onclick="viewInward(${row.id})">View</button>
        <a href="/inward/pdf/${row.id}?token=${token}" target="_blank">PDF</a>
        <button onclick="editInward(${row.id})">Edit</button>
      </td>`;
    tbody.appendChild(tr);
  });
}

// Apply filters

function applyFilters() {
  const gateIn = document.getElementById("filterGateIn").value.trim();
  const supplier = document.getElementById("filterSupplier").value.trim().toLowerCase();
  const date = document.getElementById("filterDate").value;

  const filtered = inwardData.filter(row => {
    return (
      (gateIn === "" || row.gatein_number.toString() === gateIn) &&
      (supplier === "" || row.supplier_name.toLowerCase().includes(supplier)) &&
      (date === "" || row.entry_date === date)
    );
  });

  if (filtered.length === 0) {
    let reason = [];
    if (gateIn) reason.push(`GateIn number "${gateIn}"`);
    if (supplier) reason.push(`supplier "${supplier}"`);
    if (date) reason.push(`date "${date}"`);

    const noDataMessage = document.getElementById("noDataMessage");
    noDataMessage.style.display = "block";
    noDataMessage.textContent = `No data found with ${reason.join(" and ")}.`;
  }

  displayInwards(filtered);
} 

// Reset filters
function resetFilters() {
  document.getElementById("filterGateIn").value = "";
  document.getElementById("filterSupplier").value = "";
  document.getElementById("filterDate").value = "";
  displayInwards(inwardData);
}







