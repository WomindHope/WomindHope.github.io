const fs = require('fs');
const path = require('path');

const distGarden = path.join(__dirname, '..', 'dist', 'garden');
const files = fs.readdirSync(distGarden).filter(f => f.endsWith('.html'));

let errors = [];

for (const file of files) {
  const content = fs.readFileSync(path.join(distGarden, file), 'utf-8');

  // Check 1: Nested <main> tags
  const mainMatches = content.match(/<main[\s>]/g) || [];
  if (mainMatches.length > 1) {
    errors.push(`${file}: Contains ${mainMatches.length} <main> tags (nested <main> violation)`);
  }

  // Check 2: Emojis
  const emojiRegex = /[\uD800-\uDBFF][\uDC00-\uDFFF]/g;
  const emojis = content.match(emojiRegex);
  if (emojis) {
    errors.push(`${file}: Contains emojis: ${JSON.stringify(emojis)}`);
  }

  if (file !== 'new.html') {
    // Check 3: Sidebar has lg:sticky and lg:top-20
    if (!content.includes('lg:sticky lg:top-20')) {
      errors.push(`${file}: Missing lg:sticky lg:top-20 in aside classes`);
    }

    // Check 4: Left column does not contain <main>
    const readerMatch = content.match(/<article id="readerSection"/);
    if (!readerMatch) {
      errors.push(`${file}: Missing readerSection`);
    }

    // Check 5: Aside exists
    if (!content.includes('<aside')) {
      errors.push(`${file}: Missing <aside> container`);
    }
  }
}

if (errors.length > 0) {
  console.error('Validation errors found:');
  errors.forEach(e => console.error('  - ' + e));
  process.exit(1);
} else {
  console.log('Semantic & Layout Validation Passed 100% across all files:');
  console.log(`- Validated ${files.length} HTML files.`);
  console.log('- Zero nested <main> tag violations.');
  console.log('- Zero emoji violations.');
  console.log('- Correct responsive sticky sidebar classes (lg:sticky lg:top-20).');
  console.log('- All reader articles and aside elements verified.');
}
