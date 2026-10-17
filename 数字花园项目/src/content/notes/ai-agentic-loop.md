---
title: "Agentic 架构的 4 种反射循环模式与评估"
stage: "evergreen"
category: "ai"
tags: ["智能体工程", "LLM", "系统设计"]
featured: false
code: "[ AGENTIC LOOP ]"
summary: "从单步执行到 ReAct、Reflexion 及多智能体投票共识机制的优缺点比对。"
updated: "2026-09-30"
readTime: "12 分钟"
---

# Agentic 架构的 4 种反射循环模式与评估

单纯的 Prompt 工程（Zero-shot / Few-shot）正在向带有状态机和反馈循环的智能体（Agentic Workflow）演进。

## 4 种经典循环模式
1. **反思评估（Reflection）**：让模型自我 Critique 并重写代码。
2. **工具调用（Tool Use）**：通过环境反馈与工具执行结果修正路径。
3. **规划分解（Planning）**：拆解多步子任务，动态维护待办队列。
4. **多智能体协作（Multi-agent Collaboration）**：不同角色交叉验证。

结合 [[端侧向量索引与知识库在个人网站的落地]]，智能体可以轻松挂载本地私有知识库；而遵循 [[认知框架：自底向上的第一性原理思维]]，能够有效防止智能体陷入死循环或幻觉蔓延。
