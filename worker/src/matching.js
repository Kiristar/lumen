// Strict track matching, Traditional->Simplified CJK normalization, and bilingual LRC utilities.

const T2S_PAIRS = [
  '說说紅红愛爱夢梦淚泪戀恋倫伦陳陈鄧邓張张傑杰興兴駿骏華华劉刘許许楊杨蘇苏蕭萧鄭郑謝谢盧卢韋韦黃黄羅罗孫孙吳吴趙赵葉叶龍龙',
  '國国雲云風风飛飞門门開开關关頭头東东車车長长馬马鳥鸟魚鱼電电话话語语書书買买賣卖認认识识誰谁聽听講讲邊边遠远進进運运選选',
  '間间應应该该樣样憶忆實实為为麼么們们這这个个來来時时会会对对過过還还没没問问覺觉現现發发經经讓让給给難难見见獨独歡欢樂乐',
  '聲声響响靜静溫温陰阴陽阳島岛嶼屿藍蓝綠绿雙双隻只幾几歲岁紀纪離离別别傷伤錯错遺遗願愿舊旧輕轻親亲壞坏瘋疯畫画寫写讀读變变',
  '換换斷断續续結结終终點点線线圓圆滿满歸归飄飘墜坠櫻樱樹树橋桥樓楼燈灯鐘钟錶表鏡镜簾帘紙纸筆笔調调節节韻韵詩诗词词戲戏剧剧',
  '場场牽牵擁拥謊谎約约諾诺緣缘蹟迹蹤踪靈灵體体軀躯顏颜臉脸髮发齒齿腳脚階阶鐵铁軌轨機机艙舱灣湾濱滨灘滩濤涛湧涌塵尘煙烟霧雾',
  '灑洒燒烧燼烬滅灭熾炽熱热凍冻痕痕癒愈療疗贖赎誤误遲迟緩缓驟骤恆恒暫暂餘余尋寻覓觅隱隐趕赶歷历驗验证证確确禱祷氣气觸触裂裂',
  '毀毁廢废殘残補补復复睜睁閉闭眺眺視视窺窥嘆叹吶呐喚唤訴诉談谈應应拒拒絕绝捨舍棄弃懷怀貴贵寶宝貝贝鑽钻銀银銅铜鋼钢絲丝綢绸',
  '紗纱緞缎錦锦繡绣繪绘輝辉煌煌鬱郁淵渊獄狱聖圣潔洁純纯淺浅濃浓軟软堅坚強强懼惧驚惊訝讶亂乱雜杂鬧闹喧喧嘩哗謐谧侶侣屬属鄰邻',
  '鄉乡鎮镇際际陸陆峽峡嶺岭叢丛瓣瓣種种穀谷麥麦嵐岚靄霭飆飙颱台颶飓捲卷渦涡漣涟漁渔槳桨錨锚輪轮軸轴轉转动动頓顿躍跃蕩荡搖摇',
  '擺摆顫颤擊击撫抚緊紧鬆松釋释綁绑縛缚鎖锁鑰钥啟启顯显濺溅濕湿乾干綻绽榮荣艷艳嬌娇緻致細细膩腻澀涩鹹咸鮮鲜涼凉釀酿瞭了曉晓',
  '學学习习練练試试題题頁页號号碼码數数計计圖图錄录傳传訊讯網网絡络載载儲储檔档刪删編编辑辑譯译註注評评论论議议報报導导聞闻',
  '誌志權权專专單单獎奖盃杯軍军亞亚敗败勝胜贏赢輸输戰战斗斗爭争奪夺搶抢護护衛卫禦御擋挡順顺從从隨随帶带领领劃划舉举撐撑遞递',
  '贈赠禮礼價价費费錢钱幣币財财窮穷貧贫賤贱優优惡恶醜丑虛虚誠诚偽伪義义惱恼閒闲懶懒憊惫癢痒暈晕測测決决擇择揀拣撿捡丟丢擲掷',
  '彎弯纏缠繞绕圍围環环鏈链紐纽繩绳針针縫缝織织塗涂掃扫淨净髒脏污污濁浊齊齐隊队陣阵營营壘垒牆墙戶户廳厅閣阁臺台園园館馆舖铺',
  '攤摊壩坝廟庙殿殿宮宫塚冢墳坟屍尸骸骸鳳凤鶴鹤鷹鹰鴉鸦鵲鹊鶯莺鷗鸥鴿鸽鵝鹅鴨鸭雞鸡鯨鲸鯊鲨龜龟蝦虾蟲虫蟬蝉螢萤蟻蚁貓猫獅狮',
  '豬猪蘭兰蓮莲楓枫樺桦蘋苹檸柠鹽盐醬酱湯汤飯饭麵面餅饼飲饮盤盘壺壶籃篮籠笼褲裤裝装饰饰燭烛暢畅暢畅週周闊阔龐庞億亿萬万豐丰',
  '盡尽異异讚赞頌颂詠咏唸念築筑創创設设構构聯联併并獵猎訪访觀观賞赏覽览閱阅蒼苍剎刹頃顷曆历晝昼無无與与點点',
].join('');

const T2S_MAP = new Map();
for (let i = 0; i + 1 < T2S_PAIRS.length; i += 2) {
  if (T2S_PAIRS[i] !== T2S_PAIRS[i + 1]) T2S_MAP.set(T2S_PAIRS[i], T2S_PAIRS[i + 1]);
}

export function toSimpleCjk(str) {
  if (!str) return '';
  let out = '';
  for (const ch of str) out += T2S_MAP.get(ch) || ch;
  return out;
}

export function cleanTitle(s) {
  const c = (s || '')
    .replace(/\s*[-–—]\s*((\d{4}\s*)?(re-?master(ed)?|live|mono|stereo|single|radio edit|edit|version|mix|from\b|feat\.?|ft\.?|with\b|bonus|acoustic|demo|explicit|clean)).*$/i, '')
    .replace(/\s*[(\[（【]\s*(feat\.?|ft\.?|with|from|re-?master|live|prod\.?|bonus|explicit|clean|deluxe|acoustic|demo|版|電影|电影|劇|剧|插曲|主題曲|主题曲|片頭曲|片头曲|片尾曲|動畫|动画)[^)\]）】]*[)\]）】]/ig, '')
    .trim();
  return c || (s || '').trim();
}

export function norm(s) {
  return toSimpleCjk(s || '')
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[\s\p{P}\p{S}]+/gu, '');
}

// Common Spotify English/romanized <-> CJK artist aliases (normalized keys)
const ARTIST_GROUPS = [
  ['jaychou', '周杰伦'],
  ['easonchan', '陈奕迅'],
  ['mayday', '五月天'],
  ['jjlin', '林俊杰'],
  ['gem', 'gemtang', '邓紫棋'],
  ['fayewong', '王菲', '王靖雯'],
  ['amei', 'amit', '张惠妹', '阿密特'],
  ['jolintsai', '蔡依林'],
  ['hebetien', '田馥甄'],
  ['ericchou', '周兴哲'],
  ['accusefive', '告五人'],
  ['leehomwang', '王力宏'],
  ['davidtao', '陶喆'],
  ['khalilfong', '方大同'],
  ['yogalin', '林宥嘉'],
  ['lalahsu', '徐佳莹'],
  ['sodagreen', 'oaeen', '苏打绿', '鱼丁糸'],
  ['jamhsiao', '萧敬腾'],
  ['ronghaoli', '李荣浩'],
  ['jokerxue', '薛之谦'],
  ['silencewang', '汪苏泷'],
  ['fishleong', '梁静茹'],
  ['stefaniesun', '孙燕姿'],
  ['tanyachua', '蔡健雅'],
  ['alin', '黄丽玲'],
  ['reneliu', '刘若英'],
  ['rainieyang', '杨丞琳'],
  ['cyndiwang', '王心凌'],
  ['angelazhang', '张韶涵'],
  ['wubai', '伍佰', '伍佰chinablue'],
  ['jonathanlee', '李宗盛'],
  ['wakinchau', 'emilchau', '周华健'],
  ['jackycheung', '张学友'],
  ['andylau', '刘德华'],
  ['lesliecheung', '张国荣'],
  ['teresateng', '邓丽君'],
  ['crowdlu', '卢广仲'],
  ['weibird', '韦礼安'],
  ['cheerchen', '陈绮贞'],
  ['waawei', '魏如萱'],
  ['powerstation', '动力火车'],
  ['eggplantegg', '茄子蛋'],
  ['nopartyforcaodong', '草东没有派对'],
  ['sunsetrollercoaster', '落日飞车'],
  ['showlo', '罗志祥'],
  ['willpan', '潘玮柏'],
  ['nickthereal', '周汤豪'],
  ['hinscheung', '张敬轩'],
  ['joeyyung', '容祖儿'],
  ['miriamyeung', '杨千嬅'],
  ['hackenlee', '李克勤'],
  ['kenshiyonezu', '米津玄师', '米津玄師'],
  ['hikaruutada', 'utadahikaru', '宇多田光', '宇多田ヒカル'],
  ['aimyon', '爱缪', 'あいみょん'],
  ['fujiikaze', '藤井风', '藤井風'],
  ['officialhigedandism', 'official髭男dism'],
  ['yoasobi', '夜游'],
  ['yorushika', 'ヨルシカ'],
  ['ado', 'アド'],
  ['lisa', '织部里沙'],
  ['iu', '李知恩', '아이유'],
  ['taeyeon', '金泰妍', '태연'],
  ['bts', '防弹少年团', '방탄소년단'],
  ['gdragon', '权志龙'],
];

const ALIAS_LOOKUP = new Map();
for (const group of ARTIST_GROUPS) {
  const normed = group.map(norm).filter(Boolean);
  for (const key of normed) {
    const set = ALIAS_LOOKUP.get(key) || new Set();
    for (const other of normed) set.add(other);
    ALIAS_LOOKUP.set(key, set);
  }
}

export function expandArtistNames(names) {
  const out = new Set();
  for (const raw of names || []) {
    if (!raw) continue;
    const n = norm(raw);
    if (!n) continue;
    out.add(n);
    const aliases = ALIAS_LOOKUP.get(n);
    if (aliases) for (const a of aliases) out.add(a);
    // Also split combined strings like "周杰伦 (Jay Chou)" or "A / B"
    for (const part of raw.split(/[/,&、()（）\[\]]+/)) {
      const pn = norm(part);
      if (pn && pn.length >= 2) {
        out.add(pn);
        const pa = ALIAS_LOOKUP.get(pn);
        if (pa) for (const a of pa) out.add(a);
      }
    }
  }
  return out;
}

const COVER_MOD_RE = /(原唱|翻唱|\bcover\b|钢琴版|鋼琴版|纯音乐|純音樂|伴奏|\bkaraoke\b|卡拉\s*ok|\binstrumental\b|\bbacking\s*track\b|翻自|吉他版|八音盒|铃声|鈴聲|dj版|\bdj\s*mix\b|sped\s*up|slowed|8d\s*audio|nightcore)/i;
const LIVE_RE = /(\blive\b|现场|現場|演唱会|演唱會|巡回|巡迴|unplugged)/i;
const REMIX_RE = /(\bremix\b|\bmix\b|混音|电音|電音)/i;
const ACOUSTIC_RE = /(\bacoustic\b|不插电|不插電|木吉他)/i;

export function isTitleMatch(queryTitle, candTitle) {
  const qRaw = norm(queryTitle);
  const qClean = norm(cleanTitle(queryTitle));
  const cRaw = norm(candTitle);
  const cClean = norm(cleanTitle(candTitle));
  if (!qClean || !cClean) return { ok: false, exact: false };
  if (cClean === qClean || cRaw === qRaw || cClean === qRaw || cRaw === qClean) {
    return { ok: true, exact: true };
  }
  const shorter = Math.min(qClean.length, cClean.length);
  const longer = Math.max(qClean.length, cClean.length);
  if (shorter >= 2 && (cClean.includes(qClean) || qClean.includes(cClean)) && shorter / longer >= 0.55) {
    return { ok: true, exact: false };
  }
  return { ok: false, exact: false };
}

export function isArtistMatch(queryArtists, candArtists) {
  const qSet = expandArtistNames(queryArtists);
  const cSet = expandArtistNames(candArtists);
  if (!qSet.size || !cSet.size) return { ok: false, exact: false };
  for (const q of qSet) {
    if (cSet.has(q)) return { ok: true, exact: true };
  }
  for (const q of qSet) {
    if (q.length < 3) continue;
    for (const c of cSet) {
      if (c.length < 3) continue;
      if (q.includes(c) || c.includes(q)) return { ok: true, exact: false };
    }
  }
  return { ok: false, exact: false };
}

/**
 * Strictly scores a provider search candidate against a Spotify track query.
 * Returns -Infinity if the candidate should be rejected (wrong song / cover / duration mismatch).
 */
export function scoreCandidate(cand, query, rank = 0) {
  if (!cand || !cand.name) return -Infinity;

  // 1. Duration hard guard (Spotify provides exact track duration in seconds)
  const qDur = Number(query.duration) || 0;
  const cDur = Number(cand.duration) || 0;
  let durDiff = 0;
  if (qDur > 0 && cDur > 0) {
    durDiff = Math.abs(cDur - qDur);
    if (durDiff > 6) return -Infinity;
  }

  // 2. Reject obvious covers / karaoke / instrumental / piano versions unless Spotify track itself asks for them
  const qAll = `${query.track || ''} ${query.album || ''}`;
  const cAll = `${cand.name || ''} ${cand.album || ''}`;
  if (COVER_MOD_RE.test(cAll) && !COVER_MOD_RE.test(qAll)) return -Infinity;

  // 3. Title match is mandatory
  const tm = isTitleMatch(query.track, cand.name);
  const aliasMatch = !tm.ok && (cand.aliases || []).some(a => isTitleMatch(query.track, a).ok);
  if (!tm.ok && !aliasMatch) return -Infinity;

  // 4. Artist match is mandatory so covers by unrelated uploaders are always rejected
  const am = isArtistMatch(query.artists, cand.artists);
  if (!am.ok) return -Infinity;

  const albumMatch = !!(query.album && cand.album && (
    norm(cleanTitle(query.album)) === norm(cleanTitle(cand.album)) ||
    (norm(cleanTitle(query.album)).length >= 3 && (
      norm(cleanTitle(cand.album)).includes(norm(cleanTitle(query.album))) ||
      norm(cleanTitle(query.album)).includes(norm(cleanTitle(cand.album)))
    ))
  ));

  let score = 0;
  score += tm.exact ? 45 : 28;
  score += am.exact ? 40 : 26;
  if (albumMatch) score += 12;
  score -= durDiff * 5;
  score -= Math.min(rank, 5) * 1.5;

  // Penalize version mismatches (Live / Remix / Acoustic) when Spotify title doesn't have them
  if (LIVE_RE.test(cAll) !== LIVE_RE.test(qAll)) score -= 28;
  if (REMIX_RE.test(cAll) !== REMIX_RE.test(qAll)) score -= 25;
  if (ACOUSTIC_RE.test(cAll) !== ACOUSTIC_RE.test(qAll)) score -= 18;

  return score;
}

export function decodeHtmlEntities(str) {
  if (!str) return '';
  return str
    .replace(/&apos;|&#39;|&#x27;/gi, "'")
    .replace(/&quot;|&#34;/gi, '"')
    .replace(/&amp;|&#38;/gi, '&')
    .replace(/&lt;|&#60;/gi, '<')
    .replace(/&gt;|&#62;/gi, '>')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) ? String.fromCharCode(code) : _;
    });
}

const TIMESTAMP_RE = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
const LINE_TAG_RE = /^\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/;
const INSTRUMENTAL_RE = /(纯音乐.*请欣赏|純音樂.*請欣賞|此歌曲为没有填词的纯音乐|此歌曲為沒有填詞的純音樂|没有填词|沒有填詞|pure\s*music|instrumental\s*only)/i;
const CREDIT_LINE_RE = /^(作词|作詞|作曲|编曲|編曲|制作人|製作人|监制|監製|词|詞|曲|演唱|原唱|混音|母带|母帶|和声|和聲|合声|合聲|吉他|贝斯|貝斯|鼓|弦乐|弦樂|录音|錄音|出品|发行|發行|OP|SP|Lyrics?|Lyricist|Written by|Composer|Composed by|Producer|Produced by|Arranger|Arranged by)\s*[:：]/i;

function msOf(m, s, f) {
  const frac = f || '0';
  return (+m * 60 + +s) * 1000 + (frac.length === 1 ? +frac * 100 : frac.length === 2 ? +frac * 10 : +frac.slice(0, 3));
}

function fmtTag(ms) {
  const clamped = Math.max(0, Math.round(ms));
  const m = Math.floor(clamped / 60000);
  const s = Math.floor((clamped % 60000) / 1000);
  const cs = Math.floor((clamped % 1000) / 10);
  return `[${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}]`;
}

function parseTimedLines(lrc) {
  let offset = 0;
  const rows = [];
  for (const raw of (lrc || '').split(/\r?\n/)) {
    let line = raw.trim();
    if (!line) continue;
    const off = line.match(/^\[offset:\s*([+-]?\d+)\s*\]$/i);
    if (off) { offset = +off[1]; continue; }
    const stamps = [];
    let m;
    while ((m = line.match(LINE_TAG_RE))) {
      stamps.push(msOf(m[1], m[2], m[3]));
      line = line.slice(m[0].length);
    }
    if (!stamps.length) continue;
    const text = line.trim();
    for (const t of stamps) rows.push({ t: Math.max(0, t - offset), text });
  }
  rows.sort((a, b) => a.t - b.t);
  return rows;
}

export function hasSyncedTimestamps(text) {
  if (!text) return false;
  let count = 0;
  for (const line of text.split(/\r?\n/)) {
    if (LINE_TAG_RE.test(line.trim())) count++;
    if (count >= 2) return true;
  }
  return false;
}

/**
 * Cleans LRC text, detects instrumental placeholders, and merges optional bilingual translation lines
 * using identical timestamps so Lumen renders translations cleanly as `.sub`.
 */
export function normalizeLyricsPayload(rawMain, rawTrans) {
  const main = decodeHtmlEntities(rawMain || '').trim();
  const trans = decodeHtmlEntities(rawTrans || '').trim();
  if (!main) return null;

  const strippedMain = main.replace(TIMESTAMP_RE, '').replace(/\[[a-z]+:[^\]]*\]/gi, '').trim();
  if (!strippedMain) return null;

  // Detect instrumental notice (short text containing instrumental banner)
  const nonEmptyMainLines = strippedMain.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  if (nonEmptyMainLines.length <= 3 && INSTRUMENTAL_RE.test(strippedMain)) {
    return { synced: null, plain: null, instrumental: true, hasTranslation: false };
  }

  if (!hasSyncedTimestamps(main)) {
    return { synced: null, plain: strippedMain, instrumental: false, hasTranslation: false };
  }

  const mainRows = parseTimedLines(main);
  if (!mainRows.length) return null;

  // Filter out instrumental placeholder if it's the only real line
  const realMain = mainRows.filter(r => r.text && !CREDIT_LINE_RE.test(r.text));
  if (realMain.length <= 1 && realMain.every(r => INSTRUMENTAL_RE.test(r.text))) {
    return { synced: null, plain: null, instrumental: true, hasTranslation: false };
  }

  const transRows = trans && hasSyncedTimestamps(trans)
    ? parseTimedLines(trans).filter(r => r.text && r.text !== '//' && !CREDIT_LINE_RE.test(r.text))
    : [];

  let matchedTrans = 0;
  const usedTrans = new Set();
  const out = [];

  for (const row of mainRows) {
    const tag = fmtTag(row.t);
    out.push(tag + row.text);
    if (!row.text || !transRows.length || CREDIT_LINE_RE.test(row.text)) continue;

    // Find closest unused translation line within 80ms
    let bestIdx = -1;
    let bestDiff = 81;
    for (let i = 0; i < transRows.length; i++) {
      if (usedTrans.has(i)) continue;
      const diff = Math.abs(transRows[i].t - row.t);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
      if (transRows[i].t > row.t + 80) break;
    }
    if (bestIdx >= 0) {
      const trText = transRows[bestIdx].text;
      // Avoid duplicating identical text as a "translation"
      if (norm(trText) && norm(trText) !== norm(row.text)) {
        out.push(tag + trText);
        usedTrans.add(bestIdx);
        matchedTrans++;
      }
    }
  }

  return {
    synced: out.join('\n'),
    plain: null,
    instrumental: false,
    hasTranslation: matchedTrans >= 2,
  };
}
