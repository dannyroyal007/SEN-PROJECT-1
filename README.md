# Nile University Student Accommodation Management System

A full-stack web application built to digitize and streamline student hostel applications, gender-segregated room assignments, capacity tracking, and administrative announcements for **Nile University of Nigeria**.

- **Live Application:** [https://sen-project-1.onrender.com/login.html](https://sen-project-1.onrender.com/login.html)
- **Repository:** [https://github.com/dannyroyal007/SEN-PROJECT-1](https://github.com/dannyroyal007/SEN-PROJECT-1)

---

## Table of Contents

1. [Key Features](#key-features)
2. [Tech Stack](#tech-stack)
3. [Project Structure](#project-structure)
4. [Database Schema](#database-schema)
5. [Local Setup & Installation](#local-setup--installation)
6. [Deployment & Testing Guide](#deployment--testing-guide)

---

## Key Features

### Student Portal

- **Authentication & Security:** Student registration and login backed by `bcrypt` password hashing and JSON Web Tokens (`JWT`).
- **Strict Gender-Based Filtering:** Automatically detects the logged-in student's gender from their session token so only matching single-gender hostels (`Male` or `Female`) and their corresponding rooms appear during browsing and application.
- **Student Dashboard:** Displays current application status, allocated hostel/room details, active application period dates, and recent notifications.
- **Hostel Application (`apply.html`):** Enforces one active application per academic period and prevents cross-gender hostel submissions at both the UI and API levels.
- **Room Availability (`rooms.html`):** Real-time room capacity, bed space counts, and room-type filtering tailored to the student's eligible hostels.
- **Notifications Center (`notifications.html`):** Tracks allocation updates, application decisions, and campus-wide administrative announcements with unread counters.
- **Account Settings (`settings.html`):** Allows students to update profile contact details, change passwords, and manage notification preferences.

### Admin Portal

- **Dedicated Admin Login (`admin-login.html`):** Role-verified entry point restricted to authorized accommodation officers.
- **Executive Dashboard (`admin-dashboard.html`):** Live KPI cards (total applications, bed capacity, allocated beds, pending reviews), visual approval/rejection breakdown bars, hostel occupancy summaries, and one-click broadcast announcements.
- **Application Management (`admin-applications.html`):** Search and filter applications by academic period, status, hostel, or student details; approve/assign rooms, waitlist, or reject applications; export records to CSV.
- **Hostel & Room Management (`admin-hostels.html`):** Create new male-only or female-only hostels, add rooms with custom capacities (`Room of 2`, `Room of 3`, `Room of 4`, `Room of 6`), and inspect occupancy rates.
- **Batch Room Allocation (`admin-allocations.html`):** Select multiple eligible students, queue them into available rooms with real-time bed-space validation, confirm allocations in bulk, and export active allocation rosters to CSV.

---

## Tech Stack

| Layer               | Technologies                                           |
| :------------------ | :----------------------------------------------------- |
| **Frontend**        | HTML5, CSS3, Vanilla JavaScript (ES6+), Font Awesome 6 |
| **Backend**         | Node.js, Express.js                                    |
| **Authentication**  | JSON Web Tokens (`jsonwebtoken`), `bcryptjs`           |
| **Database**        | PostgreSQL (hosted on Neon) via `pg` connection pool   |
| **Hosting & CI/CD** | Render (auto-deployed from GitHub `main` branch)       |

---

## Project Structure

```text
SEN-PROJECT/
├── backend/
│   ├── server.js               # Express REST API, JWT middleware, gender-filtering & DB queries
│   └── seed.sql                # Initial database schema and seed records
├── frontend/
│   ├── style.css               # Shared responsive design system and portal layout styles
│   ├── app.js                  # Authenticated fetch wrapper (authFetch), session & sidebar helpers
│   ├── favicon.svg             # Nile University portal icon
│   ├── login.html              # Student login page
│   ├── register.html           # Student account registration page
│   ├── forgot-password.html    # Password recovery page
│   ├── dashboard.html          # Student overview dashboard
│   ├── apply.html              # Student hostel application portal
│   ├── rooms.html              # Live room availability browser
│   ├── notifications.html      # Student notifications & announcements feed
│   ├── settings.html           # Student profile & security settings
│   ├── admin-login.html        # Administrator login portal
│   ├── admin-dashboard.html    # Admin KPI analytics & announcement broadcaster
│   ├── admin-applications.html # Application review, filtering & CSV export
│   ├── admin-hostels.html      # Hostel & room inventory management
│   └── admin-allocations.html  # Batch student-to-room allocation tool
├── package.json
└── README.md
```
