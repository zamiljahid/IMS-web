// ================================================================
//  IMS Core — Supabase client, auth, router, utilities
// ================================================================

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

// ── Supabase Config ─────────────────────────────────────────────
const SUPABASE_URL = 'https://eldxzlcyqlxcruyilyrs.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVsZHh6bGN5cWx4Y3J1eWlseXJzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxNTQ1NTgsImV4cCI6MjA5NDczMDU1OH0.XRDEKDrRwJUMz09Oi4BO9Yxw4BsJ2G0C8MVHnw52vOo'; // Replace with your actual anon key from Supabase dashboard → Project Settings → API

const SESSION_KEY = 'ims_user_session';

export const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ── Session Store ───────────────────────────────────────────────
export const store = {
  user: null,
  role: null,
  profile: null,
};

function mapRoleIdToName(roleId) {
  switch (Number(roleId)) {
    case 1: return 'admin';
    case 2: return 'agent';
    case 3: return 'client';
    default: return 'client';
  }
}

function getStoredSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
  } catch {
    return null;
  }
}

function setStoredSession(session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

function clearStoredSession() {
  localStorage.removeItem(SESSION_KEY);
}

// ── Auth ────────────────────────────────────────────────────────
export async function login(email, password) {
  try {
    const { data, error } = await sb
      .from('users')
      .select('id,email,is_active,roles(name)')
      .eq('email', email)
      .eq('password', password)
      .single();

    if (error) throw error;
    if (!data.is_active) throw new Error('Account is deactivated.');

    setStoredSession({ id: data.id, email: data.email });
    await loadUserProfile({ email: data.email });
    return { success: true };
  } catch (err) {
    return { success: false, message: friendlyError(err) };
  }
}

export async function logout() {
  try {
    await sb.auth.signOut();
    clearStoredSession();
    store.user = null;
    store.role = null;
    store.profile = null;
    window.location.href = 'index.html';
  } catch (err) {
    showToast('Logout failed: ' + friendlyError(err), 'error');
  }
}

export async function loadUserProfile(authUser) {
  try {
    const { data, error } = await sb
      .from('users')
      .select('*, roles(name)')
      .eq('email', authUser.email)
      .single();
    if (error) throw error;
    store.user = authUser;
    store.profile = data;
    const roleName = data.roles?.name || mapRoleIdToName(data.role_id) || 'client';
    store.role = String(roleName).trim().toLowerCase();
    console.debug('IMS loadUserProfile:', { email: authUser.email, role: store.role, roleName, role_id: data.role_id });
  } catch (err) {
    console.error('Profile load error:', err);
    throw new Error('Could not load user profile. ' + friendlyError(err));
  }
}

export async function requireAuth() {
  try {
    const { data: { session }, error } = await sb.auth.getSession();
    if (error) throw error;

    const savedSession = getStoredSession();
    if (!session && !savedSession?.email) {
      window.location.href = 'index.html';
      return false;
    }

    const userEmail = savedSession?.email ?? session.user.email;
    await loadUserProfile({ email: userEmail });
    return true;
  } catch (err) {
    console.error('Auth check failed:', err);
    window.location.href = 'index.html';
    return false;
  }
}

// ── Role Guards ─────────────────────────────────────────────────
export function requireRole(...roles) {
  const currentRole = String(store.role || 'client').trim().toLowerCase();
  const normalizedRoles = roles.map(r => String(r || '').trim().toLowerCase());
  if (!normalizedRoles.includes(currentRole)) {
    showToast('Access denied — insufficient permissions.', 'error');
    return false;
  }
  return true;
}

export function canDo(action) {
  const role = String(store.role || 'client').trim().toLowerCase();
  const perms = {
    admin:  ['manageUsers','manageClients','managePolicies','manageClaims','managePayments','viewReports','approveClaims'],
    agent:  ['manageClients','managePolicies','manageClaims','managePayments','viewReports'],
    client: ['viewOwnPolicies','viewOwnClaims','viewOwnPayments','submitClaim','updateProfile'],
  };
  return (perms[role] || []).includes(action);
}

// ── DB Helpers (with RLS-aware queries) ─────────────────────────
export async function dbQuery(fn) {
  try {
    const result = await fn();
    if (result.error) throw result.error;
    return { data: result.data, count: result.count, error: null };
  } catch (err) {
    console.error('DB error:', err);
    return { data: null, count: 0, error: friendlyError(err) };
  }
}

// Clients
export async function getClients(search = '') {
  return dbQuery(() => {
    let q = sb.from('clients')
      .select('*, users!clients_user_id_fkey(id,name,email,is_active)', { count: 'exact' });
    // Agents only see their clients via policies; admin sees all
    // RLS on DB handles row filtering — this is the view-layer filter
    if (search) q = q.ilike('users.name', `%${search}%`);
    return q.order('id');
  });
}

export async function getClient(id) {
  return dbQuery(() =>
    sb.from('clients')
      .select('*, users!clients_user_id_fkey(id,name,email,is_active,roles(name))')
      .eq('id', id)
      .single()
  );
}

// Policies
export async function getPolicies(filters = {}) {
  return dbQuery(() => {
    let q = sb.from('policies')
      .select(`
        *,
        clients(id, users!clients_user_id_fkey(name,email)),
        agent:users!policies_agent_id_fkey(id,name)
      `, { count: 'exact' });
    if (filters.status)    q = q.eq('status', filters.status);
    if (filters.type)      q = q.eq('type', filters.type);
    if (filters.clientId)  q = q.eq('client_id', filters.clientId);
    if (filters.agentId)   q = q.eq('agent_id', filters.agentId);
    if (filters.search)    q = q.ilike('policy_number', `%${filters.search}%`);
    // Clients only see their own
    if (store.role === 'client' && store.profile) {
      q = q.eq('client_id', store.profile.id);
    }
    return q.order('created_at', { ascending: false });
  });
}

export async function getPolicy(id) {
  return dbQuery(() =>
    sb.from('policies')
      .select(`*, clients(id, phone, users!clients_user_id_fkey(name,email)), agent:users!policies_agent_id_fkey(id,name,email)`)
      .eq('id', id)
      .single()
  );
}

// Claims
export async function getClaims(filters = {}) {
  return dbQuery(() => {
    let q = sb.from('claims')
      .select(`
        *,
        policies(id, policy_number, type, client_id,
          clients(users!clients_user_id_fkey(name))),
        reviewer:users!claims_reviewed_by_fkey(id,name)
      `, { count: 'exact' });
    if (filters.status)   q = q.eq('status', filters.status);
    if (filters.policyId) q = q.eq('policy_id', filters.policyId);
    // Clients only see their own claims
    if (store.role === 'client' && store.profile) {
      q = q.eq('policies.client_id', store.profile.id);
    }
    return q.order('created_at', { ascending: false });
  });
}

// Payments
export async function getPayments(filters = {}) {
  return dbQuery(() => {
    let q = sb.from('payments')
      .select(`
        *,
        policies(id, policy_number, type,
          clients(users!clients_user_id_fkey(name))),
        recorder:users!payments_recorded_by_fkey(id,name)
      `, { count: 'exact' });
    if (filters.policyId)    q = q.eq('policy_id', filters.policyId);
    if (filters.paymentMode) q = q.eq('payment_mode', filters.paymentMode);
    if (store.role === 'client' && store.profile) {
      q = q.eq('policies.client_id', store.profile.id);
    }
    return q.order('payment_date', { ascending: false });
  });
}

// Users (admin only)
export async function getUsers(filters = {}) {
  return dbQuery(() => {
    let q = sb.from('users')
      .select('*, roles(name)', { count: 'exact' });
    if (filters.roleId) q = q.eq('role_id', filters.roleId);
    if (filters.search) q = q.ilike('name', `%${filters.search}%`);
    return q.order('created_at', { ascending: false });
  });
}

export async function getRoles() {
  return dbQuery(() => sb.from('roles').select('*').order('id'));
}

// Dashboard stats
export async function getDashboardStats() {
  try {
    const [clients, activePolicies, pendingClaims, revenue] = await Promise.all([
      sb.from('clients').select('id', { count: 'exact', head: true }),
      sb.from('policies').select('id', { count: 'exact', head: true }).eq('status', 'active'),
      sb.from('claims').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      sb.from('payments').select('amount'),
    ]);
    const totalRevenue = (revenue.data || []).reduce((s, p) => s + parseFloat(p.amount || 0), 0);
    return {
      totalClients:    clients.count   ?? 0,
      activePolicies:  activePolicies.count ?? 0,
      pendingClaims:   pendingClaims.count  ?? 0,
      totalRevenue,
    };
  } catch (err) {
    console.error('Stats error:', err);
    return { totalClients: 0, activePolicies: 0, pendingClaims: 0, totalRevenue: 0 };
  }
}

// ── Utilities ────────────────────────────────────────────────────
export function friendlyError(err) {
  if (!err) return 'Unknown error';
  const msg = err.message || err.toString();
  if (msg.includes('duplicate key')) return 'A record with this value already exists.';
  if (msg.includes('foreign key'))   return 'Referenced record does not exist.';
  if (msg.includes('not-null'))      return 'Required field is missing.';
  if (msg.includes('JWT'))           return 'Session expired. Please log in again.';
  if (msg.includes('Invalid login')) return 'Invalid email or password.';
  if (msg.includes('NetworkError') || msg.includes('fetch')) return 'Network error. Check your connection.';
  return msg;
}

export function fmt(val, type = 'text') {
  if (val == null || val === '') return '—';
  switch (type) {
    case 'currency': return '৳ ' + Number(val).toLocaleString('en-BD', { minimumFractionDigits: 2 });
    case 'date':     return new Date(val).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    case 'datetime': return new Date(val).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    default:         return val;
  }
}

export function initials(name = '') {
  return name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

export function statusBadge(status) {
  const map = {
    active: 'badge-active', expired: 'badge-expired', cancelled: 'badge-cancelled',
    lapsed: 'badge-lapsed', pending: 'badge-pending', approved: 'badge-approved',
    rejected: 'badge-rejected', paid: 'badge-paid', due: 'badge-due',
    admin: 'badge-admin', agent: 'badge-agent', client: 'badge-client',
  };
  return `<span class="badge ${map[status] || ''}">${status}</span>`;
}

// ── Toast ─────────────────────────────────────────────────────────
export function showToast(message, type = 'success') {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const icons = { success: '✓', error: '✕', warning: '⚠' };
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<span class="toast-icon">${icons[type] || '•'}</span><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => toast.style.opacity = '0', 3200);
  setTimeout(() => toast.remove(), 3500);
}

// ── Modal helpers ─────────────────────────────────────────────────
export function openModal(id) { document.getElementById(id)?.classList.remove('hidden'); }
export function closeModal(id) { document.getElementById(id)?.classList.add('hidden'); }

export function confirm(message) {
  return window.confirm(message);
}

// ── Loading overlay ───────────────────────────────────────────────
export function showLoader(msg = 'Loading…') {
  let el = document.getElementById('page-loader');
  if (!el) {
    el = document.createElement('div');
    el.id = 'page-loader';
    el.className = 'page-loader';
    el.innerHTML = `<div class="spinner"></div><p style="color:var(--ink-3);font-size:.875rem">${msg}</p>`;
    document.body.appendChild(el);
  }
  el.classList.remove('hidden');
}
export function hideLoader() {
  document.getElementById('page-loader')?.classList.add('hidden');
}

// ── Table helpers ─────────────────────────────────────────────────
export function loadingRow(cols) {
  return `<tr class="loading-row"><td colspan="${cols}"><div class="spinner"></div></td></tr>`;
}
export function emptyRow(cols, msg = 'No records found') {
  return `<tr><td colspan="${cols}"><div class="empty-state"><div class="empty-icon">📭</div><h3>${msg}</h3><p>Try adjusting your filters.</p></div></td></tr>`;
}

// ── Date helpers ──────────────────────────────────────────────────
export function today() { return new Date().toISOString().split('T')[0]; }

// ── Policy status auto-update ─────────────────────────────────────
export function computePolicyStatus(policy) {
  const now = new Date();
  const end = new Date(policy.end_date);
  if (policy.status === 'cancelled') return 'cancelled';
  if (end < now) return 'expired';
  return 'active';
}