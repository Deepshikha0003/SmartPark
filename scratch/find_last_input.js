const fs = require('fs');
const readline = require('readline');

const rl = readline.createInterface({
  input: fs.createReadStream('C:/Users/Dell/.gemini/antigravity/brain/55c20080-a350-4170-87ed-4294334377d8/.system_generated/logs/transcript_full.jsonl'),
  crlfDelay: Infinity
});

let lastUserInput = null;
rl.on('line', (line) => {
  if (line.includes('"type":"USER_INPUT"')) {
    lastUserInput = line;
  }
});

rl.on('close', () => {
  if (lastUserInput) {
    const data = JSON.parse(lastUserInput);
    console.log('STEP INDEX:', data.step_index);
    fs.writeFileSync('C:/Smartpark/scratch/last_request.txt', data.content, 'utf8');
    console.log('Saved to scratch/last_request.txt');
  }
});
