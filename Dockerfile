# syntax=docker/dockerfile:1
#
# =============================================================================
# 用户端门户（Protal）镜像 —— 多阶段：pnpm 构建 → nginx 静态托管
# =============================================================================
#
# 构建：docker build -t tj-portal .
# 或由 compose 统一构建（见 TJ_Project_Api/docker/docker-compose.yaml 的 tj-portal）
#
# ⚠️ 两个基础镜像的选择都有原因，不要随手改：
#
#   1. **构建阶段必须是 glibc 基础镜像**（这里是 Debian 系的 `node:24-bookworm`），
#      **不能换成 alpine**。本项目用 `typescript-native-bridge`（tsgo，Go 写的检查器），
#      它按平台分发二进制，要求 glibc ≥ 2.35；**Alpine / musl 上加载即崩**。
#      `node:24-bookworm` 的 glibc 是 2.36，满足。
#      详见 docs/typescript-native-bridge.md 的「平台约束」。
#
#   2. **运行阶段可以用 alpine**：那里只有 nginx 托管静态文件，
#      产物是纯 JS/CSS/HTML，与 TNB、与 Node 都无关。
#
# 接口地址是**构建期**决定的（`VITE_API_HOST`，Vite 会把它内联进产物）：
# 改它必须重新构建镜像，运行时改环境变量无效。
# 不传该参数时，接口地址走 src/config/proxy.ts 里那张按 MODE 索引的表
# —— 也就是**与改动前完全一致**的原有行为。

# ---------------------------------------------------------------------------
# 阶段 1：构建
# ---------------------------------------------------------------------------
FROM node:24-bookworm AS build

# pnpm 版本与 package.json 里 devEngines.packageManager 保持一致。
# 这里显式安装而不是用 corepack：corepack 不读 devEngines 字段
# （这也是 CI 里必须显式传版本号的同一个原因）。
ARG PNPM_VERSION=12.10.1
RUN npm i -g pnpm@${PNPM_VERSION}

WORKDIR /app

# 先只拷依赖清单再装依赖 —— 源码改动不会让这一层缓存失效。
# ⚠️ `pnpm-workspace.yaml` 必须一起拷：里面有 overrides / catalog（TNB 的替换就在这里）
#    和 allowBuilds 白名单，缺了它 pnpm install 会以 ERR_PNPM_IGNORED_BUILDS 失败。
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .

# 构建期变量。给默认空值，保证"不传参数"时走原有行为。
ARG VITE_API_HOST=""
ARG VITE_SITE_URL=""
ENV VITE_API_HOST=${VITE_API_HOST}
ENV VITE_SITE_URL=${VITE_SITE_URL}

# 用 build-only（= `vp build`）而不是 build：后者是
# `run-p type-check "build-only"`，会再跑一遍 vue-tsc。
# 类型检查属于 CI 的必须通过的检查职责（.github/workflows/ci.yaml 的 quality job），
# 在镜像构建里重复跑一遍只是拖慢构建。
RUN pnpm run build-only

# 产物自检：构建"成功"但产物不全是最难查的一类问题（白屏但构建日志全绿）
RUN test -f dist/index.html || (echo "构建产物缺少 dist/index.html" && exit 1)

# ---------------------------------------------------------------------------
# 阶段 2：运行
# ---------------------------------------------------------------------------
FROM nginx:1.27-alpine AS runtime

# 站点配置（server 块）：SPA 回退、缓存策略、安全响应头。
#
# ⚠️ 必须**两个文件一起拷**：nginx 的 `add_header` 是"当前层级只要有一条，
#    就完全不再继承上层"，所以安全头片段要在每个用了 add_header 的 location 里
#    显式 include（原因详见 security-headers.conf 顶部）。少了片段文件，
#    nginx 会因为 include 找不到文件而**直接启动失败** —— 这是好事，比静默丢头强。
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY security-headers.conf /etc/nginx/snippets/security-headers.conf

# 配置自检：`nginx -t` 在构建期就能拦住语法错误与 include 路径写错，
# 不必等到运行时容器起不来（那时错误信息淹没在编排日志里，更难定位）。
RUN nginx -t

# 只拷产物，不把源码、node_modules、pnpm store 带进运行镜像
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

# 健康检查：能取到首页即视为健康。
# 用 127.0.0.1 而不是 localhost，避免某些环境下解析到 IPv6 而 nginx 只听 IPv4。
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null 2>&1 || exit 1
