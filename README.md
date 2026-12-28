# 美国高中学习网站 · US High School Learning

一个给中国学生准备的美国高中（9–12 年级）学习网页应用，中文讲解 + 英文术语。

**在线使用：** https://xieyuke2026-cpu.github.io/us-high-school-learning/

## 内容

- **课程全图**：51 门课程详情（English / Math / Science / Social Studies / 外语 / CS / Arts / PE / 选修，含 AP），按年级与学科筛选，附先修链、难度与中国课程对照
- **边学边练**：80 个完整课时（学习目标、分段讲解、公式表、分步例题、随堂练习、易错纠正、小结清单），51 门课程含逐 Unit 分解与选课避坑
- **AI 助教**：自填 API Key（DeepSeek / OpenAI / 自定义 OpenAI 兼容接口），Key 只存本机浏览器、不进云同步与导出；每课可问 AI、换种讲法、出练习、批改答案
- **小测系统**：240 道题，组卷、即时判分、解析、错题本、成绩历史
- **美国知识体系**：学分、GPA、AP/Honors、选课、大学申请时间线
- **美国常识**：学校生活、地理、政府、节日、英制单位、安全与礼仪
- **日常英文**：32 组场景对话 + 373 个术语闪卡
- **适应期计划**：从 10 年级切入的三年路线与可勾选清单

## 技术

- 前端：单个自包含 `index.html`（无 CDN / 字体 / 图片依赖），GitHub Pages 托管
- 进度：local-first 存浏览器 `localStorage`，支持导出 / 导入 JSON
- 云同步后端：`backend/worker.js`，Cloudflare Worker + D1；不用注册账号，用同步码跨设备同步进度，服务端只存同步码的 SHA-256 哈希
- 防缓存：版本号（当前 v1.1.1）+ `version.json` 版本检查更新横幅 + `sw.js` 网络优先 Service Worker；每次发版同步顶版 `APP_VERSION` / `version.json` / SW 缓存名

各州与各学校毕业要求不同，站内为常见版本，选课前请与学校 counselor 核对。

## License

MIT
