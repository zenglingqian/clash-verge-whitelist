# Clash Verge Whitelist Routing Config

**[中文](README.md) | English**


A personal traffic-routing setup for **Clash Verge Rev / Mihomo**: starting from a node configuration, a global extension script takes over proxy groups, rules, DNS, and traffic sniffing.

The core idea is a **pure whitelist**: foreign services, apps, and domains that explicitly need a proxy go through the proxy; domestic, LAN, and all remaining traffic goes direct by default. The final fallback rule is `MATCH,DIRECT`, not the usual `MATCH,PROXY`.

## Files

| File | Purpose |
| --- | --- |
| `clash.js` | Clash Verge global extension script, applies to all subscriptions |
| `examples/upload.example.yaml` | Example node configuration with three VLESS + WebSocket + TLS node templates |
| `.gitignore` | Keeps local configs containing real node credentials out of the repository |

> The `server`, `uuid`, `servername`, `path`, and `Host` values in `upload.example.yaml` are placeholders. Replace them with your own node details before use, and never commit a filled-in config to a public repository.

## Architecture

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

## Highlights

- **Personal app list first**: route apps by process name and domain — e.g. ChatGPT, AiCoin, and Muse via proxy; WeChat, Bilibili, Quark, LX Music, and Phone Link direct.
- **Per-service groups**: YouTube, Google, Twitter, Pixiv, Scholar, Bilibili International, Telegram, OneDrive, etc. each get their own selectable group, defaulting to `PROXY`.
- **Steam-specific routing**: China servers and download CDNs go direct; the store, login, community, and Steam processes go via proxy. Direct rules come before process rules so downloads are not dragged into the proxy.
- **Ad blocking**: `geosite:category-ads-all` is `REJECT`ed, and the DNS layer returns an empty success response for ad domains.
- **Domestic and LAN direct**: CN rule set, private domains, and CN IPs all go direct.
- **Telegram fallback**: domain, process, and bare-IP layers all point to the `✈️ Telegram` group.
- **QUIC leak handling**: remaining UDP 443 is rejected, forcing apps with their own DNS resolution to fall back to TCP, where process/domain rules can route them.
- **Traffic sniffing**: pure-IP connections are sniffed for HTTP/TLS/QUIC domain info, used only for rule matching without rewriting the destination.
- **IPv6 disabled**: both the top-level and DNS IPv6 switches are off, so real IPv6 traffic cannot bypass the rules.

## DNS design

- Mode: `fake-ip`, range `198.18.0.1/16`.
- Upstreams: Tencent DoH (`doh.pub`) and Alibaba DoH (`dns.alidns.com`); node-domain resolution uses both as mutual backups.
- `fake-ip-filter` excludes LAN names, Windows connectivity checks, QQ/WeChat login checks, NTP, STUN, and some music services so they receive real IPs.
- Ad domains return `rcode://success`; private domains use system DNS; CN and Apple domains use domestic DoH.

Trade-off: default resolution uses domestic DoH only. Foreign domains matching proxy rules are resolved remotely by the node, so local overseas DNS is unnecessary; the cost is that the few foreign domains going direct may be affected by domestic resolution results.

When using this script, **do not enable Clash Verge's GUI DNS override** — it would fight with the DNS the script manages.

## Rule order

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

## Usage

### 1. Prepare nodes

Copy the example config and fill in your own node details:

```bash
cp examples/upload.example.yaml upload.yaml
```

Replace each node's `server`, `uuid`, `servername`, `ws-opts.path`, and `ws-opts.headers.Host` with real values. An existing subscription also works — the script only reads its node list.

### 2. Import into Clash Verge

Import the filled-in `upload.yaml` as a local profile, or add and select your subscription.

### 3. Install the global extension script

In Clash Verge, open the global extension config editor and paste the full contents of `clash.js`, then save. The script applies to all subscriptions.

### 4. Verify and enable

Reload the configuration and confirm there are no errors. Then pick the default node for `PROXY` (it defaults to auto-select by latency). Keep the GUI DNS override off.

## Customization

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

## Security

- A node's `uuid` combined with its WebSocket `path` and `Host` acts as its password. Public repositories should only contain placeholder examples.
- If real credentials were ever exposed, rotate the UUID and path on the server immediately instead of only deleting repository files — Git history and caches may retain them.
- The included `.gitignore` already ignores `upload.yaml` and similar local configs, but still check the staging area before committing.

## Known trade-offs

- A pure whitelist means foreign traffic not covered by the lists or `geolocation-!cn` goes direct; add frequently used services to the lists as needed.
- Rejecting remaining UDP 443 makes some QUIC apps fall back to TCP, favoring compatibility over QUIC performance.
- Japan IPs go via proxy by default (`GEOIP,JP,PROXY`); remove that rule if you do not need it.
- Disabling IPv6 suits this Fake-IP + whitelist architecture; to enable IPv6, change both the top-level and DNS switches and re-verify rule coverage.
