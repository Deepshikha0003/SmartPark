const fs = require('fs');
const html = fs.readFileSync('smartpark-backend/src/main/resources/static/index.html', 'utf8');

// Check view-public
const publicView = html.substring(html.indexOf('id="view-public"'), html.indexOf('id="view-customer-login"'));
console.log('view-public contains href="/admin":', publicView.includes('href="/admin"'));
console.log('view-public contains /admin/login:', publicView.includes('/admin/login'));

// Check view-customer-login
const loginView = html.substring(html.indexOf('id="view-customer-login"'), html.indexOf('id="view-customer-register"'));
console.log('view-customer-login contains href="/admin":', loginView.includes('href="/admin"'));
console.log('view-customer-login contains /admin/login:', loginView.includes('/admin/login'));

// Check view-customer-register
const regView = html.substring(html.indexOf('id="view-customer-register"'), html.indexOf('<!-- VIEW 4: ADMIN SIGN IN'));
console.log('view-customer-register contains href="/admin":', regView.includes('href="/admin"'));
console.log('view-customer-register contains /admin/login:', regView.includes('/admin/login'));

// Check view-customer-area
const custAreaView = html.substring(html.indexOf('id="view-customer-area"'), html.indexOf('<!-- VIEW 6: ADMIN OPERATIONS CONSOLE'));
console.log('view-customer-area contains href="/admin":', custAreaView.includes('href="/admin"'));
console.log('view-customer-area contains /admin/login:', custAreaView.includes('/admin/login'));
console.log('view-customer-area contains /admin:', custAreaView.includes('/admin'));

