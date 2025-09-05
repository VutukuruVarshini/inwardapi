let token = localStorage.getItem('token') || null;

// =======================
// PAGE NAVIGATION
// =======================
function showPage(id) {
  document.querySelectorAll(".page").forEach(p => p.classList.add("hidden"));
  document.getElementById(id).classList.remove("hidden");
}

// =======================
// AUTH
// =======================
function saveToken(t) {
  token = t;
  localStorage.setItem("token", t);
}
function logout() {
  token = null;
  localStorage.removeItem("token");
  showPage("loginPage");
}

// =======================
// LOGIN
// =======================
async function login() {
  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value.trim();
  if (!email || !password) return alert("Email and password required");

  try {
    const res = await fetch("/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (data.success) {
      saveToken(data.token);
      await loadInwards();
      showPage("dashboardPage");
    } else {
      alert(data.message || "Login failed");
    }
  } catch (err) {
    alert("Error during login");
    console.error(err);
  }
}

// =======================
// REGISTER
// =======================
async function register() {
  const name = document.getElementById("regName").value.trim();
  const email = document.getElementById("regEmail").value.trim();
  const mobile = document.getElementById("regMobile").value.trim();
  const password = document.getElementById("regPassword").value.trim();
  if (!name || !email || !mobile || !password) return alert("All fields required");

  try {
    const res = await fetch("/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, mobile, password })
    });
    const data = await res.json();
    if (data.success) {
      alert("Registered successfully. Login now.");
      showPage("loginPage");
    } else {
      alert(data.message || "Registration failed");
    }
  } catch (err) {
    alert("Error during registration");
    console.error(err);
  }
}

// =======================
// INWARDS
// =======================
let inwardData = [];

async function loadInwards() {
  if (!token) return showPage("loginPage");
  try {
    const res = await fetch("/inward/list", { headers: { Authorization: `Bearer ${token}` } });
    if (res.status === 401 || res.status === 403) { alert("Session expired"); logout(); return; }
    inwardData = await res.json();
    displayInwards(inwardData);
  } catch (err) {
    alert("Error loading inwards");
    console.error(err);
  }
}

function displayInwards(data) {
  const tbody = document.querySelector("#inwardTable tbody");
  const noDataMessage = document.getElementById("noDataMessage");
  tbody.innerHTML = "";

  if (!data.length) {
    noDataMessage.style.display = "block";
    noDataMessage.textContent = "No data found with given filters.";
    return;
  }
  noDataMessage.style.display = "none";

  data.forEach(row => {
    const tr = document.createElement("tr");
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

async function showNewInwardForm() {
  if (!token) return showPage("loginPage");
  try {
    const res = await fetch("/inward/next", { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    document.getElementById("inwardForm").reset();
    document.getElementById("editId").value = "";
    document.getElementById("gateinNumber").value = data.gatein_number;
    document.getElementById("entryDate").value = data.entry_date;
    showPage("newInwardPage");
  } catch (err) {
    alert("Error preparing new inward form");
    console.error(err);
  }
}

// EDIT EXISTING INWARD
async function editInward(id) {
  if (!token) { 
    alert("Login required"); 
    showPage("loginPage"); 
    return; 
  }
  try {
    const res = await fetch(`/inward/view/${id}`, { 
      headers: { Authorization: `Bearer ${token}` } 
    });
    if (!res.ok) { 
      alert("Inward not found"); 
      return; 
    }

    const inward = await res.json();

    // ✅ Explicit mapping of fields
    document.getElementById("gateinNumber").value   = inward.gatein_number || "";
    document.getElementById("entryDate").value      = inward.entry_date || "";
    document.getElementById("vehicleNumber").value  = inward.vehicle_number || "";
    document.getElementById("vehicleTime").value    = inward.vehicle_in_time || "";
    document.getElementById("supplierName").value   = inward.supplier_name || "";
    document.getElementById("supplierCode").value   = inward.supplier_code || "";
    document.getElementById("purchaseOrder").value  = inward.purchase_order || "";
    document.getElementById("poType").value         = inward.po_type || "";
    document.getElementById("invoiceNumber").value  = inward.invoice_number || "";
    document.getElementById("invoiceDate").value    = inward.invoice_date || "";
    document.getElementById("enteredBy").value      = inward.entered_by || "";
    document.getElementById("remarks").value        = inward.remarks || "";
    document.getElementById("editId").value         = inward.id;

    showPage("newInwardPage");
  } catch (err) {
    alert("Error loading inward");
    console.error(err);
  }
}


async function saveInwardOrUpdateInwards() {
  if (!token) return showPage("loginPage");

  const id = document.getElementById("editId").value;
  const payload = {
    gatein_number: document.getElementById("gateinNumber").value,
    entry_date: document.getElementById("entryDate").value,
    vehicle_number: document.getElementById("vehicleNumber").value,
    vehicle_in_time: document.getElementById("vehicleTime").value,
    supplier_name: document.getElementById("supplierName").value,
    supplier_code: document.getElementById("supplierCode").value,
    purchase_order: document.getElementById("purchaseOrder").value,
    po_type: document.getElementById("poType").value,
    invoice_number: document.getElementById("invoiceNumber").value,
    invoice_date: document.getElementById("invoiceDate").value,
    entered_by: document.getElementById("enteredBy").value,
    remarks: document.getElementById("remarks").value
  };

  const url = id ? `/inward/update/${id}` : "/inward/save";
  const method = id ? "PUT" : "POST";

  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data.success) {
      alert(id ? "Updated" : "Saved");
      await loadInwards();
      showPage("inwardListPage");
    } else alert(data.message || "Failed");
  } catch (err) {
    alert("Error saving inward");
    console.error(err);
  }
}

async function viewInward(id) {
  if (!token) return showPage("loginPage");
  try {
    const res = await fetch(`/inward/view/${id}`, { headers: { Authorization: `Bearer ${token}` } });
    const inward = await res.json();
    if (!inward) return alert("Not found");

    let html = "";
    for (const [key, value] of Object.entries(inward)) {
      if (key === "id") continue;
      const label = key.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase());
      html += `<li>${label}: ${value || "-"}</li>`;
    }
    document.getElementById("inwardDetails").innerHTML = html;
    document.getElementById("pdfDownload").href = `/inward/pdf/${id}?token=${token}`;
    showPage("viewInwardPage");
  } catch (err) {
    alert("Error loading inward");
    console.error(err);
  }
}

// Filters
function applyFilters() {
  const gateIn = document.getElementById("filterGateIn").value.trim();
  const supplier = document.getElementById("filterSupplier").value.trim().toLowerCase();
  const date = document.getElementById("filterDate").value;

  const filtered = inwardData.filter(r =>
    (!gateIn || r.gatein_number.toString() === gateIn) &&
    (!supplier || r.supplier_name.toLowerCase().includes(supplier)) &&
    (!date || r.entry_date === date)
  );
  displayInwards(filtered);
}
function resetFilters() {
  ["filterGateIn", "filterSupplier", "filterDate"].forEach(id => document.getElementById(id).value = "");
  displayInwards(inwardData);
}




// =======================
// OUTWARDS
// =======================
// =======================
// OUTWARDS
// =======================
let outwardData = [];

async function loadOutwards() {
  if (!token) return showPage("loginPage");
  try {
    const res = await fetch("/outward/list", { headers: { Authorization: `Bearer ${token}` } });
    outwardData = await res.json();
    displayOutwards(outwardData);
  } catch (err) {
    alert("Error loading outwards");
    console.error(err);
  }
}

function displayOutwards(data) {
  const tbody = document.querySelector("#outwardTable tbody");
  tbody.innerHTML = "";
  if (!data.length) {
    tbody.innerHTML = `<tr><td colspan="4">No outward records found</td></tr>`;
    return;
  }
  data.forEach(row => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${row.outward_number}</td>
      <td>${row.supplier_name || "-"}</td>
      <td>${row.outward_date}</td>
      <td class="actions">
        <button onclick="viewOutward(${row.id})">View</button>
        <a href="/outward/pdf/${row.id}?token=${token}" target="_blank">PDF</a>
        <button onclick="editOutward(${row.id})">Edit</button>
      </td>`;
    tbody.appendChild(tr);
  });
}

async function showNewOutwardForm() {
  try {
    const res = await fetch("/outward/next", { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    document.getElementById("outwardForm").reset();
    document.getElementById("outwardEditId").value = "";
    document.getElementById("outward_number").value = data.outward_number;
    document.getElementById("outward_date").value = data.outward_date;
    document.getElementById("outward_time").value = data.outward_time || new Date().toLocaleTimeString("en-GB").slice(0,5);
    document.getElementById("inward_id").value = ""; // reset hidden inward_id
    showPage("newOutwardPage");
  } catch (err) {
    alert("Error preparing outward form");
    console.error(err);
  }
}

async function fetchInwardDetailsByGateIn() {
  const gate = document.getElementById("gatein_number").value.trim();
  if (!gate) return;
  try {
    const res = await fetch(`/inward/byGateIn/${gate}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) return;
    const inward = await res.json();

    // store inward PK id in hidden field
    document.getElementById("inward_id").value = inward.id;

    // auto-fill details
    ["supplier_name","supplier_code","invoice_number","vehicle_number"].forEach(f => {
      if (document.getElementById(f)) document.getElementById(f).value = inward[f] || "";
    });
  } catch (err) {
    console.error("Error fetching inward details", err);
  }
}



async function editOutward(id) {
  try {
    const res = await fetch(`/outward/view/${id}`, { headers: { Authorization: `Bearer ${token}` } });
    const outward = await res.json();

    console.log("Fetched outward:", outward);

    if (!outward) return alert("Not found");

    Object.entries(outward).forEach(([k, v]) => {
      const el = document.getElementById(k);
      if (el) el.value = v || "";
    });

    // set hidden inward_id
    document.getElementById("inward_id").value = outward.inward_id;

    document.getElementById("outwardEditId").value = outward.id;
    showPage("newOutwardPage");
  } catch (err) {
    alert("Error loading outward");
    console.error(err);
  }
}

async function saveOutwardOrUpdate() {
  const id = document.getElementById("outwardEditId").value;

  // Prepare payload with GateIn number
  const payload = {
    outward_number: document.getElementById("outward_number").value.trim(),
    outward_date: document.getElementById("outward_date").value.trim(),
    outward_time: document.getElementById("outward_time").value.trim(),
    gatein_number: document.getElementById("gatein_number").value.trim(), // use GateIn
    remarks: document.getElementById("remarks_outward").value.trim(),
   entered_by: document.getElementById("entered_by").value.trim() || " "
   
  };

  // Validation: ensure required fields are present
  if (!payload.outward_number || !payload.outward_date || !payload.outward_time || !payload.gatein_number || !payload.entered_by) {
    alert("Please fill all required fields (Outward Number, Date, Time, GateIn Number, Entered By)");
    return;
  }

  const url = id ? `/outward/update/${id}` : "/outward/save";
  const method = id ? "PUT" : "POST";

  try {
    const res = await fetch(url, {
      method,
      headers: { 
        "Content-Type": "application/json", 
        Authorization: `Bearer ${token}` 
      },
      body: JSON.stringify(payload)
    });

    const data = await res.json();

    if (data.success) {
      alert(id ? "Outward updated successfully" : "Outward saved successfully");
      await loadOutwards();
      showPage("outwardListPage");
    } else {
      alert(data.message || "Failed to save outward");
    }
  } catch (err) {
    console.error("Error saving outward:", err);
    alert("Error saving outward. Check console for details.");
  }}



async function viewOutward(id) {
  try {
    const res = await fetch(`/outward/view/${id}`, { headers: { Authorization: `Bearer ${token}` } });
    const outward = await res.json();
    if (!outward) return alert("Not found");
    let html = "";
    for (const [key, value] of Object.entries(outward)) {
      if (["id","inward_id"].includes(key)) continue;
      const label = key.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase());
      html += `<li>${label}: ${value || "-"}</li>`;
    }
    document.getElementById("outwardDetails").innerHTML = html;
    document.getElementById("pdfOutwardDownload").href = `/outward/pdf/${id}?token=${token}`;
    showPage("viewOutwardPage");
  } catch (err) {
    alert("Error loading outward");
    console.error(err);
  }
}

// =======================
// INIT
// =======================
document.addEventListener("DOMContentLoaded", () => {
  if (token) { loadInwards(); showPage("dashboardPage"); }
  else showPage("loginPage");

  const gateinInput = document.getElementById("gatein_number");
  if (gateinInput) {
    gateinInput.addEventListener("blur", fetchInwardDetailsByGateIn);
    gateinInput.addEventListener("change", fetchInwardDetailsByGateIn);
  }
});
