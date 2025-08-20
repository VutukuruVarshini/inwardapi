let token = localStorage.getItem('token') || null;

/*function toInputDateFormat(dateString) {
  return new Date(dateString).toISOString().split('T')[0];
}*/

// Utility: Show one page and hide others
function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
  document.getElementById(id).classList.remove('hidden');
}

// LOGIN
async function login() {
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value.trim();

  if (!email || !password) {
    alert('Email and password are required');
    return;
  }

  try {
    const res = await fetch('/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();

    if (data.success) {
      token = data.token;
      localStorage.setItem('token', token);
      await loadInwards();
      showPage('dashboardPage');
    } else {
      alert(data.message || 'Login failed');
    }
  } catch (err) {
    alert('Error during login');
    console.error(err);
  }
}

// REGISTER
async function register() {
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const mobile = document.getElementById('regMobile').value.trim();
  const password = document.getElementById('regPassword').value.trim();

  if (!name || !email || !mobile || !password) {
    alert('All fields are required');
    return;}

  try {
    const res = await fetch('/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, mobile, password })
    });
    const data = await res.json();

    if (data.success) {
      alert('Registered successfully. Please login.');
      showPage('loginPage');
    } else {
      alert(data.message || 'Registration failed');
    }
  } catch (err) {
    alert('Error during registration');
    console.error(err);}}

// LOAD INWARD LIST
async function loadInwards() {
  if (!token) {
    showPage('loginPage');
    return;}

  try {
    const res = await fetch('/inward/list', {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.status === 401 || res.status === 403) {
      alert('Session expired. Please login again.');
      logout();
      return;}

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
          <a href="/inward/pdf/${row.id}?token=${token}" target="_blank" rel="noopener noreferrer">PDF</a>
          <button onclick="editInward(${row.id})">Edit</button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  } catch (err) {
    alert('Error loading inward list');
    console.error(err);}}

// SHOW FORM TO ADD NEW INWARD
async function showNewInwardForm() {
  if (!token) {
    alert('Please login');
    showPage('loginPage');
    return;
  }
  try {
    const res = await fetch('/inward/next', {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json();

    document.getElementById('gateinNumber').value = data.gatein_number;
    document.getElementById('entryDate').value = data.entry_date;

    /*document.getElementById('entryDate').value = toInputDateFormat(data.entry_date);*/

    document.getElementById('vehicleNumber').value = '';
    document.getElementById('vehicleTime').value = '';
    document.getElementById('supplierName').value = '';
    document.getElementById('editId').value = ''; // Clear editId

    showPage('newInwardPage');
  } catch (err) {
    alert('Error loading new inward form');
    console.error(err);
  }
}

// EDIT EXISTING INWARD
async function editInward(id) {
  if (!token) {
    alert('Please login');
    showPage('loginPage');
    return;
  }
  try {
    const res = await fetch(`/inward/view/${id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!res.ok) {
      alert('Inward record not found');
      return;
    }

    const inward = await res.json();

    document.getElementById('gateinNumber').value = inward.gatein_number;
    document.getElementById('entryDate').value = inward.entry_date;
   /* document.getElementById('entryDate').value = toInputDateFormat(inward.entry_date);*/
    document.getElementById('vehicleNumber').value = inward.vehicle_number;
    document.getElementById('vehicleTime').value = inward.vehicle_in_time;
    document.getElementById('supplierName').value = inward.supplier_name;
    document.getElementById('editId').value = inward.id;

    showPage('newInwardPage');
  } catch (err) {
    alert('Error loading inward details');
    console.error(err);
  }
}

// SAVE NEW OR UPDATE EXISTING INWARD
async function saveInwardOrUpdateInwards() {
  if (!token) {
    alert('Please login');
    showPage('loginPage');
    return;
  }

  const id = document.getElementById('editId').value; // empty if new, else id
  const payload = {
    gatein_number: document.getElementById('gateinNumber').value,
    entry_date: document.getElementById('entryDate').value,
    vehicle_number: document.getElementById('vehicleNumber').value.trim(),
    vehicle_in_time: document.getElementById('vehicleTime').value.trim(),
    supplier_name: document.getElementById('supplierName').value.trim()
  };
  if (
    !payload.gatein_number ||
    !payload.entry_date ||
    !payload.vehicle_number ||
    !payload.vehicle_in_time ||
    !payload.supplier_name
  ) {
    alert('All fields are required');
    return;
  }
  let url, method;
  if (id) {
    url = `/inward/update/${id}`; // Note backend expects /update/:id
    method = 'PUT';
  } else {
    url = '/inward/save';
    method = 'POST';
  }

  try {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (data.success) {
      alert(id ? 'Inward updated successfully' : 'Inward saved successfully');
      document.getElementById('editId').value = '';
      await loadInwards();
      showPage('inwardListPage');
    } else {
      alert(data.message || 'Operation failed');
    }
  } catch (err) {
    alert('Error saving inward');
    console.error(err);
  }
}

// VIEW INWARD DETAILS
async function viewInward(id) {
  if (!token) {
    alert('Please login');
    showPage('loginPage');
    return;
  }

  try {
    const res = await fetch(`/inward/view/${id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!res.ok) {
      alert('Inward record not found');
      return;
    }

    const inward = await res.json();

    document.getElementById('inwardDetails').innerHTML = `
      <li>GateIn #: ${inward.gatein_number}</li>
      <li>Supplier: ${inward.supplier_name}</li>
      <li>Date: ${inward.entry_date}</li>
      <li>Vehicle #: ${inward.vehicle_number}</li>
      <li>Vehicle In Time: ${inward.vehicle_in_time}</li>
    `;

    document.getElementById('pdfDownload').href = `/inward/pdf/${id}?token=${token}`;

    showPage('viewInwardPage');
  } catch (err) {
    alert('Error loading inward details');
    console.error(err);
  }
}

// LOGOUT
function logout() {
  localStorage.removeItem('token');
  token = null;
  showPage('loginPage');
}

// AUTO CHECK TOKEN ON PAGE LOAD
window.addEventListener('DOMContentLoaded', () => {
  if (token) {
    loadInwards();
    showPage('dashboardPage');
  } else {
    showPage('loginPage');
  }
});
