/*
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('./db'); // Make sure db.js is in Project folder
const pdf = require('pdfkit');
require('dotenv').config();

const app = express();

// Middleware
app.use(cors());
app.use(bodyParser.json());

// Serve frontend files from public folder
app.use(express.static('public'));


// JWT authentication middleware
function authenticate(req, res, next) {
  const authHeader = req.headers['authorization'] || (req.query.token && `Bearer ${req.query.token}`);
  if (!authHeader) return res.status(401).json({ message: 'No token' });
  const token = authHeader.split(' ')[1];
  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ message: 'Invalid token' });
    req.user = user;
    next();
  });
}

// Routes
app.post('/register', async (req, res) => {
  const { name, email, mobile, password } = req.body;
  const [check] = await pool.query('SELECT * FROM users WHERE email=?', [email]);
  if (check.length) return res.json({ success: false, message: 'User exists' });
  const hashed = await bcrypt.hash(password, 10);
  await pool.query('INSERT INTO users (name,email,mobile,password) VALUES (?,?,?,?)', [name, email, mobile, hashed]);
  res.json({ success: true });
});

app.post('/register', (req, res) => {
  const { name, email, mobile, password } = req.body;

  // Validate inputs to ensure no empty or whitespace-only fields
  if (!name.trim() || !email.trim() || !mobile.trim() || !password.trim()) {
    return res.json({ success: false, message: 'All fields are required' });
  }

  // Proceed with saving to database...
  // Your existing logic here
});


app.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const [rows] = await pool.query('SELECT * FROM users WHERE email=?', [email]);
  if (!rows.length) return res.json({ success: false, message: 'Invalid credentials' });
  const match = await bcrypt.compare(password, rows[0].password);
  if (!match) return res.json({ success: false, message: 'Invalid credentials' });
  const token = jwt.sign({ id: rows[0].id, email: rows[0].email }, process.env.JWT_SECRET, { expiresIn: '1h' });
  res.json({ success: true, token });
});

app.get('/inward/list', authenticate, async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM inwards ORDER BY id DESC');
  res.json(rows);
});

app.get('/inward/next', authenticate, async (req, res) => {
  const [rows] = await pool.query('SELECT MAX(gatein_number) AS maxnum FROM inwards');
  const nextNum = (rows[0].maxnum || 0) + 1;
  const today = new Date().toISOString().split('T')[0];
  res.json({ gatein_number: nextNum, entry_date: today });
});

app.post('/inward/save', authenticate, async (req, res) => {
  const { gatein_number, entry_date, vehicle_number, vehicle_in_time, supplier_name } = req.body;
  await pool.query('INSERT INTO inwards (gatein_number, entry_date, vehicle_number, vehicle_in_time, supplier_name) VALUES (?,?,?,?,?)',
    [gatein_number, entry_date, vehicle_number, vehicle_in_time, supplier_name]);
  res.json({ success: true });
});



app.get('/inward/view/:id', authenticate, async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM inwards WHERE id=?', [req.params.id]);
  if (!rows.length) return res.status(404).json({ message: 'Not found' });
  res.json(rows[0]); // Send the first record as a single object
});



app.put('/inward/edit/:id', authenticate, async (req, res) => {
  try {
    const { gatein_number, entry_date, vehicle_number, vehicle_in_time, supplier_name } = req.body;
    const { id } = req.params;

    console.log('Edit request:', { id, gatein_number, entry_date, vehicle_number, vehicle_in_time, supplier_name });

    // Validate inputs
    if (
      !gatein_number ||
      !entry_date?.trim() ||
      !vehicle_number?.trim() ||
      !vehicle_in_time?.trim() ||
      !supplier_name?.trim()
    ) {
      return res.status(400).json({ success: false, message: 'All fields are required' });
    }

    // Update query
    const [result] = await pool.query(
      'UPDATE inwards SET gatein_number=?, entry_date=?, vehicle_number=?, vehicle_in_time=?, supplier_name=? WHERE id=?',
      [gatein_number, entry_date, vehicle_number, vehicle_in_time, supplier_name, id]
    );

    console.log('Update result:', result);

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Inward record not found' });
    }

    res.json({ success: true, message: 'Inward record updated successfully' });
  } catch (error) {
    console.error('Error updating inward:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

app.get('/inward/pdf/:id', authenticate, async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM inwards WHERE id=?', [req.params.id]);
  if (!rows.length) return res.status(404).send('Not found');
  const inward = rows[0];

  const doc = new pdf({
    size: 'A4',
    margin: 50
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=inward_${inward.gatein_number}.pdf`);
  doc.pipe(res);
  // Draw border around the whole page
  const pageWidth = doc.page.width;
  const pageHeight = doc.page.height;
  const margin = 20;
  doc.lineWidth(2);
  doc.rect(margin, margin, pageWidth - 2 * margin, pageHeight - 2 * margin).stroke();

  // Add logo image
  doc.image('./public/image.png', margin + 10, margin + 10, { width: 100 });

  // Add heading
  doc.fontSize(22).font('Helvetica-Bold')
    .text('GateIN Form', margin + 130, margin + 25, { align: 'left' });

  // Draw line **fully across the page, below image and heading**
  const lineY = margin + 10 + 100 + 10; // margin + image height + padding
  doc.moveTo(margin, lineY)
    .lineTo(pageWidth - margin, lineY)
    .strokeColor('#000000')
    .lineWidth(1)
    .stroke();

  // Add "Inward List Information" title
  doc.fontSize(16).font('Helvetica-Bold')
    .text('Inward List Information', margin + 20, lineY + 20);

  // Add inward details, aligned nicely
  const infoTop = lineY + 50;
  const labelX = margin + 20;
  const valueX = margin + 160;
  const lineGap = 25;

  doc.fontSize(12).font('Helvetica');

  doc.text('GateIn #:', labelX, infoTop);
  doc.text(inward.gatein_number.toString(), valueX, infoTop);

  doc.text('Date:', labelX, infoTop + lineGap);
  doc.text(inward.entry_date, valueX, infoTop + lineGap);

  doc.text('Vehicle #:', labelX, infoTop + lineGap * 2);
  doc.text(inward.vehicle_number, valueX, infoTop + lineGap * 2);

  doc.text('Vehicle In Time:', labelX, infoTop + lineGap * 3);
  doc.text(inward.vehicle_in_time, valueX, infoTop + lineGap * 3);

  doc.text('Supplier:', labelX, infoTop + lineGap * 4);
  doc.text(inward.supplier_name, valueX, infoTop + lineGap * 4);

  doc.end();
});
// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));

*/



































const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('./db'); // Your MySQL pool connection module
const pdf = require('pdfkit');
require('dotenv').config();

const app = express();

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

// JWT authentication
function authenticate(req, res, next) {
  const authHeader = req.headers['authorization'] || (req.query.token && `Bearer ${req.query.token}`);
  if (!authHeader) return res.status(401).json({ message: 'No token' });

  const token = authHeader.split(' ')[1];
  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ message: 'Invalid token' });
    req.user = user;
    next();
  });
}

// REGISTER
app.post('/register', async (req, res) => {
  try {
    const { name, email, mobile, password } = req.body;
    if (!name?.trim() || !email?.trim() || !mobile?.trim() || !password?.trim()) {
      return res.json({ success: false, message: 'All fields are required' });
    }

    const [check] = await pool.query('SELECT * FROM users WHERE email=?', [email]);
    if (check.length) return res.json({ success: false, message: 'User exists' });

    const hashed = await bcrypt.hash(password, 10);
    await pool.query('INSERT INTO users (name,email,mobile,password) VALUES (?,?,?,?)', [name, email, mobile, hashed]);
    res.json({ success: true });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// LOGIN
app.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const [rows] = await pool.query('SELECT * FROM users WHERE email=?', [email]);
    if (!rows.length) return res.json({ success: false, message: 'Invalid credentials' });

    const match = await bcrypt.compare(password, rows[0].password);
    if (!match) return res.json({ success: false, message: 'Invalid credentials' });

    const token = jwt.sign({ id: rows[0].id, email: rows[0].email }, process.env.JWT_SECRET, { expiresIn: '1h' });
    res.json({ success: true, token });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// GET ALL INWARDS
app.get('/inward/list', authenticate, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM inwards ORDER BY id DESC');
    res.json(rows);
  } catch (err) {
    console.error('Get inward list error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET NEXT GATEIN NUMBER
app.get('/inward/next', authenticate, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT MAX(gatein_number) AS maxnum FROM inwards');
    const nextNum = (rows[0].maxnum || 0) + 1;
    const today = new Date().toISOString().split('T')[0];
    res.json({ gatein_number: nextNum, entry_date: today });
  } catch (err) {
    console.error('Get next inward error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// SAVE NEW INWARD
app.post('/inward/save', authenticate, async (req, res) => {
  try {
    const {
      gatein_number, entry_date, vehicle_number, vehicle_in_time,
      supplier_name, supplier_code, purchase_order, po_type,
      invoice_number, invoice_date, entered_by, remarks
    } = req.body;

    if (!gatein_number || !entry_date?.trim() || !vehicle_number?.trim() || !vehicle_in_time?.trim() || !supplier_name?.trim()) {
      return res.status(400).json({ success: false, message: 'Required fields missing' });
    }

    await pool.query(`
      INSERT INTO inwards 
      (gatein_number, entry_date, vehicle_number, vehicle_in_time,
       supplier_name, supplier_code, purchase_order, po_type,
       invoice_number, invoice_date, entered_by, remarks)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
    `, [
      gatein_number, entry_date, vehicle_number, vehicle_in_time,
      supplier_name, supplier_code, purchase_order, po_type,
      invoice_number, invoice_date, entered_by, remarks
    ]);

    res.json({ success: true });
  } catch (err) {
    console.error('Save inward error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// VIEW SINGLE INWARD
app.get('/inward/view/:id', authenticate, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM inwards WHERE id=?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('View inward error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// UPDATE INWARD
app.put('/inward/update/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const {
      gatein_number, entry_date, vehicle_number, vehicle_in_time,
      supplier_name, supplier_code, purchase_order, po_type,
      invoice_number, invoice_date, entered_by, remarks
    } = req.body;

    const [result] = await pool.query(`
      UPDATE inwards SET 
      gatein_number=?, entry_date=?, vehicle_number=?, vehicle_in_time=?, 
      supplier_name=?, supplier_code=?, purchase_order=?, po_type=?,
      invoice_number=?, invoice_date=?, entered_by=?, remarks=?
      WHERE id=?
    `, [
      gatein_number, entry_date, vehicle_number, vehicle_in_time,
      supplier_name, supplier_code, purchase_order, po_type,
      invoice_number, invoice_date, entered_by, remarks, id
    ]);

    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Inward record not found' });

    res.json({ success: true, message: 'Inward updated successfully' });
  } catch (error) {
    console.error('Error updating inward:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});
// GENERATE PDF
app.get('/inward/pdf/:id', authenticate, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM inwards WHERE id=?', [req.params.id]);
    if (!rows.length) return res.status(404).send('Not found');
    const inward = rows[0];

    const doc = new pdf({ size: 'A4', margin: 50 });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=inward_${inward.gatein_number}.pdf`);
    doc.pipe(res);

    // Border
    const pageWidth = doc.page.width;
    const pageHeight = doc.page.height;
    const margin = 20;
    doc.lineWidth(2);
    doc.rect(margin, margin, pageWidth - 2 * margin, pageHeight - 2 * margin).stroke();

    // Logo
    doc.image('./public/image.png', margin + 10, margin + 10, { width: 100 });

    // Bold Headings
    doc.fontSize(22).font('Helvetica-Bold')
      .text('GateIN Form', margin + 130, margin + 25, { align: 'left' });

    const lineY = margin + 10 + 100 + 10;
    doc.moveTo(margin, lineY).lineTo(pageWidth - margin, lineY).strokeColor('#000').lineWidth(1).stroke();

    doc.fontSize(16).font('Helvetica-Bold')
      .text('Inward List Information', margin + 20, lineY + 20);

    // Info section (normal font)
    const infoTop = lineY + 50;
    const labelX = margin + 20;
    const valueX = margin + 160;
    const lineGap = 25;

    doc.fontSize(12).font('Helvetica'); // normal font for all labels and values

    const fields = [
      ['GateIn #', inward.gatein_number],
      ['Date', inward.entry_date],
      ['Vehicle #', inward.vehicle_number],
      ['Vehicle In Time', inward.vehicle_in_time],
      ['Supplier', inward.supplier_name],
      ['Supplier Code', inward.supplier_code],
      ['Purchase Order', inward.purchase_order],
      ['PO Type', inward.po_type],
      ['Invoice #', inward.invoice_number],
      ['Invoice Date', inward.invoice_date],
      ['Entered By', inward.entered_by],
      ['Remarks', inward.remarks]
    ];

    fields.forEach((f, i) => {
      doc.text(f[0] + ':', labelX, infoTop + lineGap * i);
      doc.text(f[1] || '-', valueX, infoTop + lineGap * i);
    });

    doc.end();
  } catch (err) {
    console.error('Error generating PDF:', err);
    res.status(500).send('Server error');
  }
});
// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
