import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// 制定数字花园笔记的内容契约 (Schema)
const notes = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/notes' }),
  schema: z.object({
    title: z.string(),
    // 思维成熟度生命周期：萌芽种子 / 枝叶生长 / 参天常青
    stage: z.enum(['seedling', 'budding', 'evergreen']),
    // 知识领域：AI/全栈架构/认知心智/科学哲学/游戏交互/读书沉思
    category: z.enum(['ai', 'dev', 'cognition', 'philosophy', 'gaming', 'reading']),
    // 标签数组
    tags: z.array(z.string()).default([]),
    // 核心金句摘要
    summary: z.string(),
    // 是否作为首屏当前攻坚主线课题
    featured: z.boolean().default(false),
    // 封面大写几何代号，如 [ FIRST PRINCIPLES ]
    code: z.string().optional(),
    // 更新日期
    updated: z.string().or(z.date()),
    // 预计阅读时间
    readTime: z.string().default('5 分钟'),
  }),
});

export const collections = { notes };
