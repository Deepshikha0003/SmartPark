const fs = require('fs');
const content = fs.readFileSync('C:/Smartpark/.backup_checkpoint_pre_refactor/smartpark.html', 'utf8');

const styleMatch = content.match(/<style>([\s\S]*?)<\/style>/);
if (styleMatch) {
  const css = styleMatch[1];
  fs.writeFileSync('C:/Smartpark/scratch/backup_styles.css', css, 'utf8');
  console.log('Saved backup CSS to scratch/backup_styles.css, length:', css.length);
}
