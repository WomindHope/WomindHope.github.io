import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';
import fs from 'node:fs/promises';
import path from 'node:path';
import YAML from 'yaml';

// 本地笔记管理插件：处理网页上的保存、新建与删除写盘操作
function localNoteManagerPlugin() {
  return {
    name: 'local-note-manager',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        // 1. 保存 / 新建笔记
        if (req.url === '/api/save-note' && req.method === 'POST') {
          try {
            let body = '';
            req.on('data', chunk => { body += chunk; });
            req.on('end', async () => {
              try {
                const data = JSON.parse(body);
                let { id, title, stage, category, tags, summary, content, code, featured } = data;
                
                if (!title) {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json');
                  res.end(JSON.stringify({ success: false, message: '文章标题不能为空' }));
                  return;
                }

                // 如果是新建笔记且没有提供 id，生成时间戳文件名
                if (!id) {
                  const safeSlug = title.toLowerCase().replace(/[^\w\u4e00-\u9fa5]+/g, '-').slice(0, 30) || 'note';
                  id = `${safeSlug}-${Date.now().toString().slice(-4)}`;
                }

                const fileName = id.endsWith('.md') ? id : `${id}.md`;
                const filePath = path.resolve(process.cwd(), 'src/content/notes', fileName);

                // 读取既有文件以继承或保护原有 Frontmatter（避免擦除 tags、featured 等）
                let existingFm = {};
                let existingBody = '';
                try {
                  const existingRaw = await fs.readFile(filePath, 'utf-8');
                  const match = existingRaw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
                  if (match) {
                    existingFm = YAML.parse(match[1]) || {};
                    existingBody = match[2] || '';
                  } else {
                    existingBody = existingRaw;
                  }
                } catch {
                  // 文件不存在，属新建笔记
                }

                // 处理 tags：若请求传递了 tags 则使用传递值，否则保留原有 tags；支持数组或逗号/空格分隔字符串
                let finalTags = [];
                if (tags !== undefined && tags !== null) {
                  if (Array.isArray(tags)) {
                    finalTags = tags.map(t => String(t).trim().replace(/^#/, '')).filter(Boolean);
                  } else if (typeof tags === 'string') {
                    finalTags = tags.split(/[,，\s]+/).map(t => t.trim().replace(/^#/, '')).filter(Boolean);
                  }
                } else if (existingFm.tags) {
                  if (Array.isArray(existingFm.tags)) {
                    finalTags = existingFm.tags.map(t => String(t).trim().replace(/^#/, '')).filter(Boolean);
                  } else if (typeof existingFm.tags === 'string') {
                    finalTags = existingFm.tags.split(/[,，\s]+/).map(t => t.trim().replace(/^#/, '')).filter(Boolean);
                  }
                }

                // 处理 featured：若请求显式指定布尔值则更新，否则继承既有配置，默认 false
                const finalFeatured = typeof featured === 'boolean' 
                  ? featured 
                  : (typeof existingFm.featured === 'boolean' ? existingFm.featured : false);

                // 处理 stage 与 category
                const finalStage = stage || existingFm.stage || 'seedling';
                const finalCategory = category || existingFm.category || 'cognition';
                const finalCode = code || existingFm.code || `[ ${finalCategory.toUpperCase()} ]`;
                const finalSummary = summary !== undefined ? summary : (existingFm.summary || '');

                // 动态计算预计阅读时长（按中文约 400 字/分钟，最少 1 分钟）
                const noteBody = (content !== undefined && content !== null) 
                  ? String(content).trim() 
                  : existingBody.trim();
                const charCount = noteBody.replace(/\s+/g, '').length;
                const dynamicMinutes = Math.max(1, Math.ceil(charCount / 400));
                const finalReadTime = `${dynamicMinutes} 分钟`;

                const now = new Date();
                const updatedStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

                const mergedFm = {
                  ...existingFm,
                  title,
                  stage: finalStage,
                  category: finalCategory,
                  tags: finalTags,
                  featured: finalFeatured,
                  code: finalCode,
                  summary: finalSummary,
                  updated: updatedStr,
                  readTime: finalReadTime,
                };

                const mdContent = `---
title: ${JSON.stringify(mergedFm.title)}
stage: "${mergedFm.stage}"
category: "${mergedFm.category}"
tags: ${JSON.stringify(mergedFm.tags)}
featured: ${mergedFm.featured}
code: "${mergedFm.code}"
summary: ${JSON.stringify(mergedFm.summary)}
updated: "${mergedFm.updated}"
readTime: "${mergedFm.readTime}"
---

${noteBody}
`;

                await fs.writeFile(filePath, mdContent, 'utf-8');

                res.statusCode = 200;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ 
                  success: true, 
                  id: id.replace(/\.md$/, ''),
                  message: '已成功保存到本地 Markdown 源码！', 
                  updated: updatedStr 
                }));
              } catch (err) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: false, message: err.message }));
              }
            });
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, message: err.message }));
          }
          return;
        }

        // 2. 删除笔记
        if (req.url === '/api/delete-note' && req.method === 'POST') {
          try {
            let body = '';
            req.on('data', chunk => { body += chunk; });
            req.on('end', async () => {
              try {
                const { id } = JSON.parse(body);
                if (!id) {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json');
                  res.end(JSON.stringify({ success: false, message: '缺少笔记 ID' }));
                  return;
                }

                const fileName = id.endsWith('.md') ? id : `${id}.md`;
                const filePath = path.resolve(process.cwd(), 'src/content/notes', fileName);

                await fs.unlink(filePath);

                res.statusCode = 200;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: true, message: '笔记已从本地磁盘中安全删除' }));
              } catch (err) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: false, message: err.message }));
              }
            });
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, message: err.message }));
          }
          return;
        }

        next();
      });
    }
  };
}

// https://astro.build/config
export default defineConfig({
  build: {
    // 托管运行时不解析子目录 index.html，统一产出 /garden/xxx.html 直链文件
    format: 'file',
  },
  devToolbar: {
    enabled: false,
  },
  vite: {
    plugins: [localNoteManagerPlugin()],
  },
  integrations: [
    tailwind({
      applyBaseStyles: false,
    }),
  ],
});
