/* SmartPark Auth & Session Management Service */
window.SmartPark = window.SmartPark || {};

SmartPark.Auth = {
  getCustomerToken() {
    return sessionStorage.getItem(SmartPark.Config.STORAGE.CUST_TOKEN);
  },
  setCustomerToken(token) {
    sessionStorage.setItem(SmartPark.Config.STORAGE.CUST_TOKEN, token);
  },
  getCustomerUser() {
    const raw = sessionStorage.getItem(SmartPark.Config.STORAGE.CUST_USER);
    try { return raw ? JSON.parse(raw) : null; } catch(e) { return null; }
  },
  setCustomerUser(user) {
    sessionStorage.setItem(SmartPark.Config.STORAGE.CUST_USER, JSON.stringify(user));
  },
  clearCustomer() {
    sessionStorage.removeItem(SmartPark.Config.STORAGE.CUST_TOKEN);
    sessionStorage.removeItem(SmartPark.Config.STORAGE.CUST_USER);
  },

  getAdminToken() {
    return sessionStorage.getItem(SmartPark.Config.STORAGE.ADMIN_TOKEN);
  },
  setAdminToken(token) {
    sessionStorage.setItem(SmartPark.Config.STORAGE.ADMIN_TOKEN, token);
  },
  clearAdmin() {
    sessionStorage.removeItem(SmartPark.Config.STORAGE.ADMIN_TOKEN);
  },

  isCustomerLoggedIn() {
    return !!this.getCustomerToken();
  },
  isAdminLoggedIn() {
    return !!this.getAdminToken();
  },

  cooldownTimers: {},

  startResendCooldown(seconds, btnId, spanId) {
    if (this.cooldownTimers[btnId]) {
      clearInterval(this.cooldownTimers[btnId]);
    }
    const btn = document.getElementById(btnId);
    const span = document.getElementById(spanId);
    if (!btn || !span) return;

    btn.disabled = true;
    span.style.display = 'inline-block';
    let remaining = seconds;
    span.innerText = `Resend in ${remaining}s`;

    this.cooldownTimers[btnId] = setInterval(() => {
      remaining--;
      if (remaining <= 0) {
        clearInterval(this.cooldownTimers[btnId]);
        delete this.cooldownTimers[btnId];
        btn.disabled = false;
        span.style.display = 'none';
      } else {
        span.innerText = `Resend in ${remaining}s`;
      }
    }, 1000);
  },

  async handleCustomerLogin(e) {
    if (e && e.preventDefault) e.preventDefault();
    const emailEl = document.getElementById('custLoginEmail') || document.getElementById('loginEmail');
    const passEl = document.getElementById('custLoginPassword') || document.getElementById('loginPassword');
    const email = emailEl ? emailEl.value.trim() : '';
    const password = passEl ? passEl.value : '';

    const alertEl = document.getElementById('custLoginVerificationAlert');
    if (alertEl) alertEl.style.display = 'none';

    try {
      const res = await SmartPark.Api.login({ email, password });
      this.setCustomerToken(res.token);
      this.setCustomerUser(res.user);
      SmartPark.App.toast('Sign in successful!', 'success');
      SmartPark.Router.navigate('/customer');
    } catch(err) {
      const msg = err.message || 'Invalid credentials';
      if (msg.includes('verify your email')) {
        if (alertEl) {
          alertEl.style.display = 'block';
          const alertText = document.getElementById('custLoginVerificationText');
          if (alertText) alertText.innerText = msg;
        }
      }
      SmartPark.App.toast(msg, 'error');
    }
  },

  async handleCustomerRegister(e) {
    if (e && e.preventDefault) e.preventDefault();
    const nameEl = document.getElementById('custRegName') || document.getElementById('regName');
    const emailEl = document.getElementById('custRegEmail') || document.getElementById('regEmail');
    const passEl = document.getElementById('custRegPassword') || document.getElementById('regPassword');
    const vehEl = document.getElementById('custRegVehicle') || document.getElementById('regVehicle');

    const name = nameEl ? nameEl.value.trim() : 'Customer';
    const email = emailEl ? emailEl.value.trim() : '';
    const password = passEl ? passEl.value : '';
    const vehicleNumber = (vehEl && vehEl.value.trim()) ? vehEl.value.trim() : 'DL-01-SP-2026';

    const submitBtn = document.getElementById('custRegBtn');
    if (submitBtn) submitBtn.disabled = true;

    try {
      const res = await SmartPark.Api.register({ name, email, password, vehicleNumber });
      
      const formEl = document.getElementById('custRegisterForm');
      const noticeEl = document.getElementById('custRegSuccessNotice');
      if (noticeEl) {
        if (formEl) formEl.style.display = 'none';
        noticeEl.style.display = 'block';
        const msgEl = document.getElementById('custRegNoticeEmail');
        if (msgEl) msgEl.innerText = email;
        const entryArea = document.getElementById('custOtpEntryArea');
        const successArea = document.getElementById('custOtpSuccessArea');
        if (entryArea) entryArea.style.display = 'block';
        if (successArea) successArea.style.display = 'none';
        const otpInput = document.getElementById('custRegOtpInput');
        if (otpInput) {
          otpInput.value = '';
          otpInput.focus();
        }
        this.startResendCooldown(60, 'custResendOtpBtn', 'custResendCooldown');
      }
      
      SmartPark.App.toast(res.message || 'Verification code sent to your email.', 'success');
    } catch(err) {
      SmartPark.App.toast(err.message || 'Registration failed', 'error');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  },

  async handleVerifyOtp(emailOverride, otpOverride) {
    const emailEl = document.getElementById('custRegNoticeEmail') || document.getElementById('custRegEmail');
    const email = emailOverride || (emailEl ? (emailEl.innerText || emailEl.value).trim() : '');
    const otpInput = document.getElementById('custRegOtpInput');
    const otp = otpOverride || (otpInput ? otpInput.value.trim() : '');

    if (!email) {
      SmartPark.App.toast('Email is required for verification.', 'error');
      return;
    }
    if (!otp || !/^\d{6}$/.test(otp)) {
      SmartPark.App.toast('Please enter a valid 6-digit verification code.', 'error');
      return;
    }

    const verifyBtn = document.getElementById('custVerifyOtpBtn');
    if (verifyBtn) verifyBtn.disabled = true;

    try {
      const res = await SmartPark.Api.verifyOtp(email, otp);
      SmartPark.App.toast(res.message || 'Email verified successfully! You can now log in.', 'success');
      
      const entryArea = document.getElementById('custOtpEntryArea');
      const successArea = document.getElementById('custOtpSuccessArea');
      if (entryArea && successArea) {
        entryArea.style.display = 'none';
        successArea.style.display = 'block';
      } else {
        setTimeout(() => SmartPark.Router.navigate('/login'), 1200);
      }
    } catch(err) {
      SmartPark.App.toast(err.message || 'Invalid or expired verification code.', 'error');
    } finally {
      if (verifyBtn) verifyBtn.disabled = false;
    }
  },

  async handleResendOtp(targetEmail, btnId = 'custResendOtpBtn', spanId = 'custResendCooldown') {
    const emailEl = document.getElementById('custRegNoticeEmail') || document.getElementById('custRegEmail') || document.getElementById('custLoginEmail');
    const email = targetEmail || (emailEl ? (emailEl.innerText || emailEl.value).trim() : '');
    if (!email) {
      SmartPark.App.toast('Please enter your email to resend verification code.', 'error');
      return;
    }

    try {
      const res = await SmartPark.Api.resendVerification(email);
      SmartPark.App.toast(res.message || 'A new verification code has been sent.', 'success');
      this.startResendCooldown(60, btnId, spanId);
    } catch(err) {
      SmartPark.App.toast(err.message || 'Could not resend verification code.', 'error');
    }
  },

  async handleVerifyOtpFromLogin() {
    const emailEl = document.getElementById('custLoginEmail');
    const email = emailEl ? emailEl.value.trim() : '';
    const otpInput = document.getElementById('custLoginOtpInput');
    const otp = otpInput ? otpInput.value.trim() : '';

    if (!email) {
      SmartPark.App.toast('Please enter your email address.', 'error');
      return;
    }
    if (!otp || !/^\d{6}$/.test(otp)) {
      SmartPark.App.toast('Please enter a valid 6-digit verification code.', 'error');
      return;
    }

    try {
      const res = await SmartPark.Api.verifyOtp(email, otp);
      SmartPark.App.toast(res.message || 'Email verified successfully! You can now log in.', 'success');
      const alertEl = document.getElementById('custLoginVerificationAlert');
      if (alertEl) alertEl.style.display = 'none';
    } catch(err) {
      SmartPark.App.toast(err.message || 'Invalid or expired verification code.', 'error');
    }
  },

  async handleResendOtpFromLogin() {
    const emailEl = document.getElementById('custLoginEmail');
    const email = emailEl ? emailEl.value.trim() : '';
    await this.handleResendOtp(email, 'custLoginResendBtn', 'custLoginResendCooldown');
  },

  async resendVerification(targetEmail) {
    await this.handleResendOtp(targetEmail);
  },

  async handleAdminLogin(e) {
    if (e && e.preventDefault) e.preventDefault();
    const userEl = document.getElementById('adminLoginUser') || document.getElementById('admUsername');
    const passEl = document.getElementById('adminLoginPass') || document.getElementById('admPassword');

    const username = userEl ? userEl.value.trim() : '';
    const password = passEl ? passEl.value : '';

    try {
      const res = await SmartPark.Api.adminLogin({ username, password });
      this.setAdminToken(res.token);
      SmartPark.App.toast('Admin authentication verified.', 'success');
      SmartPark.Router.navigate('/admin/dashboard');
    } catch(err) {
      SmartPark.App.toast(err.message || 'Access denied', 'error');
    }
  },

  async logoutCustomer() {
    if (SmartPark.Components && SmartPark.Components.SessionBanner) {
      SmartPark.Components.SessionBanner.stopLiveTimer();
    }
    const token = this.getCustomerToken();
    if (token) {
      try {
        await fetch(`${SmartPark.Config.API_BASE}/auth/logout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` }
        });
      } catch(e) {}
    }
    this.clearCustomer();
    SmartPark.App.toast('You have been signed out.', 'info');
    SmartPark.Router.navigate('/');
  },

  async logoutAdmin() {
    const token = this.getAdminToken();
    if (token) {
      try {
        await fetch(`${SmartPark.Config.API_BASE}/admin/logout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` }
        });
      } catch(e) {}
    }
    this.clearAdmin();
    SmartPark.App.toast('Administrator signed out.', 'info');
    SmartPark.Router.navigate('/');
  }
};

window.Auth = SmartPark.Auth;
window.Session = SmartPark.Auth;
