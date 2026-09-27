/* SmartPark Client-Side Router */
window.SmartPark = window.SmartPark || {};

SmartPark.Router = {
  routes: {
    '/': 'view-public',
    '/login': 'view-customer-login',
    '/register': 'view-customer-register',
    '/admin/login': 'view-admin-login',
    '/customer': 'view-customer-area',
    '/customer/parking': 'view-customer-area',
    '/customer/slots': 'view-customer-area',
    '/customer/bookings': 'view-customer-area',
    '/customer/history': 'view-customer-area',
    '/customer/profile': 'view-customer-area',
    '/admin': 'view-admin-area',
    '/admin/dashboard': 'view-admin-area',
    '/admin/slots': 'view-admin-area',
    '/admin/maintenance': 'view-admin-area',
    '/admin/bookings': 'view-admin-area',
    '/admin/customers': 'view-admin-area',
    '/admin/revenue': 'view-admin-area',
    '/admin/pricing': 'view-admin-area'
  },

  init() {
    window.addEventListener('popstate', () => this.handleRoute());
    window.addEventListener('hashchange', () => this.handleRoute());
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        SmartPark.CustomerPage.closeBookingModal();
        SmartPark.Components.ReceiptModal.close();
        SmartPark.CustomerPage.closeDirectionsModal();
        SmartPark.App.closeMobileNav();
      }
    });
    this.handleRoute();
  },

  getPath() {
    if (window.location.hash && window.location.hash.startsWith('#/')) {
      return window.location.hash.substring(1).replace(/\/+$/, '') || '/';
    }
    let path = window.location.pathname || '/';
    if (path.length > 1 && path.endsWith('/')) {
      path = path.slice(0, -1);
    }
    return path;
  },

  navigate(path) {
    SmartPark.App.closeMobileNav();
    if (window.location.protocol === 'file:') {
      window.location.hash = '#' + path;
    } else {
      window.history.pushState(null, '', path);
      this.handleRoute();
    }
  },

  scrollTo(id) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  },

  handleRoute() {
    if (window.location.search) {
      const sp = new URLSearchParams(window.location.search);
      const err = sp.get('error');
      if (err) {
        setTimeout(() => SmartPark.App.toast(decodeURIComponent(err), 'error'), 100);
        window.history.replaceState(null, '', window.location.pathname + window.location.hash);
      }
    }
    let path = this.getPath();
    if (!this.routes[path]) {
      if (path.startsWith('/customer')) path = '/customer';
      else if (path.startsWith('/admin') && path !== '/admin/login') path = '/admin/dashboard';
      else path = '/';
    }

    // Auth Guards
    if (path.startsWith('/customer')) {
      if (!SmartPark.Auth.isCustomerLoggedIn()) {
        SmartPark.App.toast('Please sign in to access your customer portal.', 'info');
        this.navigate('/login');
        return;
      }
    }

    if (path.startsWith('/admin') && path !== '/admin/login') {
      if (!SmartPark.Auth.isAdminLoggedIn()) {
        SmartPark.App.toast('Administrator session required.', 'info');
        this.navigate('/admin/login');
        return;
      }
    }

    if (path === '/login' || path === '/register') {
      if (SmartPark.Auth.isCustomerLoggedIn()) {
        this.navigate('/customer');
        return;
      }
    }

    if (path === '/admin/login') {
      if (SmartPark.Auth.isAdminLoggedIn()) {
        this.navigate('/admin/dashboard');
        return;
      }
    }

    const viewId = this.routes[path];
    document.querySelectorAll('.view-container').forEach(v => v.classList.remove('active'));
    const activeView = document.getElementById(viewId);
    if (activeView) activeView.classList.add('active');

    // Route-specific initializers
    if (viewId === 'view-public') {
      SmartPark.App.initPublicLanding();
    } else if (viewId === 'view-customer-area') {
      let subview = 'cust-dashboard';
      if (path === '/customer/parking' || path === '/customer/slots') subview = 'cust-parking';
      else if (path === '/customer/bookings') subview = 'cust-bookings';
      else if (path === '/customer/history') subview = 'cust-history';
      else if (path === '/customer/profile') subview = 'cust-profile';
      SmartPark.CustomerPage.nav(subview, path);
    } else if (viewId === 'view-admin-area') {
      let subview = 'dashboard';
      if (path === '/admin/slots' || path === '/admin/maintenance') subview = 'slots';
      else if (path === '/admin/bookings') subview = 'bookings';
      else if (path === '/admin/customers') subview = 'customers';
      else if (path === '/admin/revenue') subview = 'revenue';
      else if (path === '/admin/pricing') subview = 'pricing';
      SmartPark.AdminPage.nav(subview, path);
    }
  }
};
