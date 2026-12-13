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

export async function fetchInventory(status = 'all', category = 'all', horizon = 14) {
  const params = new URLSearchParams({ horizon_days: String(horizon) });
  if (status !== 'all') params.set('status', status);
  if (category !== 'all') params.set('category', category);
  const res = await fetch(`${BASE_URL}/api/inventory?${params.toString()}`);
  if (!res.ok) throw new Error('Failed to load inventory');
  return res.json();
}

export async function fetchForecast(sku, horizon = 14) {
  const res = await fetch(`${BASE_URL}/api/forecast/${encodeURIComponent(sku)}?horizon_days=${horizon}`);
  if (!res.ok) throw new Error('Failed to load forecast');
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

export async function sendChatMessage(message, role) {
  const res = await fetch(`${BASE_URL}/api/chat`, {
    method: 'POST',
    headers: buildHeaders(role),
    body: JSON.stringify({ message }),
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
