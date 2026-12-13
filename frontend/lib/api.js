const BASE_URL = '';

function buildHeaders(role) {
  return {
    'Content-Type': 'application/json',
    'X-User-Role': role,
  };
}

export async function fetchOverview(horizon = 14) {
  const res = await fetch(`${BASE_URL}/api/overview?horizon_days=${horizon}`);
  if (!res.ok) throw new Error('Failed to load overview');
  return res.json();
}

export async function fetchInventory(
  status = 'all',
  category = 'all',
  horizon = 14,
  warehouse = 'all',
  search = ''
) {
  const params = new URLSearchParams({ horizon_days: String(horizon) });
  if (status !== 'all') params.set('status', status);
  if (category !== 'all') params.set('category', category);
  if (warehouse !== 'all') params.set('warehouse', warehouse);
  if (search.trim()) params.set('search', search.trim());
  const res = await fetch(`${BASE_URL}/api/inventory?${params.toString()}`);
  if (!res.ok) throw new Error('Failed to load inventory');
  return res.json();
}

export async function fetchForecast(sku, horizon = 14) {
  const res = await fetch(`${BASE_URL}/api/forecast/${encodeURIComponent(sku)}?horizon_days=${horizon}`);
  if (!res.ok) throw new Error('Failed to load forecast');
  return res.json();
}

export async function fetchDailyBrief(horizon = 14) {
  const res = await fetch(`${BASE_URL}/api/brief?horizon_days=${horizon}`);
  if (!res.ok) throw new Error('Failed to generate daily brief');
  return res.json();
}

export async function fetchPurchaseOrders() {
  const res = await fetch(`${BASE_URL}/api/purchase-orders`);
  if (!res.ok) throw new Error('Failed to load purchase orders');
  return res.json();
}

export async function createPurchaseOrder(sku, quantity, reason, role) {
  const res = await fetch(`${BASE_URL}/api/purchase-orders`, {
    method: 'POST',
    headers: buildHeaders(role),
    body: JSON.stringify({ sku, quantity, reason }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to draft PO');
  return data;
}

export async function updatePurchaseOrderStatus(id, status, role) {
  const res = await fetch(`${BASE_URL}/api/purchase-orders/${id}`, {
    method: 'PATCH',
    headers: buildHeaders(role),
    body: JSON.stringify({ status }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to update PO');
  return data;
}

export async function draftSupplierEmail(poId) {
  const res = await fetch(`${BASE_URL}/api/purchase-orders/${poId}/email`, {
    method: 'POST',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to draft supplier email');
  return data;
}

export async function fetchAuditLogs(role) {
  const res = await fetch(`${BASE_URL}/api/audit-logs`, {
    headers: { 'X-User-Role': role },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to load audit logs');
  return data;
}

export async function sendChatMessage(message, role, history = [], groqKey = '') {
  const reqHeaders = buildHeaders(role);
  if (groqKey.trim()) {
    reqHeaders['X-Groq-Api-Key'] = groqKey.trim();
  }
  const res = await fetch(`${BASE_URL}/api/chat`, {
    method: 'POST',
    headers: reqHeaders,
    body: JSON.stringify({ message, history }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Chat request failed');
  return data;
}

export async function uploadCsvFile(file, role) {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${BASE_URL}/api/ingest/csv`, {
    method: 'POST',
    headers: { 'X-User-Role': role },
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'CSV upload failed');
  return data;
}


export async function loginUser(email, password) {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Invalid credentials');
  return data;
}

export async function registerUser({ full_name, email, password, role, title }) {
  const res = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ full_name, email, password, role, title }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Registration failed');
  return data;
}

const SESSION_KEY = 'inventory_assistant_user';

export function getStoredUser() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

export function clearStoredUser() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(SESSION_KEY);
}


export function formatINR(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatIST(isoString) {
  if (!isoString) return '';
  try {
    const d = new Date(isoString);
    return (
      new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }).format(d) + ' IST'
    );
  } catch {
    return isoString;
  }
}
