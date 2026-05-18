/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('fs');
const path = require('path');

const files = [
  path.join(__dirname, '../node_modules/tsx/dist/register-2sWVXuRQ.cjs'),
  path.join(__dirname, '../node_modules/tsx/dist/register-B7jrtLTO.mjs')
];

for (const file of files) {
  if (fs.existsSync(file)) {
    let content = fs.readFileSync(file, 'utf8');
    let modified = false;

    if (content.includes('p.register(')) {
      content = content.replace(/p\.register\(/g, '(p.registerHooks || p.register)(');
      content = content.replace(/if\(!p\.register\)/g, 'if(!p.registerHooks && !p.register)');
      modified = true;
    }

    if (content.includes('m.register(')) {
      content = content.replace(/m\.register\(/g, '(m.registerHooks || m.register)(');
      content = content.replace(/if\(!m\.register\)/g, 'if(!m.registerHooks && !m.register)');
      modified = true;
    }

    if (modified) {
      fs.writeFileSync(file, content, 'utf8');
    }
  }
}
