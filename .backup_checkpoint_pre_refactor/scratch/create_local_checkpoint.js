const fs = require('fs');
const path = require('path');

const backupRoot = 'C:\\Smartpark\\.backup_checkpoint_pre_refactor';

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
    for (const child of fs.readdirSync(src)) {
      copyRecursive(path.join(src, child), path.join(dest, child));
    }
  } else {
    const destDir = path.dirname(dest);
    if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

console.log('Creating safety checkpoint at:', backupRoot);
if (fs.existsSync(backupRoot)) {
  fs.rmSync(backupRoot, { recursive: true, force: true });
}
fs.mkdirSync(backupRoot, { recursive: true });

// Copy modified and key project files
copyRecursive('C:\\Smartpark\\smartpark.html', path.join(backupRoot, 'smartpark.html'));
copyRecursive('C:\\Smartpark\\smartpark-backend\\src', path.join(backupRoot, 'smartpark-backend', 'src'));
copyRecursive('C:\\Smartpark\\smartpark-backend\\pom.xml', path.join(backupRoot, 'smartpark-backend', 'pom.xml'));
copyRecursive('C:\\Smartpark\\scratch', path.join(backupRoot, 'scratch'));

console.log('Checkpoint files:');
function list(dir, prefix = '') {
  for (const f of fs.readdirSync(dir)) {
    const fp = path.join(dir, f);
    if (fs.statSync(fp).isDirectory()) {
      list(fp, prefix + f + '/');
    } else {
      console.log('  ' + prefix + f);
    }
  }
}
list(backupRoot);
console.log('Safety checkpoint created successfully!');
