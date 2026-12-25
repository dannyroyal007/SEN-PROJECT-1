# Nile University Hostel Accommodation Management System

A full-stack web application built for Nile University to digitize hostel applications, room availability tracking, student notifications, and administrative room allocations.

## Tech Stack

- **Frontend:** HTML5, CSS3, Vanilla JavaScript, Font Awesome
- **Backend:** Node.js, Express.js, JWT Authentication, bcrypt
- **Database:** PostgreSQL

## Project Structure

```text
SEN-PROJECT/
├── backend/
│   ├── db.js            # PostgreSQL connection pool
│   ├── server.js        # Express REST API & static file server
│   ├── schema.sql       # Database tables & constraints
│   ├── seed.sql         # Initial hostels, rooms, periods & admin data
│   └── package.json
├── frontend/
│   ├── index.html
│   ├── login.html
│   ├── register.html
│   ├── forgot-password.html
│   ├── dashboard.html
│   ├── apply.html
│   ├── my-application.html
│   ├── rooms.html
│   ├── admin-dashboard.html
│   ├── app.js
│   └── style.css
└── README.md
```
