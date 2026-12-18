# shopping-list

周末聚餐采购清单 · 多人实时同步版（Supabase）

## 功能

- 六个分类卡片框：汤底 / 肉类 / 菜类 / 海鲜类 / 材料·杂项 / 零食·其他，框内独立滚动
- 点圆圈勾选已购置，新勾的停 3 秒后自动沉到本框底部
- 菜名、采购人可直接点击修改；框底随时新增条目
- 多设备同步：接 Supabase，每 5 秒自动拉取合并，正在输入时不会被打断
- 离线可用：无网络时自动存入本机，恢复后继续同步

## 文件

| 文件 | 作用 |
| --- | --- |
| `index.html` | 页面结构 |
| `styles.css` | 样式与手机适配 |
| `app.js` | 交互、本地存储、云端同步 |

## 开启访问地址（GitHub Pages）

仓库 → Settings → Pages → Build and deployment

1. Source 选 `Deploy from a branch`
2. Branch 选 `main`，目录选 `/ (root)`
3. 点 Save，等 1～2 分钟

地址：`https://ashin-wong.github.io/shopping-list/`

## 云端同步

数据库已建好，页面里已内置地址与公开密钥，默认打开即同步。

- 项目：Supabase `lpadnvotvikynrysojbm`（ap-southeast-2）
- 表：`public.shopping_items`（`id` 主键，其余字段：list_id / cat / name / buyer / done / done_at / updated_at）
- 策略：RLS 已开启，anon 可读写

## 安全提醒

公开密钥只能读写这一张表，泄漏风险有限；但请勿在仓库里放 Supabase 的 `service_role` 密钥或数据库密码。
拿到链接的人都能编辑清单，如需限制人员需额外接入 Supabase Auth。
