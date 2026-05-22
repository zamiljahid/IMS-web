// ================================================================
//  IMS App — All UI Modules
// ================================================================

import {
  sb, store, requireAuth, logout, canDo, requireRole,
  getClients, getClient, getPolicies, getPolicy, getClaims, getPayments,
  getUsers, getRoles, getDashboardStats,
  showToast, openModal, closeModal, fmt, statusBadge, initials,
  loadingRow, emptyRow, today, friendlyError, dbQuery
} from './core.js';

// ================================================================
//  BOOTSTRAP
// ================================================================
async function boot() {
  const ok = await requireAuth();
  if (!ok) return;
  renderShell();
  navigate(defaultPage());
}

function defaultPage() {
  const hash = location.hash.replace('#', '') || 'dashboard';
  return hash;
}

window.addEventListener('hashchange', () => navigate(location.hash.replace('#', '') || 'dashboard'));

// ================================================================
//  SHELL — sidebar + topbar
// ================================================================
function renderShell() {
  const p = store.profile;
  const role = String(store.role || 'client').trim().toLowerCase();

  const nav = buildNav(role);

  document.getElementById('app').innerHTML = `
    <div class="app-shell">
      <aside class="sidebar" id="sidebar">
        <div class="sidebar-logo">
          <div class="sidebar-logo-icon">🛡</div>
          <div class="sidebar-logo-text">IMS<span>Insurance Portal</span></div>
        </div>
        <nav id="main-nav">${nav}</nav>
        <div class="sidebar-bottom">
          <div class="user-card" onclick="showProfileModal()">
            <div class="user-avatar">${initials(p?.name || 'U')}</div>
            <div class="user-info">
              <div class="user-name">${p?.name || 'User'}</div>
              <div class="user-role">${role}</div>
            </div>
          </div>
          <button class="btn btn-secondary w-full mt-4" onclick="doLogout()" style="justify-content:center;gap:8px">
            ← Sign Out
          </button>
        </div>
      </aside>

      <header class="topbar">
        <div class="topbar-left">
          <h1 class="page-title" id="page-title">Dashboard</h1>
        </div>
        <div class="topbar-right">
          <div class="search-bar">
            <span class="search-icon">⌕</span>
            <input type="text" id="global-search" placeholder="Search…" oninput="globalSearch(this.value)">
          </div>
          <div style="width:34px;height:34px;border-radius:50%;background:var(--accent);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:.8rem;cursor:pointer" onclick="showProfileModal()">${initials(p?.name || 'U')}</div>
        </div>
      </header>

      <main class="main-content" id="main-content">
        <div class="flex-center" style="height:200px"><div class="spinner"></div></div>
      </main>
    </div>

    <!-- Profile Modal -->
    <div class="modal-overlay hidden" id="modal-profile">
      <div class="modal">
        <div class="modal-header">
          <h2 class="modal-title">My Profile</h2>
          <button class="modal-close" onclick="closeModal('modal-profile')">✕</button>
        </div>
        <div class="modal-body" id="profile-body">Loading…</div>
        <div class="modal-footer">
          <button class="btn btn-secondary" onclick="closeModal('modal-profile')">Close</button>
          <button class="btn btn-primary" onclick="saveProfile()">Save Changes</button>
        </div>
      </div>
    </div>

    <!-- Generic Confirm Modal -->
    <div class="modal-overlay hidden" id="modal-confirm">
      <div class="modal" style="max-width:400px">
        <div class="modal-header">
          <h2 class="modal-title" id="confirm-title">Confirm</h2>
          <button class="modal-close" onclick="closeModal('modal-confirm')">✕</button>
        </div>
        <div class="modal-body"><p id="confirm-msg" style="color:var(--ink-2)"></p></div>
        <div class="modal-footer">
          <button class="btn btn-secondary" onclick="closeModal('modal-confirm')">Cancel</button>
          <button class="btn btn-danger" id="confirm-ok">Confirm</button>
        </div>
      </div>
    </div>

    <div class="toast-container"></div>
  `;
}

function buildNav(role) {
  const items = {
    admin: [
      { label: 'Main', items: [
        { id: 'dashboard', icon: '▦', label: 'Dashboard' },
        { id: 'users',     icon: '👥', label: 'Users' },
      ]},
      { label: 'Insurance', items: [
        { id: 'clients',  icon: '🧑‍💼', label: 'Clients' },
        { id: 'policies', icon: '📋', label: 'Policies' },
        { id: 'claims',   icon: '🗂', label: 'Claims' },
        { id: 'payments', icon: '💳', label: 'Payments' },
      ]},
      { label: 'Analytics', items: [
        { id: 'reports', icon: '📊', label: 'Reports' },
      ]},
    ],
    agent: [
      { label: 'Main', items: [
        { id: 'dashboard', icon: '▦', label: 'Dashboard' },
      ]},
      { label: 'Insurance', items: [
        { id: 'clients',  icon: '🧑‍💼', label: 'Clients' },
        { id: 'policies', icon: '📋', label: 'Policies' },
        { id: 'claims',   icon: '🗂', label: 'Claims' },
        { id: 'payments', icon: '💳', label: 'Payments' },
      ]},
      { label: 'Analytics', items: [
        { id: 'reports', icon: '📊', label: 'Reports' },
      ]},
    ],
    client: [
      { label: 'My Account', items: [
        { id: 'dashboard', icon: '▦', label: 'Overview' },
        { id: 'policies',  icon: '📋', label: 'My Policies' },
        { id: 'claims',    icon: '🗂', label: 'My Claims' },
        { id: 'payments',  icon: '💳', label: 'Payments' },
      ]},
    ],
  };

  const groups = items[role] || items.client;
  return groups.map(g => `
    <div class="sidebar-section">
      <div class="sidebar-section-label">${g.label}</div>
      ${g.items.map(i => `
        <div class="nav-item" id="nav-${i.id}" onclick="navigate('${i.id}')">
          <span class="nav-icon">${i.icon}</span>
          <span>${i.label}</span>
        </div>
      `).join('')}
    </div>
  `).join('');
}

// ================================================================
//  ROUTER
// ================================================================
async function navigate(page) {
  location.hash = page;
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  document.getElementById(`nav-${page}`)?.classList.add('active');

  const titles = {
    dashboard: 'Dashboard', users: 'User Management', clients: 'Client Management',
    policies: 'Policy Management', claims: 'Claims Management',
    payments: 'Payment Records', reports: 'Reports & Analytics',
  };
  document.getElementById('page-title').textContent = titles[page] || 'IMS';

  const main = document.getElementById('main-content');
  main.innerHTML = `<div class="flex-center" style="height:200px"><div class="spinner"></div></div>`;

  const pages = {
    dashboard: renderDashboard,
    users:     renderUsers,
    clients:   renderClients,
    policies:  renderPolicies,
    claims:    renderClaims,
    payments:  renderPayments,
    reports:   renderReports,
  };

  const fn = pages[page];
  if (fn) {
    try { await fn(main); }
    catch (err) {
      console.error(err);
      main.innerHTML = `<div class="alert alert-error">⚠ Failed to load page: ${friendlyError(err)}</div>`;
    }
  } else {
    main.innerHTML = `<div class="alert alert-warning">Page not found.</div>`;
  }
}

// ================================================================
//  DASHBOARD
// ================================================================
async function renderDashboard(el) {
  const role = store.role;

  if (role === 'client') {
    await renderClientDashboard(el);
    return;
  }

  const stats = await getDashboardStats();
  const { data: recentPolicies } = await getPolicies({ limit: 5 });
  const { data: recentClaims   } = await getClaims({ limit: 5 });

  el.innerHTML = `
    <div class="stats-grid">
      ${statCard('Total Clients',    stats.totalClients,   '🧑‍💼', 'green')}
      ${statCard('Active Policies',  stats.activePolicies, '📋', 'blue')}
      ${statCard('Pending Claims',   stats.pendingClaims,  '🗂', 'orange')}
      ${statCard('Revenue Collected','৳ ' + Number(stats.totalRevenue).toLocaleString(), '💰', 'green')}
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px">
      <div class="card">
        <div class="card-header">
          <span class="card-title">Recent Policies</span>
          <button class="btn btn-secondary btn-sm" onclick="navigate('policies')">View All</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Policy #</th><th>Client</th><th>Type</th><th>Status</th></tr></thead>
            <tbody>
              ${(recentPolicies || []).slice(0,5).map(p => `
                <tr>
                  <td class="td-mono">${p.policy_number}</td>
                  <td class="td-main">${p.clients?.users?.name || '—'}</td>
                  <td>${p.type}</td>
                  <td>${statusBadge(p.status)}</td>
                </tr>
              `).join('') || emptyRow(4)}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <span class="card-title">Recent Claims</span>
          <button class="btn btn-secondary btn-sm" onclick="navigate('claims')">View All</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Policy #</th><th>Amount</th><th>Date</th><th>Status</th></tr></thead>
            <tbody>
              ${(recentClaims || []).slice(0,5).map(c => `
                <tr>
                  <td class="td-mono">${c.policies?.policy_number || '—'}</td>
                  <td>${fmt(c.claim_amount, 'currency')}</td>
                  <td>${fmt(c.claim_date, 'date')}</td>
                  <td>${statusBadge(c.status)}</td>
                </tr>
              `).join('') || emptyRow(4)}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

async function renderClientDashboard(el) {
  const { data: policies } = await getPolicies({});
  const { data: claims   } = await getClaims({});
  const { data: payments } = await getPayments({});

  const activePol  = (policies || []).filter(p => p.status === 'active').length;
  const pendingCl  = (claims   || []).filter(c => c.status === 'pending').length;
  const totalPaid  = (payments || []).reduce((s, p) => s + parseFloat(p.amount || 0), 0);

  el.innerHTML = `
    <div class="stats-grid">
      ${statCard('My Policies',    activePol, '📋', 'blue')}
      ${statCard('Pending Claims', pendingCl, '🗂', 'orange')}
      ${statCard('Total Paid',     '৳ ' + Number(totalPaid).toLocaleString(), '💳', 'green')}
    </div>
    <div class="card">
      <div class="card-header"><span class="card-title">My Active Policies</span></div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Policy #</th><th>Type</th><th>Start</th><th>End</th><th>Premium</th><th>Status</th></tr></thead>
          <tbody>
            ${(policies || []).map(p => `
              <tr>
                <td class="td-mono">${p.policy_number}</td>
                <td>${p.type}</td>
                <td>${fmt(p.start_date, 'date')}</td>
                <td>${fmt(p.end_date, 'date')}</td>
                <td>${fmt(p.premium_amount, 'currency')}</td>
                <td>${statusBadge(p.status)}</td>
              </tr>
            `).join('') || emptyRow(6, 'No policies assigned')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function statCard(label, value, icon, color) {
  return `
    <div class="stat-card">
      <div class="stat-card-header">
        <div class="stat-icon ${color}">${icon}</div>
      </div>
      <div class="stat-value">${value}</div>
      <div class="stat-label">${label}</div>
    </div>
  `;
}

// ================================================================
//  USERS (admin only)
// ================================================================
async function renderUsers(el) {
  if (!requireRole('admin')) { el.innerHTML = accessDenied(); return; }

  const { data: roles } = await getRoles();
  let roleFilter = '';

  const refresh = async () => {
    const tbody = document.getElementById('users-tbody');
    if (!tbody) return;
    tbody.innerHTML = loadingRow(6);
    const { data, error } = await getUsers({ roleId: roleFilter });
    if (error) { tbody.innerHTML = `<tr><td colspan="6"><div class="alert alert-error">${error}</div></td></tr>`; return; }
    tbody.innerHTML = (data || []).length
      ? data.map(u => `
        <tr>
          <td><div style="display:flex;align-items:center;gap:10px">
            <div class="user-avatar" style="background:var(--accent);color:#fff;font-size:.75rem">${initials(u.name)}</div>
            <div><div class="td-main">${u.name}</div><div class="text-muted">${u.email}</div></div>
          </div></td>
          <td>${statusBadge(u.roles?.name || 'client')}</td>
          <td>${statusBadge(u.is_active ? 'active' : 'expired')}</td>
          <td>${fmt(u.created_at, 'date')}</td>
          <td>
            <div style="display:flex;gap:6px">
              <button class="btn btn-secondary btn-sm" onclick="editUser(${u.id})">Edit</button>
              <button class="btn btn-danger btn-sm" onclick="toggleUserStatus(${u.id},${u.is_active})">${u.is_active ? 'Deactivate' : 'Activate'}</button>
            </div>
          </td>
        </tr>
      `).join('')
      : emptyRow(5, 'No users found');
  };

  el.innerHTML = `
    <div class="card">
      <div class="card-header">
        <span class="card-title">All Users</span>
        <div class="card-actions">
          <select class="filter-select" id="role-filter" onchange="window._userRoleFilter=this.value;window._refreshUsers()">
            <option value="">All Roles</option>
            ${(roles || []).map(r => `<option value="${r.id}">${r.name}</option>`).join('')}
          </select>
          <button class="btn btn-primary" onclick="openAddUserModal()">+ Add User</button>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Joined</th><th>Actions</th></tr></thead>
          <tbody id="users-tbody">${loadingRow(5)}</tbody>
        </table>
      </div>
    </div>
    ${addUserModal(roles || [])}
    ${editUserModal(roles || [])}
  `;

  window._refreshUsers = refresh;
  window._userRoleFilter = '';
  await refresh();
}

function addUserModal(roles) {
  return `
  <div class="modal-overlay hidden" id="modal-add-user">
    <div class="modal">
      <div class="modal-header">
        <h2 class="modal-title">Add New User</h2>
        <button class="modal-close" onclick="closeModal('modal-add-user')">✕</button>
      </div>
      <div class="modal-body">
        <div id="add-user-alert"></div>
        <div class="form-row">
          <div class="form-group"><label>Full Name *</label><input id="au-name" type="text" placeholder="John Doe"></div>
          <div class="form-group"><label>Email *</label><input id="au-email" type="email" placeholder="john@example.com"></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Password *</label><input id="au-password" type="password" placeholder="Min 8 chars"></div>
          <div class="form-group"><label>Role *</label>
            <select id="au-role">
              ${roles.map(r => `<option value="${r.id}">${r.name}</option>`).join('')}
            </select>
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeModal('modal-add-user')">Cancel</button>
        <button class="btn btn-primary" onclick="submitAddUser()">Create User</button>
      </div>
    </div>
  </div>`;
}

function editUserModal(roles) {
  return `
  <div class="modal-overlay hidden" id="modal-edit-user">
    <div class="modal">
      <div class="modal-header">
        <h2 class="modal-title">Edit User</h2>
        <button class="modal-close" onclick="closeModal('modal-edit-user')">✕</button>
      </div>
      <div class="modal-body">
        <div id="edit-user-alert"></div>
        <input type="hidden" id="eu-id">
        <div class="form-row">
          <div class="form-group"><label>Full Name *</label><input id="eu-name" type="text"></div>
          <div class="form-group"><label>Email *</label><input id="eu-email" type="email"></div>
        </div>
        <div class="form-group"><label>Role *</label>
          <select id="eu-role">
            ${roles.map(r => `<option value="${r.id}">${r.name}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeModal('modal-edit-user')">Cancel</button>
        <button class="btn btn-primary" onclick="submitEditUser()">Save Changes</button>
      </div>
    </div>
  </div>`;
}

window.openAddUserModal = () => {
  document.getElementById('add-user-alert').innerHTML = '';
  ['au-name','au-email','au-password'].forEach(id => document.getElementById(id).value = '');
  openModal('modal-add-user');
};

window.submitAddUser = async () => {
  const name     = document.getElementById('au-name').value.trim();
  const email    = document.getElementById('au-email').value.trim();
  const password = document.getElementById('au-password').value;
  const roleId   = document.getElementById('au-role').value;
  const alertEl  = document.getElementById('add-user-alert');

  if (!name || !email || !password || !roleId) {
    alertEl.innerHTML = `<div class="alert alert-error">All fields are required.</div>`; return;
  }
  if (password.length < 8) {
    alertEl.innerHTML = `<div class="alert alert-error">Password must be at least 8 characters.</div>`; return;
  }

  try {
    // Create auth user
    const { data: authData, error: authErr } = await sb.auth.admin.createUser({
      email, password, email_confirm: true
    });
    if (authErr) throw authErr;

    // Insert into users table
    const { error: dbErr } = await sb.from('users').insert({ name, email, password: '—hashed—', role_id: roleId });
    if (dbErr) throw dbErr;

    closeModal('modal-add-user');
    showToast('User created successfully', 'success');
    window._refreshUsers();
  } catch (err) {
    alertEl.innerHTML = `<div class="alert alert-error">${friendlyError(err)}</div>`;
  }
};

window.editUser = async (id) => {
  const { data, error } = await dbQuery(() => sb.from('users').select('*,roles(id,name)').eq('id', id).single());
  if (error) { showToast(error, 'error'); return; }
  document.getElementById('eu-id').value    = data.id;
  document.getElementById('eu-name').value  = data.name;
  document.getElementById('eu-email').value = data.email;
  document.getElementById('eu-role').value  = data.role_id;
  document.getElementById('edit-user-alert').innerHTML = '';
  openModal('modal-edit-user');
};

window.submitEditUser = async () => {
  const id     = document.getElementById('eu-id').value;
  const name   = document.getElementById('eu-name').value.trim();
  const email  = document.getElementById('eu-email').value.trim();
  const roleId = document.getElementById('eu-role').value;
  const alertEl = document.getElementById('edit-user-alert');
  if (!name || !email) { alertEl.innerHTML = `<div class="alert alert-error">Name and email required.</div>`; return; }
  const { error } = await dbQuery(() => sb.from('users').update({ name, email, role_id: roleId, updated_at: new Date().toISOString() }).eq('id', id));
  if (error) { alertEl.innerHTML = `<div class="alert alert-error">${error}</div>`; return; }
  closeModal('modal-edit-user');
  showToast('User updated', 'success');
  window._refreshUsers();
};

window.toggleUserStatus = async (id, current) => {
  showConfirm(
    current ? 'Deactivate User' : 'Activate User',
    `Are you sure you want to ${current ? 'deactivate' : 'activate'} this user?`,
    async () => {
      const { error } = await dbQuery(() => sb.from('users').update({ is_active: !current, updated_at: new Date().toISOString() }).eq('id', id));
      if (error) { showToast(error, 'error'); return; }
      showToast(`User ${current ? 'deactivated' : 'activated'}`, 'success');
      window._refreshUsers();
    }
  );
};

// ================================================================
//  CLIENTS
// ================================================================
async function renderClients(el) {
  if (!canDo('manageClients')) { el.innerHTML = accessDenied(); return; }

  const refresh = async (search = '') => {
    const tbody = document.getElementById('clients-tbody');
    if (!tbody) return;
    tbody.innerHTML = loadingRow(7);
    const { data, error } = await getClients(search);
    if (error) { tbody.innerHTML = `<tr><td colspan="7"><div class="alert alert-error">${error}</div></td></tr>`; return; }
    tbody.innerHTML = (data || []).length
      ? data.map(c => `
        <tr>
          <td><div style="display:flex;align-items:center;gap:10px">
            <div class="user-avatar" style="font-size:.75rem">${initials(c.users?.name || '?')}</div>
            <div><div class="td-main">${c.users?.name || '—'}</div><div class="text-muted">${c.users?.email || '—'}</div></div>
          </div></td>
          <td>${c.phone || '—'}</td>
          <td>${fmt(c.dob, 'date')}</td>
          <td class="text-muted" style="max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${c.address || '—'}</td>
          <td>${statusBadge(c.status || 'active')}</td>
          <td>${fmt(c.created_at, 'date')}</td>
          <td>
            <div style="display:flex;gap:6px">
              <button class="btn btn-secondary btn-sm" onclick="viewClient(${c.id})">View</button>
              ${canDo('manageClients') ? `<button class="btn btn-secondary btn-sm" onclick="editClient(${c.id})">Edit</button>` : ''}
              ${store.role === 'admin' ? `<button class="btn btn-danger btn-sm" onclick="deleteClient(${c.id})">Delete</button>` : ''}
            </div>
          </td>
        </tr>
      `).join('')
      : emptyRow(7, 'No clients found');
  };

  el.innerHTML = `
    <div class="card">
      <div class="card-header">
        <span class="card-title">All Clients</span>
        <div class="card-actions">
          <input type="text" class="filter-select" placeholder="Search by name…" style="width:200px;padding:7px 12px" oninput="window._clientSearch(this.value)">
          ${canDo('manageClients') ? `<button class="btn btn-primary" onclick="openAddClientModal()">+ Add Client</button>` : ''}
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Client</th><th>Phone</th><th>Date of Birth</th><th>Address</th><th>Status</th><th>Added</th><th>Actions</th></tr></thead>
          <tbody id="clients-tbody">${loadingRow(7)}</tbody>
        </table>
      </div>
    </div>
    ${addClientModal()}
    ${editClientModal()}
    ${viewClientModal()}
  `;

  window._clientSearch = (v) => refresh(v);
  await refresh();
}

function addClientModal() {
  return `
  <div class="modal-overlay hidden" id="modal-add-client">
    <div class="modal modal-lg">
      <div class="modal-header">
        <h2 class="modal-title">Add New Client</h2>
        <button class="modal-close" onclick="closeModal('modal-add-client')">✕</button>
      </div>
      <div class="modal-body">
        <div id="add-client-alert"></div>
        <p class="text-muted" style="margin-bottom:16px">A login account will be created for the client automatically.</p>
        <div class="form-row">
          <div class="form-group"><label>Full Name *</label><input id="ac-name" type="text" placeholder="Full name"></div>
          <div class="form-group"><label>Email *</label><input id="ac-email" type="email" placeholder="client@email.com"></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Temp Password *</label><input id="ac-password" type="password" placeholder="Min 8 chars"></div>
          <div class="form-group"><label>Phone *</label><input id="ac-phone" type="text" placeholder="01XXXXXXXXX"></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Date of Birth *</label><input id="ac-dob" type="date"></div>
          <div class="form-group"><label>Status</label>
            <select id="ac-status"><option value="active">Active</option><option value="inactive">Inactive</option></select>
          </div>
        </div>
        <div class="form-group"><label>Address *</label><textarea id="ac-address" placeholder="Full address"></textarea></div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeModal('modal-add-client')">Cancel</button>
        <button class="btn btn-primary" onclick="submitAddClient()">Create Client</button>
      </div>
    </div>
  </div>`;
}

function editClientModal() {
  return `
  <div class="modal-overlay hidden" id="modal-edit-client">
    <div class="modal modal-lg">
      <div class="modal-header">
        <h2 class="modal-title">Edit Client</h2>
        <button class="modal-close" onclick="closeModal('modal-edit-client')">✕</button>
      </div>
      <div class="modal-body">
        <div id="edit-client-alert"></div>
        <input type="hidden" id="ec-id">
        <div class="form-row">
          <div class="form-group"><label>Full Name *</label><input id="ec-name" type="text"></div>
          <div class="form-group"><label>Phone *</label><input id="ec-phone" type="text"></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Date of Birth</label><input id="ec-dob" type="date"></div>
          <div class="form-group"><label>Status</label>
            <select id="ec-status"><option value="active">Active</option><option value="inactive">Inactive</option></select>
          </div>
        </div>
        <div class="form-group"><label>Address</label><textarea id="ec-address"></textarea></div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeModal('modal-edit-client')">Cancel</button>
        <button class="btn btn-primary" onclick="submitEditClient()">Save Changes</button>
      </div>
    </div>
  </div>`;
}

function viewClientModal() {
  return `
  <div class="modal-overlay hidden" id="modal-view-client">
    <div class="modal modal-lg">
      <div class="modal-header">
        <h2 class="modal-title">Client Details</h2>
        <button class="modal-close" onclick="closeModal('modal-view-client')">✕</button>
      </div>
      <div class="modal-body" id="view-client-body">Loading…</div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeModal('modal-view-client')">Close</button>
      </div>
    </div>
  </div>`;
}

window.openAddClientModal = () => {
  document.getElementById('add-client-alert').innerHTML = '';
  ['ac-name','ac-email','ac-password','ac-phone','ac-address','ac-dob'].forEach(id => { const el = document.getElementById(id); if(el) el.value=''; });
  openModal('modal-add-client');
};

window.submitAddClient = async () => {
  const name     = document.getElementById('ac-name').value.trim();
  const email    = document.getElementById('ac-email').value.trim();
  const password = document.getElementById('ac-password').value;
  const phone    = document.getElementById('ac-phone').value.trim();
  const dob      = document.getElementById('ac-dob').value;
  const address  = document.getElementById('ac-address').value.trim();
  const status   = document.getElementById('ac-status').value;
  const alertEl  = document.getElementById('add-client-alert');

  if (!name || !email || !password || !phone || !address) {
    alertEl.innerHTML = `<div class="alert alert-error">All fields marked * are required.</div>`; return;
  }
  if (password.length < 8) { alertEl.innerHTML = `<div class="alert alert-error">Password must be at least 8 characters.</div>`; return; }

  try {
    // Get client role id
    const { data: roleData } = await sb.from('roles').select('id').eq('name','client').single();
    if (!roleData) throw new Error('Client role not found in roles table.');

    // Insert user record
    const { data: userData, error: userErr } = await sb.from('users')
      .insert({ name, email, password: '—bcrypt—', role_id: roleData.id, is_active: true })
      .select('id').single();
    if (userErr) throw userErr;

    // Insert client profile
    const { error: clientErr } = await sb.from('clients')
      .insert({ user_id: userData.id, phone, dob: dob || null, address, status });
    if (clientErr) throw clientErr;

    closeModal('modal-add-client');
    showToast('Client added successfully', 'success');
    window._clientSearch('');
  } catch (err) {
    alertEl.innerHTML = `<div class="alert alert-error">${friendlyError(err)}</div>`;
  }
};

window.viewClient = async (id) => {
  openModal('modal-view-client');
  const bodyEl = document.getElementById('view-client-body');
  bodyEl.innerHTML = `<div class="flex-center" style="height:120px"><div class="spinner"></div></div>`;
  const { data, error } = await getClient(id);
  if (error) { bodyEl.innerHTML = `<div class="alert alert-error">${error}</div>`; return; }
  const { data: policies } = await getPolicies({ clientId: id });
  bodyEl.innerHTML = `
    <div class="detail-grid" style="margin-bottom:20px">
      <div class="detail-item"><label>Name</label><span>${data.users?.name || '—'}</span></div>
      <div class="detail-item"><label>Email</label><span>${data.users?.email || '—'}</span></div>
      <div class="detail-item"><label>Phone</label><span>${data.phone || '—'}</span></div>
      <div class="detail-item"><label>Date of Birth</label><span>${fmt(data.dob,'date')}</span></div>
      <div class="detail-item"><label>Status</label><span>${statusBadge(data.status)}</span></div>
      <div class="detail-item"><label>Address</label><span>${data.address || '—'}</span></div>
    </div>
    <div class="divider"></div>
    <h3 class="section-heading">Policies (${(policies||[]).length})</h3>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Policy #</th><th>Type</th><th>Premium</th><th>Status</th></tr></thead>
        <tbody>
          ${(policies||[]).map(p=>`
            <tr><td class="td-mono">${p.policy_number}</td><td>${p.type}</td><td>${fmt(p.premium_amount,'currency')}</td><td>${statusBadge(p.status)}</td></tr>
          `).join('') || emptyRow(4,'No policies')}
        </tbody>
      </table>
    </div>
  `;
};

window.editClient = async (id) => {
  const { data, error } = await getClient(id);
  if (error) { showToast(error, 'error'); return; }
  document.getElementById('ec-id').value      = data.id;
  document.getElementById('ec-name').value    = data.users?.name || '';
  document.getElementById('ec-phone').value   = data.phone || '';
  document.getElementById('ec-dob').value     = data.dob || '';
  document.getElementById('ec-address').value = data.address || '';
  document.getElementById('ec-status').value  = data.status || 'active';
  document.getElementById('edit-client-alert').innerHTML = '';
  openModal('modal-edit-client');
};

window.submitEditClient = async () => {
  const id      = document.getElementById('ec-id').value;
  const name    = document.getElementById('ec-name').value.trim();
  const phone   = document.getElementById('ec-phone').value.trim();
  const dob     = document.getElementById('ec-dob').value;
  const address = document.getElementById('ec-address').value.trim();
  const status  = document.getElementById('ec-status').value;
  const alertEl = document.getElementById('edit-client-alert');

  if (!name || !phone) { alertEl.innerHTML = `<div class="alert alert-error">Name and phone are required.</div>`; return; }

  // Get user_id from client
  const { data: clientData } = await dbQuery(() => sb.from('clients').select('user_id').eq('id', id).single());
  const { error: userErr } = await dbQuery(() => sb.from('users').update({ name, updated_at: new Date().toISOString() }).eq('id', clientData?.user_id));
  const { error: clientErr } = await dbQuery(() => sb.from('clients').update({ phone, dob: dob||null, address, status, updated_at: new Date().toISOString() }).eq('id', id));

  if (userErr || clientErr) { alertEl.innerHTML = `<div class="alert alert-error">${userErr || clientErr}</div>`; return; }
  closeModal('modal-edit-client');
  showToast('Client updated', 'success');
  window._clientSearch('');
};

window.deleteClient = async (id) => {
  showConfirm('Delete Client', 'This will permanently delete the client and all their data. This cannot be undone.', async () => {
    const { data: c } = await dbQuery(() => sb.from('clients').select('user_id').eq('id', id).single());
    const { error } = await dbQuery(() => sb.from('clients').delete().eq('id', id));
    if (!error && c?.user_id) await dbQuery(() => sb.from('users').delete().eq('id', c.user_id));
    if (error) { showToast(error, 'error'); return; }
    showToast('Client deleted', 'success');
    window._clientSearch('');
  });
};

// ================================================================
//  POLICIES
// ================================================================
async function renderPolicies(el) {
  if (!canDo('managePolicies') && !canDo('viewOwnPolicies')) { el.innerHTML = accessDenied(); return; }

  const { data: clients } = store.role !== 'client' ? await getClients() : { data: [] };
  const { data: agents  } = store.role === 'admin'  ? await getUsers({ roleId: 2 }) : { data: [] };

  let filters = {};

  const refresh = async () => {
    const tbody = document.getElementById('policies-tbody');
    if (!tbody) return;
    tbody.innerHTML = loadingRow(8);
    const { data, error } = await getPolicies(filters);
    if (error) { tbody.innerHTML = `<tr><td colspan="8"><div class="alert alert-error">${error}</div></td></tr>`; return; }
    tbody.innerHTML = (data || []).length
      ? data.map(p => `
        <tr>
          <td class="td-mono">${p.policy_number}</td>
          <td class="td-main">${p.clients?.users?.name || '—'}</td>
          <td>${p.agent?.name || '—'}</td>
          <td>${p.type}</td>
          <td>${fmt(p.premium_amount,'currency')}</td>
          <td>${fmt(p.coverage_amount,'currency')}</td>
          <td>${fmt(p.end_date,'date')}</td>
          <td>${statusBadge(p.status)}</td>
          <td>
            <div style="display:flex;gap:6px">
              <button class="btn btn-secondary btn-sm" onclick="viewPolicy(${p.id})">View</button>
              ${canDo('managePolicies') ? `<button class="btn btn-secondary btn-sm" onclick="editPolicy(${p.id})">Edit</button>` : ''}
              ${canDo('managePolicies') ? `<button class="btn btn-danger btn-sm" onclick="cancelPolicy(${p.id})">Cancel</button>` : ''}
            </div>
          </td>
        </tr>
      `).join('')
      : emptyRow(9);
  };

  el.innerHTML = `
    <div class="card">
      <div class="card-header">
        <span class="card-title">Insurance Policies</span>
        <div class="card-actions">
          <select class="filter-select" onchange="window._policyFilters.status=this.value;window._refreshPolicies()">
            <option value="">All Status</option>
            <option>active</option><option>expired</option><option>cancelled</option><option>lapsed</option>
          </select>
          <select class="filter-select" onchange="window._policyFilters.type=this.value;window._refreshPolicies()">
            <option value="">All Types</option>
            <option>Life</option><option>Health</option><option>Vehicle</option><option>Property</option>
          </select>
          ${canDo('managePolicies') ? `<button class="btn btn-primary" onclick="openAddPolicyModal()">+ Add Policy</button>` : ''}
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Policy #</th><th>Client</th><th>Agent</th><th>Type</th><th>Premium</th><th>Coverage</th><th>Expires</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody id="policies-tbody">${loadingRow(9)}</tbody>
        </table>
      </div>
    </div>
    ${addPolicyModal(clients, agents)}
    ${editPolicyModal(clients, agents)}
    ${viewPolicyModal()}
  `;

  window._policyFilters = filters;
  window._refreshPolicies = refresh;
  await refresh();
}

function addPolicyModal(clients, agents) {
  return `
  <div class="modal-overlay hidden" id="modal-add-policy">
    <div class="modal modal-lg">
      <div class="modal-header">
        <h2 class="modal-title">Create New Policy</h2>
        <button class="modal-close" onclick="closeModal('modal-add-policy')">✕</button>
      </div>
      <div class="modal-body">
        <div id="add-policy-alert"></div>
        <div class="form-row">
          <div class="form-group"><label>Client *</label>
            <select id="ap-client">
              <option value="">Select client…</option>
              ${(clients||[]).map(c=>`<option value="${c.id}">${c.users?.name || c.id}</option>`).join('')}
            </select>
          </div>
          <div class="form-group"><label>Agent *</label>
            <select id="ap-agent">
              <option value="">Select agent…</option>
              ${(agents||[]).map(a=>`<option value="${a.id}">${a.name}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Policy Type *</label>
            <select id="ap-type"><option>Life</option><option>Health</option><option>Vehicle</option><option>Property</option></select>
          </div>
          <div class="form-group"><label>Premium Amount (৳) *</label><input id="ap-premium" type="number" min="0" step="0.01" placeholder="0.00"></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Coverage Amount (৳) *</label><input id="ap-coverage" type="number" min="0" step="0.01" placeholder="0.00"></div>
          <div class="form-group"><label>Status</label>
            <select id="ap-status"><option value="active">Active</option><option value="cancelled">Cancelled</option></select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Start Date *</label><input id="ap-start" type="date"></div>
          <div class="form-group"><label>End Date *</label><input id="ap-end" type="date"></div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeModal('modal-add-policy')">Cancel</button>
        <button class="btn btn-primary" onclick="submitAddPolicy()">Create Policy</button>
      </div>
    </div>
  </div>`;
}

function editPolicyModal(clients, agents) {
  return `
  <div class="modal-overlay hidden" id="modal-edit-policy">
    <div class="modal modal-lg">
      <div class="modal-header">
        <h2 class="modal-title">Edit Policy</h2>
        <button class="modal-close" onclick="closeModal('modal-edit-policy')">✕</button>
      </div>
      <div class="modal-body">
        <div id="edit-policy-alert"></div>
        <input type="hidden" id="ep-id">
        <div class="form-row">
          <div class="form-group"><label>Client</label>
            <select id="ep-client">
              ${(clients||[]).map(c=>`<option value="${c.id}">${c.users?.name||c.id}</option>`).join('')}
            </select>
          </div>
          <div class="form-group"><label>Agent</label>
            <select id="ep-agent">
              ${(agents||[]).map(a=>`<option value="${a.id}">${a.name}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Type</label>
            <select id="ep-type"><option>Life</option><option>Health</option><option>Vehicle</option><option>Property</option></select>
          </div>
          <div class="form-group"><label>Premium (৳)</label><input id="ep-premium" type="number" min="0" step="0.01"></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Coverage (৳)</label><input id="ep-coverage" type="number" min="0" step="0.01"></div>
          <div class="form-group"><label>Status</label>
            <select id="ep-status"><option value="active">Active</option><option value="expired">Expired</option><option value="cancelled">Cancelled</option><option value="lapsed">Lapsed</option></select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Start Date</label><input id="ep-start" type="date"></div>
          <div class="form-group"><label>End Date</label><input id="ep-end" type="date"></div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeModal('modal-edit-policy')">Cancel</button>
        <button class="btn btn-primary" onclick="submitEditPolicy()">Save</button>
      </div>
    </div>
  </div>`;
}

function viewPolicyModal() {
  return `
  <div class="modal-overlay hidden" id="modal-view-policy">
    <div class="modal modal-lg">
      <div class="modal-header">
        <h2 class="modal-title">Policy Details</h2>
        <button class="modal-close" onclick="closeModal('modal-view-policy')">✕</button>
      </div>
      <div class="modal-body" id="view-policy-body">Loading…</div>
      <div class="modal-footer"><button class="btn btn-secondary" onclick="closeModal('modal-view-policy')">Close</button></div>
    </div>
  </div>`;
}

function generatePolicyNumber() {
  return 'POL' + Date.now().toString().slice(-7);
}

window.openAddPolicyModal = () => {
  document.getElementById('add-policy-alert').innerHTML = '';
  document.getElementById('ap-start').value = today();
  openModal('modal-add-policy');
};

window.submitAddPolicy = async () => {
  const clientId   = document.getElementById('ap-client').value;
  const agentId    = document.getElementById('ap-agent').value;
  const type       = document.getElementById('ap-type').value;
  const premium    = document.getElementById('ap-premium').value;
  const coverage   = document.getElementById('ap-coverage').value;
  const status     = document.getElementById('ap-status').value;
  const startDate  = document.getElementById('ap-start').value;
  const endDate    = document.getElementById('ap-end').value;
  const alertEl    = document.getElementById('add-policy-alert');

  if (!clientId || !agentId || !premium || !coverage || !startDate || !endDate) {
    alertEl.innerHTML = `<div class="alert alert-error">All fields are required.</div>`; return;
  }
  if (new Date(endDate) <= new Date(startDate)) {
    alertEl.innerHTML = `<div class="alert alert-error">End date must be after start date.</div>`; return;
  }

  const { error } = await dbQuery(() => sb.from('policies').insert({
    policy_number: generatePolicyNumber(),
    client_id: clientId, agent_id: agentId, type,
    premium_amount: premium, coverage_amount: coverage,
    start_date: startDate, end_date: endDate, status,
  }));
  if (error) { alertEl.innerHTML = `<div class="alert alert-error">${error}</div>`; return; }
  closeModal('modal-add-policy');
  showToast('Policy created', 'success');
  window._refreshPolicies();
};

window.viewPolicy = async (id) => {
  openModal('modal-view-policy');
  const bodyEl = document.getElementById('view-policy-body');
  bodyEl.innerHTML = `<div class="flex-center" style="height:100px"><div class="spinner"></div></div>`;
  const { data, error } = await getPolicy(id);
  if (error) { bodyEl.innerHTML = `<div class="alert alert-error">${error}</div>`; return; }
  const { data: claims } = await getClaims({ policyId: id });
  const { data: payments } = await getPayments({ policyId: id });
  bodyEl.innerHTML = `
    <div class="detail-grid" style="margin-bottom:20px">
      <div class="detail-item"><label>Policy Number</label><span class="td-mono">${data.policy_number}</span></div>
      <div class="detail-item"><label>Type</label><span>${data.type}</span></div>
      <div class="detail-item"><label>Client</label><span>${data.clients?.users?.name||'—'}</span></div>
      <div class="detail-item"><label>Agent</label><span>${data.agent?.name||'—'}</span></div>
      <div class="detail-item"><label>Premium</label><span>${fmt(data.premium_amount,'currency')}</span></div>
      <div class="detail-item"><label>Coverage</label><span>${fmt(data.coverage_amount,'currency')}</span></div>
      <div class="detail-item"><label>Start Date</label><span>${fmt(data.start_date,'date')}</span></div>
      <div class="detail-item"><label>End Date</label><span>${fmt(data.end_date,'date')}</span></div>
      <div class="detail-item"><label>Status</label><span>${statusBadge(data.status)}</span></div>
    </div>
    <div class="tab-bar">
      <button class="tab-btn active" onclick="switchTab(this,'tab-claims')">Claims (${(claims||[]).length})</button>
      <button class="tab-btn" onclick="switchTab(this,'tab-payments')">Payments (${(payments||[]).length})</button>
    </div>
    <div id="tab-claims">
      <table><thead><tr><th>Amount</th><th>Date</th><th>Status</th><th>Description</th></tr></thead>
      <tbody>${(claims||[]).map(c=>`<tr><td>${fmt(c.claim_amount,'currency')}</td><td>${fmt(c.claim_date,'date')}</td><td>${statusBadge(c.status)}</td><td>${c.description||'—'}</td></tr>`).join('')||emptyRow(4,'No claims')}</tbody></table>
    </div>
    <div id="tab-payments" class="hidden">
      <table><thead><tr><th>Amount</th><th>Date</th><th>Mode</th><th>Ref #</th></tr></thead>
      <tbody>${(payments||[]).map(p=>`<tr><td>${fmt(p.amount,'currency')}</td><td>${fmt(p.payment_date,'date')}</td><td>${p.payment_mode}</td><td class="td-mono">${p.reference_no||'—'}</td></tr>`).join('')||emptyRow(4,'No payments')}</tbody></table>
    </div>
  `;
};

window.editPolicy = async (id) => {
  const { data, error } = await getPolicy(id);
  if (error) { showToast(error, 'error'); return; }
  document.getElementById('ep-id').value       = data.id;
  document.getElementById('ep-client').value   = data.client_id;
  document.getElementById('ep-agent').value    = data.agent_id;
  document.getElementById('ep-type').value     = data.type;
  document.getElementById('ep-premium').value  = data.premium_amount;
  document.getElementById('ep-coverage').value = data.coverage_amount;
  document.getElementById('ep-status').value   = data.status;
  document.getElementById('ep-start').value    = data.start_date;
  document.getElementById('ep-end').value      = data.end_date;
  document.getElementById('edit-policy-alert').innerHTML = '';
  openModal('modal-edit-policy');
};

window.submitEditPolicy = async () => {
  const id       = document.getElementById('ep-id').value;
  const clientId = document.getElementById('ep-client').value;
  const agentId  = document.getElementById('ep-agent').value;
  const type     = document.getElementById('ep-type').value;
  const premium  = document.getElementById('ep-premium').value;
  const coverage = document.getElementById('ep-coverage').value;
  const status   = document.getElementById('ep-status').value;
  const start    = document.getElementById('ep-start').value;
  const end      = document.getElementById('ep-end').value;
  const alertEl  = document.getElementById('edit-policy-alert');

  if (new Date(end) <= new Date(start)) {
    alertEl.innerHTML = `<div class="alert alert-error">End date must be after start date.</div>`; return;
  }
  const { error } = await dbQuery(() => sb.from('policies').update({
    client_id: clientId, agent_id: agentId, type,
    premium_amount: premium, coverage_amount: coverage,
    status, start_date: start, end_date: end, updated_at: new Date().toISOString()
  }).eq('id', id));
  if (error) { alertEl.innerHTML = `<div class="alert alert-error">${error}</div>`; return; }
  closeModal('modal-edit-policy');
  showToast('Policy updated', 'success');
  window._refreshPolicies();
};

window.cancelPolicy = async (id) => {
  showConfirm('Cancel Policy', 'Cancelling this policy will also reject all pending claims linked to it.', async () => {
    const { error: pe } = await dbQuery(() => sb.from('policies').update({ status: 'cancelled', updated_at: new Date().toISOString() }).eq('id', id));
    if (!pe) await dbQuery(() => sb.from('claims').update({ status: 'rejected' }).eq('policy_id', id).eq('status', 'pending'));
    if (pe) { showToast(pe, 'error'); return; }
    showToast('Policy cancelled', 'success');
    window._refreshPolicies();
  });
};

// ================================================================
//  CLAIMS
// ================================================================
async function renderClaims(el) {
  if (!canDo('manageClaims') && !canDo('viewOwnClaims')) { el.innerHTML = accessDenied(); return; }

  let statusFilter = '';

  const refresh = async () => {
    const tbody = document.getElementById('claims-tbody');
    if (!tbody) return;
    tbody.innerHTML = loadingRow(7);
    const { data, error } = await getClaims({ status: statusFilter });
    if (error) { tbody.innerHTML = `<tr><td colspan="7"><div class="alert alert-error">${error}</div></td></tr>`; return; }
    tbody.innerHTML = (data || []).length
      ? data.map(c => `
        <tr>
          <td class="td-mono">${c.policies?.policy_number || '—'}</td>
          <td class="td-main">${c.policies?.clients?.users?.name || '—'}</td>
          <td>${c.policies?.type || '—'}</td>
          <td>${fmt(c.claim_amount, 'currency')}</td>
          <td>${fmt(c.claim_date, 'date')}</td>
          <td>${statusBadge(c.status)}</td>
          <td>
            <div style="display:flex;gap:6px">
              <button class="btn btn-secondary btn-sm" onclick="viewClaim(${c.id})">View</button>
              ${(canDo('approveClaims') && c.status === 'pending') ? `
                <button class="btn btn-primary btn-sm" onclick="updateClaimStatus(${c.id},'approved')">Approve</button>
                <button class="btn btn-danger btn-sm" onclick="updateClaimStatus(${c.id},'rejected')">Reject</button>
              ` : ''}
            </div>
          </td>
        </tr>
      `).join('')
      : emptyRow(7);
  };

  el.innerHTML = `
    <div class="card">
      <div class="card-header">
        <span class="card-title">Claims</span>
        <div class="card-actions">
          <select class="filter-select" onchange="window._claimStatus=this.value;window._refreshClaims()">
            <option value="">All Status</option>
            <option>pending</option><option>approved</option><option>rejected</option>
          </select>
          ${canDo('submitClaim') ? `<button class="btn btn-primary" onclick="openSubmitClaimModal()">+ Submit Claim</button>` : ''}
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Policy #</th><th>Client</th><th>Type</th><th>Amount</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody id="claims-tbody">${loadingRow(7)}</tbody>
        </table>
      </div>
    </div>
    ${submitClaimModal()}
    ${viewClaimModal()}
  `;

  window._claimStatus = '';
  window._refreshClaims = refresh;
  await refresh();
}

function submitClaimModal() {
  return `
  <div class="modal-overlay hidden" id="modal-submit-claim">
    <div class="modal">
      <div class="modal-header">
        <h2 class="modal-title">Submit Claim</h2>
        <button class="modal-close" onclick="closeModal('modal-submit-claim')">✕</button>
      </div>
      <div class="modal-body">
        <div id="submit-claim-alert"></div>
        <div class="form-group"><label>Policy *</label>
          <select id="sc-policy"><option value="">Loading policies…</option></select>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Claim Amount (৳) *</label><input id="sc-amount" type="number" min="0" step="0.01" placeholder="0.00"></div>
          <div class="form-group"><label>Claim Date *</label><input id="sc-date" type="date"></div>
        </div>
        <div class="form-group"><label>Description *</label><textarea id="sc-desc" placeholder="Describe the claim in detail…"></textarea></div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeModal('modal-submit-claim')">Cancel</button>
        <button class="btn btn-primary" onclick="submitClaim()">Submit Claim</button>
      </div>
    </div>
  </div>`;
}

function viewClaimModal() {
  return `
  <div class="modal-overlay hidden" id="modal-view-claim">
    <div class="modal">
      <div class="modal-header">
        <h2 class="modal-title">Claim Details</h2>
        <button class="modal-close" onclick="closeModal('modal-view-claim')">✕</button>
      </div>
      <div class="modal-body" id="view-claim-body">Loading…</div>
      <div class="modal-footer"><button class="btn btn-secondary" onclick="closeModal('modal-view-claim')">Close</button></div>
    </div>
  </div>`;
}

window.openSubmitClaimModal = async () => {
  document.getElementById('submit-claim-alert').innerHTML = '';
  document.getElementById('sc-date').value = today();
  ['sc-amount','sc-desc'].forEach(id => document.getElementById(id).value = '');
  openModal('modal-submit-claim');
  // Load active policies for this client
  const { data } = await getPolicies({ status: 'active' });
  const sel = document.getElementById('sc-policy');
  sel.innerHTML = (data||[]).length
    ? `<option value="">Select policy…</option>` + data.map(p=>`<option value="${p.id}">${p.policy_number} — ${p.type}</option>`).join('')
    : `<option value="">No active policies available</option>`;
};

window.submitClaim = async () => {
  const policyId = document.getElementById('sc-policy').value;
  const amount   = document.getElementById('sc-amount').value;
  const date     = document.getElementById('sc-date').value;
  const desc     = document.getElementById('sc-desc').value.trim();
  const alertEl  = document.getElementById('submit-claim-alert');

  if (!policyId || !amount || !date || !desc) {
    alertEl.innerHTML = `<div class="alert alert-error">All fields are required.</div>`; return;
  }

  // Business rule: check if pending claim already exists for this policy
  const { data: existing } = await dbQuery(() => sb.from('claims').select('id').eq('policy_id', policyId).eq('status', 'pending').limit(1));
  if (existing && existing.length > 0) {
    alertEl.innerHTML = `<div class="alert alert-error">A pending claim already exists for this policy. Please wait for it to be resolved.</div>`; return;
  }

  // Business rule: check coverage limit
  const { data: policy } = await dbQuery(() => sb.from('policies').select('coverage_amount').eq('id', policyId).single());
  if (policy && parseFloat(amount) > parseFloat(policy.coverage_amount)) {
    alertEl.innerHTML = `<div class="alert alert-error">Claim amount exceeds policy coverage of ${fmt(policy.coverage_amount,'currency')}.</div>`; return;
  }

  const { error } = await dbQuery(() => sb.from('claims').insert({
    policy_id: policyId, claim_amount: amount, claim_date: date, description: desc, status: 'pending'
  }));
  if (error) { alertEl.innerHTML = `<div class="alert alert-error">${error}</div>`; return; }
  closeModal('modal-submit-claim');
  showToast('Claim submitted successfully', 'success');
  window._refreshClaims();
};

window.viewClaim = async (id) => {
  openModal('modal-view-claim');
  const bodyEl = document.getElementById('view-claim-body');
  bodyEl.innerHTML = `<div class="flex-center" style="height:100px"><div class="spinner"></div></div>`;
  const { data, error } = await dbQuery(() =>
    sb.from('claims').select('*, policies(policy_number,type,coverage_amount, clients(users!clients_user_id_fkey(name))), reviewer:users!claims_reviewed_by_fkey(name)').eq('id',id).single()
  );
  if (error) { bodyEl.innerHTML = `<div class="alert alert-error">${error}</div>`; return; }
  bodyEl.innerHTML = `
    <div class="detail-grid">
      <div class="detail-item"><label>Policy</label><span class="td-mono">${data.policies?.policy_number||'—'}</span></div>
      <div class="detail-item"><label>Policy Type</label><span>${data.policies?.type||'—'}</span></div>
      <div class="detail-item"><label>Client</label><span>${data.policies?.clients?.users?.name||'—'}</span></div>
      <div class="detail-item"><label>Claim Amount</label><span>${fmt(data.claim_amount,'currency')}</span></div>
      <div class="detail-item"><label>Coverage Limit</label><span>${fmt(data.policies?.coverage_amount,'currency')}</span></div>
      <div class="detail-item"><label>Claim Date</label><span>${fmt(data.claim_date,'date')}</span></div>
      <div class="detail-item"><label>Status</label><span>${statusBadge(data.status)}</span></div>
      <div class="detail-item"><label>Reviewed By</label><span>${data.reviewer?.name||'—'}</span></div>
      <div class="detail-item"><label>Reviewed At</label><span>${fmt(data.reviewed_at,'datetime')}</span></div>
    </div>
    <div class="divider"></div>
    <div class="form-group"><label style="font-size:.72rem;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-3)">Description</label>
      <p style="color:var(--ink-2);line-height:1.6;margin-top:6px">${data.description||'—'}</p>
    </div>
  `;
};

window.updateClaimStatus = async (id, newStatus) => {
  const action = newStatus === 'approved' ? 'Approve' : 'Reject';
  showConfirm(`${action} Claim`, `Are you sure you want to ${action.toLowerCase()} this claim?`, async () => {
    const { error } = await dbQuery(() => sb.from('claims').update({
      status: newStatus,
      reviewed_by: store.profile?.id || null,
      reviewed_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    }).eq('id', id));
    if (error) { showToast(error, 'error'); return; }
    showToast(`Claim ${newStatus}`, 'success');
    window._refreshClaims();
  });
};

// ================================================================
//  PAYMENTS
// ================================================================
async function renderPayments(el) {
  if (!canDo('managePayments') && !canDo('viewOwnPayments')) { el.innerHTML = accessDenied(); return; }

  let modeFilter = '';

  const refresh = async () => {
    const tbody = document.getElementById('payments-tbody');
    if (!tbody) return;
    tbody.innerHTML = loadingRow(6);
    const { data, error } = await getPayments({ paymentMode: modeFilter });
    if (error) { tbody.innerHTML = `<tr><td colspan="6"><div class="alert alert-error">${error}</div></td></tr>`; return; }
    tbody.innerHTML = (data||[]).length
      ? data.map(p=>`
        <tr>
          <td class="td-mono">${p.policies?.policy_number||'—'}</td>
          <td class="td-main">${p.policies?.clients?.users?.name||'—'}</td>
          <td>${fmt(p.amount,'currency')}</td>
          <td>${fmt(p.payment_date,'date')}</td>
          <td>${p.payment_mode}</td>
          <td class="td-mono text-muted">${p.reference_no||'—'}</td>
        </tr>
      `).join('')
      : emptyRow(6);
  };

  el.innerHTML = `
    <div class="card">
      <div class="card-header">
        <span class="card-title">Payment Records</span>
        <div class="card-actions">
          <select class="filter-select" onchange="window._paymentMode=this.value;window._refreshPayments()">
            <option value="">All Modes</option>
            <option>Cash</option><option>Card</option><option>Online</option>
          </select>
          ${canDo('managePayments') ? `<button class="btn btn-primary" onclick="openRecordPaymentModal()">+ Record Payment</button>` : ''}
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Policy #</th><th>Client</th><th>Amount</th><th>Date</th><th>Mode</th><th>Reference</th></tr></thead>
          <tbody id="payments-tbody">${loadingRow(6)}</tbody>
        </table>
      </div>
    </div>
    ${recordPaymentModal()}
  `;

  window._paymentMode = '';
  window._refreshPayments = refresh;
  await refresh();
}

function recordPaymentModal() {
  return `
  <div class="modal-overlay hidden" id="modal-record-payment">
    <div class="modal">
      <div class="modal-header">
        <h2 class="modal-title">Record Payment</h2>
        <button class="modal-close" onclick="closeModal('modal-record-payment')">✕</button>
      </div>
      <div class="modal-body">
        <div id="record-payment-alert"></div>
        <div class="form-group"><label>Policy *</label>
          <select id="rp-policy"><option value="">Loading…</option></select>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Amount (৳) *</label><input id="rp-amount" type="number" min="0" step="0.01" placeholder="0.00"></div>
          <div class="form-group"><label>Payment Date *</label><input id="rp-date" type="date"></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Payment Mode *</label>
            <select id="rp-mode"><option>Cash</option><option>Card</option><option>Online</option></select>
          </div>
          <div class="form-group"><label>Reference No</label><input id="rp-ref" type="text" placeholder="TXN-…"></div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeModal('modal-record-payment')">Cancel</button>
        <button class="btn btn-primary" onclick="submitPayment()">Record Payment</button>
      </div>
    </div>
  </div>`;
}

window.openRecordPaymentModal = async () => {
  document.getElementById('record-payment-alert').innerHTML = '';
  document.getElementById('rp-date').value = today();
  ['rp-amount','rp-ref'].forEach(id => document.getElementById(id).value = '');
  openModal('modal-record-payment');
  const { data } = await getPolicies({ status: 'active' });
  const sel = document.getElementById('rp-policy');
  sel.innerHTML = (data||[]).length
    ? `<option value="">Select policy…</option>` + data.map(p=>`<option value="${p.id}">${p.policy_number} — ${p.clients?.users?.name||''}</option>`).join('')
    : `<option value="">No active policies</option>`;
};

window.submitPayment = async () => {
  const policyId = document.getElementById('rp-policy').value;
  const amount   = document.getElementById('rp-amount').value;
  const date     = document.getElementById('rp-date').value;
  const mode     = document.getElementById('rp-mode').value;
  const ref      = document.getElementById('rp-ref').value.trim() || null;
  const alertEl  = document.getElementById('record-payment-alert');

  if (!policyId || !amount || !date) {
    alertEl.innerHTML = `<div class="alert alert-error">Policy, amount and date are required.</div>`; return;
  }

  const { error } = await dbQuery(() => sb.from('payments').insert({
    policy_id: policyId, amount, payment_date: date,
    payment_mode: mode, reference_no: ref,
    recorded_by: store.profile?.id || null
  }));
  if (error) { alertEl.innerHTML = `<div class="alert alert-error">${error}</div>`; return; }
  closeModal('modal-record-payment');
  showToast('Payment recorded', 'success');
  window._refreshPayments();
};

// ================================================================
//  REPORTS
// ================================================================
async function renderReports(el) {
  if (!canDo('viewReports')) { el.innerHTML = accessDenied(); return; }

  const [clientRes, policyRes, claimRes, paymentRes] = await Promise.all([
    dbQuery(() => sb.from('clients').select('status')),
    dbQuery(() => sb.from('policies').select('type,status')),
    dbQuery(() => sb.from('claims').select('status,claim_amount')),
    dbQuery(() => sb.from('payments').select('amount,payment_date,payment_mode')),
  ]);

  const clients  = clientRes.data  || [];
  const policies = policyRes.data  || [];
  const claims   = claimRes.data   || [];
  const payments = paymentRes.data || [];

  const totalRevenue = payments.reduce((s,p)=>s+parseFloat(p.amount||0),0);
  const totalClaims  = claims.reduce((s,c)=>s+parseFloat(c.claim_amount||0),0);
  const approvedClaims = claims.filter(c=>c.status==='approved').reduce((s,c)=>s+parseFloat(c.claim_amount||0),0);

  const policyByType = {};
  policies.forEach(p=>{ policyByType[p.type]=(policyByType[p.type]||0)+1; });

  const claimByStatus = { pending:0, approved:0, rejected:0 };
  claims.forEach(c=>{ if(claimByStatus[c.status]!==undefined) claimByStatus[c.status]++; });

  const payByMode = {};
  payments.forEach(p=>{ payByMode[p.payment_mode]=(payByMode[p.payment_mode]||0)+parseFloat(p.amount||0); });

  el.innerHTML = `
    <div class="stats-grid">
      ${statCard('Total Clients',    clients.length, '🧑‍💼', 'blue')}
      ${statCard('Total Policies',   policies.length, '📋', 'green')}
      ${statCard('Total Claims Value', fmt(totalClaims,'currency'), '🗂', 'orange')}
      ${statCard('Revenue Collected', fmt(totalRevenue,'currency'), '💰', 'green')}
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px">
      <div class="card">
        <div class="card-header"><span class="card-title">Policies by Type</span></div>
        <div class="card-body">
          ${Object.entries(policyByType).map(([type,count])=>`
            <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--border)">
              <span style="font-weight:500">${type}</span>
              <div style="display:flex;align-items:center;gap:12px">
                <div style="width:120px;height:6px;background:var(--surface-2);border-radius:3px">
                  <div style="width:${Math.round(count/policies.length*100)}%;height:100%;background:var(--accent);border-radius:3px"></div>
                </div>
                <span class="text-muted">${count}</span>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-header"><span class="card-title">Claims by Status</span></div>
        <div class="card-body">
          ${Object.entries(claimByStatus).map(([status,count])=>`
            <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--border)">
              ${statusBadge(status)}
              <div style="display:flex;align-items:center;gap:12px">
                <div style="width:120px;height:6px;background:var(--surface-2);border-radius:3px">
                  <div style="width:${claims.length?Math.round(count/claims.length*100):0}%;height:100%;background:var(--accent);border-radius:3px"></div>
                </div>
                <span class="text-muted">${count}</span>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-header"><span class="card-title">Revenue by Payment Mode</span></div>
        <div class="card-body">
          ${Object.entries(payByMode).map(([mode,amount])=>`
            <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--border)">
              <span style="font-weight:500">${mode}</span>
              <span>${fmt(amount,'currency')}</span>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-header"><span class="card-title">Policy Status Summary</span></div>
        <div class="card-body">
          ${['active','expired','cancelled','lapsed'].map(s=>{
            const count = policies.filter(p=>p.status===s).length;
            return `
              <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--border)">
                ${statusBadge(s)}
                <div style="display:flex;align-items:center;gap:12px">
                  <div style="width:120px;height:6px;background:var(--surface-2);border-radius:3px">
                    <div style="width:${policies.length?Math.round(count/policies.length*100):0}%;height:100%;background:var(--accent);border-radius:3px"></div>
                  </div>
                  <span class="text-muted">${count}</span>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </div>
  `;
}

// ================================================================
//  PROFILE MODAL
// ================================================================
window.showProfileModal = () => {
  const p = store.profile;
  document.getElementById('profile-body').innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:8px;margin-bottom:24px">
      <div class="user-avatar" style="width:64px;height:64px;font-size:1.4rem;background:var(--accent)">${initials(p?.name||'U')}</div>
      <div style="font-weight:600;font-size:1.05rem">${p?.name||'—'}</div>
      <div>${statusBadge(store.role)}</div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Full Name</label><input id="pf-name" type="text" value="${p?.name||''}"></div>
      <div class="form-group"><label>Email</label><input type="email" value="${p?.email||''}" disabled style="opacity:.6"></div>
    </div>
    <div id="profile-alert"></div>
  `;
  openModal('modal-profile');
};

window.saveProfile = async () => {
  const name = document.getElementById('pf-name').value.trim();
  const alertEl = document.getElementById('profile-alert');
  if (!name) { alertEl.innerHTML = `<div class="alert alert-error">Name cannot be empty.</div>`; return; }
  const { error } = await dbQuery(() => sb.from('users').update({ name, updated_at: new Date().toISOString() }).eq('id', store.profile.id));
  if (error) { alertEl.innerHTML = `<div class="alert alert-error">${error}</div>`; return; }
  store.profile.name = name;
  document.querySelector('.user-name').textContent = name;
  document.querySelectorAll('.user-avatar').forEach(el => { if(el.closest('.sidebar-bottom')||el.closest('.topbar')) el.textContent = initials(name); });
  closeModal('modal-profile');
  showToast('Profile updated', 'success');
};

// ================================================================
//  HELPERS
// ================================================================
window.switchTab = (btn, tabId) => {
  btn.closest('.modal-body, .main-content, .card-body').querySelectorAll('[id^="tab-"]').forEach(t=>t.classList.add('hidden'));
  btn.closest('.modal-body, .main-content, .card-body').querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
  document.getElementById(tabId)?.classList.remove('hidden');
  btn.classList.add('active');
};

function showConfirm(title, msg, onOk) {
  document.getElementById('confirm-title').textContent = title;
  document.getElementById('confirm-msg').textContent   = msg;
  const btn = document.getElementById('confirm-ok');
  const newBtn = btn.cloneNode(true);
  btn.parentNode.replaceChild(newBtn, btn);
  newBtn.addEventListener('click', () => { closeModal('modal-confirm'); onOk(); });
  openModal('modal-confirm');
}

window.globalSearch = (value) => {
  if (document.getElementById('clients-tbody')) window._clientSearch?.(value);
};

function accessDenied() {
  return `<div class="card"><div class="card-body"><div class="empty-state">
    <div class="empty-icon">🔒</div>
    <h3>Access Denied</h3>
    <p>You don't have permission to view this section.</p>
  </div></div></div>`;
}

window.doLogout = logout;
window.navigate = navigate;
window.openModal = openModal;
window.closeModal = closeModal;

// ── Start ──────────────────────────────────────────────────────
boot();
