const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const yaml = require('yaml');

const PORT = 4388;
const testNoteId = 'automated-test-verification-note';
const testFilePath = path.join(__dirname, '..', 'src', 'content', 'notes', `${testNoteId}.md`);

// Clean before start if exists
if (fs.existsSync(testFilePath)) fs.unlinkSync(testFilePath);

console.log('Starting dev server on port', PORT);
const proc = spawn(`npx.cmd astro dev --port ${PORT}`, { cwd: path.join(__dirname, '..'), shell: true, stdio: 'pipe' });

proc.stdout.on('data', (d) => {
  const text = d.toString();
  if (text.includes(`${PORT}`)) {
    console.log('Dev server ready. Executing real POST /api/save-note...');
    runTests();
  }
});

async function runTests() {
  try {
    // 1. Test POST /api/save-note (Create new note)
    const postData = JSON.stringify({
      id: testNoteId,
      title: '自动化真实写盘测试',
      summary: '测试本地保存中间件能否完整保留标签与元数据',
      stage: 'seedling',
      category: 'cognition',
      tags: ['自动化测试', '第一性原理', '系统闭环'],
      code: '[ TEST ]',
      content: '## 测试正文\n\n这是一篇通过 HTTP POST 发送给 Vite 中间件的真实测试笔记，验证 [[第一性原理]] 与双链。'
    });

    const createRes = await makeRequest('POST', '/api/save-note', postData);
    console.log('Create response:', createRes);

    if (!fs.existsSync(testFilePath)) {
      throw new Error(`File was not created on disk: ${testFilePath}`);
    }

    const fileContent1 = fs.readFileSync(testFilePath, 'utf-8');
    console.log('Created file content:\n', fileContent1);

    const match1 = fileContent1.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
    const fm1 = yaml.parse(match1[1]);
    if (!Array.isArray(fm1.tags) || fm1.tags.length !== 3) {
      throw new Error(`Tags failed: ${JSON.stringify(fm1.tags)}`);
    }
    if (fm1.title !== '自动化真实写盘测试') {
      throw new Error(`Title mismatch: ${fm1.title}`);
    }

    // 2. Test POST /api/save-note (Update note: check inheritance when tags/content omitted)
    const updateData = JSON.stringify({
      id: testNoteId,
      title: '自动化真实写盘测试 (已更新)',
      // Note: tags is undefined, content is undefined, featured is omitted
      summary: '更新后的摘要'
    });

    const updateRes = await makeRequest('POST', '/api/save-note', updateData);
    console.log('Update response:', updateRes);

    const fileContent2 = fs.readFileSync(testFilePath, 'utf-8');
    const match2 = fileContent2.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
    const fm2 = yaml.parse(match2[1]);
    console.log('Updated frontmatter:', fm2);

    // Assert body was preserved!
    if (!match2[2] || !match2[2].includes('这是一篇通过 HTTP POST 发送给 Vite 中间件的真实测试笔记')) {
      throw new Error(`CRITICAL: Note body was erased when content was omitted! Body was: "${match2[2]}"`);
    }
    console.log('PASS: Note body was successfully retained when content was omitted.');

    // Assert tags were preserved!
    if (!Array.isArray(fm2.tags) || fm2.tags.length !== 3) {
      throw new Error(`CRITICAL: Tags were erased when omitted! Tags were: ${JSON.stringify(fm2.tags)}`);
    }
    console.log('PASS: Note tags were successfully retained when omitted.');

    // 3. Test POST /api/delete-note
    const deleteRes = await makeRequest('POST', '/api/delete-note', JSON.stringify({ id: testNoteId }));
    console.log('Delete response:', deleteRes);

    if (fs.existsSync(testFilePath)) {
      throw new Error('File was not deleted after /api/delete-note!');
    }

    console.log('ALL LIVE API TESTS PASSED SUCCESSFULLY!');
  } catch (err) {
    console.error('TEST FAILED:', err);
  } finally {
    if (fs.existsSync(testFilePath)) fs.unlinkSync(testFilePath);
    proc.kill();
    process.exit(0);
  }
}

function makeRequest(method, urlPath, body) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: 'localhost',
      port: PORT,
      path: urlPath,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body)
      }
    }, (res) => {
      let resBody = '';
      res.on('data', chunk => { resBody += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(resBody));
        } catch {
          resolve(resBody);
        }
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}
