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

// ==========================
// REGISTER
// ==========================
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

// ==========================
// LOGIN
// ==========================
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

// ==========================
// INWARDS
// ==========================
app.get('/inward/list', authenticate, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM inwards ORDER BY id DESC');
    res.json(rows);
  } catch (err) {
    console.error('Get inward list error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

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

// PDF for inward
app.get('/inward/pdf/:id', authenticate, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM inwards WHERE id=?', [req.params.id]);
    if (!rows.length) return res.status(404).send('Not found');
    const inward = rows[0];

    const doc = new pdf({ size: 'A4', margin: 50 });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=inward_${inward.gatein_number}.pdf`);
    doc.pipe(res);

    const pageWidth = doc.page.width;
    const pageHeight = doc.page.height;
    const margin = 20;
    doc.lineWidth(2);
    doc.rect(margin, margin, pageWidth - 2 * margin, pageHeight - 2 * margin).stroke();

    doc.image('./public/image.png', margin + 10, margin + 10, { width: 100 });
    doc.fontSize(22).font('Helvetica-Bold')
      .text('GateIN Form', margin + 130, margin + 25, { align: 'left' });

    const lineY = margin + 10 + 100 + 10;
    doc.moveTo(margin, lineY).lineTo(pageWidth - margin, lineY).stroke();

    doc.fontSize(16).font('Helvetica-Bold')
      .text('Inward List Information', margin + 20, lineY + 20);

    const infoTop = lineY + 50;
    const labelX = margin + 20;
    const valueX = margin + 160;
    const lineGap = 25;


    doc.fontSize(12).font('Helvetica');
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

// ==========================
// OUTWARDS (added new)
// ==========================

// Helper: fetch inward details by GateIn number
app.get('/inward/byGateIn/:gatein_number', authenticate, async (req, res) => {
  try {
    const { gatein_number } = req.params;
    const [rows] = await pool.query('SELECT * FROM inwards WHERE gatein_number=?', [gatein_number]);
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Invalid GateIn number' });
    }
    res.json(rows[0]);
  } catch (err) {
    console.error('Error fetching inward by GateIn:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// List outwards
app.get('/outward/list', authenticate, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM outwards ORDER BY id DESC');
    res.json(rows);
  } catch (err) {
    console.error('Get outward list error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Next outward number
app.get('/outward/next', authenticate, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT MAX(outward_number) AS maxnum FROM outwards');
    const nextNum = (rows[0].maxnum || 0) + 1;
    const today = new Date().toISOString().split('T')[0];
    res.json({ outward_number: nextNum, outward_date: today });
  } catch (err) {
    console.error('Get next outward error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});



// Save outward
app.post('/outward/save', authenticate, async (req, res) => {
  try {
    const { outward_number, outward_date, outward_time, gatein_number, remarks, entered_by } = req.body;
    if (!outward_number || !outward_date?.trim() || !outward_time?.trim() || !gatein_number) {
      return res.status(400).json({ success: false, message: 'Required fields missing' });
    }

    // fetch inward details for auto-fill
    const [inwardRows] = await pool.query('SELECT * FROM inwards WHERE gatein_number=?', [gatein_number]);
    if (!inwardRows.length) {
      return res.status(404).json({ success: false, message: 'Invalid GateIn number' });
    }
    const inward = inwardRows[0];

    await pool.query(`
      INSERT INTO outwards 
      (outward_number, outward_date, outward_time, gatein_number, supplier_name, supplier_code, invoice_number, vehicle_number, remarks, entered_by)
      VALUES (?,?,?,?,?,?,?,?,?,?)
    `, [
      outward_number, outward_date, outward_time, gatein_number,
      inward.supplier_name, inward.supplier_code, inward.invoice_number,
      inward.vehicle_number, remarks, entered_by
    ]);


    res.json({ success: true });
  } catch (err) {
    console.error('Save outward error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});



// View outward
app.get('/outward/view/:id', authenticate, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM outwards WHERE id=?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('View outward error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});


// Update outward
app.put('/outward/update/:id', authenticate, async (req, res) => {
  try {
    const { outward_number, outward_date, outward_time, remarks, entered_by } = req.body;
    const [result] = await pool.query(`
      UPDATE outwards 
      SET outward_number=?, outward_date=?, outward_time=?, remarks=?, entered_by=? 
      WHERE id=?
    `, [outward_number, outward_date, outward_time, remarks, entered_by, req.params.id]);

    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Outward record not found' });

    res.json({ success: true, message: 'Outward updated successfully' });
  } catch (err) {
    console.error('Update outward error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// PDF for outward
app.get('/outward/pdf/:id', authenticate, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM outwards WHERE id=?', [req.params.id]);
    if (!rows.length) return res.status(404).send('Not found');
    const outward = rows[0];

    const doc = new pdf({ size: 'A4', margin: 50 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=outward_${outward.outward_number}.pdf`);
    doc.pipe(res);

    const pageWidth = doc.page.width;
    const margin = 20;
    doc.lineWidth(2);
    doc.rect(margin, margin, pageWidth - 2 * margin, doc.page.height - 2 * margin).stroke();

    doc.image('./public/image.png', margin + 10, margin + 10, { width: 100 });
    doc.fontSize(22).font('Helvetica-Bold').text('GateOUT Form', margin + 130, margin + 25);

    const lineY = margin + 10 + 100 + 10;
    doc.moveTo(margin, lineY).lineTo(pageWidth - margin, lineY).stroke();

    doc.fontSize(16).font('Helvetica-Bold').text('Outward List Information', margin + 20, lineY + 20);

    const infoTop = lineY + 50;
    const labelX = margin + 20;
    const valueX = margin + 160;
    const lineGap = 25;

    doc.fontSize(12).font('Helvetica');
    const fields = [
      ['Outward #', outward.outward_number],
      ['Outward Date', outward.outward_date],
      ['Outward Time', outward.outward_time],
      ['GateIn #', outward.gatein_number],
      ['Supplier', outward.supplier_name],
      ['Supplier Code', outward.supplier_code],
      ['Invoice #', outward.invoice_number],
      ['Vehicle #', outward.vehicle_number],
      ['Entered By', outward.entered_by],
      ['Remarks', outward.remarks]
    ];
    fields.forEach((f, i) => {
      doc.text(f[0] + ':', labelX, infoTop + lineGap * i);
      doc.text(f[1] || '-', valueX, infoTop + lineGap * i);
    });

    doc.end();
  } catch (err) {
    console.error('Error generating outward PDF:', err);
    res.status(500).send('Server error');
  }
});

// ==========================
// SERVER START
// ==========================
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));




