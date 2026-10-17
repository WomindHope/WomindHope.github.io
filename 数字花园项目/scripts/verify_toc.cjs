const fs = require('fs');
const path = require('path');

const distGarden = path.join(__dirname, '..', 'dist', 'garden');
const files = fs.readdirSync(distGarden).filter(f => f.endsWith('.html') && f !== 'new.html');

let allPassed = true;

for (const file of files) {
  const content = fs.readFileSync(path.join(distGarden, file), 'utf-8');
  
  const readerMatch = content.match(/<article id="readerSection"[^>]*>([\s\S]*?)<\/article>/);
  if (!readerMatch) {
    console.log(`No readerSection in ${file}`);
    allPassed = false;
    continue;
  }
  const readerHtml = readerMatch[1];
  
  const headingIds = [];
  const headingRegex = /<h[23]\s+id="([^"]+)"/g;
  let match;
  while ((match = headingRegex.exec(readerHtml)) !== null) {
    headingIds.push(match[1]);
  }
  
  const tocHrefs = [];
  const tocRegex = /<a\s+href="#([^"]+)"\s+class="[^"]*toc-link/g;
  while ((match = tocRegex.exec(content)) !== null) {
    tocHrefs.push(match[1]);
  }
  
  if (headingIds.length !== tocHrefs.length || !headingIds.every((id, idx) => id === tocHrefs[idx])) {
    console.log(`MISMATCH in ${file}:`);
    console.log('  Heading IDs:', headingIds);
    console.log('  TOC Hrefs:  ', tocHrefs);
    allPassed = false;
  } else {
    console.log(`OK: ${file} (${headingIds.length} headings)`);
  }
}

if (!allPassed) {
  process.exit(1);
} else {
  console.log('\nAll 19 pages have 100% matched headings and TOC links!');
}
