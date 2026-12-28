const express = require('express');
const path = require('path');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('./db');
require('dotenv').config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'sen_project_secret_key_2026';

app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

// ==========================================
// AUTH MIDDLEWARE (Protects private routes)
// ==========================================
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Expects: "Bearer <token>"

  if (!token) {
    return res.status(401).json({ error: 'Access denied. Please log in.' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired session. Please log in again.' });
    }
    req.user = user; // { id, role, email }
    next();
  });
}
function optionalAuth(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return next();

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (!err) req.user = user;
    next();
  });
}


// ==========================================
// 1. HEALTH & PUBLIC DATA ROUTES
// ==========================================
app.get('/api/health', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW() AS server_time');
    res.json({ ok: true, serverTime: result.rows[0].server_time });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/hostels', optionalAuth, async (req, res) => {
  try {
    if (req.user && req.user.role === 'student' && req.user.gender) {
      const { rows } = await pool.query(
        'SELECT * FROM hostel WHERE LOWER(gender_type) = LOWER($1) ORDER BY hostel_name',
        [req.user.gender]
      );
      return res.json(rows);
    }

    const { rows } = await pool.query('SELECT * FROM hostel ORDER BY hostel_name');
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load hostels' });
  }
});

app.get('/api/rooms', optionalAuth, async (req, res) => {
  try {
    const isStudent = req.user && req.user.role === 'student' && req.user.gender;
    const params = isStudent ? [req.user.gender] : [];
    const whereClause = isStudent ? 'WHERE LOWER(h.gender_type) = LOWER($1)' : '';

    const { rows } = await pool.query(
      `SELECT
        r.room_id,
        r.room_number,
        r.capacity,
        r.room_type,
        h.hostel_id,
        h.hostel_name,
        h.gender_type,
        COUNT(a.allocation_id) FILTER (WHERE a.status = 'active')::int AS active_occupants
      FROM room r
      JOIN hostel h ON h.hostel_id = r.hostel_id
      LEFT JOIN allocation a ON a.room_id = r.room_id
      ${whereClause}
      GROUP BY r.room_id, h.hostel_id
      ORDER BY h.hostel_name, r.room_number`,
      params
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});


app.get('/api/periods/active', async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT * FROM application_period WHERE status = 'open' ORDER BY opening_date DESC LIMIT 1"
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'No active application period at the moment' });
    }
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load active application period' });
  }
});

// ==========================================
// 2. AUTHENTICATION ROUTES (Register & Login)
// ==========================================

// Student Registration
app.post('/api/auth/register', async (req, res) => {
  const { full_name, email, phone, gender, year_of_study, password } = req.body;

  if (!full_name || !email || !gender || !year_of_study || !password) {
    return res.status(400).json({ error: 'Please fill in all required fields.' });
  }

  try {
    // Check if email already exists
    const existing = await pool.query('SELECT student_id FROM student WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const password_hash = await bcrypt.hash(password, 10);

    const { rows } = await pool.query(
      `INSERT INTO student (full_name, email, phone, gender, year_of_study, password_hash)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING student_id, full_name, email, phone, gender, year_of_study`,
      [full_name, email, phone || null, gender, Number(year_of_study), password_hash]
    );

    const student = rows[0];
    const token = jwt.sign(
        { id: student.student_id, role: 'student', email: student.email, gender: student.gender },
        JWT_SECRET,
        { expiresIn: '24h' }
    );


    res.status(201).json({
      message: 'Registration successful',
      token,
      role: 'student',
      user: student,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Unified Login (Checks Student first, then Admin)
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  try {
    // 1. Check student table
    const studentRes = await pool.query('SELECT * FROM student WHERE email = $1', [email]);
    if (studentRes.rows.length > 0) {
      const student = studentRes.rows[0];
      const validPassword = await bcrypt.compare(password, student.password_hash);
      if (!validPassword) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const token = jwt.sign(
            { id: student.student_id, role: 'student', email: student.email, gender: student.gender },
            JWT_SECRET,
            { expiresIn: '24h' }
      );


      delete student.password_hash;
      return res.json({ message: 'Login successful', token, role: 'student', user: student });
    }

    // 2. Check admin table
    const adminRes = await pool.query('SELECT * FROM admin WHERE email = $1', [email]);
    if (adminRes.rows.length > 0) {
      const admin = adminRes.rows[0];
      if (!admin.password_hash) {
        return res.status(401).json({ error: 'Admin password not configured yet.' });
      }

      const validPassword = await bcrypt.compare(password, admin.password_hash);
      if (!validPassword) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const token = jwt.sign(
        { id: admin.admin_id, role: 'admin', email: admin.email },
        JWT_SECRET,
        { expiresIn: '24h' }
      );

      delete admin.password_hash;
      return res.json({ message: 'Admin login successful', token, role: 'admin', user: admin });
    }

    return res.status(401).json({ error: 'Invalid email or password.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Login failed' });
  }
});

// ==========================================
// 3. STUDENT APPLICATION & NOTIFICATION ROUTES
// ==========================================

// Submit a hostel accommodation application
app.post('/api/applications', authenticateToken, async (req, res) => {
  if (req.user.role !== 'student') {
    return res.status(403).json({ error: 'Only students can submit applications.' });
  }

  const { period_id, preferred_hostel_id } = req.body;
  if (!period_id || !preferred_hostel_id) {
    return res.status(400).json({ error: 'Application period and preferred hostel are required.' });
  }

  try {
    // Prevent duplicate applications in the same period
    const duplicate = await pool.query(
      'SELECT application_id FROM application WHERE student_id = $1 AND period_id = $2',
      [req.user.id, period_id]
    );
    if (duplicate.rows.length > 0) {
      return res.status(409).json({ error: 'You have already submitted an application for this period.' });
    }
    const hostelCheck = await pool.query(
  'SELECT gender_type FROM hostel WHERE hostel_id = $1',
  [preferred_hostel_id]
);
if (hostelCheck.rows.length === 0) {
  return res.status(404).json({ error: 'Selected hostel does not exist.' });
}
const policy = (hostelCheck.rows[0].gender_type || '').toLowerCase();
const studentGender = (req.user.gender || '').toLowerCase();
if (studentGender && policy !== studentGender) {
  return res.status(403).json({
    error: `Applications to this hostel are restricted to ${policy} students only.`
  });
}

    const { rows } = await pool.query(
      `INSERT INTO application (student_id, period_id, preferred_hostel_id)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [req.user.id, period_id, preferred_hostel_id]
    );

    res.status(201).json({
      message: 'Application submitted successfully!',
      application: rows[0],
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to submit application' });
  }
});

// View logged-in student's applications and room allocation
app.get('/api/applications/my', authenticateToken, async (req, res) => {
  if (req.user.role !== 'student') {
    return res.status(403).json({ error: 'Student access only.' });
  }

  try {
    const { rows } = await pool.query(
      `SELECT
        app.application_id,
        app.submitted_at,
        app.status,
        app.decision_note,
        app.waitlist_position,
        p.period_name,
        h.hostel_name AS preferred_hostel,
        al.allocation_id,
        al.allocated_at,
        al.status AS allocation_status,
        r.room_number,
        r.room_type,
        ah.hostel_name AS allocated_hostel
      FROM application app
      JOIN application_period p ON p.period_id = app.period_id
      JOIN hostel h ON h.hostel_id = app.preferred_hostel_id
      LEFT JOIN allocation al ON al.application_id = app.application_id
      LEFT JOIN room r ON r.room_id = al.room_id
      LEFT JOIN hostel ah ON ah.hostel_id = r.hostel_id
      WHERE app.student_id = $1
      ORDER BY app.submitted_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load your applications' });
  }
});

// Get logged-in student's notifications
app.get('/api/notifications', authenticateToken, async (req, res) => {
  if (req.user.role !== 'student') {
    return res.status(403).json({ error: 'Student access only.' });
  }

  try {
    const { rows } = await pool.query(
      'SELECT * FROM notification WHERE student_id = $1 ORDER BY sent_at DESC',
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load notifications' });
  }
});

// Mark a notification as read
app.patch('/api/notifications/:id/read', authenticateToken, async (req, res) => {
  try {
    const { rows } = await pool.query(
      'UPDATE notification SET is_read = TRUE WHERE notification_id = $1 AND student_id = $2 RETURNING *',
      [req.params.id, req.user.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Notification not found' });
    }
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update notification' });
  }
});
// ==========================================
// 4. ADMIN MANAGEMENT & ALLOCATION ROUTES
// ==========================================
function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  next();
}

// Get all student applications (with student, hostel, period, and room details)
app.get('/api/admin/applications', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT
        app.application_id,
        app.submitted_at,
        app.status,
        app.decision_note,
        s.student_id,
        s.full_name,
        s.email,
        s.gender,
        s.year_of_study,
        p.period_name,
        h.hostel_id AS preferred_hostel_id,
        h.hostel_name AS preferred_hostel,
        al.allocation_id,
        r.room_number,
        ah.hostel_name AS allocated_hostel
      FROM application app
      JOIN student s ON s.student_id = app.student_id
      JOIN application_period p ON p.period_id = app.period_id
      JOIN hostel h ON h.hostel_id = app.preferred_hostel_id
      LEFT JOIN allocation al ON al.application_id = app.application_id
      LEFT JOIN room r ON r.room_id = al.room_id
      LEFT JOIN hostel ah ON ah.hostel_id = r.hostel_id
      ORDER BY
        CASE WHEN app.status = 'pending' THEN 0 ELSE 1 END,
        app.submitted_at DESC
    `);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load applications' });
  }
});

// Approve an application, assign a room, and notify the student
app.post('/api/admin/allocations', authenticateToken, requireAdmin, async (req, res) => {
  const { application_id, room_id, decision_note } = req.body;
  if (!application_id || !room_id) {
    return res.status(400).json({ error: 'Application ID and Room ID are required.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Verify application exists and isn't already allocated
    const appRes = await client.query('SELECT * FROM application WHERE application_id = $1', [application_id]);
    if (appRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Application not found.' });
    }
    const application = appRes.rows[0];

    // 2. Check room capacity
    const roomRes = await client.query(`
      SELECT r.room_id, r.room_number, r.capacity, h.hostel_name,
        COUNT(a.allocation_id) FILTER (WHERE a.status = 'active')::int AS active_occupants
      FROM room r
      JOIN hostel h ON h.hostel_id = r.hostel_id
      LEFT JOIN allocation a ON a.room_id = r.room_id
      WHERE r.room_id = $1
      GROUP BY r.room_id, h.hostel_name
    `, [room_id]);

    if (roomRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Selected room not found.' });
    }
    const room = roomRes.rows[0];
    if (room.active_occupants >= room.capacity) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: `Room ${room.room_number} is already full.` });
    }

    // 3. Update application status to approved
    await client.query(
      `UPDATE application
       SET status = 'approved', reviewed_by = $1, reviewed_at = NOW(), decision_note = $2
       WHERE application_id = $3`,
      [req.user.id, decision_note || 'Approved and room assigned', application_id]
    );

    // 4. Create allocation record
    await client.query(
      `INSERT INTO allocation (application_id, room_id, allocated_by, status)
       VALUES ($1, $2, $3, 'active')`,
      [application_id, room_id, req.user.id]
    );

    // 5. Send notification to student
    await client.query(
      `INSERT INTO notification (student_id, application_id, title, message, notification_type)
       VALUES ($1, $2, $3, $4, 'allocation')`,
      [
        application.student_id,
        application_id,
        'Hostel Room Allocated!',
        `Your application was approved. You have been assigned ${room.hostel_name}, Room ${room.room_number}.`
      ]
    );

    await client.query('COMMIT');
    res.status(201).json({ message: `Approved and allocated ${room.hostel_name} - Room ${room.room_number}` });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: err.message || 'Allocation failed' });
  } finally {
    client.release();
  }
});

// Reject or waitlist an application and notify the student
app.patch('/api/admin/applications/:id/decision', authenticateToken, requireAdmin, async (req, res) => {
  const { status, decision_note } = req.body;
  if (!['rejected', 'waitlisted'].includes(status)) {
    return res.status(400).json({ error: 'Status must be rejected or waitlisted.' });
  }

  try {
    const { rows } = await pool.query(
      `UPDATE application
       SET status = $1, reviewed_by = $2, reviewed_at = NOW(), decision_note = $3
       WHERE application_id = $4
       RETURNING *`,
      [status, req.user.id, decision_note || `Application marked as ${status}`, req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Application not found.' });
    }

    const updated = rows[0];
    await pool.query(
      `INSERT INTO notification (student_id, application_id, title, message, notification_type)
       VALUES ($1, $2, $3, $4, 'application_update')`,
      [
        updated.student_id,
        updated.application_id,
        `Application ${status === 'rejected' ? 'Declined' : 'Waitlisted'}`,
        decision_note || `Your accommodation application status is now: ${status}.`
      ]
    );

    res.json({ message: `Application marked as ${status}`, application: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update application decision' });
  }
});

// Manage application periods (list, create, toggle status)
app.get('/api/admin/periods', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM application_period ORDER BY period_id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load periods' });
  }
});

app.post('/api/admin/periods', authenticateToken, requireAdmin, async (req, res) => {
  const { period_name, opening_date, closing_date, status } = req.body;
  if (!period_name || !opening_date || !closing_date) {
    return res.status(400).json({ error: 'All period fields are required.' });
  }
  try {
    const { rows } = await pool.query(
      `INSERT INTO application_period (period_name, opening_date, closing_date, status, created_by)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [period_name, opening_date, closing_date, status || 'open', req.user.id]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create application period' });
  }
});

app.patch('/api/admin/periods/:id', authenticateToken, requireAdmin, async (req, res) => {
  const { status } = req.body;
  try {
    const { rows } = await pool.query(
      'UPDATE application_period SET status = $1 WHERE period_id = $2 RETURNING *',
      [status, req.params.id]
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update period status' });
  }
});

// Add new hostel or room
app.post('/api/admin/hostels', authenticateToken, requireAdmin, async (req, res) => {
  const { hostel_name, gender_type } = req.body;
  if (!hostel_name || !gender_type) {
    return res.status(400).json({ error: 'Hostel name and gender policy are required.' });
  }
  if (!['male', 'female'].includes((gender_type || '').toLowerCase())) {
    return res.status(400).json({ error: 'Gender policy must be either male or female.' });
  }

  try {
    const { rows } = await pool.query(
      'INSERT INTO hostel (hostel_name, gender_type) VALUES ($1, $2) RETURNING *',
      [hostel_name, gender_type]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/rooms', authenticateToken, requireAdmin, async (req, res) => {
  const { hostel_id, room_number, capacity, room_type } = req.body;
  if (!hostel_id || !room_number || !capacity || !room_type) {
    return res.status(400).json({ error: 'All room fields are required.' });
  }
  try {
    const { rows } = await pool.query(
      'INSERT INTO room (hostel_id, room_number, capacity, room_type) VALUES ($1, $2, $3, $4) RETURNING *',
      [Number(hostel_id), room_number, Number(capacity), room_type]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
// ==========================================
// 5. STUDENT SETTINGS & ADMIN EXTRAS
// ==========================================

// Update student profile details
app.patch('/api/student/profile', authenticateToken, async (req, res) => {
  if (req.user.role !== 'student') {
    return res.status(403).json({ error: 'Student access only.' });
  }
  const { full_name, phone } = req.body;
  if (!full_name || !full_name.trim()) {
    return res.status(400).json({ error: 'Full name is required.' });
  }

  try {
    const { rows } = await pool.query(
      `UPDATE student
       SET full_name = $1, phone = $2
       WHERE student_id = $3
       RETURNING student_id, full_name, email, phone, gender, year_of_study`,
      [full_name.trim(), phone ? phone.trim() : null, req.user.id]
    );
    res.json({ message: 'Profile updated successfully.', user: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// Change student password
app.patch('/api/student/password', authenticateToken, async (req, res) => {
  if (req.user.role !== 'student') {
    return res.status(403).json({ error: 'Student access only.' });
  }
  const { current_password, new_password } = req.body;
  if (!current_password || !new_password || new_password.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }

  try {
    const { rows } = await pool.query('SELECT password_hash FROM student WHERE student_id = $1', [req.user.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Student not found.' });

    const valid = await bcrypt.compare(current_password, rows[0].password_hash);
    if (!valid) return res.status(401).json({ error: 'Current password is incorrect.' });

    const newHash = await bcrypt.hash(new_password, 10);
    await pool.query('UPDATE student SET password_hash = $1 WHERE student_id = $2', [newHash, req.user.id]);
    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to change password.' });
  }
});

// Delete student account
app.delete('/api/student/account', authenticateToken, async (req, res) => {
  if (req.user.role !== 'student') {
    return res.status(403).json({ error: 'Student access only.' });
  }
  try {
    await pool.query('DELETE FROM student WHERE student_id = $1', [req.user.id]);
    res.json({ message: 'Account deleted.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Cannot delete account with active application records.' });
  }
});

// Admin: Get active allocations list
app.get('/api/admin/allocations', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT
        al.allocation_id,
        al.allocated_at,
        al.status,
        s.student_id,
        s.full_name,
        s.email,
        h.hostel_name,
        r.room_number,
        r.room_type
      FROM allocation al
      JOIN application app ON app.application_id = al.application_id
      JOIN student s ON s.student_id = app.student_id
      JOIN room r ON r.room_id = al.room_id
      JOIN hostel h ON h.hostel_id = r.hostel_id
      ORDER BY al.allocated_at DESC
    `);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load allocations.' });
  }
});

// Admin: Broadcast announcement to all students
app.post('/api/admin/notifications/broadcast', authenticateToken, requireAdmin, async (req, res) => {
  const { title, message, notification_type } = req.body;
  if (!title || !message) {
    return res.status(400).json({ error: 'Title and message are required.' });
  }
  try {
    const students = await pool.query('SELECT student_id FROM student');
    for (const s of students.rows) {
      await pool.query(
        `INSERT INTO notification (student_id, title, message, notification_type)
         VALUES ($1, $2, $3, $4)`,
        [s.student_id, title.trim(), message.trim(), notification_type || 'announcement']
      );
    }
    res.status(201).json({ message: `Announcement sent to ${students.rows.length} student(s).` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to send announcement.' });
  }
});
