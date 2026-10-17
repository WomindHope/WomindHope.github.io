import type { CollectionEntry } from 'astro:content';

export interface NoteWithLinks {
  entry: CollectionEntry<'notes'>;
  outlinks: string[]; // 本文引用的文章标题
  backlinks: {
    id: string;
    title: string;
    stage: string;
    summary: string;
  }[]; // 引用了本文的文章列表
  backlinkCount: number;
}

// 正则提取 Markdown 中的 [[双向链接]] 或 [[双向链接|别名]]
const WIKILINK_REGEX = /\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g;

export function extractWikilinks(content: string): string[] {
  // 剥离多行代码块、波浪号代码块、HTML pre/code 标签与行内代码反引号，防止误识别示例语法为待建节点
  const cleanContent = (content || '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/~~~[\s\S]*?~~~/g, '')
    .replace(/<pre[\s\S]*?<\/pre>/gi, '')
    .replace(/<code[\s\S]*?<\/code>/gi, '')
    .replace(/`[^`\r\n]+`/g, '');
  const matches = new Set<string>();
  const regex = new RegExp(WIKILINK_REGEX.source, 'g');
  let match: RegExpExecArray | null;
  while ((match = regex.exec(cleanContent)) !== null) {
    const targetTitle = match[1].trim();
    if (targetTitle) {
      matches.add(targetTitle);
    }
  }
  return Array.from(matches);
}

// 自动扫描全库笔记，双向建立拓扑引用映射
export function processNotesWithBacklinks(allNotes: CollectionEntry<'notes'>[]): NoteWithLinks[] {
  // 1. 建立标题与 slug 到笔记的快速索引
  const titleToNoteMap = new Map<string, CollectionEntry<'notes'>>();
  const outlinksMap = new Map<string, string[]>();
  const backlinksMap = new Map<string, { id: string; title: string; stage: string; summary: string }[]>();

  for (const note of allNotes) {
    titleToNoteMap.set(note.data.title.toLowerCase().trim(), note);
    titleToNoteMap.set(note.id.toLowerCase().trim(), note);
    backlinksMap.set(note.id, []);
    
    // 提取正文里的 [[双链]]
    const bodyContent = note.body || '';
    const links = extractWikilinks(bodyContent);
    outlinksMap.set(note.id, links);
  }

  // 2. 遍历计算反向引用 (Backlinks)
  for (const note of allNotes) {
    const links = outlinksMap.get(note.id) || [];
    for (const targetTitle of links) {
      const targetNote = titleToNoteMap.get(targetTitle.toLowerCase().trim());
      if (targetNote && targetNote.id !== note.id) {
        const existingBacklinks = backlinksMap.get(targetNote.id) || [];
        // 避免重复记录
        if (!existingBacklinks.some(b => b.id === note.id)) {
          existingBacklinks.push({
            id: note.id,
            title: note.data.title,
            stage: note.data.stage,
            summary: note.data.summary,
          });
          backlinksMap.set(targetNote.id, existingBacklinks);
        }
      }
    }
  }

  // 3. 组装返回结果
  return allNotes.map((note) => {
    const outlinks = outlinksMap.get(note.id) || [];
    const backlinks = backlinksMap.get(note.id) || [];
    return {
      entry: note,
      outlinks,
      backlinks,
      backlinkCount: backlinks.length,
    };
  });
}
