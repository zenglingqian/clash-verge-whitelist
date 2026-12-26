# Clash Verge 白名单分流配置

**[中文](#中文) | [English](#english)**

## 中文

一套用于 **Clash Verge Rev / Mihomo** 的个人分流方案：以一份节点配置为基础，再用全局扩展脚本完全接管代理组、规则、DNS 与流量嗅探。

核心思路是**纯白名单**：明确需要代理的国外服务、软件和域名走代理；国内、局域网及其余流量默认直连。最终兜底规则是 `MATCH,DIRECT`，不是常见的 `MATCH,PROXY`。

## 文件说明

| 文件 | 用途 |
| --- | --- |
| `clash.js` | Clash Verge「全局扩展配置」脚本，对所有订阅生效 |
| `examples/upload.example.yaml` | 节点配置示例，包含 3 个 VLESS + WebSocket + TLS 节点模板 |
| `.gitignore` | 防止把填有真实节点凭据的本地配置误传到仓库 |

> `upload.example.yaml` 中的 `server`、`uuid`、`servername`、`path` 和 `Host` 都是占位符。使用前必须换成自己的节点信息；填好真实凭据的文件不要提交到公开仓库。

## 架构

```text
节点配置 / 订阅
      │
      ▼
clash.js 全局扩展脚本
      ├── 重建代理组（PROXY、自动选择、各服务组、Steam 组）
      ├── 整份替换分流规则
      ├── 接管 DNS（Fake-IP + 国内 DoH）
      └── 开启流量嗅探（HTTP / TLS / QUIC）
      │
      ▼
白名单分流：命中代理清单 → PROXY；其余 → DIRECT
```

脚本不依赖订阅自带的代理组、规则和 DNS。订阅更新后，只要节点还在，脚本生成的结构保持不变。

## 主要特性

- **个人软件清单优先**：按进程名和域名指定软件走代理或直连，例如 ChatGPT、AiCoin、Muse 走代理，微信、哔哩哔哩、夸克、洛雪音乐、手机连接走直连。
- **服务独立成组**：YouTube、Google、Twitter、Pixiv、学术、哔哩国际版、Telegram、OneDrive 等各自有可选卡片组，默认跟随 `PROXY`。
- **Steam 特殊分流**：国服与下载 CDN 直连，商店、登录、社区和 Steam 进程走代理；直连规则排在进程规则之前，避免下载流量被进程规则带进代理。
- **广告拦截**：`geosite:category-ads-all` 直接 `REJECT`，DNS 层同时对广告域名返回空成功响应。
- **国内与局域网直连**：CN 规则集、私有域名、CN IP 全部直连。
- **Telegram 兜底**：域名、进程和裸 IP 三层都指向 `✈️ Telegram` 组。
- **QUIC 漏点处理**：拒绝未被前面规则接住的 UDP 443，迫使自带 DNS 解析的应用回落 TCP，再由进程或域名规则分流。
- **流量嗅探**：对纯 IP 连接嗅探 HTTP、TLS、QUIC 的域名信息，只用于规则匹配，不改写连接目标。
- **IPv6 关闭**：顶层与 DNS 内的 IPv6 同时关闭，避免真实 IPv6 流量绕过规则。

## DNS 设计

- 模式：`fake-ip`，网段 `198.18.0.1/16`。
- 上游：腾讯 DoH（`doh.pub`）与阿里 DoH（`dns.alidns.com`），节点域名解析也使用这两者互为备份。
- `fake-ip-filter` 排除局域网、Windows 联网检测、QQ/微信登录校验、NTP、STUN 以及部分音乐服务，保证这些场景拿到真实 IP。
- 广告域名返回 `rcode://success`；私有域名走系统 DNS；CN 与 Apple 域名走国内 DoH。

取舍：默认解析只用国内 DoH。命中代理规则的国外域名由节点远端解析，不依赖本地境外 DNS；代价是少数直连的国外域名可能受国内解析结果影响。

使用脚本时，**不要再开启 Clash Verge 图形界面的 DNS 覆写**，否则界面设置会与脚本接管的 DNS 互相覆盖。

## 规则顺序

规则按以下顺序生成并去重，先命中先生效：

1. Hills 全流量强制代理（进程、域名兜底）
2. 个人直连域名清单
3. 个人强制代理域名清单（GitHub、YouTube 等）
4. 个人软件清单（域名规则 + 进程规则）
5. Steam 分流（先国服/下载直连，后商店/进程代理）
6. 广告拦截
7. 国内与私有域名直连
8. Telegram 进程兜底
9. 服务分流表（`geolocation-!cn` 作为国外站兜底，指向 `🌍 漏网之鱼`）
10. IP 层兜底（私有 IP 直连、Telegram IP 代理、日本 IP 代理、CN IP 直连）
11. 拒绝剩余 UDP 443（QUIC 回落 TCP）
12. `MATCH,DIRECT` 纯白名单兜底

## 使用方法

### 1. 准备节点

复制示例配置并填入自己的节点信息：

```bash
cp examples/upload.example.yaml upload.yaml
```

把每个节点里的 `server`、`uuid`、`servername`、`ws-opts.path` 和 `ws-opts.headers.Host` 换成真实值。也可以直接使用已有的机场订阅，脚本只读取其中的节点列表。

### 2. 导入 Clash Verge

将填好的 `upload.yaml` 作为本地配置导入，或添加自己的订阅并选中。

### 3. 安装全局扩展脚本

在 Clash Verge 中打开「全局扩展配置」→「编辑脚本」，把 `clash.js` 的全部内容粘贴进去并保存。脚本会对所有订阅生效。

### 4. 检查并启用

重新加载配置，确认没有报错；然后在代理组中选择 `PROXY` 的默认节点（默认是「自动选择」按延迟测速）。保持图形界面的 DNS 覆写关闭。

## 自定义

日常只需要改 `clash.js` 顶部的几个配置区，`main()` 引擎部分不用动：

| 配置区 | 作用 |
| --- | --- |
| `APPS` | 个人软件清单：进程名、域名、走代理还是直连 |
| `EXCEPTION_DOMAINS` | 强制走代理的域名 |
| `DIRECT_DOMAINS` | 强制直连的域名 |
| `GROUPED_APPS` | 需要单独成组、可点选具体节点的软件 |
| `SERVICE_RULES` | 服务分流表：`[geosite 分类, 目标组]`，按顺序生效 |
| `STEAM_GROUPS` | Steam 国服直连与商店代理的分流定义 |

注意：

- 组名必须完全一致，包括 emoji 和后面的空格。例如规则目标是 `✈️ Telegram`，写成 `Telegram` 会导致配置检查失败。
- `SERVICE_RULES` 中 `geolocation-!cn` 必须放在最后，它是国外站的兜底。
- `STEAM_GROUPS` 的顺序不能调换：直连组必须排在代理进程规则之前。
- 进程名规则主要面向 Windows；其他平台需要改成对应进程名。

## 安全说明

- 节点 `uuid`、WebSocket `path` 与 `Host` 组合相当于节点密码。公开仓库中只能放占位符示例。
- 如果真实凭据曾经公开过，应立即在服务端更换 UUID 和路径，而不是只删除仓库文件——Git 历史和缓存里仍可能留存。
- 本仓库的 `.gitignore` 已忽略 `upload.yaml` 等本地配置，但提交前仍应检查暂存区内容。

## 已知取舍

- 纯白名单意味着没被清单和 `geolocation-!cn` 接住的国外流量会直连；新增常用服务时需要补进清单。
- 拒绝剩余 UDP 443 会让部分 QUIC 应用回落 TCP，兼容性优先于 QUIC 性能。
- 日本 IP 默认走代理（`GEOIP,JP,PROXY`），不需要可删除该规则。
- 关闭 IPv6 适合当前 Fake-IP + 白名单架构；如需 IPv6，需同时修改顶层和 DNS 两处开关并重新验证规则覆盖。

---

## English

A personal traffic-routing setup for **Clash Verge Rev / Mihomo**: starting from a node configuration, a global extension script takes over proxy groups, rules, DNS, and traffic sniffing.

The core idea is a **pure whitelist**: foreign services, apps, and domains that explicitly need a proxy go through the proxy; domestic, LAN, and all remaining traffic goes direct by default. The final fallback rule is `MATCH,DIRECT`, not the usual `MATCH,PROXY`.

### Files

| File | Purpose |
| --- | --- |
| `clash.js` | Clash Verge global extension script, applies to all subscriptions |
| `examples/upload.example.yaml` | Example node configuration with three VLESS + WebSocket + TLS node templates |
| `.gitignore` | Keeps local configs containing real node credentials out of the repository |

> The `server`, `uuid`, `servername`, `path`, and `Host` values in `upload.example.yaml` are placeholders. Replace them with your own node details before use, and never commit a filled-in config to a public repository.

### Architecture

```text
Node config / subscription
      │
      ▼
clash.js global extension script
      ├── Rebuilds proxy groups (PROXY, auto-select, per-service groups, Steam groups)
      ├── Replaces the entire rule set
      ├── Takes over DNS (Fake-IP + domestic DoH)
      └── Enables traffic sniffing (HTTP / TLS / QUIC)
      │
      ▼
Whitelist routing: matches the proxy list → PROXY; everything else → DIRECT
```

The script does not depend on the subscription's own proxy groups, rules, or DNS. As long as the nodes remain after a subscription update, the generated structure stays the same.

### Highlights

- **Personal app list first**: route apps by process name and domain — e.g. ChatGPT, AiCoin, and Muse via proxy; WeChat, Bilibili, Quark, LX Music, and Phone Link direct.
- **Per-service groups**: YouTube, Google, Twitter, Pixiv, Scholar, Bilibili International, Telegram, OneDrive, etc. each get their own selectable group, defaulting to `PROXY`.
- **Steam-specific routing**: China servers and download CDNs go direct; the store, login, community, and Steam processes go via proxy. Direct rules come before process rules so downloads are not dragged into the proxy.
- **Ad blocking**: `geosite:category-ads-all` is `REJECT`ed, and the DNS layer returns an empty success response for ad domains.
- **Domestic and LAN direct**: CN rule set, private domains, and CN IPs all go direct.
- **Telegram fallback**: domain, process, and bare-IP layers all point to the `✈️ Telegram` group.
- **QUIC leak handling**: remaining UDP 443 is rejected, forcing apps with their own DNS resolution to fall back to TCP, where process/domain rules can route them.
- **Traffic sniffing**: pure-IP connections are sniffed for HTTP/TLS/QUIC domain info, used only for rule matching without rewriting the destination.
- **IPv6 disabled**: both the top-level and DNS IPv6 switches are off, so real IPv6 traffic cannot bypass the rules.

### DNS design

- Mode: `fake-ip`, range `198.18.0.1/16`.
- Upstreams: Tencent DoH (`doh.pub`) and Alibaba DoH (`dns.alidns.com`); node-domain resolution uses both as mutual backups.
- `fake-ip-filter` excludes LAN names, Windows connectivity checks, QQ/WeChat login checks, NTP, STUN, and some music services so they receive real IPs.
- Ad domains return `rcode://success`; private domains use system DNS; CN and Apple domains use domestic DoH.

Trade-off: default resolution uses domestic DoH only. Foreign domains matching proxy rules are resolved remotely by the node, so local overseas DNS is unnecessary; the cost is that the few foreign domains going direct may be affected by domestic resolution results.

When using this script, **do not enable Clash Verge's GUI DNS override** — it would fight with the DNS the script manages.

### Rule order

Rules are generated in the following order and de-duplicated; first match wins:

1. Hills forced via proxy (process and domain fallback)
2. Personal direct-domain list
3. Personal forced-proxy domain list (GitHub, YouTube, etc.)
4. Personal app list (domain rules + process rules)
5. Steam routing (China/download direct first, store/process proxy after)
6. Ad blocking
7. Domestic and private domains direct
8. Telegram process fallback
9. Service routing table (`geolocation-!cn` as the foreign-site fallback, pointing to `🌍 漏网之鱼`)
10. IP-layer fallback (private IP direct, Telegram IP proxy, Japan IP proxy, CN IP direct)
11. Reject remaining UDP 443 (QUIC falls back to TCP)
12. `MATCH,DIRECT` pure-whitelist fallback

### Usage

#### 1. Prepare nodes

Copy the example config and fill in your own node details:

```bash
cp examples/upload.example.yaml upload.yaml
```

Replace each node's `server`, `uuid`, `servername`, `ws-opts.path`, and `ws-opts.headers.Host` with real values. An existing subscription also works — the script only reads its node list.

#### 2. Import into Clash Verge

Import the filled-in `upload.yaml` as a local profile, or add and select your subscription.

#### 3. Install the global extension script

In Clash Verge, open the global extension config editor and paste the full contents of `clash.js`, then save. The script applies to all subscriptions.

#### 4. Verify and enable

Reload the configuration and confirm there are no errors. Then pick the default node for `PROXY` (it defaults to auto-select by latency). Keep the GUI DNS override off.

### Customization

Day to day, only edit the config sections at the top of `clash.js`; the `main()` engine does not need changes:

| Section | Purpose |
| --- | --- |
| `APPS` | Personal app list: process names, domains, proxy or direct |
| `EXCEPTION_DOMAINS` | Domains forced via proxy |
| `DIRECT_DOMAINS` | Domains forced direct |
| `GROUPED_APPS` | Apps that get their own group with individually selectable nodes |
| `SERVICE_RULES` | Service routing table: `[geosite category, target group]`, applied in order |
| `STEAM_GROUPS` | Steam China-direct vs store-proxy definitions |

Notes:

- Group names must match exactly, including the emoji and the space after it. For example, the rule target is `✈️ Telegram`; writing `Telegram` fails config validation.
- `geolocation-!cn` must stay last in `SERVICE_RULES`; it is the foreign-site fallback.
- Do not reorder `STEAM_GROUPS`: the direct group must come before the proxy process rules.
- Process-name rules mainly target Windows; adjust them for other platforms.

### Security

- A node's `uuid` combined with its WebSocket `path` and `Host` acts as its password. Public repositories should only contain placeholder examples.
- If real credentials were ever exposed, rotate the UUID and path on the server immediately instead of only deleting repository files — Git history and caches may retain them.
- The included `.gitignore` already ignores `upload.yaml` and similar local configs, but still check the staging area before committing.

### Known trade-offs

- A pure whitelist means foreign traffic not covered by the lists or `geolocation-!cn` goes direct; add frequently used services to the lists as needed.
- Rejecting remaining UDP 443 makes some QUIC apps fall back to TCP, favoring compatibility over QUIC performance.
- Japan IPs go via proxy by default (`GEOIP,JP,PROXY`); remove that rule if you do not need it.
- Disabling IPv6 suits this Fake-IP + whitelist architecture; to enable IPv6, change both the top-level and DNS switches and re-verify rule coverage.
