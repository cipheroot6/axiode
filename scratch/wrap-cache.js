const fs = require('fs');

function processFile(path) {
  let content = fs.readFileSync(path, 'utf8');
  
  if (!content.includes('import { unstable_cache } from "next/cache"')) {
    content = 'import { unstable_cache } from "next/cache"\n' + content;
  }
  
  const exports = [];
  
  // Find all 'export async function NAME('
  const regex = /export\s+async\s+function\s+([a-zA-Z0-9_]+)\s*\(/g;
  
  content = content.replace(regex, (match, name) => {
    // We don't cache getSessionsForExport or getReportData to save Redis memory since they return thousands of rows for CSV
    if (name === 'getSessionsForExport' || name === 'getReportData') {
      return match;
    }
    
    exports.push(name);
    return `async function _${name}(`;
  });
  
  let exportsBlock = '\n// --- Cached Exports ---\n';
  for (const name of exports) {
    exportsBlock += `export const ${name} = unstable_cache(_${name}, ['${name}'], { revalidate: 60, tags: ['coding-sessions'] })\n`;
  }
  
  fs.writeFileSync(path, content + exportsBlock);
  console.log(`Processed ${path}, wrapped ${exports.length} functions.`);
}

processFile('lib/db/queries/analytics.ts');
processFile('lib/db/queries/owner.ts');
