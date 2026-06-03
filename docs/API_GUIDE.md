# StoryCraft-AI API 文档

> 完整的 REST API 参考和集成指南

---

## 📋 目录

1. [认证](#认证)
2. [基本信息](#基本信息)
3. [项目管理](#项目管理)
4. [人物管理](#人物管理)
5. [情节管理](#情节管理)
6. [世界设定](#世界设定)
7. [写作编辑](#写作编辑)
8. [风格作家](#风格作家)
9. [灵感库](#灵感库)
10. [出版中心](#出版中心)
11. [WebSocket](#websocket)
12. [错误处理](#错误处理)
13. [速率限制](#速率限制)

---

## 认证

### 登录

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password"
}
```

**响应 (200 OK)**：
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "expires_in": 3600,
  "user": {
    "id": "user_123",
    "email": "user@example.com",
    "name": "John Doe"
  }
}
```

### 注册

```http
POST /api/auth/register
Content-Type: application/json

{
  "email": "newuser@example.com",
  "password": "password",
  "name": "Jane Doe"
}
```

**响应 (201 Created)**：
```json
{
  "id": "user_124",
  "email": "newuser@example.com",
  "name": "Jane Doe"
}
```

### 登出

```http
POST /api/auth/logout
Authorization: Bearer {access_token}
```

**响应 (200 OK)**：
```json
{
  "message": "Successfully logged out"
}
```

### 刷新 Token

```http
POST /api/auth/refresh
Authorization: Bearer {refresh_token}
```

**响应 (200 OK)**：
```json
{
  "access_token": "new_token...",
  "expires_in": 3600
}
```

---

## 基本信息

### 获取当前用户信息

```http
GET /api/users/me
Authorization: Bearer {access_token}
```

**响应 (200 OK)**：
```json
{
  "id": "user_123",
  "email": "user@example.com",
  "name": "John Doe",
  "created_at": "2026-01-15T10:30:00Z",
  "subscription": "pro"
}
```

### 更新用户信息

```http
PUT /api/users/me
Authorization: Bearer {access_token}
Content-Type: application/json

{
  "name": "John Smith",
  "preferences": {
    "theme": "dark",
    "language": "zh-CN"
  }
}
```

**响应 (200 OK)**：
```json
{
  "id": "user_123",
  "name": "John Smith",
  "preferences": {
    "theme": "dark",
    "language": "zh-CN"
  }
}
```

---

## 项目管理

### 获取项目列表

```http
GET /api/projects
Authorization: Bearer {access_token}
```

**查询参数**：
- `page` (int, optional): 分页，默认 1
- `limit` (int, optional): 每页数量，默认 20
- `sort` (string, optional): 排序字段，默认 `updated_at`

**响应 (200 OK)**：
```json
{
  "items": [
    {
      "id": "proj_123",
      "title": "我的奇幻小说",
      "description": "一部充满魔法的冒险故事",
      "type": "novel",
      "status": "draft",
      "style_writer_id": "mojbai",
      "progress": 0.35,
      "created_at": "2026-05-01T09:00:00Z",
      "updated_at": "2026-05-30T14:23:00Z",
      "chapter_count": 15,
      "word_count": 45000
    }
  ],
  "total": 3,
  "page": 1,
  "limit": 20
}
```

### 创建项目

```http
POST /api/projects
Authorization: Bearer {access_token}
Content-Type: application/json

{
  "title": "我的奇幻小说",
  "description": "一部充满魔法的冒险故事",
  "type": "novel",
  "style_writer_id": "mojbai",
  "outline": "第一章：...\n第二章：..."
}
```

**响应 (201 Created)**：
```json
{
  "id": "proj_124",
  "title": "我的奇幻小说",
  "description": "一部充满魔法的冒险故事",
  "type": "novel",
  "style_writer_id": "mojbai",
  "status": "draft",
  "created_at": "2026-05-30T15:00:00Z"
}
```

### 获取项目详情

```http
GET /api/projects/{project_id}
Authorization: Bearer {access_token}
```

**响应 (200 OK)**：
```json
{
  "id": "proj_123",
  "title": "我的奇幻小说",
  "description": "一部充满魔法的冒险故事",
  "type": "novel",
  "status": "draft",
  "style_writer_id": "mojbai",
  "outline": "...",
  "progress": 0.35,
  "word_count": 45000,
  "chapter_count": 15,
  "characters_count": 8,
  "created_at": "2026-05-01T09:00:00Z",
  "updated_at": "2026-05-30T14:23:00Z",
  "owner_id": "user_123",
  "last_edited_at": "2026-05-30T14:23:00Z",
  "style_parameters": {
    "sentence_length_avg": 15,
    "adjective_density": 0.18,
    "dialogue_percentage": 0.35
  }
}
```

### 更新项目

```http
PUT /api/projects/{project_id}
Authorization: Bearer {access_token}
Content-Type: application/json

{
  "title": "我的奇幻小说（修订版）",
  "description": "更新后的描述",
  "style_writer_id": "lengfeng"
}
```

**响应 (200 OK)**：
```json
{
  "id": "proj_123",
  "title": "我的奇幻小说（修订版）",
  "style_writer_id": "lengfeng",
  "updated_at": "2026-05-30T15:30:00Z"
}
```

### 删除项目

```http
DELETE /api/projects/{project_id}
Authorization: Bearer {access_token}
```

**响应 (204 No Content)**

---

## 人物管理

### 获取项目中的所有人物

```http
GET /api/projects/{project_id}/characters
Authorization: Bearer {access_token}
```

**查询参数**：
- `page` (int, optional): 分页
- `limit` (int, optional): 每页数量

**响应 (200 OK)**：
```json
{
  "items": [
    {
      "id": "char_001",
      "project_id": "proj_123",
      "name": "艾琳",
      "age": 25,
      "gender": "female",
      "role": "protagonist",
      "personality": {
        "openness": 0.8,
        "conscientiousness": 0.7,
        "extraversion": 0.6,
        "agreeableness": 0.5,
        "neuroticism": 0.3
      },
      "background": "出身于魔法世家的年轻魔法师...",
      "goals": ["掌握禁忌魔法", "复仇"],
      "flaws": ["过于骄傲", "容易冲动"],
      "relationships": {
        "char_002": {
          "name": "卡尔",
          "type": "lover",
          "conflict": "立场不同"
        }
      },
      "consistency_score": 0.92,
      "created_at": "2026-05-01T10:00:00Z"
    }
  ],
  "total": 8
}
```

### 创建人物

```http
POST /api/projects/{project_id}/characters
Authorization: Bearer {access_token}
Content-Type: application/json

{
  "name": "艾琳",
  "age": 25,
  "gender": "female",
  "role": "protagonist",
  "background": "出身于魔法世家的年轻魔法师...",
  "personality": {
    "openness": 0.8,
    "conscientiousness": 0.7,
    "extraversion": 0.6,
    "agreeableness": 0.5,
    "neuroticism": 0.3
  },
  "goals": ["掌握禁忌魔法", "复仇"],
  "flaws": ["过于骄傲", "容易冲动"],
  "appearance": "长发黑眼...",
  "voice": "温和却坚定"
}
```

**响应 (201 Created)**：
```json
{
  "id": "char_001",
  "name": "艾琳",
  "project_id": "proj_123",
  "consistency_score": 0.92
}
```

### 获取人物详情

```http
GET /api/projects/{project_id}/characters/{character_id}
Authorization: Bearer {access_token}
```

**响应 (200 OK)**：
```json
{
  "id": "char_001",
  "name": "艾琳",
  "age": 25,
  "background": "...",
  "personality": {...},
  "relationships": {
    "char_002": {
      "name": "卡尔",
      "type": "lover"
    }
  },
  "appearances": [
    {
      "chapter": 1,
      "description": "第一次出现时..."
    }
  ],
  "consistency_issues": [
    {
      "type": "dialogue_mismatch",
      "chapter": 5,
      "message": "对话风格与性格设定不符"
    }
  ]
}
```

### 更新人物

```http
PUT /api/projects/{project_id}/characters/{character_id}
Authorization: Bearer {access_token}
Content-Type: application/json

{
  "background": "更新后的背景故事...",
  "goals": ["掌握禁忌魔法", "复仇", "保护同伴"]
}
```

**响应 (200 OK)**

### 删除人物

```http
DELETE /api/projects/{project_id}/characters/{character_id}
Authorization: Bearer {access_token}
```

**响应 (204 No Content)**

### 检查人物一致性

```http
POST /api/projects/{project_id}/characters/{character_id}/check-consistency
Authorization: Bearer {access_token}
```

**响应 (200 OK)**：
```json
{
  "character_id": "char_001",
  "consistency_score": 0.92,
  "issues": [
    {
      "type": "dialogue_mismatch",
      "severity": "high",
      "chapter": 5,
      "message": "对话中使用了'特别'一词，但冷锋风格应避免此词"
    },
    {
      "type": "behavior_inconsistency",
      "severity": "medium",
      "chapter": 8,
      "message": "角色行为与之前的性格设定不符"
    }
  ]
}
```

---

## 情节管理

### 获取项目情节大纲

```http
GET /api/projects/{project_id}/plots
Authorization: Bearer {access_token}
```

**响应 (200 OK)**：
```json
{
  "items": [
    {
      "id": "plot_001",
      "chapter": 1,
      "title": "魔法学院的一天",
      "content": "艾琳在魔法学院度过平凡的一天...",
      "events": [
        {
          "order": 1,
          "description": "早晨课程",
          "characters": ["char_001"]
        }
      ],
      "foreshadowings": [
        {
          "id": "fore_001",
          "description": "神秘的魔法书",
          "status": "pending"
        }
      ]
    }
  ]
}
```

### 创建情节

```http
POST /api/projects/{project_id}/plots
Authorization: Bearer {access_token}
Content-Type: application/json

{
  "chapter": 1,
  "title": "魔法学院的一天",
  "content": "艾琳在魔法学院度过平凡的一天...",
  "events": [
    {
      "order": 1,
      "description": "早晨课程",
      "characters": ["char_001"]
    }
  ]
}
```

**响应 (201 Created)**

### 更新情节

```http
PUT /api/projects/{project_id}/plots/{plot_id}
Authorization: Bearer {access_token}
Content-Type: application/json

{
  "content": "修改后的内容..."
}
```

**响应 (200 OK)**

### 添加伏笔

```http
POST /api/projects/{project_id}/plots/{plot_id}/foreshadowings
Authorization: Bearer {access_token}
Content-Type: application/json

{
  "description": "神秘的魔法书",
  "suggested_collection_chapter": 5
}
```

**响应 (201 Created)**：
```json
{
  "id": "fore_001",
  "description": "神秘的魔法书",
  "status": "pending",
  "suggested_collection_chapter": 5
}
```

### 检查伏笔回收情况

```http
GET /api/projects/{project_id}/foreshadowing-report
Authorization: Bearer {access_token}
```

**响应 (200 OK)**：
```json
{
  "total_foreshadowings": 5,
  "collected": 3,
  "pending": 2,
  "details": [
    {
      "id": "fore_001",
      "description": "神秘的魔法书",
      "introduced_chapter": 1,
      "suggested_collection_chapter": 5,
      "status": "pending",
      "recommendation": "建议在第5章回收"
    }
  ]
}
```

---

## 世界设定

### 获取世界设定

```http
GET /api/projects/{project_id}/worlds
Authorization: Bearer {access_token}
```

**响应 (200 OK)**：
```json
{
  "items": [
    {
      "id": "world_001",
      "name": "埃瑞斯大陆",
      "description": "一个充满魔法的大陆...",
      "rules": [
        {
          "id": "rule_001",
          "name": "魔法消耗法力值",
          "description": "每次施法都会消耗施术者的法力值",
          "enforcement_level": "strict"
        }
      ],
      "magic_system": {
        "type": "rune-based",
        "power_source": "internal",
        "limitations": ["需要学习", "消耗生命力"]
      }
    }
  ]
}
```

### 创建世界

```http
POST /api/projects/{project_id}/worlds
Authorization: Bearer {access_token}
Content-Type: application/json

{
  "name": "埃瑞斯大陆",
  "description": "一个充满魔法的大陆...",
  "rules": [
    {
      "name": "魔法消耗法力值",
      "description": "每次施法都会消耗施术者的法力值",
      "enforcement_level": "strict"
    }
  ]
}
```

**响应 (201 Created)**

### 验证世界规则一致性

```http
POST /api/projects/{project_id}/worlds/{world_id}/check-consistency
Authorization: Bearer {access_token}
Content-Type: application/json

{
  "content": "艾琳凭空创造了一棵树。"
}
```

**响应 (200 OK)**：
```json
{
  "violations": [
    {
      "rule": "魔法消耗法力值",
      "severity": "high",
      "message": "该内容违反了'魔法不应凭空创造物质'的规则"
    }
  ],
  "valid": false
}
```

---

## 写作编辑

### 获取稿件

```http
GET /api/projects/{project_id}/manuscript
Authorization: Bearer {access_token}
```

**响应 (200 OK)**：
```json
{
  "id": "ms_123",
  "project_id": "proj_123",
  "content": "第一章 魔法学院\n...",
  "version": 3,
  "word_count": 45000,
  "chapter_count": 15,
  "last_modified": "2026-05-30T14:23:00Z",
  "style_report": {
    "consistency_score": 0.92,
    "avg_sentence_length": 15.2,
    "adjective_density": 0.18
  }
}
```

### 保存稿件

```http
POST /api/projects/{project_id}/manuscript/save
Authorization: Bearer {access_token}
Content-Type: application/json

{
  "content": "更新后的内容..."
}
```

**响应 (200 OK)**：
```json
{
  "id": "ms_123",
  "version": 4,
  "last_modified": "2026-05-30T15:30:00Z",
  "autosaved": false
}
```

### 自动保存

```http
POST /api/projects/{project_id}/manuscript/autosave
Authorization: Bearer {access_token}
Content-Type: application/json

{
  "content": "...",
  "position": 1250
}
```

**响应 (200 OK)**

### 获取修订建议

```http
POST /api/projects/{project_id}/manuscript/refine
Authorization: Bearer {access_token}
Content-Type: application/json

{
  "content": "他走进房间，感到非常害怕。",
  "range": {
    "start": 0,
    "end": 15
  },
  "focus": "overall"
}
```

**响应 (200 OK)**：
```json
{
  "suggestions": [
    {
      "type": "character_consistency",
      "severity": "high",
      "original": "他走进房间，感到非常害怕。",
      "suggestion": "他推开门。里面很黑。没人。他的手开始发抖。",
      "agent": "LanguageAlchemist",
      "reason": "对话风格应更冷峻"
    },
    {
      "type": "pacing",
      "severity": "medium",
      "suggestion": "建议缩短这个句子以加快节奏",
      "agent": "RhythmConductor"
    }
  ]
}
```

### 获取版本历史

```http
GET /api/projects/{project_id}/manuscript/versions
Authorization: Bearer {access_token}
```

**查询参数**：
- `limit` (int): 返回最近的 N 个版本

**响应 (200 OK)**：
```json
{
  "items": [
    {
      "version": 4,
      "created_at": "2026-05-30T15:30:00Z",
      "word_count": 45100,
      "change_summary": "Added chapter 15"
    },
    {
      "version": 3,
      "created_at": "2026-05-30T14:23:00Z",
      "word_count": 45000,
      "change_summary": "Revised chapter 10"
    }
  ]
}
```

### 比较版本

```http
GET /api/projects/{project_id}/manuscript/versions/{version1}/compare/{version2}
Authorization: Bearer {access_token}
```

**响应 (200 OK)**：
```json
{
  "version1": 3,
  "version2": 4,
  "diff": [
    {
      "type": "addition",
      "line": 450,
      "content": "新增的内容..."
    },
    {
      "type": "deletion",
      "line": 200,
      "content": "删除的内容..."
    }
  ]
}
```

---

## 风格作家

### 获取所有可用作家

```http
GET /api/style-writers
Authorization: Bearer {access_token}
```

**响应 (200 OK)**：
```json
{
  "items": [
    {
      "id": "mojbai",
      "name": "墨白",
      "tagline": "以古人之笔，写今日之事",
      "description": "古典文言风格...",
      "specialties": ["仙侠", "历史", "武侠"],
      "characteristics": ["四字成语", "对仗工整", "话本叙事"],
      "parameters": {
        "sentence_length_avg": 8,
        "adjective_density": 0.05,
        "dialogue_percentage": 0.30
      },
      "example": "推扉而入，满庭落叶..."
    },
    {
      "id": "lengfeng",
      "name": "冷锋",
      "tagline": "用最少的字，说最重的话",
      "description": "冷峻简洁风格..."
    }
  ],
  "total": 10
}
```

### 获取作家详情

```http
GET /api/style-writers/{writer_id}
Authorization: Bearer {access_token}
```

**响应 (200 OK)**：
```json
{
  "id": "lengfeng",
  "name": "冷锋",
  "tagline": "用最少的字，说最重的话",
  "description": "海明威式硬汉文风，短句、冷峻、克制...",
  "specialties": ["悬疑", "都市", "军事"],
  "characteristics": ["极短句", "极少形容词", "动作驱动"],
  "parameters": {
    "sentence_length": {
      "min": 2,
      "max": 15,
      "average": 8
    },
    "adjective_density": 0.05,
    "adverb_density": 0.02,
    "dialogue_percentage": 0.40,
    "disabled_words": ["非常", "很", "似乎", "感到"],
    "preferred_words": ["干脆", "冷", "硬"]
  },
  "techniques": [
    "冰山理论",
    "动词优先",
    "对话即揭示"
  ],
  "examples": [
    {
      "original": "他感到非常愤怒，狠狠地摔上门。",
      "rewritten": "他摔上门。走了。",
      "explanation": "删除所有心理描写和修饰词"
    }
  ]
}
```

### 设置项目风格作家

```http
POST /api/projects/{project_id}/style-writer
Authorization: Bearer {access_token}
Content-Type: application/json

{
  "writer_id": "lengfeng"
}
```

**响应 (200 OK)**：
```json
{
  "project_id": "proj_123",
  "writer_id": "lengfeng",
  "applied_at": "2026-05-30T15:30:00Z"
}
```

### 使用风格作家进行润色

```http
POST /api/refine/with-style
Authorization: Bearer {access_token}
Content-Type: application/json

{
  "project_id": "proj_123",
  "content": "他走进房间，看到桌上有一杯还冒着热气的茶。",
  "writer_id": "lengfeng",
  "action": "refine"
}
```

**响应 (200 OK)**：
```json
{
  "original": "他走进房间，看到桌上有一杯还冒着热气的茶。",
  "rewritten": "门开了。房间是黑的。没人。桌上的茶冒着热气。",
  "writer": "冷锋",
  "explanation": "使用冷峻简洁风格，删除所有修饰词和心理描写",
  "confidence": 0.95
}
```

### 进行风格一致性检查

```http
POST /api/style-check
Authorization: Bearer {access_token}
Content-Type: application/json

{
  "project_id": "proj_123",
  "full_manuscript": true
}
```

**响应 (200 OK)**：
```json
{
  "project_id": "proj_123",
  "writer_id": "lengfeng",
  "consistency_score": 0.92,
  "statistics": {
    "avg_sentence_length": 8.2,
    "adjective_density": 0.048,
    "dialogue_percentage": 0.41,
    "disabled_word_count": 3
  },
  "issues": [
    {
      "type": "disabled_word_usage",
      "severity": "high",
      "chapter": 5,
      "line": 120,
      "word": "非常",
      "suggestion": "删除此词以符合风格"
    },
    {
      "type": "sentence_length_anomaly",
      "severity": "medium",
      "chapter": 8,
      "line": 250,
      "avg_length": 35,
      "expected": 8,
      "suggestion": "建议缩短此句子"
    }
  ],
  "recommendations": [
    "第3章中有过多的形容词，建议精简",
    "第15章节奏过慢，建议缩短句子"
  ]
}
```

---

## 灵感库

### 获取灵感列表

```http
GET /api/projects/{project_id}/inspirations
Authorization: Bearer {access_token}
```

**响应 (200 OK)**：
```json
{
  "items": [
    {
      "id": "insp_001",
      "title": "寻宝冒险",
      "description": "一个寻找失落的魔法宝物的故事",
      "category": "adventure",
      "tags": ["探险", "魔法", "陷阱"],
      "variations": [
        "主角是贪婪的盗贼",
        "主角是正义的骑士",
        "主角是无所谓的流浪汉"
      ],
      "feasibility_score": 0.85,
      "created_at": "2026-05-15T10:00:00Z"
    }
  ]
}
```

### 添加灵感

```http
POST /api/projects/{project_id}/inspirations
Authorization: Bearer {access_token}
Content-Type: application/json

{
  "title": "寻宝冒险",
  "description": "一个寻找失落的魔法宝物的故事",
  "category": "adventure",
  "tags": ["探险", "魔法"]
}
```

**响应 (201 Created)**

### AI 扩展灵感

```http
POST /api/projects/{project_id}/inspirations/{inspiration_id}/expand
Authorization: Bearer {access_token}
```

**响应 (200 OK)**：
```json
{
  "original": "寻宝冒险",
  "variations": [
    "主角是贪婪的盗贼，与法律冲突",
    "主角是正义的骑士，使命驱动",
    "主角是无所谓的流浪汉，被迫参与",
    "多队伍竞争同一宝物",
    "寻宝是陷阱，真正目标另有其他"
  ]
}
```

---

## 出版中心

### 生成出版格式

```http
POST /api/projects/{project_id}/publication/generate
Authorization: Bearer {access_token}
Content-Type: application/json

{
  "format": "epub",
  "include_metadata": true,
  "include_toc": true
}
```

**格式支持**：
- `epub` - EPUB 电子书
- `pdf` - PDF 文档
- `docx` - Word 文档
- `html` - HTML 网页
- `markdown` - Markdown 格式

**响应 (200 OK)**：
```json
{
  "id": "pub_001",
  "project_id": "proj_123",
  "format": "epub",
  "file_url": "https://api.storycraft.ai/files/pub_001.epub",
  "file_size": 1024000,
  "created_at": "2026-05-30T15:30:00Z",
  "metadata": {
    "title": "我的奇幻小说",
    "author": "John Doe",
    "created_date": "2026-05-30"
  }
}
```

### 获取出版历史

```http
GET /api/projects/{project_id}/publications
Authorization: Bearer {access_token}
```

**响应 (200 OK)**：
```json
{
  "items": [
    {
      "id": "pub_001",
      "format": "epub",
      "file_url": "...",
      "created_at": "2026-05-30T15:30:00Z",
      "word_count": 45000
    }
  ]
}
```

### 下载出版文件

```http
GET /api/publications/{publication_id}/download
Authorization: Bearer {access_token}
```

**响应 (200 OK)**：
- 返回对应格式的文件

---

## WebSocket

### 连接 WebSocket

```
ws://api.storycraft.ai/ws?token={access_token}&project_id={project_id}
```

### 订阅事件

连接后，客户端可以订阅以下事件：

```javascript
// 订阅稿件更新
{
  "action": "subscribe",
  "event": "manuscript_updated",
  "project_id": "proj_123"
}

// 订阅人物变更
{
  "action": "subscribe",
  "event": "character_updated",
  "project_id": "proj_123"
}

// 订阅 AI 建议
{
  "action": "subscribe",
  "event": "suggestion",
  "project_id": "proj_123"
}
```

### 接收消息

```javascript
// 稿件更新事件
{
  "event": "manuscript_updated",
  "data": {
    "project_id": "proj_123",
    "version": 4,
    "word_count": 45100,
    "updated_by": "user_123",
    "timestamp": "2026-05-30T15:30:00Z"
  }
}

// AI 实时建议
{
  "event": "suggestion",
  "data": {
    "type": "character_consistency",
    "severity": "high",
    "agent": "LanguageAlchemist",
    "original": "...",
    "suggestion": "...",
    "timestamp": "2026-05-30T15:30:05Z"
  }
}
```

---

## 错误处理

### 错误响应格式

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "请求数据验证失败",
    "details": [
      {
        "field": "email",
        "message": "邮箱格式不正确"
      }
    ]
  }
}
```

### 常见错误码

| 错误码 | HTTP 状态码 | 说明 |
|--------|------------|------|
| `INVALID_CREDENTIALS` | 401 | 认证失败 |
| `UNAUTHORIZED` | 403 | 没有权限访问 |
| `NOT_FOUND` | 404 | 资源不存在 |
| `VALIDATION_ERROR` | 400 | 数据验证失败 |
| `CONFLICT` | 409 | 资源冲突（如重复的项目名称） |
| `RATE_LIMIT_EXCEEDED` | 429 | 超过速率限制 |
| `INTERNAL_ERROR` | 500 | 服务器内部错误 |

---

## 速率限制

### 限制规则

- **免费用户**：100 请求/小时
- **专业用户**：1000 请求/小时
- **企业用户**：无限制

### 检查限制状态

每个响应头包含：

```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 45
X-RateLimit-Reset: 1622332800
```

### 超限处理

当超过限制时，返回 429 错误：

```json
{
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "已超过速率限制，请稍后再试",
    "retry_after": 3600
  }
}
```

---

## 使用示例

### 完整的创建项目工作流

```bash
# 1. 登录
curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "user@example.com", "password": "password"}'

# 获取 token: eyJ0eXAiOiJKV1Q...

# 2. 创建项目
curl -X POST http://localhost:8000/api/projects \
  -H "Authorization: Bearer eyJ0eXAiOiJKV1Q..." \
  -H "Content-Type: application/json" \
  -d '{
    "title": "我的奇幻小说",
    "style_writer_id": "lengfeng"
  }'

# 获取 project_id: proj_123

# 3. 添加人物
curl -X POST http://localhost:8000/api/projects/proj_123/characters \
  -H "Authorization: Bearer eyJ0eXAiOiJKV1Q..." \
  -H "Content-Type: application/json" \
  -d '{
    "name": "艾琳",
    "age": 25,
    "background": "..."
  }'

# 4. 保存稿件
curl -X POST http://localhost:8000/api/projects/proj_123/manuscript/save \
  -H "Authorization: Bearer eyJ0eXAiOiJKV1Q..." \
  -H "Content-Type: application/json" \
  -d '{
    "content": "第一章...\n"
  }'

# 5. 获取风格润色建议
curl -X POST http://localhost:8000/api/refine/with-style \
  -H "Authorization: Bearer eyJ0eXAiOiJKV1Q..." \
  -H "Content-Type: application/json" \
  -d '{
    "project_id": "proj_123",
    "content": "他走进房间，感到非常害怕。",
    "writer_id": "lengfeng"
  }'
```

---

**最后更新**：2026-05-30
