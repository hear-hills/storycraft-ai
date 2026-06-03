# StoryCraft-AI 阿里云轻量服务器部署（WordPress 共存版）

适用场景：
- ECS/轻量应用服务器（2C2G）
- 服务器已有 WordPress
- 想新增子域名运行 StoryCraft-AI

## 0. 重要前提

- 建议使用子域名，如 `ai.example.com`
- 安全组至少放行：22, 80, 443
- 不要开放 8000 给公网

## 1. 把项目上传到服务器

可选方式：

```bash
# 在服务器上
cd /opt
git clone <your-repo-url> storycraft-ai
```

或你用 SFTP/宝塔上传到 `/opt/storycraft-ai`。

## 2. 执行一键初始化脚本

```bash
cd /opt/storycraft-ai/deploy/alicloud-lite
sudo bash bootstrap.sh ai.example.com
```

完成后检查：

```bash
systemctl status storycraft-backend --no-pager
curl http://127.0.0.1:8000/api/health
```

## 3. 申请 HTTPS（推荐）

```bash
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx -d ai.example.com
```

## 4. 常用运维命令

```bash
# 重启后端
sudo systemctl restart storycraft-backend

# 查看后端日志
sudo journalctl -u storycraft-backend -f

# 检查 Nginx 配置
sudo nginx -t

# 重载 Nginx
sudo systemctl reload nginx
```

## 5. WordPress 共存建议

- 保持 WordPress 原站点配置不变
- StoryCraft 只占用子域名站点
- 若冲突，检查 Nginx 的 `server_name` 是否准确

## 6. 性能建议（2G 内存）

- 先使用 SQLite，禁用本地大模型
- 暂不启用 Neo4j/Chroma/Redis 的重负载能力
- 建议开启 swap（2G~4G）防止 OOM

## 7. 更新发布流程

```bash
cd /opt/storycraft-ai
# 拉取代码后重新构建前端 + 重启后端
sudo -u storycraft bash -lc 'cd /opt/storycraft-ai/frontend && npm install && npm run build'
sudo -u storycraft bash -lc 'cd /opt/storycraft-ai/backend && . .venv/bin/activate && pip install -r app/requirements.txt'
sudo systemctl restart storycraft-backend
sudo systemctl reload nginx
```
