/* SmartPark Centralized API Service */
window.SmartPark = window.SmartPark || {};

SmartPark.Api = {
  async req(endpoint, opts = {}) {
    const headers = opts.headers || {};
    if (!headers['Content-Type'] && !(opts.body instanceof FormData) && opts.method && opts.method !== 'GET') {
      headers['Content-Type'] = 'application/json';
    }
    let body = opts.body;
    if (body && typeof body === 'object' && !(body instanceof FormData)) {
      body = JSON.stringify(body);
    }
    const res = await fetch(endpoint, { ...opts, headers, body });
    if (document.getElementById('networkBanner')) {
      document.getElementById('networkBanner').classList.remove('visible');
    }
    if (res.status === 204) return null;
    let data;
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      data = await res.json();
    } else {
      data = await res.text();
    }
    if (!res.ok) {
      const msg = (data && data.message) ? data.message : (typeof data === 'string' ? data : `HTTP ${res.status}`);
      const err = new Error(msg);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  },

  // Authentication
  register(body) {
    return this.req(`${SmartPark.Config.API_BASE}/auth/register`, { method: 'POST', body });
  },
  login(body) {
    return this.req(`${SmartPark.Config.API_BASE}/auth/login`, { method: 'POST', body });
  },
  adminLogin(body) {
    return this.req(`${SmartPark.Config.API_BASE}/admin/login`, { method: 'POST', body });
  },
  resendVerification(email) {
    return this.req(`${SmartPark.Config.API_BASE}/auth/resend-verification`, {
      method: 'POST',
      body: { email }
    });
  },
  verifyOtp(email, otp) {
    return this.req(`${SmartPark.Config.API_BASE}/auth/verify-otp`, {
      method: 'POST',
      body: { email, otp }
    });
  },
  verifyEmail(token) {
    return this.req(`${SmartPark.Config.API_BASE}/auth/verify?token=${encodeURIComponent(token)}`);
  },

  // Parking Telemetry & Slots
  getPublicSlots() {
    return this.req(`${SmartPark.Config.API_BASE}/slots`);
  },
  getDashboardStats() {
    return this.req(`${SmartPark.Config.API_BASE}/dashboard/stats`);
  },
  getAiRecommendations() {
    return this.req(`${SmartPark.Config.API_BASE}/ai/recommendations`);
  },

  // Customer Operations
  bookSlot(slotId, body, token) {
    return this.req(`${SmartPark.Config.API_BASE}/slots/${slotId}/book`, {
      method: 'POST',
      body,
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  customerStartParking(slotId, token) {
    return this.req(`${SmartPark.Config.API_BASE}/customer/slots/${slotId}/start`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  customerCheckinParking(slotId, token) {
    return this.customerStartParking(slotId, token);
  },
  customerCancelBooking(slotId, token) {
    return this.req(`${SmartPark.Config.API_BASE}/customer/slots/${slotId}/cancel`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  customerActiveBookings(token) {
    return this.req(`${SmartPark.Config.API_BASE}/customer/bookings`, {
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  customerHistory(token) {
    return this.req(`${SmartPark.Config.API_BASE}/customer/history`, {
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  customerActiveSession(token) {
    return this.req(`${SmartPark.Config.API_BASE}/customer/sessions/active`, {
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  customerGetActiveSessions(token) {
    return this.customerActiveSession(token);
  },
  customerEndSession(slotId, token) {
    return this.req(`${SmartPark.Config.API_BASE}/customer/slots/${slotId}/end`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  customerExitSession(slotId, token) {
    return this.customerEndSession(slotId, token);
  },
  getPricing() {
    return this.req(`${SmartPark.Config.API_BASE}/customer/pricing`);
  },
  customerProfile(token) {
    return this.req(`${SmartPark.Config.API_BASE}/customer/profile`, {
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  customerChangePassword(currentPassword, newPassword, token) {
    return this.req(`${SmartPark.Config.API_BASE}/customer/change-password`, {
      method: 'POST',
      body: { currentPassword, newPassword },
      headers: { Authorization: `Bearer ${token}` }
    });
  },

  // Admin Operations (with exact aliases)
  blockSlot(slotId, token) {
    return this.req(`${SmartPark.Config.API_BASE}/admin/slots/${slotId}/block`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  adminBlockSlot(slotId, token) {
    return this.blockSlot(slotId, token);
  },
  unblockSlot(slotId, token) {
    return this.req(`${SmartPark.Config.API_BASE}/admin/slots/${slotId}/unblock`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  adminUnblockSlot(slotId, token) {
    return this.unblockSlot(slotId, token);
  },
  adminCancelBooking(slotId, token) {
    return this.req(`${SmartPark.Config.API_BASE}/admin/slots/${slotId}/cancel`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  getAdminBookings(token) {
    return this.req(`${SmartPark.Config.API_BASE}/admin/bookings`, {
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  getAdminCustomers(token) {
    return this.req(`${SmartPark.Config.API_BASE}/admin/customers`, {
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  getAdminRevenue(token) {
    return this.req(`${SmartPark.Config.API_BASE}/admin/revenue`, {
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  getAdminPricing(token) {
    return this.req(`${SmartPark.Config.API_BASE}/admin/pricing`, {
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  updateAdminPricing(body, token) {
    return this.req(`${SmartPark.Config.API_BASE}/admin/pricing`, {
      method: 'POST',
      body,
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  updatePricingConfig(body, token) {
    return this.updateAdminPricing(body, token);
  }
};
