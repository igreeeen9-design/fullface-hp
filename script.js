const navToggle = document.getElementById('navToggle');
const mainNav = document.getElementById('mainNav');

function closeAllNavGroups() {
  mainNav.querySelectorAll('.nav-group.open').forEach((group) => {
    group.classList.remove('open');
    const toggle = group.querySelector('.nav-group-toggle');
    if (toggle) toggle.setAttribute('aria-expanded', 'false');
  });
}

navToggle.addEventListener('click', () => {
  const isOpen = mainNav.classList.toggle('open');
  if (!isOpen) closeAllNavGroups();
});

mainNav.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => {
    mainNav.classList.remove('open');
    closeAllNavGroups();
  });
});

mainNav.querySelectorAll('.nav-group-toggle').forEach((toggle) => {
  toggle.addEventListener('click', () => {
    const group = toggle.closest('.nav-group');
    const isOpen = group.classList.toggle('open');
    toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  });
});

/* 試合日程・試合結果などはJSONから動的に描画されるため、
   個々のボタンに直接ではなくdocument側でイベント委任して詳細開閉を扱う */
document.addEventListener('click', (event) => {
  const button = event.target.closest('.detail-toggle');
  if (!button) return;
  const detailRow = button.closest('tr').nextElementSibling;
  const isOpen = !detailRow.hidden;
  detailRow.hidden = isOpen;
  // ボタンの文言は「詳細」+開閉に応じた語尾(を見る/を閉じる)のspanに分けてあり、
  // スマホでは語尾側をCSSで隠して列幅に収めている。textContentを丸ごと置き換えると
  // そのspan構造が消えてしまうため、語尾のspanだけを更新する
  const suffix = button.querySelector('.detail-toggle-suffix');
  if (suffix) suffix.textContent = isOpen ? 'を見る' : 'を閉じる';
});

/* ---- サイト全体のお知らせ通知(data/notice.json) ----
   「NEXT GAMEカードの上に何か新着があることだけ知らせる」ための、既存カード本体には
   手を加えないオーバーレイ通知。表示する文言はdata/notice.jsonを書き換えるだけで
   差し替えられる(例: 「10月の試合予定を更新しました」「ランキングを更新しました」等)。
   既読管理はnoticeのidをlocalStorageに保存するだけのシンプルな仕組み。 */
const NOTICE_SEEN_KEY = 'ffhp_seen_notice_id';

function getSeenNoticeId() {
  try {
    return localStorage.getItem(NOTICE_SEEN_KEY);
  } catch (e) {
    return null;
  }
}

function setSeenNoticeId(id) {
  try {
    localStorage.setItem(NOTICE_SEEN_KEY, id);
  } catch (e) {
    // localStorageが使えない環境(プライベートブラウズ等)では既読管理を諦めるだけで、
    // 表示自体は問題なく動作させる
  }
}

async function loadSiteNotice() {
  const el = document.getElementById('siteNotice');
  const textEl = document.getElementById('siteNoticeText');
  if (!el || !textEl) return;
  try {
    const res = await fetch('data/notice.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('failed to load notice.json');
    const notice = await res.json();
    if (!notice || !notice.id || !notice.message) return;
    const isNew = getSeenNoticeId() !== notice.id;
    if (!isNew) return;
    textEl.textContent = notice.message;
    el.href = notice.link || '#next-game';
    el.hidden = false;
    setSeenNoticeId(notice.id);
  } catch (e) {
    // お知らせの読み込みに失敗しても、既存のNEXT GAME表示など他の機能には影響させない
  }
}

loadSiteNotice();

function escapeHtml(str) {
  return String(str == null ? '' : str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

// 球場名をGoogleマップの検索結果に飛ばすリンクにする。緯度経度は持っていないため
// 施設名での検索頼みになる(「交流戦」のように球場名でない値が入っている場合も
// あるが、その場合はただ検索結果が的外れになるだけで表示は壊れない)
function venueLink(name) {
  if (!name) return '';
  const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}`;
  return `<a class="venue-link" href="${url}" target="_blank" rel="noopener">${escapeHtml(name)}</a>`;
}

// 「2026/09/13(日)」のような日付表記はスペースが無く折り返せないため、スマホの狭い表内で
// 1文字ずつ縦に折り返される・逆に表全体が広がってしまう、のどちらにもならないよう
// 曜日の「(」の前にだけ改行可能位置(wbr)を入れる
function formatDateCell(str) {
  return escapeHtml(str).replace('(', '<wbr>(').replace(/\//g, '/<wbr>');
}

function formatResultDateCell(str) {
  const match = /^(\d{4})\/(\d{1,2})\/(\d{1,2})([（(][^）)]+[）)])?$/.exec(str || '');
  if (!match) return formatDateCell(str);
  return `<span class="result-date-desktop">${formatDateCell(str)}</span><span class="result-date-mobile">${match[2].padStart(2, '0')}/${match[3].padStart(2, '0')}${match[4] ? `<br>${escapeHtml(match[4])}` : ''}</span>`;
}

function formatDateOnly(dateStr) {
  const m = dateStr && /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  // 閲覧環境のタイムゾーンに関わらず、日付文字列の年月日だけから曜日を求める
  const days = ['日', '月', '火', '水', '木', '金', '土'];
  const dayOfWeek = days[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${year}/${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}(${dayOfWeek})`;
}

function formatGameDate(dateStr, timeStr) {
  const label = formatDateOnly(dateStr);
  if (!label) return '未定';
  return timeStr ? `${label} ${timeStr}` : label;
}

function formatUpdatedAt(iso) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function renderAttendance(attendance) {
  if (!attendance || !Array.isArray(attendance.members)) return '';
  const members = attendance.members;
  return `<div class="next-game-attendance">
    <h3>参加予定：${members.length}人</h3>
    ${members.length ? `<ul class="bench-list">${members.map((p) =>
      `<li>${escapeHtml(p.name)}${p.number ? `［${escapeHtml(p.number)}］` : ''}</li>`).join('')}</ul>` : ''}
  </div>`;
}

function renderNextGame(container, data) {
  const g = data && data.current;
  if (!g || !g.opponent) {
    container.innerHTML = '<p class="placeholder-note">次戦情報は準備中です。決まり次第このページに表示されます。</p>';
    return;
  }

  const lineup = Array.isArray(g.lineup) ? g.lineup : [];
  const bench = Array.isArray(g.bench) ? g.bench : [];

  const lineupRows = lineup.length
    ? lineup.map((p) => `
        <tr>
          <td>${escapeHtml(p.order)}</td>
          <td>${escapeHtml(p.name)}${p.number ? `<span class="lineup-number">(${escapeHtml(p.number)})</span>` : ''}</td>
          <td>${escapeHtml(p.position)}</td>
          <td>${escapeHtml(p.comment || '')}</td>
        </tr>`).join('')
    : '<tr class="empty-row"><td colspan="4">スタメン未発表</td></tr>';

  const benchItems = bench.length
    ? bench.map((b) => {
        const item = (typeof b === 'string') ? { name: b, number: '' } : (b || {});
        return `<li>${escapeHtml([item.number, item.name].filter(Boolean).join(' '))}</li>`;
      }).join('')
    : '<li>未定</li>';

  container.innerHTML = `
    <dl class="about-facts next-game-meta">
      <div class="fact"><dt>対戦相手</dt><dd>${escapeHtml(g.opponent)}</dd></div>
      <div class="fact"><dt>試合日時</dt><dd>${escapeHtml(formatGameDate(g.date, g.startTime))}</dd></div>
      <div class="fact"><dt>試合会場</dt><dd>${g.location ? venueLink(g.location) : '未定'}</dd></div>
      <div class="fact"><dt>集合時間</dt><dd>${escapeHtml(g.meetTime) || '未定'}</dd></div>
    </dl>
    <div class="next-game-weather" id="nextGameWeather" hidden></div>
    ${renderAttendance(g.attendance)}
    <div class="next-game-lineup">
      <h3>スタメン（予定）</h3>
      <div class="table-wrap">
        <table class="data-table lineup-table">
          <thead><tr><th>打順</th><th>選手・背番号</th><th>守備</th><th>コメント</th></tr></thead>
          <tbody>${lineupRows}</tbody>
        </table>
      </div>
    </div>
    <div class="next-game-bench">
      <h3>ベンチメンバー</h3>
      <ul class="bench-list">${benchItems}</ul>
    </div>
    ${g.note ? `
    <div class="next-game-note">
      <h3>監督から一言・連絡事項</h3>
      <p>${escapeHtml(g.note).replace(/\n/g, '<br>')}</p>
    </div>` : ''}
    ${g.updatedAt ? `<p class="next-game-updated">最終更新: ${escapeHtml(formatUpdatedAt(g.updatedAt))}</p>` : ''}
  `;
}

// トップページ(ヒーローエリア)に表示する簡易サマリー。既存のrenderNextGame()が描画する
// 詳細(スタメン・ベンチ・監督コメント)には手を加えず、同じデータから要点だけを
// 別要素(#heroNextGame、存在する場合のみ)に追加で表示する。
function renderHeroNextGame(data) {
  const el = document.getElementById('heroNextGame');
  if (!el) return;
  const g = data && data.current;
  if (!g || !g.opponent) {
    el.innerHTML = '<p class="hero-next-game-empty">次の試合は決まり次第お知らせします。</p>';
    return;
  }
  el.innerHTML = `
    <p class="hero-next-game-label">NEXT GAME</p>
    <p class="hero-next-game-datetime">${escapeHtml(formatGameDate(g.date, g.startTime))}</p>
    <p class="hero-next-game-opponent">vs ${escapeHtml(g.opponent)}</p>
    ${g.location ? `<p class="hero-next-game-venue">@ ${venueLink(g.location)}</p>` : ''}
    <a href="#next-game" class="hero-next-game-link">試合詳細を見る</a>
  `;
}

// 次戦と試合日程で同じ取得結果を参照し、参加予定の表示を一致させる。
let jsonRequestSequence = 0;
let upcomingRequestId = 0;
let upcomingSnapshot = null;
let upcomingRefreshTimer;

async function loadNextGame() {
  const requestId = ++upcomingRequestId;
  const container = document.getElementById('nextGameContent');
  const scheduleEl = document.getElementById('scheduleContent');
  try {
    const [data, schedule] = await Promise.all([
      loadJson('data/next-game.json', { cacheBust: true }),
      loadJson('data/schedule.json', { cacheBust: true }),
    ]);
    // 遅れて届いた古いリクエストで、新しい表示を上書きしない。
    if (requestId !== upcomingRequestId) return;
    const snapshot = JSON.stringify([data, schedule]);
    if (snapshot === upcomingSnapshot) return;
    const expandedIds = new Set(Array.from(scheduleEl?.querySelectorAll('[data-schedule-id][aria-expanded="true"]') || [], el => el.dataset.scheduleId));
    const current = data.current || {};
    const attendance = nextGameAttendance(schedule.games || [], current);
    if (container) renderNextGame(container, { ...data, current: { ...current, attendance } });
    renderHeroNextGame(data);
    if (scheduleEl) {
      renderSchedule(scheduleEl, schedule, current);
      scheduleEl.querySelectorAll('[data-schedule-id]').forEach(button => {
        if (!button.dataset.scheduleId || !expandedIds.has(button.dataset.scheduleId)) return;
        button.setAttribute('aria-expanded', 'true');
        const detail = scheduleEl.querySelector(`#schedule-attendance-${button.dataset.scheduleToggle}`);
        if (detail) detail.hidden = false;
      });
    }
    upcomingSnapshot = snapshot;
    if (typeof renderGameWeather === 'function') {
      renderGameWeather(document.getElementById('nextGameWeather'), current).catch(() => {});
    }
  } catch (e) {
    // 復帰時の通信失敗では、表示中の情報を消さない。
    if (requestId !== upcomingRequestId || upcomingSnapshot !== null) return;
    const note = '<p class="placeholder-note">データの読み込みに失敗しました。しばらくしてから再度お試しください。</p>';
    if (container) container.innerHTML = note;
    if (scheduleEl) scheduleEl.innerHTML = note;
    const heroEl = document.getElementById('heroNextGame');
    if (heroEl) heroEl.innerHTML = note;
  }
}

function refreshUpcomingOnReturn() {
  if (document.visibilityState !== 'visible') return;
  clearTimeout(upcomingRefreshTimer);
  upcomingRefreshTimer = setTimeout(() => {
    if (document.visibilityState === 'visible') loadNextGame();
  }, 100);
}
window.addEventListener('pageshow', event => {
  if (event.persisted) refreshUpcomingOnReturn();
});
document.addEventListener('visibilitychange', refreshUpcomingOnReturn);
loadNextGame();

/* ---- 試合日程・試合結果・過去の成績・個人成績(data/*.json を読み込んで表示) ---- */

const ERROR_NOTE = '<p class="placeholder-note">データの読み込みに失敗しました。しばらくしてから再度お試しください。</p>';

async function loadJson(url, { cacheBust = false } = {}) {
  // 同一ミリ秒の再取得でも別URLにする。対象は呼び出し側で明示する。
  const requestUrl = cacheBust
    ? `${url}${url.includes('?') ? '&' : '?'}t=${Date.now()}-${++jsonRequestSequence}`
    : url;
  const res = await fetch(requestUrl, { cache: 'no-store' });
  if (!res.ok) throw new Error(`failed to load ${url}`);
  return res.json();
}

function renderSchedule(container, data, current = null) {
  const games = (data && Array.isArray(data.games)) ? data.games : [];
  if (!games.length) {
    container.innerHTML = '<p class="placeholder-note">試合日程は準備中です。</p>';
    return;
  }
  const rows = games.map((g, index) => {
    const confirmed = Boolean(g.date && g.opponent);
    const attendance = scheduleGameAttendance(g, games, current);
    const label = attendance ? `参加予定 ${attendance.members.length}人` : '参加予定 未設定';
    const opponent = confirmed
      ? `<button type="button" class="schedule-attendance-toggle" data-schedule-toggle="${index}" data-schedule-id="${escapeHtml(g.id || '')}" aria-expanded="false" aria-controls="schedule-attendance-${index}">
          <span>${escapeHtml(g.opponent)}</span><span class="attendance-badge">${label}</span><span class="schedule-chevron" aria-hidden="true">▾</span>
        </button>` : escapeHtml(g.opponent);
    return `<tr>
          <td>${formatDateOnly(g.date) ? formatDateCell(formatDateOnly(g.date)) : '未定'}</td>
          <td>${opponent}</td>
          <td>${g.location ? venueLink(g.location) : '未定'}</td>
          <td>${escapeHtml(g.time || '未定')}</td>
        </tr>${confirmed ? `<tr id="schedule-attendance-${index}" class="schedule-attendance-detail" hidden><td colspan="4">
          <div role="region" aria-label="${escapeHtml(g.opponent)}の参加予定メンバー">
            ${attendance ? renderAttendance(attendance) : '<p class="placeholder-note">参加予定はまだ登録されていません。</p>'}
          </div></td></tr>` : ''}`;
  }).join('');
  container.innerHTML = `
    <div class="table-wrap">
      <table class="data-table schedule-table">
        <thead><tr><th>日付</th><th>対戦相手</th><th>場所</th><th>時間</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
  container.onclick = event => {
    const button = event.target.closest('[data-schedule-toggle]');
    if (!button || !container.contains(button)) return;
    const detail = container.querySelector(`#schedule-attendance-${button.dataset.scheduleToggle}`);
    if (!detail) return;
    const expanded = button.getAttribute('aria-expanded') === 'true';
    button.setAttribute('aria-expanded', String(!expanded));
    detail.hidden = expanded;
  };
}

function renderGameDetail(detail) {
  if (!detail) return '';
  if (detail.type === 'linescore') {
    const inningHeaders = (detail.innings || []).map((i) => `<th>${escapeHtml(i)}</th>`).join('');
    const rows = (detail.rows || []).map((r) => `
                    <tr>
                      <td class="linescore-team">${escapeHtml(r.team)}</td>
                      ${(r.values || []).map((v) => `<td>${escapeHtml(v)}</td>`).join('')}
                      <td class="linescore-total">${escapeHtml(r.total)}</td>
                    </tr>`).join('');
    return `
                <table class="linescore">
                  <thead>
                    <tr><th></th>${inningHeaders}<th>計</th></tr>
                  </thead>
                  <tbody>${rows}</tbody>
                </table>`;
  }
  if (detail.type === 'boxscore') {
    const headers = (detail.headers || []).map((h) => `<th>${escapeHtml(h)}</th>`).join('');
    const rows = (detail.rows || []).map((row) => `
                      <tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('');
    return `
                <div class="table-wrap">
                  <table class="data-table boxscore">
                    <thead><tr>${headers}</tr></thead>
                    <tbody>${rows}</tbody>
                  </table>
                </div>`;
  }
  return '';
}

/* ---- 記録データ(試合の元CSVをそのまま表示) ----
   rawCsvPathを優先し、IDのない旧形式だけ日付から参照先を補完する。
   元CSVは加工・再集計せず、そのままの値・項目で表示する。 */

// admin.htmlのparseCsvTextと同じ簡易CSVパーサ(ダブルクォート内の改行・カンマ・""に対応)
function parseCsvText(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const s = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQuotes) {
      if (c === '"') {
        if (s[i + 1] === '"') { field += '"'; i++; } else { inQuotes = false; }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field); field = '';
    } else if (c === '\n') {
      row.push(field); field = '';
      rows.push(row); row = [];
    } else {
      field += c;
    }
  }
  row.push(field);
  if (row.length > 1 || row[0] !== '') rows.push(row);
  return rows;
}

// CSVの行・列・数値・表記はそのまま、表として見やすくするための整形のみ行う
// (列数がずれている行があっても崩れないよう、最大列数に合わせて空セルを補う)
function renderRawCsvTable(rows) {
  if (!rows.length) return '<p class="placeholder-note">この試合の記録データはまだ登録されていません。</p>';
  const colCount = rows.reduce((max, r) => Math.max(max, r.length), 0);
  const body = rows.map((r) => {
    let cells = '';
    for (let i = 0; i < colCount; i++) {
      const html = escapeHtml(r[i] || '').replace(/\n/g, '<br>');
      cells += `<td>${html}</td>`;
    }
    return `<tr>${cells}</tr>`;
  }).join('');
  return `
                <p class="placeholder-note">※ 試合の元データ(スコア記録表)をそのまま表示しています。数値・項目の加工や再計算は行っていません。</p>
                <div class="table-wrap">
                  <table class="data-table raw-data-table">
                    <tbody>${body}</tbody>
                  </table>
                </div>`;
}

function renderRawDataBlock(game) {
  const src = game.rawCsvPath || (!game.gameId && /^\d{4}-\d{2}-\d{2}$/.test(game.date || '') ? `data/raw-games/${game.date}.csv` : null);
  if (!src) return '';
  return `
                <div class="raw-data-block">
                  <button class="raw-data-toggle" type="button" data-raw-src="${escapeHtml(src)}">記録データ<span class="detail-toggle-suffix">を見る</span></button>
                  <div class="raw-data-content" hidden></div>
                </div>`;
}

document.addEventListener('click', async (event) => {
  const button = event.target.closest('.raw-data-toggle');
  if (!button) return;
  const content = button.nextElementSibling;
  if (!content) return;
  const wasOpen = !content.hidden;
  if (!wasOpen && !button.dataset.loaded) {
    button.disabled = true;
    try {
      const res = await fetch(button.dataset.rawSrc, { cache: 'no-store' });
      if (!res.ok) throw new Error('raw csv not found');
      const text = await res.text();
      content.innerHTML = renderRawCsvTable(parseCsvText(text));
    } catch (e) {
      content.innerHTML = '<p class="placeholder-note">この試合の記録データはまだ登録されていません。</p>';
    }
    button.dataset.loaded = '1';
    button.disabled = false;
  }
  content.hidden = wasOpen;
  const suffix = button.querySelector('.detail-toggle-suffix');
  if (suffix) suffix.textContent = wasOpen ? 'を見る' : 'を閉じる';
});

function renderResultsGroup(group) {
  const rows = (group.games || []).map((g) => {
    const hasBoxscore = !!(g.boxscore && Array.isArray(g.boxscore.headers) && Array.isArray(g.boxscore.rows) && g.boxscore.rows.length);
    const hasDetail = !!g.detail || hasBoxscore;
    const detailCell = hasDetail
      ? '<button class="detail-toggle" type="button">詳細<span class="detail-toggle-suffix">を見る</span></button>' : '';
    // 試合結果(イニング別得点)と個人成績(ボックススコア)は別々のデータとして
    // 保存されているため(既存データを壊さないための互換設計)、両方あれば
    // 同じ詳細欄の中に並べて表示する。「記録データ」は元CSVが保存されている
    // 2026年度以降の試合(detail.type === 'linescore')にのみ表示する
    const detailBlocks = [
      g.detail ? renderGameDetail(g.detail) : '',
      hasBoxscore ? renderGameDetail({ type: 'boxscore', headers: g.boxscore.headers, rows: g.boxscore.rows }) : '',
      (g.detail && g.detail.type === 'linescore') ? renderRawDataBlock(g) : '',
    ].filter(Boolean).join('');
    // detail-cell-inner: 中の個人成績表(ボックススコア)は横に長いが、それに引っ張られて
    // 試合結果テーブル本体まで横スクロールが必要にならないよう、専用のCSSで幅の伝播を止める
    const detailRow = hasDetail ? `
            <tr class="detail-row" hidden>
              <td colspan="6"><div class="detail-cell-inner">${detailBlocks}
              </div></td>
            </tr>` : '';
    return `
            <tr class="result-row">
              <td>${formatResultDateCell(g.dateLabel)}</td>
              <td>${escapeHtml(g.opponent)}</td>
              <td>${escapeHtml(g.score)}</td>
              <td class="result-${escapeHtml(g.resultClass)}">${g.resultClass === 'win' ? `<span class="result-win-mark">${escapeHtml(g.resultLabel)}</span>` : escapeHtml(g.resultLabel)}</td>
              <td>${venueLink(g.venue)}</td>
              <td>${detailCell}</td>
            </tr>${detailRow}`;
  }).join('');
  return `
      <h3 class="table-title">${escapeHtml(group.title)}</h3>
      <div class="table-wrap">
        <table class="data-table results-table">
          <thead>
            <tr><th>日付</th><th>対戦相手</th><th>スコア</th><th>結果</th><th>球場</th><th>詳細</th></tr>
          </thead>
          <tbody>${rows}</tbody>
          <tfoot>
            <tr><td colspan="6">${escapeHtml(group.record)}</td></tr>
          </tfoot>
        </table>
      </div>`;
}

function renderRankingGrid(categories) {
  const cards = (categories || []).map((cat) => {
    const items = (cat.entries || []).map((e) => `<li><span>${escapeHtml(e.name)}</span><b>${escapeHtml(e.value)}</b></li>`).join('');
    return `
        <div class="ranking-card">
          <h4>${escapeHtml(cat.label)}</h4>
          <ol>${items}</ol>
        </div>`;
  }).join('');
  return `<div class="ranking-grid">${cards}</div>`;
}

function renderResults(container, resultsData) {
  const groups = (resultsData && Array.isArray(resultsData.groups))
    ? resultsData.groups.filter((g) => g.era === 'current') : [];
  if (!groups.length) {
    container.innerHTML = '<p class="placeholder-note">試合結果は準備中です。</p>';
    return;
  }
  if (!groups.some(g => g.games.length)) {
    container.innerHTML = '<p class="placeholder-note">2027年の試合結果は開幕後に掲載します。</p>';
    return;
  }
  const parts = groups.map(renderResultsGroup);
  const totalHtml = resultsData.leagueTotal
    ? `<p class="league-total">${escapeHtml(resultsData.leagueTotal)}</p>` : '';
  container.innerHTML = parts.join('') + totalHtml;
}

/* シーズン合計成績: 各試合のボックススコア(既存データ)を選手ごとに合算する。
   打席数(PA)は犠打・犠飛が記録されていないため正確に算出できず表示しない。
   打率・出塁率・長打率は既存の1試合ごとの数値と同じ式(打率=安打/打数、
   出塁率=(安打+四球+死球)/(打数+四球+死球)、長打率=塁打/打数)で算出しており、
   このサイトの既存データと矛盾しないことを確認済み。 */
function formatRate(numerator, denominator) {
  if (!denominator) return '-';
  const value = numerator / denominator;
  const s = Math.abs(value).toFixed(3);
  const body = s.startsWith('0.') ? s.slice(1) : s;
  return (value < 0 ? '-' : '') + body;
}

function boxscoreSourceOf(game) {
  // 2026年度以降はadmin.htmlから入力された個人成績を game.boxscore に保存する
  // (試合結果本体やイニング別得点 game.detail を書き換えずに済むようにするため)。
  // 2023〜2025年度は移行時のデータ構造のまま game.detail(type: boxscore)に入っている。
  if (game.boxscore && Array.isArray(game.boxscore.headers) && Array.isArray(game.boxscore.rows)) {
    return game.boxscore;
  }
  if (game.detail && game.detail.type === 'boxscore') {
    return game.detail;
  }
  return null;
}

// FULL FACEの正式登録選手ではない助っ人。個人成績の集計・ランキングには含めないが、
// 過去の試合結果やボックススコア自体(results.json)の名前は変更しない。
const NON_ROSTER_GUEST_PLAYERS = ['中山', '大内'];

function aggregateBoxscoreSeason(group) {
  const totals = {};
  const order = [];
  let paColumnCount = 0;
  let gamesWithBoxscore = 0;
  (group.games || []).forEach((game) => {
    const d = boxscoreSourceOf(game);
    if (!d) return;
    const idx = {};
    (d.headers || []).forEach((h, i) => { idx[h] = i; });
    const required = ['選手名', '打数', '安打', '単打', '二塁打', '三塁打', '本塁打', '打点', '得点', '三振', '四球', '死球'];
    if (required.some((key) => !(key in idx))) return;
    gamesWithBoxscore++;
    if ('打席' in idx) paColumnCount++;
    // 出場試合数(GP): 打席が無くても守備・代走などの出場記録(ボックススコアの行)が
    // あれば1試合とカウントする。同じ試合に複数行あっても1試合として数えるため、
    // 試合ごとに出場した選手名をSetで集めてから加算する。
    const namesInGame = new Set();
    (d.rows || []).forEach((row) => {
      const name = row[idx['選手名']];
      if (!name) return;
      if (NON_ROSTER_GUEST_PLAYERS.includes(name)) return;
      if (!totals[name]) {
        totals[name] = { name, GP: 0, PA: 0, AB: 0, H: 0, B1: 0, B2: 0, B3: 0, HR: 0, RBI: 0, Runs: 0, SO: 0, BB: 0, HBP: 0, SH: 0, SF: 0 };
        order.push(name);
      }
      const t = totals[name];
      const num = (key) => { const v = row[idx[key]]; return (v === '-' || v == null) ? 0 : (Number(v) || 0); };
      t.AB += num('打数'); t.H += num('安打'); t.B1 += num('単打'); t.B2 += num('二塁打');
      t.B3 += num('三塁打'); t.HR += num('本塁打'); t.RBI += num('打点'); t.Runs += num('得点');
      t.SO += num('三振'); t.BB += num('四球'); t.HBP += num('死球');
      if ('打席' in idx) t.PA += num('打席');
      if ('犠打' in idx) t.SH += num('犠打');
      if ('犠飛' in idx) t.SF += num('犠飛');
      namesInGame.add(name);
    });
    const gpNames = group.era === 'current' && Array.isArray(game.actualParticipants?.names)
      ? new Set(game.actualParticipants.names) : namesInGame;
    gpNames.forEach(name => {
      if (!name || NON_ROSTER_GUEST_PLAYERS.includes(name)) return;
      if (!totals[name]) {
        totals[name] = { name, GP: 0, PA: 0, AB: 0, H: 0, B1: 0, B2: 0, B3: 0, HR: 0, RBI: 0, Runs: 0, SO: 0, BB: 0, HBP: 0, SH: 0, SF: 0 };
        order.push(name);
      }
      totals[name].GP += 1;
    });
  });
  // すべてのボックススコアに打席(PA)が記録されている場合のみPA列を信頼できるとみなす
  // (2023〜2025年度のように一部の試合にPAが無いと合計が過小になり誤解を招くため)
  const hasReliablePA = gamesWithBoxscore > 0 && paColumnCount === gamesWithBoxscore;
  const rows = order.map((name) => totals[name]).sort((a, b) => (b.AB - a.AB) || (b.H - a.H));
  return { rows, hasReliablePA };
}

function renderSeasonTotalsTable(rows, hasReliablePA) {
  if (!rows.length) return '';
  const body = rows.map((p) => {
    const totalBases = p.B1 + p.B2 * 2 + p.B3 * 3 + p.HR * 4;
    const avg = formatRate(p.H, p.AB);
    const obp = formatRate(p.H + p.BB + p.HBP, p.AB + p.BB + p.HBP);
    const slg = formatRate(totalBases, p.AB);
    return `
            <tr>
              <td>${escapeHtml(p.name)}</td>
              <td>${p.GP}</td>
              ${hasReliablePA ? `<td>${p.PA}</td>` : ''}
              <td>${p.AB}</td>
              <td>${p.H}</td>
              <td>${avg}</td>
              <td>${obp}</td>
              <td>${p.B2}</td>
              <td>${p.B3}</td>
              <td>${p.HR}</td>
              <td>${p.RBI}</td>
              <td>${p.Runs}</td>
              <td>${p.BB}</td>
              <td>${p.HBP}</td>
              <td>${p.SO}</td>
              ${hasReliablePA ? `<td>${p.SH}</td><td>${p.SF}</td>` : ''}
              <td>${slg}</td>
            </tr>`;
  }).join('');
  return `
      <div class="table-wrap">
        <table class="data-table season-totals">
          <thead>
            <tr>
              <th>選手名</th>
              <th>試合</th>
              ${hasReliablePA ? '<th>打席</th>' : ''}
              <th>打数</th><th>安打</th><th>打率</th><th>出塁率</th><th>二塁打</th><th>三塁打</th><th>本塁打</th>
              <th>打点</th><th>得点</th><th>四球</th><th>死球</th><th>三振</th>
              ${hasReliablePA ? '<th>犠打</th><th>犠飛</th>' : ''}
              <th>長打率</th>
            </tr>
          </thead>
          <tbody>${body}</tbody>
        </table>
      </div>`;
}

/* 2027年シーズンの個人打撃成績(打席数を含む)。stats.json の seasonRanking.players に
   あらかじめ計算済みの値として保持されており、ここでは計算をせずそのまま表示するだけ
   (試合ごとのボックススコア入力が揃うまでの間、既に検証済みの数値を表示するための仕組み)。 */
function renderPlayerStatsTable(players) {
  // 元データの登録順は保ち、表示用のコピーだけを並べ替える。全項目同数なら登録順を維持。
  const sortedPlayers = [...(players || [])].sort((a, b) =>
    (Number(b.pa) - Number(a.pa)) || (Number(b.ab) - Number(a.ab)) || (Number(b.h) - Number(a.h)));
  const rows = sortedPlayers.map((p) => `
            <tr>
              <td>${escapeHtml(p.name)}</td>
              <td>${escapeHtml(p.gp)}</td>
              <td>${escapeHtml(p.pa)}</td>
              <td>${escapeHtml(p.ab)}</td>
              <td>${escapeHtml(p.h)}</td>
              <td>${escapeHtml(p.avg)}</td>
              <td>${escapeHtml(p.obp)}</td>
              <td>${escapeHtml(p.b2)}</td>
              <td>${escapeHtml(p.b3)}</td>
              <td>${escapeHtml(p.hr)}</td>
              <td>${escapeHtml(p.rbi)}</td>
              <td>${escapeHtml(p.slg)}</td>
              <td>${escapeHtml(p.ops)}</td>
            </tr>`).join('');
  return `
      <div class="table-wrap">
        <table class="data-table season-totals">
          <thead>
            <tr>
              <th>選手名</th><th>試合</th><th>打席</th><th>打数</th><th>安打</th><th>打率</th><th>出塁率</th><th>二塁打</th><th>三塁打</th><th>本塁打</th><th>打点</th>
              <th>長打率</th><th>OPS</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
}

function renderHistory(container, resultsData, statsData, statsFailed) {
  const groups = (resultsData && Array.isArray(resultsData.groups))
    ? resultsData.groups.filter((g) => g.era === 'history') : [];
  if (!groups.length) {
    container.innerHTML = '<p class="placeholder-note">過去の成績は準備中です。</p>';
    return;
  }
  const rankingsById = {};
  ((statsData && statsData.historyRankings) || []).forEach((r) => { rankingsById[r.id] = r; });

  const parts = groups.map((g) => {
    let html = renderResultsGroup(g);

    const { rows: seasonRows, hasReliablePA } = aggregateBoxscoreSeason(g);
    if (seasonRows.length && !g.id.startsWith("season-2026-")) {
      html += `
      <h3 class="table-title">${escapeHtml(g.title)} シーズン合計成績</h3>
      <p class="placeholder-note">※ 各試合のボックススコアの合計です。打席数(PA)は犠打・犠飛が記録に含まれないため表示していません。打数(AB)が0の選手は打率などを「-」と表示しています。出場試合数は、打席がなくても守備・代走などの出場記録があれば1試合としてカウント。ベンチ入りのみの場合はカウントしない。</p>
      ${renderSeasonTotalsTable(seasonRows, hasReliablePA)}`;
    }

    const ranking = rankingsById[g.id];
    if (ranking) {
      if (ranking.players?.length) html += '<h3 class="table-title">2026年 個人打撃成績（全13試合）</h3>' + renderPlayerStatsTable(ranking.players);
      html += `
      <h3 class="table-title">${escapeHtml(ranking.title)}</h3>
      <p class="placeholder-note">${escapeHtml(ranking.note)}</p>
      ${renderRankingGrid(ranking.categories)}`;
    } else if (statsFailed) {
      html += '<p class="placeholder-note">個人成績ランキングの読み込みに失敗しました。</p>';
    }
    return html;
  });
  const totalHtml = resultsData.historyTotal
    ? `<p class="league-total">${escapeHtml(resultsData.historyTotal)}</p>` : '';
  container.innerHTML = parts.join('') + totalHtml;
}

function renderRoster(container, playersData, statsData) {
  const roster = (playersData && Array.isArray(playersData.roster)) ? playersData.roster : [];
  // 2027年シーズンの出場試合数(GP)を選手名で引けるようにしておく。
  // stats.jsonに登録が無い(=今季まだ記録が無い)選手は0試合として扱う。
  const gpByName = {};
  ((statsData && statsData.seasonRanking && Array.isArray(statsData.seasonRanking.players))
    ? statsData.seasonRanking.players : []).forEach((p) => { gpByName[p.name] = p.gp || 0; });
  const rosterRows = roster.map((p, i) => {
    const gp = gpByName[p.name] || 0;
    const nameClass = gp > 0 ? '' : ' class="roster-name-inactive"';
    return `
            <tr><td>${i + 1}</td><td${nameClass}>${escapeHtml(p.name)}</td><td>${escapeHtml(p.number)}</td><td>${escapeHtml(p.position)}</td></tr>`;
  }).join('');
  container.innerHTML = roster.length ? `
      <div class="table-wrap">
        <table class="data-table roster-table">
          <thead>
            <tr><th>No.</th><th>選手名</th><th>背番号</th><th>主な守備</th></tr>
          </thead>
          <tbody>${rosterRows}</tbody>
        </table>
      </div>` : '<p class="placeholder-note">選手名簿は準備中です。</p>';
}

function renderPlayers(container, statsData, statsFailed, resultsData) {
  const ranking = statsData && statsData.seasonRanking;
  let rankingHtml = '';
  if (ranking && Array.isArray(ranking.categories) && ranking.categories.length) {
    rankingHtml = `
      <h3 class="table-title">${escapeHtml(ranking.title || 'シーズンランキング TOP5')}</h3>
      <p class="placeholder-note">${escapeHtml(ranking.note || '')}</p>
      ${renderRankingGrid(ranking.categories)}`;
  } else if (statsFailed) {
    rankingHtml = '<p class="placeholder-note">個人成績ランキングの読み込みに失敗しました。</p>';
  }

  let playerStatsHtml = '';
  if (ranking && Array.isArray(ranking.players) && ranking.players.length) {
    const gameCount = resultsData && Array.isArray(resultsData.groups)
      ? resultsData.groups.filter((g) => g.era === 'current')
        .reduce((total, g) => total + (Array.isArray(g.games) ? g.games.length : 0), 0)
      : null;
    const gameCountNote = gameCount === null ? '' : `、全${gameCount}試合`;
    playerStatsHtml = `
      <h3 class="table-title">2027年 個人打撃成績</h3>
      <p class="placeholder-note">※ 2027年シーズン${gameCountNote}の記録より。GPは実参加者を確定した試合では、打席の有無にかかわらず球場でチーム活動に参加した人を1試合として集計します。未確定の過去試合は従来の出場記録に基づきます。</p>
      ${renderPlayerStatsTable(ranking.players)}`;
  }

  container.innerHTML = (playerStatsHtml + rankingHtml) || '<p class="placeholder-note">2027年の個人成績は初戦の集計後に掲載します。</p>';
}

async function loadSiteData() {
  const resultsEl = document.getElementById('resultsContent');
  const historyEl = document.getElementById('historyContent');
  const playersEl = document.getElementById('playersContent');
  const rosterEl = document.getElementById('rosterContent');

  let resultsData = null;
  let resultsFailed = false;
  try {
    resultsData = await loadJson('data/results.json');
  } catch (e) {
    resultsFailed = true;
  }

  if (resultsEl) {
    if (resultsFailed) {
      resultsEl.innerHTML = ERROR_NOTE;
    } else {
      renderResults(resultsEl, resultsData);
    }
  }

  let statsData = null;
  let statsFailed = false;
  try {
    statsData = await loadJson('data/stats.json');
  } catch (e) {
    statsFailed = true;
  }

  if (historyEl) {
    if (resultsFailed) {
      historyEl.innerHTML = ERROR_NOTE;
    } else {
      renderHistory(historyEl, resultsData, statsData, statsFailed);
    }
  }

  if (playersEl) {
    renderPlayers(playersEl, statsData, statsFailed, resultsData);
  }

  if (rosterEl) {
    try {
      const playersData = await loadJson('data/players.json');
      renderRoster(rosterEl, playersData, statsData);
    } catch (e) {
      rosterEl.innerHTML = ERROR_NOTE;
    }
  }
}

loadSiteData();

// フッターロゴ専用。1つの表示を再利用し、連打時は同じ演出を最初から再生する。
const footerLogoButton = document.getElementById('footerLogoButton');
const footerLogoMessage = document.getElementById('footerLogoMessage');
if (footerLogoButton && footerLogoMessage) {
  footerLogoButton.addEventListener('click', () => {
    footerLogoMessage.classList.remove('is-visible');
    footerLogoMessage.textContent = '来年もやるばい';
    void footerLogoMessage.offsetWidth;
    footerLogoMessage.classList.add('is-visible');
  });
  footerLogoMessage.addEventListener('animationend', () => {
    footerLogoMessage.classList.remove('is-visible');
    footerLogoMessage.textContent = '';
  });
}
