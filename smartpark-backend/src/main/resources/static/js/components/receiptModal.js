/* SmartPark Itemized Receipt Modal Component */
window.SmartPark = window.SmartPark || {};
SmartPark.Components = SmartPark.Components || {};

SmartPark.Components.ReceiptModal = {
  show(res, status = 'COMPLETED') {
    const isCompleted = status === 'COMPLETED';
    const modal = document.getElementById('receiptModal');
    if (!modal) return;

    const titleEl = document.getElementById('receiptModalTitle');
    if (titleEl) titleEl.innerText = isCompleted ? 'PARKING COMPLETE & SETTLED' : 'Parking Spot Reserved';

    const descEl = document.getElementById('receiptModalDesc');
    if (descEl) descEl.innerText = isCompleted
      ? 'Your parking session has ended. Your actual duration and final charges were computed by the server.'
      : 'Your bay reservation is confirmed with database concurrency locks. Proceed to your space.';

    const statusBadge = document.getElementById('receiptStatusBadge');
    if (statusBadge) {
      statusBadge.innerText = isCompleted ? 'COMPLETED' : 'BOOKED';
      statusBadge.className = `badge ${isCompleted ? 'badge-available' : 'badge-occupied'}`;
    }

    const refEl = document.getElementById('receiptRefId');
    if (refEl) {
      if (res.sessionRef) {
        refEl.innerText = `#${res.sessionRef}`;
      } else if (res.id) {
        refEl.innerText = `#BK-${res.id}-${Math.floor(1000 + Math.random() * 9000)}`;
      } else if (res.slotId) {
        refEl.innerText = `#BK-${res.slotId}-${Math.floor(1000 + Math.random() * 9000)}`;
      } else {
        refEl.innerText = '#SES-OK';
      }
    }

    const slotEl = document.getElementById('receiptSlotId');
    if (slotEl) slotEl.innerText = res.slotId || res.id || 'P1';

    const vehEl = document.getElementById('receiptVehicle');
    if (vehEl) vehEl.innerText = res.vehicleNumber || 'Standard Vehicle';

    const entryEl = document.getElementById('receiptEntryTime');
    if (entryEl) {
      entryEl.innerText = res.entryTime
        ? new Date(res.entryTime).toLocaleString()
        : (res.bookedAt ? new Date(res.bookedAt).toLocaleString() : 'Just now');
    }

    const exitEl = document.getElementById('receiptExitTime');
    if (exitEl) {
      exitEl.innerText = res.exitTime
        ? new Date(res.exitTime).toLocaleString()
        : (isCompleted ? new Date().toLocaleString() : 'Session Active (Ticking)');
    }

    const durEl = document.getElementById('receiptDuration');
    if (durEl) {
      durEl.innerText = res.durationFormatted || (res.durationHours ? `${res.durationHours} Hours` : `${res.durationMinutes || 0} Minutes`);
    }

    const ruleEl = document.getElementById('receiptRule');
    if (ruleEl) {
      if (res.billingRule) {
        ruleEl.innerText = `₹${res.hourlyRate || 30}/hr • ${res.billingRule}`;
      } else {
        ruleEl.innerText = '₹30 / started hour';
      }
    }

    const finalAmt = (res.finalAmount !== undefined) ? res.finalAmount : (res.fee !== undefined ? res.fee : 30);
    const amtEl = document.getElementById('receiptTotalAmount');
    if (amtEl) amtEl.innerText = `₹${finalAmt}`;

    const feeEl = document.getElementById('receiptFee');
    if (feeEl) feeEl.innerText = `₹${finalAmt}`;

    modal.classList.add('active');
  },

  close() {
    const modal = document.getElementById('receiptModal');
    if (modal) modal.classList.remove('active');
  },

  print() {
    window.print();
  }
};
