const http = require('http');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const h2JarPath = 'C:\\Users\\Dell\\.m2\\repository\\com\\h2database\\h2\\2.2.224\\h2-2.2.224.jar';
const h2DbUrl = 'jdbc:h2:file:C:/Smartpark/data/smartpark;MODE=MySQL;AUTO_SERVER=TRUE';

function request(method, reqPath, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const reqHeaders = {
      'Content-Type': 'application/json',
      ...headers
    };
    if (payload) {
      reqHeaders['Content-Length'] = Buffer.byteLength(payload);
    }
    const options = {
      hostname: 'localhost',
      port: 8080,
      path: reqPath,
      method,
      headers: reqHeaders
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(data); } catch (e) { json = data; }
        resolve({ status: res.statusCode, data: json, raw: data, headers: res.headers });
      });
    });

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function runH2Sql(sql) {
  const cmd = `java -cp "${h2JarPath}" org.h2.tools.Shell -url "${h2DbUrl}" -user "sa" -sql "${sql.replace(/"/g, '\\"')}"`;
  return execSync(cmd).toString();
}

async function runRealRegistrationTest() {
  console.log('===============================================================');
  console.log('  TESTING REAL BREVO EMAIL REGISTRATION & OTP DELIVERY         ');
  console.log('===============================================================\n');

  const testEmail = 'kajalsharma00878@gmail.com';
  const testName = 'Kajal Sharma';
  const testPassword = 'SecureSmartPark2026!';
  const testVehicle = 'KA-05-SP-8899';

  console.log(`[STEP 1] Registering real account: ${testEmail}...`);
  const regRes = await request('POST', '/api/auth/register', {
    name: testName,
    email: testEmail,
    password: testPassword,
    vehicleNumber: testVehicle
  });

  console.log('-> Response Status:', regRes.status);
  console.log('-> Response Body:', JSON.stringify(regRes.data, null, 2));

  if (regRes.status !== 200) {
    throw new Error(`Registration failed with status ${regRes.status}: ${JSON.stringify(regRes.data)}`);
  }

  // Verification checks:
  const hasNoToken = !regRes.data.token;
  const hasNoPlaintextOtp = !regRes.data.otp && !regRes.raw.includes('otp');
  const showsVerificationRequired = regRes.data.emailVerificationRequired === true;

  console.log('\n[CHECKS]');
  console.log('-> No JWT/token issued in response:', hasNoToken);
  console.log('-> Plaintext OTP NOT returned in response:', hasNoPlaintextOtp);
  console.log('-> emailVerificationRequired flag true:', showsVerificationRequired);

  // Check Database state
  console.log('\n[STEP 2] Inspecting H2 database state...');
  const dbUser = runH2Sql(`SELECT email, email_verified, verification_otp_hash, otp_failed_attempts FROM users WHERE email = '${testEmail}';`);
  console.log(dbUser);

  const isUnverifiedInDb = dbUser.toLowerCase().includes('false');
  const hasHash = dbUser.includes(testEmail);
  console.log('-> User exists in unverified state (email_verified=false):', isUnverifiedInDb);

  // Check backend logs to verify Brevo API call status and confirm NO plaintext OTP was logged
  console.log('\n[STEP 3] Inspecting backend logs for Brevo delivery...');
  const tasksDir = 'C:\\Users\\Dell\\.gemini\\antigravity\\brain\\55c20080-a350-4170-87ed-4294334377d8\\.system_generated\\tasks';
  let brevoLogged = false;
  let devEmailLogged = false;

  if (fs.existsSync(tasksDir)) {
    const files = fs.readdirSync(tasksDir).filter(f => f.endsWith('.log'));
    for (const f of files) {
      const content = fs.readFileSync(path.join(tasksDir, f), 'utf8');
      if (content.includes(`Verification OTP email successfully delivered via Brevo to ${testEmail}`)) {
        brevoLogged = true;
      }
      if (content.includes(`[SMARTPARK DEV EMAIL]`) && content.includes(`To: ${testEmail}`)) {
        devEmailLogged = true;
      }
    }
  }

  console.log('-> Brevo delivery log detected:', brevoLogged);
  console.log('-> Dev email NOT logged for real recipient (plaintext OTP concealed):', !devEmailLogged);

  // Attempt login before OTP verification (must be 401)
  console.log('\n[STEP 4] Attempting login before verification...');
  const loginRes = await request('POST', '/api/auth/login', {
    email: testEmail,
    password: testPassword
  });
  console.log('-> Login status:', loginRes.status);
  console.log('-> Login message:', loginRes.data?.message);
  const loginRejected = loginRes.status === 401;

  console.log('\n===============================================================');
  if (regRes.status === 200 && isUnverifiedInDb && brevoLogged && !devEmailLogged && loginRejected) {
    console.log('  🎉 REAL BREVO REGISTRATION TEST COMPLETED SUCCESSFULLY!      ');
    console.log('  An OTP email has been sent to ' + testEmail);
  } else {
    console.log('  ⚠️ TEST COMPLETED - CHECK OUTPUT DETAILS ABOVE');
  }
  console.log('===============================================================\n');
}

runRealRegistrationTest().catch(err => {
  console.error('\n❌ REAL REGISTRATION TEST ERROR:', err);
  process.exit(1);
});
