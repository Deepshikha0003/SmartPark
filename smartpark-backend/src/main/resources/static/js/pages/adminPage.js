/* SmartPark Admin Page Controller & Operations Console */
window.SmartPark = window.SmartPark || {};

SmartPark.AdminPage = {
  async init() {
    const token = SmartPark.Auth.getAdminToken();
    if (!token) return;

    try {
      const [stats, slots, pricing] = await Promise.all([
        SmartPark.Api.getDashboardStats().catch(() => null),
        SmartPark.Api.getPublicSlots().catch(() => []),
        SmartPark.Api.getAdminPricing(token).catch(() => null)
      ]);

      // 1. KPI Cards
      if (stats) {
        const setVal = (id, val) => {
          const el = document.getElementById(id);
          if (el) el.innerText = val;
        };
        setVal('admKpiTotal', stats.totalSlots);
        setVal('admStatTotalSlots', stats.totalSlots);
        setVal('admKpiAvail', stats.available);
        setVal('admStatAvailSlots', stats.available);
        setVal('admKpiOcc', stats.occupied);
        setVal('admStatOccSlots', stats.occupied);
        setVal('admKpiMaint', stats.maintenance);
        setVal('admStatMaintSlots', stats.maintenance);
        setVal('admKpiRev', `₹${stats.totalRevenue}`);
        setVal('admStatRevenue', `₹${stats.totalRevenue}`);

        // 2. Occupancy Distribution Bar
        const occSegAvail = document.getElementById('occSegAvail');
        const occSegOcc = document.getElementById('occSegOcc');
        const occSegMaint = document.getElementById('occSegMaint');
        const total = stats.totalSlots || 8;

        if (occSegAvail) occSegAvail.style.width = `${(stats.available / total) * 100}%`;
        if (occSegOcc) occSegOcc.style.width = `${(stats.occupied / total) * 100}%`;
        if (occSegMaint) occSegMaint.style.width = `${(stats.maintenance / total) * 100}%`;

        const occLblAvail = document.getElementById('occLblAvail');
        const occLblOcc = document.getElementById('occLblOcc');
        const occLblMaint = document.getElementById('occLblMaint');
        if (occLblAvail) occLblAvail.innerText = stats.available;
        if (occLblOcc) occLblOcc.innerText = stats.occupied;
        if (occLblMaint) occLblMaint.innerText = stats.maintenance;
      }

      // 3. Render Slot Maintenance Matrix
      this.renderSlotMatrix(slots);

      // 4. Render Pricing Display
      if (pricing) {
        const rateDisp1 = document.getElementById('admPricingCurrentRate');
        const rateDisp2 = document.getElementById('admActiveRateDisplay');
        const ruleDisp1 = document.getElementById('admPricingCurrentRule');
        const ruleDisp2 = document.getElementById('admActiveRuleDisplay');

        const rateStr = `₹${pricing.hourlyRate.toFixed(2)} / hr`;
        if (rateDisp1) rateDisp1.innerText = rateStr;
        if (rateDisp2) rateDisp2.innerText = rateStr;
        if (ruleDisp1) ruleDisp1.innerText = pricing.billingRule;
        if (ruleDisp2) ruleDisp2.innerText = pricing.billingRule;

        const rateInput1 = document.getElementById('admHourlyRateInput');
        const rateInput2 = document.getElementById('admPricingRate');
        const minInput = document.getElementById('admPricingMin');
        const ruleSelect1 = document.getElementById('admBillingRuleSelect');
        const ruleSelect2 = document.getElementById('admPricingRule');
        const descInput = document.getElementById('admPricingDesc');

        if (rateInput1) rateInput1.value = pricing.hourlyRate;
        if (rateInput2) rateInput2.value = pricing.hourlyRate;
        if (minInput) minInput.value = pricing.hourlyRate;
        if (ruleSelect1) ruleSelect1.value = pricing.billingRule;
        if (ruleSelect2) ruleSelect2.value = pricing.billingRule;
        if (descInput) descInput.value = `₹${pricing.hourlyRate} / started hour`;
      }

    } catch(e) {
      console.error('Failed to init admin dashboard:', e);
    }
  },

  renderSlotMatrix(slots) {
    const matrix = document.getElementById('admSlotsMatrix');
    if (!matrix) return;
    if (!slots || slots.length === 0) {
      matrix.innerHTML = '<div class="empty-state">No slots found in database.</div>';
      return;
    }

    matrix.innerHTML = slots.map(s => {
      const isAvail = s.status === 'AVAILABLE';
      const isMaint = s.status === 'MAINTENANCE';
      const isBooked = s.status === 'BOOKED' || s.status === 'OCCUPIED';
      const badgeCls = isAvail ? 'badge-available' : (isMaint ? 'badge-maintenance' : 'badge-occupied');

      let actionHtml = '';
      if (isMaint) {
        actionHtml = `<button class="btn btn-secondary btn-sm" style="width:100%; border-color:var(--green); color:var(--green);" onclick="AdminApp.unblockSlot('${s.id}')">Unblock / Set Available</button>`;
      } else if (isBooked) {
        actionHtml = `<button class="btn btn-danger btn-sm" style="width:100%;" onclick="AdminApp.cancelSlotBooking('${s.id}')">Admin Cancel</button>`;
      } else {
        actionHtml = `<button class="btn btn-secondary btn-sm" style="width:100%; border-color:var(--red); color:var(--red);" onclick="AdminApp.blockSlot('${s.id}')">Block for Repair</button>`;
      }

      return `
        <div class="slot-card" style="padding:16px;">
          <div class="slot-card-top">
            <span class="slot-card-id" style="font-size:20px;">${s.id}</span>
            <span class="badge ${badgeCls}">● ${s.status}</span>
          </div>
          <div style="font-size:12.5px; color:var(--text-muted); margin:10px 0;">
            <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
              <span>Customer:</span>
              <strong style="color:var(--text-main);">${s.customerName || (s.bookedBy ? (s.bookedBy.name || s.bookedBy.email) : '-')}</strong>
            </div>
            <div style="display:flex; justify-content:space-between;">
              <span>Vehicle:</span>
              <span style="font-family:var(--font-mono); color:var(--text-main);">${s.vehicleNumber || '-'}</span>
            </div>
          </div>
          <div>${actionHtml}</div>
        </div>
      `;
    }).join('');
  },

  nav(subviewId, routePath) {
    // Normalize aliases: 'admin-dashboard', 'dashboard', 'admin-slots', 'slots', etc.
    let cleanId = subviewId.replace(/^admin-/, '');
    if (cleanId === 'maintenance') cleanId = 'slots';

    document.querySelectorAll('#view-admin-area .subview').forEach(el => el.classList.remove('active'));
    const target = document.getElementById(`subview-admin-${cleanId}`);
    if (target) target.classList.add('active');

    document.querySelectorAll('#view-admin-area .nav-link').forEach(el => {
      el.classList.toggle('active', el.dataset.subview === cleanId);
    });

    if (cleanId === 'dashboard') this.init();
    else if (cleanId === 'slots') this.renderSlotsView();
    else if (cleanId === 'bookings') this.renderBookingsView();
    else if (cleanId === 'customers') this.renderCustomersView();
    else if (cleanId === 'revenue') this.renderRevenueView();
    else if (cleanId === 'pricing') this.renderPricingView();

    if (routePath && window.location.pathname !== routePath) {
      window.history.pushState(null, '', routePath);
    }
  },

  async refreshCurrentView(btn) {
    const refreshBtn = btn || document.getElementById('admRefreshBtn');
    if (refreshBtn) refreshBtn.classList.add('spinning');
    await this.init();
    setTimeout(() => {
      if (refreshBtn) refreshBtn.classList.remove('spinning');
      SmartPark.App.toast('Operations data refreshed', 'success');
    }, 400);
  },

  async blockSlot(slotId) {
    const token = SmartPark.Auth.getAdminToken();
    try {
      await SmartPark.Api.adminBlockSlot(slotId, token);
      SmartPark.App.toast(`Slot ${slotId} blocked for maintenance.`, 'success');
      this.init();
    } catch(e) {
      SmartPark.App.toast(e.message || 'Failed to block slot', 'error');
    }
  },

  async unblockSlot(slotId) {
    const token = SmartPark.Auth.getAdminToken();
    try {
      await SmartPark.Api.adminUnblockSlot(slotId, token);
      SmartPark.App.toast(`Slot ${slotId} returned to service.`, 'success');
      this.init();
    } catch(e) {
      SmartPark.App.toast(e.message || 'Failed to unblock slot', 'error');
    }
  },

  async cancelSlotBooking(slotId) {
    const token = SmartPark.Auth.getAdminToken();
    try {
      await SmartPark.Api.adminCancelBooking(slotId, token);
      SmartPark.App.toast(`Booking for ${slotId} cancelled by admin.`, 'info');
      this.init();
    } catch(e) {
      SmartPark.App.toast(e.message || 'Failed to cancel booking', 'error');
    }
  },

  async handlePricingSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    await this.savePricing();
  },

  async savePricing() {
    const token = SmartPark.Auth.getAdminToken();
    const rateInput1 = document.getElementById('admHourlyRateInput');
    const rateInput2 = document.getElementById('admPricingRate');
    const minInput = document.getElementById('admPricingMin');
    const descInput = document.getElementById('admPricingDesc');
    const ruleSelect1 = document.getElementById('admBillingRuleSelect');
    const ruleSelect2 = document.getElementById('admPricingRule');
    const btn = document.getElementById('btnSavePricing') || document.getElementById('admSavePricingBtn');

    const rateVal = (rateInput2 && rateInput2.value) || (rateInput1 && rateInput1.value) || '30';
    const minVal = (minInput && minInput.value) || rateVal;
    const descVal = (descInput && descInput.value) || '';
    const ruleVal = (ruleSelect2 && ruleSelect2.value) || (ruleSelect1 && ruleSelect1.value) || 'PER_HOUR';
    const rate = parseFloat(rateVal);
    const minCharge = parseFloat(minVal) || rate;

    if (isNaN(rate) || rate <= 0) {
      SmartPark.App.toast('Please enter a valid hourly rate.', 'error');
      return;
    }

    if (btn) btn.disabled = true;
    try {
      const updated = await SmartPark.Api.updateAdminPricing({
        hourlyRate: rate,
        minCharge: minCharge,
        billingRule: ruleVal,
        description: descVal
      }, token);
      SmartPark.App.toast('Pricing configuration saved!', 'success');

      const rateStr = `₹${updated.hourlyRate.toFixed(2)} / hr`;
      const minStr = `₹${(updated.minCharge || updated.hourlyRate).toFixed(2)}`;
      const rateDisp1 = document.getElementById('admPricingCurrentRate');
      const rateDisp2 = document.getElementById('admActiveRateDisplay');
      const minDisp = document.getElementById('admActiveMinChargeDisplay');
      const ruleDisp1 = document.getElementById('admPricingCurrentRule');
      const ruleDisp2 = document.getElementById('admActiveRuleDisplay');
      const descDisp = document.getElementById('admActiveDescDisplay');

      if (rateDisp1) rateDisp1.innerText = rateStr;
      if (rateDisp2) rateDisp2.innerText = rateStr;
      if (minDisp) minDisp.innerText = minStr;
      if (ruleDisp1) ruleDisp1.innerText = updated.billingRule;
      if (ruleDisp2) ruleDisp2.innerText = updated.billingRule;
      if (descDisp) descDisp.innerText = updated.description || '';

      if (rateInput1) rateInput1.value = updated.hourlyRate;
      if (rateInput2) rateInput2.value = updated.hourlyRate;
      if (minInput) minInput.value = updated.minCharge || updated.hourlyRate;
      if (ruleSelect1) ruleSelect1.value = updated.billingRule;
      if (ruleSelect2) ruleSelect2.value = updated.billingRule;
      if (descInput) descInput.value = updated.description || '';
      this.updatePricingRuleHint();
    } catch(e) {
      SmartPark.App.toast(e.message || 'Failed to save pricing', 'error');
    } finally {
      if (btn) btn.disabled = false;
    }
  },

  updatePricingRuleHint() {
    const rule = document.getElementById('admPricingRule')?.value;
    const hint = document.getElementById('admPricingRuleHint');
    const preview = document.getElementById('admPricingPreview');
    const rate = parseFloat(document.getElementById('admPricingRate')?.value) || 30;

    if (rule === 'PER_MINUTE') {
      if (hint) hint.innerText = 'Exact minutes are prorated at (rate / 60) per minute, subject to minimum charge.';
      const bill70 = Math.max(rate, Math.ceil(70 * (rate / 60)));
      if (preview) preview.innerText = `1h 10m parked → ₹${bill70}.00 billed (exact prorated)`;
    } else {
      if (hint) hint.innerText = 'Each started hour is billed at the full hourly rate (e.g. 65 mins = 2 hours billed).';
      const bill70 = rate * 2;
      if (preview) preview.innerText = `1h 10m parked → ₹${bill70}.00 billed`;
    }
  },

  async renderSlotsView() {
    try {
      const slots = await SmartPark.Api.getPublicSlots();
      this.renderSlotMatrix(slots);
    } catch(e) {}
  },

  async renderBookingsView() {
    const token = SmartPark.Auth.getAdminToken();
    const container = document.getElementById('admBookingsTableBody');
    if (!container) return;
    try {
      const bookings = await SmartPark.Api.getAdminBookings(token);
      if (!bookings || bookings.length === 0) {
        container.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:20px;">No bookings found.</td></tr>';
        return;
      }
      container.innerHTML = bookings.map(b => `
        <tr style="border-bottom:1px solid var(--line);">
          <td style="padding:12px 16px; font-weight:700;">Bay ${SmartPark.Utils.escapeHtml(b.slotId || b.id)}</td>
          <td style="padding:12px 16px;">${SmartPark.Utils.escapeHtml(b.customerName || '-')}</td>
          <td style="padding:12px 16px; font-family:var(--font-mono);">${SmartPark.Utils.escapeHtml(b.vehicleNumber || '-')}</td>
          <td style="padding:12px 16px; font-weight:700; color:var(--text-main);">₹${b.fee || 30}</td>
          <td style="padding:12px 16px;">
            <button class="btn btn-danger btn-sm" onclick="AdminApp.cancelSlotBooking('${SmartPark.Utils.escapeHtml(b.slotId || b.id)}')">Cancel</button>
          </td>
        </tr>
      `).join('');
    } catch(e) {
      container.innerHTML = `<tr><td colspan="5" style="color:var(--red); padding:16px;">Error: ${SmartPark.Utils.escapeHtml(e.message)}</td></tr>`;
    }
  },

  async renderCustomersView() {
    const token = SmartPark.Auth.getAdminToken();
    const container = document.getElementById('admCustomersTableBody');
    if (!container) return;
    try {
      const customers = await SmartPark.Api.getAdminCustomers(token);
      if (!customers || customers.length === 0) {
        container.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:20px;">No customers registered.</td></tr>';
        return;
      }
      container.innerHTML = customers.map(c => `
        <tr style="border-bottom:1px solid var(--line);">
          <td style="padding:12px 16px; font-weight:700;">${c.id}</td>
          <td style="padding:12px 16px;">${SmartPark.Utils.escapeHtml(c.name || 'User')}</td>
          <td style="padding:12px 16px;">${SmartPark.Utils.escapeHtml(c.email)}</td>
          <td style="padding:12px 16px; font-family:var(--font-mono);">${SmartPark.Utils.escapeHtml(c.vehicleNumber || '-')}</td>
        </tr>
      `).join('');
    } catch(e) {
      container.innerHTML = `<tr><td colspan="4" style="color:var(--red); padding:16px;">Error: ${SmartPark.Utils.escapeHtml(e.message)}</td></tr>`;
    }
  },

  async renderRevenueView() {
    const token = SmartPark.Auth.getAdminToken();
    try {
      const rev = await SmartPark.Api.getAdminRevenue(token);
      const revEl = document.getElementById('admRevTotalAmount');
      if (revEl && rev) revEl.innerText = `₹${rev.totalRevenue || 0}`;
    } catch(e) {}
  },

  async renderPricingView() {
    const token = SmartPark.Auth.getAdminToken();
    try {
      const pricing = await SmartPark.Api.getAdminPricing(token);
      if (pricing) {
        const rateStr = `₹${pricing.hourlyRate.toFixed(2)} / hr`;
        const rateDisp = document.getElementById('admActiveRateDisplay');
        const minDisp = document.getElementById('admActiveMinChargeDisplay');
        const ruleDisp = document.getElementById('admActiveRuleDisplay');
        const descDisp = document.getElementById('admActiveDescDisplay');
        if (rateDisp) rateDisp.innerText = rateStr;
        if (minDisp) minDisp.innerText = `₹${(pricing.minCharge || pricing.hourlyRate).toFixed(2)}`;
        if (ruleDisp) ruleDisp.innerText = pricing.billingRule;
        if (descDisp) descDisp.innerText = pricing.description || '';

        const rateInput = document.getElementById('admPricingRate');
        const minInput = document.getElementById('admPricingMin');
        const ruleSelect = document.getElementById('admPricingRule');
        const descInput = document.getElementById('admPricingDesc');

        if (rateInput) rateInput.value = pricing.hourlyRate;
        if (minInput) minInput.value = pricing.minCharge || pricing.hourlyRate;
        if (ruleSelect) ruleSelect.value = pricing.billingRule;
        if (descInput) descInput.value = pricing.description || `₹${pricing.hourlyRate} / started hour`;
        this.updatePricingRuleHint();
      }
    } catch(e) {}
  }
};
