// Redirect to login if no active session exists
function requireAuth() {
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  if (!token || !user) {
    window.location.href = 'login.html';
    return null;
  }
  return { token, user };
}

// Helper for authenticated API calls
async function authFetch(url, options = {}) {
  const token = localStorage.getItem('token');
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
    Authorization: `Bearer ${token}`
  };
  const res = await fetch(url, { ...options, headers });
  if (res.status === 401 || res.status === 403) {
    localStorage.clear();
    window.location.href = 'login.html';
  }
  return res;
}

// Populate sidebar user details, topbar welcome text, and notification count
async function initPortalShell() {
  const session = requireAuth();
  if (!session) return null;

  const { user } = session;
  const fullName = user.full_name || user.name || 'Student';
  const firstName = fullName.split(' ')[0];
  const initials = fullName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const avatarEl = document.getElementById('sidebarAvatar');
  const nameEl = document.getElementById('sidebarName');
  const matricEl = document.getElementById('sidebarMatric');
  const welcomeEl = document.getElementById('topbarWelcome');

  if (avatarEl) avatarEl.textContent = initials;
  if (nameEl) nameEl.textContent = fullName;
  if (matricEl) matricEl.textContent = `ID Number: ${user.matric_number || `NU-STU-${user.student_id || '001'}`}`;
  if (welcomeEl) welcomeEl.textContent = `WELCOME, ${firstName}!`;


  // Wire up logout link
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      localStorage.clear();
      window.location.href = 'login.html';
    });
  }

  // Load unread notifications count
  if (localStorage.getItem('role') !== 'admin') {
    try {
      const res = await authFetch('/api/notifications');
      if (res.ok) {
        const notes = await res.json();
        const unread = notes.filter((n) => !n.is_read).length;
        document.querySelectorAll('.notif-badge').forEach((badge) => {
          badge.textContent = unread;
          badge.style.display = unread > 0 ? 'inline-block' : 'none';
        });
      }
    } catch (err) {
      console.error('Notification badge error:', err);
    }
  }


  return session;
}

function formatDate(dateStr) {
  if (!dateStr) return 'N/A';
  return new Date(dateStr).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function getDaysRemaining(closingDateStr) {
  if (!closingDateStr) return 0;
  const diff = new Date(closingDateStr) - new Date();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}
