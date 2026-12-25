-- 1. Hostels
INSERT INTO hostel (hostel_name, gender_type)
VALUES
  ('Unity Hall', 'male'),
  ('Grace Court', 'female'),
  ('Founders Annex', 'mixed')
ON CONFLICT (hostel_name) DO NOTHING;

-- 2. Rooms
INSERT INTO room (hostel_id, room_number, capacity, room_type)
SELECT h.hostel_id, v.room_number, v.capacity, v.room_type
FROM (
  VALUES
    ('Unity Hall', 'A101', 2, 'standard'),
    ('Unity Hall', 'A102', 1, 'single'),
    ('Grace Court', 'B201', 2, 'standard'),
    ('Founders Annex', 'C301', 3, 'shared')
) AS v(hostel_name, room_number, capacity, room_type)
JOIN hostel h ON h.hostel_name = v.hostel_name
ON CONFLICT (hostel_id, room_number) DO NOTHING;

-- 3. Admins
INSERT INTO admin (name, email, role)
VALUES
  ('Dr. Emeka Nwosu', 'emeka.nwosu@example.edu', 'hall_warden'),
  ('Mrs. Funke Balogun', 'funke.balogun@example.edu', 'super_admin')
ON CONFLICT (email) DO NOTHING;

-- 4. Students (password_hash holds placeholder text for testing)
INSERT INTO student (full_name, email, phone, gender, year_of_study, password_hash)
VALUES
  ('Chinedu Okafor', 'chinedu.okafor@example.edu', '08011112222', 'male', 2, 'hashed_test_password_1'),
  ('Amina Bello', 'amina.bello@example.edu', '08033334444', 'female', 3, 'hashed_test_password_2'),
  ('Tunde Adeyemi', 'tunde.adeyemi@example.edu', '08055556666', 'male', 1, 'hashed_test_password_3')
ON CONFLICT (email) DO NOTHING;

-- 5. Application Period
INSERT INTO application_period (period_name, opening_date, closing_date, status, created_by)
SELECT '2026/2027 First Semester', DATE '2026-09-01', DATE '2026-09-30', 'open', a.admin_id
FROM admin a
WHERE a.email = 'funke.balogun@example.edu';

-- 6. Applications
INSERT INTO application (student_id, period_id, preferred_hostel_id, status, reviewed_by, reviewed_at, decision_note)
SELECT s.student_id, p.period_id, h.hostel_id, v.status, a.admin_id, v.reviewed_at, v.decision_note
FROM (
  VALUES
    ('chinedu.okafor@example.edu', 'Unity Hall', 'approved', TIMESTAMP '2026-09-15 10:00:00', 'Meets eligibility criteria'),
    ('amina.bello@example.edu', 'Grace Court', 'approved', TIMESTAMP '2026-09-16 11:30:00', 'Approved for Grace Court'),
    ('tunde.adeyemi@example.edu', 'Unity Hall', 'pending', NULL, NULL)
) AS v(student_email, hostel_name, status, reviewed_at, decision_note)
JOIN student s ON s.email = v.student_email
JOIN hostel h ON h.hostel_name = v.hostel_name
JOIN application_period p ON p.period_name = '2026/2027 First Semester'
LEFT JOIN admin a ON a.email = 'emeka.nwosu@example.edu';

-- 7. Allocations (for approved applications)
INSERT INTO allocation (application_id, room_id, allocated_by, allocated_at, status)
SELECT app.application_id, r.room_id, adm.admin_id, v.allocated_at, 'active'
FROM (
  VALUES
    ('chinedu.okafor@example.edu', 'Unity Hall', 'A101', TIMESTAMP '2026-09-15 10:05:00'),
    ('amina.bello@example.edu', 'Grace Court', 'B201', TIMESTAMP '2026-09-16 11:35:00')
) AS v(student_email, hostel_name, room_number, allocated_at)
JOIN student s ON s.email = v.student_email
JOIN application app ON app.student_id = s.student_id
JOIN hostel h ON h.hostel_name = v.hostel_name
JOIN room r ON r.hostel_id = h.hostel_id AND r.room_number = v.room_number
JOIN admin adm ON adm.email = 'emeka.nwosu@example.edu'
ON CONFLICT (application_id) DO NOTHING;

-- 8. Notifications
INSERT INTO notification (student_id, application_id, title, message, notification_type)
SELECT s.student_id, app.application_id, 'Room Allocated', 'Your accommodation application has been approved and a room has been assigned.', 'allocation'
FROM student s
JOIN application app ON app.student_id = s.student_id
WHERE app.status = 'approved';
