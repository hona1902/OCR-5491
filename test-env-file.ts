import fs from 'fs';
console.log(fs.existsSync('.env'));
if (fs.existsSync('.env')) {
  console.log(fs.readFileSync('.env', 'utf8'));
}
