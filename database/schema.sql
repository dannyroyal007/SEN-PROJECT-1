-- ==========================================
-- 1. INDEPENDENT TABLES (No Foreign Keys)
-- ==========================================

CREATE TABLE student (
    student_id SERIAL PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    phone VARCHAR(20),
    gender VARCHAR(20) NOT NULL,
    year_of_study INT NOT NULL,
    password_hash TEXT NOT NULL
);

CREATE TABLE admin (
    admin_id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    role VARCHAR(50) NOT NULL
);

CREATE TABLE hostel (
    hostel_id SERIAL PRIMARY KEY,
    hostel_name VARCHAR(100) UNIQUE NOT NULL,
    gender_type VARCHAR(20) NOT NULL
);

-- ==========================================
-- 2. FIRST-LEVEL DEPENDENT TABLES
-- ==========================================

CREATE TABLE room (
    room_id SERIAL PRIMARY KEY,
    hostel_id INT NOT NULL REFERENCES hostel(hostel_id) ON DELETE CASCADE,
    room_number VARCHAR(20) NOT NULL,
    capacity INT NOT NULL,
    room_type VARCHAR(50) NOT NULL,
    UNIQUE (hostel_id, room_number)
);

CREATE TABLE application_period (
    period_id SERIAL PRIMARY KEY,
    period_name VARCHAR(100) NOT NULL,
    opening_date DATE NOT NULL,
    closing_date DATE NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'upcoming',
    created_by INT NOT NULL REFERENCES admin(admin_id)
);

-- ==========================================
-- 3. CORE APPLICATION TABLE
-- ==========================================

CREATE TABLE application (
    application_id SERIAL PRIMARY KEY,
    student_id INT NOT NULL REFERENCES student(student_id) ON DELETE CASCADE,
    period_id INT NOT NULL REFERENCES application_period(period_id) ON DELETE CASCADE,
    preferred_hostel_id INT NOT NULL REFERENCES hostel(hostel_id),
    submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(30) NOT NULL DEFAULT 'pending',
    reviewed_by INT REFERENCES admin(admin_id),
    reviewed_at TIMESTAMP,
    decision_note TEXT,
    waitlist_position INT
);

-- ==========================================
-- 4. POST-APPLICATION TABLES
-- ==========================================

CREATE TABLE allocation (
    allocation_id SERIAL PRIMARY KEY,
    application_id INT UNIQUE NOT NULL REFERENCES application(application_id) ON DELETE CASCADE,
    room_id INT NOT NULL REFERENCES room(room_id),
    allocated_by INT NOT NULL REFERENCES admin(admin_id),
    allocated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(30) NOT NULL DEFAULT 'active'
);

CREATE TABLE notification (
    notification_id SERIAL PRIMARY KEY,
    student_id INT NOT NULL REFERENCES student(student_id) ON DELETE CASCADE,
    application_id INT REFERENCES application(application_id) ON DELETE SET NULL,
    title VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    notification_type VARCHAR(50) NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    sent_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);