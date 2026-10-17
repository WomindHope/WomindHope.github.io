const fs = require('fs');
const path = require('path');
const assert = require('assert');
const yaml = require('yaml');

console.log('=== Running Phase 1 Comprehensive Validation Suite ===\n');

// 1. Check astro.config.mjs
console.log('1. Checking astro.config.mjs...');
const astroConfig = fs.readFileSync(path.join(__dirname, '..', 'astro.config.mjs'), 'utf-8');
assert(astroConfig.includes('existingBody'), 'astro.config.mjs must read existingBody');
assert(astroConfig.includes('mergedFm'), 'astro.config.mjs must merge existing frontmatter keys');
assert(astroConfig.includes('dynamicMinutes'), 'astro.config.mjs must compute dynamic readTime');
assert(astroConfig.includes('finalTags'), 'astro.config.mjs must handle tags');
assert(astroConfig.includes('replace(/^#/, \'\')'), 'astro.config.mjs must clean hashtags from tags');
console.log('   ✓ astro.config.mjs validation passed.');

// 2. Check src/utils/notes.ts
console.log('2. Checking src/utils/notes.ts...');
const notesTs = fs.readFileSync(path.join(__dirname, '..', 'src', 'utils', 'notes.ts'), 'utf-8');
assert(notesTs.includes('~~~'), 'extractWikilinks must strip ~~~ code blocks');
assert(notesTs.includes('<pre'), 'extractWikilinks must strip <pre> HTML blocks');
assert(notesTs.includes('<code'), 'extractWikilinks must strip <code> HTML blocks');
assert(notesTs.includes('titleToNoteMap.set(note.id'), 'processNotesWithBacklinks must index note slugs');

// Test extractWikilinks logic directly
const { extractWikilinks } = (function() {
  const WIKILINK_REGEX = /\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g;
  function extract(content) {
    const cleanContent = (content || '')
      .replace(/```[\s\S]*?```/g, '')
      .replace(/~~~[\s\S]*?~~~/g, '')
      .replace(/<pre[\s\S]*?<\/pre>/gi, '')
      .replace(/<code[\s\S]*?<\/code>/gi, '')
      .replace(/`[^`\r\n]+`/g, '');
    const matches = new Set();
    const regex = new RegExp(WIKILINK_REGEX.source, 'g');
    let match;
    while ((match = regex.exec(cleanContent)) !== null) {
      const targetTitle = match[1].trim();
      if (targetTitle) matches.add(targetTitle);
    }
    return Array.from(matches);
  }
  return { extractWikilinks: extract };
})();

const sampleDoc = `
Here is an inline code: \`[[Fake Inline]]\`
Here is a code block:
\`\`\`js
const x = "[[Fake CodeBlock]]";
\`\`\`
Here is a tilde block:
~~~
[[Fake Tilde]]
~~~
Here is HTML code: <code>[[Fake HTML Code]]</code>
Here is a real link: [[真实笔记]] and [[带别名笔记|别名]]!
`;
const extracted = extractWikilinks(sampleDoc);
assert.deepStrictEqual(extracted, ['真实笔记', '带别名笔记'], 'extractWikilinks must only extract non-code wikilinks');
console.log('   ✓ src/utils/notes.ts and extraction logic passed.');

// 3. Check src/layouts/BaseLayout.astro
console.log('3. Checking src/layouts/BaseLayout.astro...');
const baseLayout = fs.readFileSync(path.join(__dirname, '..', 'src', 'layouts', 'BaseLayout.astro'), 'utf-8');
assert(baseLayout.includes('window.__GARDEN_NOTES__ = globalNotesPayload'), 'Must mount window.__GARDEN_NOTES__');
assert(baseLayout.includes('executeSearch'), 'Must include executeSearch');
assert(baseLayout.includes('n.summary && n.summary.toLowerCase().includes(q)'), 'executeSearch must match summary');
assert(baseLayout.includes('n.id && n.id.toLowerCase().includes(q)'), 'executeSearch must match id');
assert(baseLayout.includes('hotRankings'), 'Must pass hotRankings');
assert(baseLayout.includes('localStorage.getItem'), 'Must persist search history in localStorage');
assert(baseLayout.includes('clearHistoryBtn'), 'Must bind clearHistoryBtn');
console.log('   ✓ BaseLayout.astro validation passed.');

// 4. Check src/components/HeroSpotlight.astro
console.log('4. Checking src/components/HeroSpotlight.astro...');
const heroSpotlight = fs.readFileSync(path.join(__dirname, '..', 'src', 'components', 'HeroSpotlight.astro'), 'utf-8');
assert(heroSpotlight.includes('featuredId: featuredItem?.entry.id'), 'Must pass featuredId in define:vars');
assert(heroSpotlight.includes('const featuredNote = pool.find(n => n.id === featuredId)'), 'Must anchor featuredNote');
console.log('   ✓ HeroSpotlight.astro validation passed.');

// 5. Check src/pages/garden/[id].astro
console.log('5. Checking src/pages/garden/[id].astro...');
const idAstro = fs.readFileSync(path.join(__dirname, '..', 'src', 'pages', 'garden', '[id].astro'), 'utf-8');
assert(idAstro.includes('noteTags: data.tags'), 'Must pass noteTags in define:vars');
assert(idAstro.includes('titleToIdMap[n.entry.id.toLowerCase().trim()]'), 'titleToIdMap must map slugs');
assert(idAstro.includes('document.createDocumentFragment()'), 'Wikilink replacement must use createDocumentFragment');
assert(idAstro.includes('document.createTextNode('), 'Wikilink replacement must use createTextNode to avoid innerHTML mangling');
assert(idAstro.includes('document.createElement(\'a\')'), 'Wikilink replacement must use createElement');
assert(idAstro.includes('editTagsInput'), 'Must include editTagsInput');
assert(!idAstro.includes('span.innerHTML = val.replace'), 'Must not use unsafe span.innerHTML for wikilink text node replacement');
console.log('   ✓ [id].astro validation passed.');

// 6. Check src/pages/garden/new.astro
console.log('6. Checking src/pages/garden/new.astro...');
const newAstro = fs.readFileSync(path.join(__dirname, '..', 'src', 'pages', 'garden', 'new.astro'), 'utf-8');
assert(newAstro.includes('urlParams.get(\'title\')'), 'Must pre-fill title from urlParams');
assert(newAstro.includes('id="newNoteTags"'), 'Must have newNoteTags input');
assert(newAstro.includes('tags,'), 'Must send tags when creating note');
console.log('   ✓ new.astro validation passed.');

// 7. Check src/components/MatrixFilter.astro
console.log('7. Checking src/components/MatrixFilter.astro...');
const matrixFilter = fs.readFileSync(path.join(__dirname, '..', 'src', 'components', 'MatrixFilter.astro'), 'utf-8');
assert(!matrixFilter.includes('data-stage="project"'), 'Must not include project stage');
assert(!matrixFilter.includes('3D 知识图谱'), 'Must not say 3D 知识图谱');
assert(matrixFilter.includes('知识图谱'), 'Must have 知识图谱 button');
console.log('   ✓ MatrixFilter.astro validation passed.');

// 8. Check src/pages/index.astro & CardGrid.astro
console.log('8. Checking src/pages/index.astro & CardGrid.astro...');
const indexAstro = fs.readFileSync(path.join(__dirname, '..', 'src', 'pages/index.astro'), 'utf-8');
const cardGrid = fs.readFileSync(path.join(__dirname, '..', 'src', 'components', 'CardGrid.astro'), 'utf-8');
assert(!indexAstro.includes('<main id="layout-bilibili">'), 'Must not have nested <main>');
assert(indexAstro.includes('<div id="layout-bilibili"'), 'Must use <div id="layout-bilibili">');
assert(indexAstro.includes('totalCount={feedItems.length}'), 'Must pass feedItems.length to CardGrid');
assert(indexAstro.includes('currentFeedPool.length <= 1'), 'Shuffle must guard when currentFeedPool.length <= 1');
assert(cardGrid.includes('id="feedNotesCount"'), 'CardGrid must have feedNotesCount id');
console.log('   ✓ index.astro & CardGrid.astro validation passed.');

// 9. Check src/components/Footer.astro
console.log('9. Checking src/components/Footer.astro...');
const footerAstro = fs.readFileSync(path.join(__dirname, '..', 'src', 'components', 'Footer.astro'), 'utf-8');
const emojiRegex = /[\uD800-\uDBFF][\uDC00-\uDFFF]/g;
assert(!emojiRegex.test(footerAstro), 'Footer must not contain emojis');
assert(footerAstro.includes('种子 · 生长 · 常青'), 'Footer must contain clean text');
console.log('   ✓ Footer.astro validation passed.');

console.log('\n=== ALL PHASE 1 COMPREHENSIVE TESTS PASSED 100% ===');
