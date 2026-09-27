const fs = require('fs');
const content = fs.readFileSync('C:/Smartpark/.backup_checkpoint_pre_refactor/smartpark.html', 'utf8');

function extractBlock(startStr, endStr) {
  const s = content.indexOf(startStr);
  if (s === -1) return 'NOT FOUND';
  const e = content.indexOf(endStr, s);
  return content.substring(s, e !== -1 ? e : s + 2000);
}

console.log('--- VIEW PUBLIC ---');
const pub = extractBlock('id="view-public"', 'id="view-customer-login"');
console.log(pub.substring(0, 3000));

console.log('--- CUSTOMER AREA ---');
const cust = extractBlock('id="view-customer-area"', 'id="view-admin-area"');
console.log(cust.substring(0, 3000));
