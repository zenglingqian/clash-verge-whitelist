// Clash Verge「全局扩展配置」→ 编辑脚本（对所有订阅生效）
// 架构：完全接管 —— 重建代理组 + 整份替换规则 + DNS 接管 + 个人清单前置
// 日常只改 ① ② ②′ ③ 几个配置区，main() 是引擎不用动

// ===== ① 个人软件清单（优先级最高）=====
const APPS = [
  {
    name: "Z-Library.exe",
    policy: "PROXY",
    domains: [],
    processes: ["Z-Library.exe"]
  }, {
    name: "chatgpt",
    policy: "PROXY",
    domains: ["chatgpt.com",
      "openai.com",
      "auth.openai.com",
      "oaistatic.com",
      "oaiusercontent.com"

    ],
    processes: ["ChatGPT.exe"]
  }, {
    name: "AiCoin",
    policy: "PROXY",
    domains: [
      "aicoin.com",          // 主站 / API / IM / 行情 / 交易（pc.aicoin.com、im-socket.aicoin.com、trade.aicoin.com 等）
      "aicoin.net.cn",       // 国内备用域名
      "aicoinstorage.com",   // 静态资源存储
      "aicoinstorge.com",    // 静态资源存储（app 内拼写变体，真实存在）
    ],
    processes: ["AiCoin.exe"]
  }, {
    // Meta（Facebook）Muse —— 全程代理，不走直连
    // Muse.Root.exe 主程序；Muse.ChromeHost.exe 内嵌浏览器宿主
    name: "Muse",
    policy: "PROXY",
    domains: [],
    processes: ["Muse.Root.exe", "Muse.ChromeHost.exe"]
  }, {
    name: "哔哩哔哩.exe",
    policy: "DIRECT",
    domains: [],
    processes: ["哔哩哔哩.exe"]
  }, {
    name: "quark.exe",
    policy: "DIRECT",
    domains: [],
    processes: ["quark.exe"]
  }, {
    // 微信全家桶（新版4.0）—— 全部走直连
    // Weixin.exe 主程序；WeChatAppEx.exe 小程序/公众号网页容器；
    // shareSender.exe 分享组件；crashpad_handler.exe 崩溃上报
    name: "微信（主程序）",
    policy: "DIRECT",
    domains: [],
    processes: ["Weixin.exe", "WeChatAppEx.exe"]
  }, {
    name: "Edge 浏览器",
    policy: "DIRECT",
    domains: [],
    processes: ["msedge.exe"]
  }, {
    name: "LX Music（洛雪音乐）",
    policy: "DIRECT",
    domains: [],
    processes: ["LX Music.exe"]
  }, {
    name: "Hills",
    policy: "PROXY",
    domains: ["hills.im", "api.dandanplay.net"],
    processes: ["HillsLite.exe", "HillsPlayer.exe"]
  }, {
    // 「手机连接」(Phone Link / 跨设备) —— 全程直连，避免经代理连不上手机
    name: "手机连接",
    policy: "DIRECT",
    domains: ["phonelink.microsoft.com", "yourphone.microsoft.com", "crossdevice.microsoft.com", "phone.link"],
    processes: [
      "PhoneExperienceHost.exe", "YourPhoneAppProxyHost.exe", "YourPhone.exe",
      "CrossDeviceService.exe", "CrossDeviceResume.exe",
    ]
  },
  // {
  //   name: "抖音（即使访问国内域名/IP 也走代理）",
  //   policy: "PROXY",
  //   domains: [
  //     "douyin.com", "iesdouyin.com", "douyinvod.com", "douyinlive.com",
  //     "douyinpic.com", "douyincdn.com", "douyinstatic.com", "snssdk.com",
  //     "amemv.com", "pstatp.com", "byteimg.com", "bytecdn.cn", "zijieapi.com",
  //   ],
  //   processes: ["douyin.exe"]
  // },
];

const EXCEPTION_DOMAINS = ["trakt.tv",
  "auth.grokusercontent.com",
  "github.com",
  "z-library.bz",
  "z-library.biz",
  "accounts.binancezh.info",
  "githubusercontent.com",
  "jsdelivr.net",
  "youtube.com"
];
// 强制直连域名清单（个人直连白名单）
const DIRECT_DOMAINS = [
  "speedtest.example.com",
];

// 单独成组、卡片里可直接点具体节点的软件：[APPS 里的 name 前缀, 组名]
const GROUPED_APPS = [
  ["Edge 浏览器", "🖥 Edge"],
  ["抖音", "🎵 抖音"],
];

// ===== ② 服务分流表：[geosite 分类, 目标]，按顺序生效 =====
// 目标写组名 = 自动建同名卡片组（默认跟随 PROXY）；
// 写 DIRECT/REJECT/PROXY = 走内置策略或主组，不建组
// 每个分类只出现一次，天然去重
const SERVICE_RULES = [
  ["youtube", "📺 YouTube"],
  ["google", "🔍 Google"],
  ["twitter", "🐦 Twitter"],
  ["pixiv", "🎨 Pixiv"],
  ["category-scholar-!cn", "🎓 学术"],
  ["biliintl", "📹 哔哩国际版"],
  ["telegram", "✈️ Telegram"],                // 显式接住 TG 域名，走总闸
  ["onedrive", "☁️ OneDrive"],
  ["microsoft@cn", "DIRECT"],
  ["apple-cn", "DIRECT"],
  ["category-games@cn", "DIRECT"],
  ["geolocation-!cn", "🌍 漏网之鱼"],   // 国外站兜底，放服务表最后
];

// ===== ②′ Steam 专属分流（按数组书写顺序生效：直连的组必须写在前面）=====
// categories = geosite 分类（先展开成域名规则），processes = 进程规则（后展开）
// 顺序关键：🎮 Steam-cn 的域名规则必须排在 🎮 Steam 的进程规则之前，
// 否则 steam.exe 会把国服 / 下载 CDN 一起拽进代理
const STEAM_GROUPS = [
  {
    name: "🎮 Steam-cn", policy: "DIRECT",
    categories: ["steam@cn", "category-game-platforms-download"],  // 国服 17 条 + 下载 CDN 491 条
    processes: [],
  },
  {
    name: "🎮 Steam", policy: "PROXY",
    categories: ["steam"],                                          // 商店 / 登录 / 社区 / 库
    processes: ["steam.exe", "steamwebhelper.exe"],
  },
];

function main(config) {
  const proxies = (config.proxies || []).map(p => p.name);
  const hasNodes = proxies.length > 0;

  // ---------- 1. 重建所有代理组 ----------
  const groups = [];
  if (hasNodes) {
    groups.push({
      name: "自动选择", type: "url-test",
      url: "https://www.gstatic.com/generate_204",
      interval: 300, tolerance: 50,
      proxies: proxies,
    });
  }

  groups.push({
    name: "PROXY", type: "select",
    proxies: [...(hasNodes ? ["自动选择"] : []), ...proxies, "DIRECT"],
  });
  for (const [, target, def] of SERVICE_RULES) {
    if (["DIRECT", "REJECT", "PROXY"].includes(target)) continue;
    const all = ["PROXY", ...(hasNodes ? ["自动选择"] : []), ...proxies, "DIRECT"];
    const first = def || "PROXY";                       // 没写第三参数的照旧默认 PROXY
    groups.push({
      name: target, type: "select",
      proxies: [first, ...all.filter(x => x !== first)],  // 默认放第一位
    });
  }

  // Steam 专属组（配置见 ②′ STEAM_GROUPS）
  for (const g of STEAM_GROUPS) {
    const all = ["PROXY", ...(hasNodes ? ["自动选择"] : []), ...proxies, "DIRECT"];
    groups.push({
      name: g.name, type: "select",
      proxies: [g.policy, ...all.filter(x => x !== g.policy)],   // 默认项放第一位
    });
  }

  for (const app of APPS) {
    const hit = GROUPED_APPS.find(([pre]) => app.name.startsWith(pre));
    if (!hit) continue;
    groups.push({
      name: hit[1], type: "select",
      proxies: [
        app.policy === "DIRECT" ? "DIRECT" : "PROXY",     // 默认选项放第一位
        app.policy === "DIRECT" ? "PROXY" : "DIRECT",
        ...proxies,                                        // ← 可单独点的节点
      ],
    });
  }
  config["proxy-groups"] = groups;
  config.ipv6 = false; // 禁用 IPv6

  config["find-process-mode"] = "strict";

  // ---------- 2. 规则集 ----------
  config["rule-providers"] = {
    cn: {
      type: "http", behavior: "domain", format: "mrs",
      url: "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/cn.mrs",
      path: "./provider/rule-set/geosite-cn.mrs",
      interval: 86400,
    },
  };

  // ---------- 3. DNS 接管 ----------
  config.dns = {
    enable: true,
    ipv6: false,
    "enhanced-mode": "fake-ip",
    "fake-ip-range": "198.18.0.1/16",
    "fake-ip-filter": [
      // 局域网 / NAS / 路由器（+.lan 比原来的 *.lan 多覆盖裸主机名）
      "+.local", "+.lan", "+.home.arpa",
      // Windows 联网检测（不排除会误报“无 Internet”）
      "+.msftconnecttest.com", "+.msftncsi.com",
      // QQ / 微信登录校验
      "localhost.ptlogin2.qq.com",
      // 系统对时 NTP（假 IP 会导致对时失败）
      "time.windows.com", "time.apple.com", "pool.ntp.org", "*.ntp.org.cn", "ntp.aliyun.com",
      // STUN / WebRTC 打洞（需要真实 IP）
      "stun.*.*", "stun.*.*.*",
      // 音乐服务（洛雪的音源，地区判断依赖真实解析）
      "music.163.com", "*.music.163.com", "*.126.net",
      "y.qq.com", "*.y.qq.com",
      "*.kuwo.cn", "songsearch.kugou.com", "trackercdn.kugou.com",
    ],
    "default-nameserver": ["223.5.5.5", "119.29.29.29"],
    "proxy-server-nameserver": ["https://doh.pub/dns-query", "https://dns.alidns.com/dns-query",],

    // 默认解析（未命中 nameserver-policy 的域名走这里）：
    // fake-ip+代理下，命中代理规则的国外域名由节点远端解析，本地无需境外 DNS；
    // 1.1.1.1/8.8.8.8 的 DoH 国内常不可达，只会产生无效请求，故默认只留国内 DoH。
    // 代价：直连的国外域名用国内 DNS 解析可能被污染——数量少，可接受。
    "nameserver": [
      "https://doh.pub/dns-query",
      "https://dns.alidns.com/dns-query",
    ],
    "nameserver-policy": {
      "geosite:category-ads-all": "rcode://success",
      "geosite:private": "system",
      "geosite:cn,apple": ["https://doh.pub/dns-query", "https://dns.alidns.com/dns-query"],
      "+.example.com": ["https://doh.pub/dns-query", "https://dns.alidns.com/dns-query"],
    },
    // 备选思路（未启用）：默认国内，另把 geolocation-!cn 明确指向境外 DNS
    // "geosite:geolocation-!cn": ["https://1.1.1.1/dns-query", "https://8.8.8.8/dns-query"],
    // "geosite:cn,apple-cn,microsoft@cn": ["https://doh.pub/dns-query", "https://dns.alidns.com/dns-query"],
  };


  // ---------- 3½ 流量嗅探（关键修复：堵住「自带DNS解析」APP 的 QUIC 直连漏点）----------
  // AiCoin 等应用自己解析 DNS，直接对真实 IP 发起 QUIC(UDP 443) 连接：
  // 连接建立时内核既拿不到域名、UDP 进程识别也会失败 → 域名规则/进程规则全部够不着 → 漏进 MATCH,DIRECT 直连。
  // 嗅探握手包里的 SNI 把真实 IP 还原成域名后，DOMAIN-SUFFIX 规则即可正常命中（内核 RuleHost() 优先用 SniffHost）。
  config.sniffer = {
    enable: true,
    "parse-pure-ip": true,          // 对纯 IP、无域名的连接强制嗅探（正是 AiCoin 的情况）
    "override-destination": false,  // 只参与规则匹配、不改实际连接目标（避免破坏 uTLS 指纹代理链路）
    sniff: {
      HTTP: { ports: [80, "8080-8888"] },
      TLS: { ports: [443, 8443] },
      QUIC: { ports: [443, 8443] }, // ← AiCoin 的 QUIC (UDP 443) 靠这条还原域名
    },
    "skip-domain": ["+.push.apple.com", "Mijia Cloud"],
  };

  // ---------- 4. 整份替换规则 ----------
  const rules = [];
  const seen = new Set();
  const emit = (r) => { if (!seen.has(r)) { seen.add(r); rules.push(r); } };

  // ⓪ Hills Lite 全流量强制走代理：域名 + 进程 + 裸IP 三层兜底，压在所有规则最前面
  // HillsLite.exe / HillsPlayer.exe 即使解析到国内 CDN 域名或直连国内 IP，也一律 PROXY，
  // 不受后面 RULE-SET,cn / GEOIP,CN,DIRECT / MATCH,DIRECT 影响。
  emit("PROCESS-NAME,HillsLite.exe,PROXY");
  emit("PROCESS-NAME,HillsPlayer.exe,PROXY");
  emit("DOMAIN-SUFFIX,hills.im,PROXY");
  emit("DOMAIN-SUFFIX,api.dandanplay.net,PROXY");

  // ①′ 个人直连清单（最优先，压在所有规则前面）
  for (const d of DIRECT_DOMAINS) emit(`DOMAIN-SUFFIX,${d},DIRECT`);

  // ① 个人清单（最高优先级）
  for (const d of EXCEPTION_DOMAINS) emit(`DOMAIN-SUFFIX,${d},PROXY`);
  for (const app of APPS) {
    const hit = GROUPED_APPS.find(([pre]) => app.name.startsWith(pre));
    const target = hit ? hit[1] : (app.policy === "DIRECT" ? "DIRECT" : "PROXY");
    for (const d of app.domains) emit(`DOMAIN-SUFFIX,${d},${target}`);
    for (const p of app.processes) emit(`PROCESS-NAME,${p},${target}`);
  }

  // ①″ Steam 专属分流（配置见 ②′ STEAM_GROUPS，按数组书写顺序展开，勿调换）
  for (const g of STEAM_GROUPS) {
    for (const cat of g.categories) emit(`GEOSITE,${cat},${g.name}`);
    for (const p of g.processes) emit(`PROCESS-NAME,${p},${g.name}`);
  }

  // ② 广告拦截放最前
  emit("GEOSITE,category-ads-all,REJECT");

  // ③ 国内/内网域名直连
  emit("RULE-SET,cn,DIRECT");
  emit("GEOSITE,private,DIRECT");

  // ③′ Telegram 全进程兜底走代理：GEOIP 库漏掉的 CDN 段、IPv6 段不会再落回直连
  emit("PROCESS-NAME,Telegram.exe,✈️ Telegram");

  // ④ 服务分流表按序生成
  for (const [cat, target] of SERVICE_RULES) emit(`GEOSITE,${cat},${target}`);

  // ④′ 冗余保险：mrs 缓存与 geosite.dat 版本错位时兜住新增 cn 域名（结果仍 DIRECT）
  emit("GEOSITE,cn,DIRECT");

  // ⑤ IP 层兜底
  emit("GEOIP,private,DIRECT,no-resolve");
  emit("GEOIP,telegram,✈️ Telegram,no-resolve");// 只接裸 IP 连接；TG 域名已由 GEOSITE,telegram 接住
  emit("GEOIP,JP,PROXY,no-resolve");
  emit("GEOIP,CN,DIRECT");

  // ⑤½ 堵 QUIC 直连漏点：自带 DNS 的 APP（AiCoin 等）对真实 IP 发 QUIC(UDP 443)，
  // 进程识别在 UDP 上不可靠、UDP 嗅探是异步的（会话已在首包匹配完，无法回滚）→ 必漏 MATCH,DIRECT 直连。
  // 拒绝 UDP 443 后 APP 会立即回落 TCP（TCP 进程识别可靠），再由上方个人清单规则正常分流。
  // 注：走 fake-ip 的 QUIC（系统 DNS 正常解析的）不受影响，仍在上方规则里被域名规则接住。
  emit("AND,((NETWORK,udp),(DST-PORT,443)),REJECT");

  // ⑥ 最终兜底：纯白名单
  emit("MATCH,DIRECT");

  config.rules = rules;
  return config;
}