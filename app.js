// 宗像市暮らし体感バスツアー 特設サイト スクリプト（v3.0.0）

// ==========================================================================
// 第2回の受付状況 ── ここを直すと、3ページすべての表示が切り替わる
//   seats    … 'open'＝空きあり ／ 'waitlist'＝満席（キャンセル待ちで受付）
//   deadline … この時刻を過ぎると、自動で「受付終了」になりフォームも閉じる
// ==========================================================================
const TOUR2 = {
  seats: 'open',
  deadline: '2027-01-11T17:00:00+09:00'
};

const GAS_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbwRqmI1_GBfy4Nw-hOaZhFP9BHZOw3O5ALvrXNwZNk2BqwZYKZFOPaYYh1qBoAMTgI4/exec';
const SEND_TIMEOUT_MS = 30000;
const DESK = '050-3552-4484 / info@munakata.keizai.biz';

// 'open'（空きあり）・'waitlist'（キャンセル待ち）・'closed'（受付終了）
function tourState() {
  return Date.now() >= Date.parse(TOUR2.deadline) ? 'closed' : TOUR2.seats;
}

// data-when="open waitlist" のように書いた要素を、今の受付状況に合うものだけ表示する
function applyTourState() {
  const state = tourState();
  document.querySelectorAll('[data-when]').forEach((el) => {
    el.hidden = !el.dataset.when.split(' ').includes(state);
  });
  if (state === 'closed') {
    document.title = document.title.replace('申込受付中', '受付終了').replace('（1/11締切）', '（受付終了）');
  }
  return state;
}

// 言葉の途中で改行しないための補助。
// Chrome などは CSS の word-break: auto-phrase で足りる。未対応の iPhone の Safari などでは、
// 文節の切れ目に <wbr>（改行してよい印）を入れる。文字そのものは変えない
function breakAtPhrases(root) {
  if (CSS.supports('word-break', 'auto-phrase') || !('Segmenter' in Intl)) return;

  const words = new Intl.Segmenter('ja', { granularity: 'word' });
  const JAPANESE = /[\u3041-\u9FFF]/;
  const HIRAGANA = /[\u3041-\u309F]/;
  const NEVER_FIRST = /[、。，．・：；！？!?」』）】〉》\])%％〜～ー…ぁぃぅぇぉっゃゅょァィゥェォッャュョ／/]/;
  const NEVER_LAST = /[「『（【〈《[(〜～]/;
  const CLOSING = /[」』）】]/;
  // ひらがなで始まるが、助詞・語尾ではなく新しい文節の頭になる語
  const STARTS_PHRASE = /^(お|ご|いちご|まだ|また|この|その|どの|これ|それ|どこ|いつ|ある|ほか|まち|こと|もの|ため|とき|さらに|および|または|なお|もっと|ちょうど|すぐ|すべて|よく|とても|あたたか|はじめ|はい|あらかじめ|あわせて|まとめて|むなかた|くりえいと|ひのさと|めぐ|できる|できない|できませ)/;
  // ひらがなで終わるが、次の漢字と合わせて1つの言葉になる語（申し込み受付・お試し居住・いちご狩りなど）
  const JOINS_NEXT = /(申し込み|住まい|暮らし|試し|いちご)$/;

  // before＝いまの文節、last＝直前の語、next＝次の語、after＝その先の2語
  const canBreak = (before, last, next, after) => {
    const a = before.slice(-1);
    const b = next[0];
    if (NEVER_FIRST.test(b) || NEVER_LAST.test(a)) return false;
    if (/[、。！？!?・／/]/.test(a)) return true;
    if (NEVER_LAST.test(b)) return !(CLOSING.test(after[1] || '') && after[0].length <= 1);
    const startsPhrase = STARTS_PHRASE.test(next);
    if (CLOSING.test(a)) return !HIRAGANA.test(b) || startsPhrase;
    if (last === 'お' || last === 'ご') return false;
    if (HIRAGANA.test(a)) return HIRAGANA.test(b) ? startsPhrase : !JOINS_NEXT.test(before);
    return next.length > 1 && !HIRAGANA.test(b) && before.length >= 10;
  };

  // 段落ごとに文字を集める（リンクや強調をまたいで1つの文として扱う）。
  // flex・grid で並べた要素は、間に <wbr> を入れると並びがずれるので、またがない
  const INLINE = /^(A|SPAN|STRONG|B|SMALL|TIME)$/;
  const SKIP = 'script, style, noscript, select, textarea, .hd, .time, .date';
  const isRow = (el) => /flex|grid/.test(getComputedStyle(el).display);
  const lines = new Map();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    let block = node.parentElement;
    if (!node.nodeValue.trim() || block.closest(SKIP) || isRow(block)) continue;
    while (INLINE.test(block.tagName) && !isRow(block.parentElement)) block = block.parentElement;
    if (!lines.has(block)) lines.set(block, []);
    lines.get(block).push(node);
  }

  lines.forEach((nodes) => {
    const text = nodes.map((node) => node.nodeValue).join('');
    if (!JAPANESE.test(text)) return;

    const list = Array.from(words.segment(text), (word) => word.segment);
    const breaks = [];
    let start = 0;
    let at = 0;
    list.forEach((word, i) => {
      const last = list[i - 1] || ' ';
      if (/\s/.test(last + word)) {
        start = at; // 空白では、もともと改行できる
      } else if (canBreak(text.slice(start, at), last, word, [list[i + 1] || '', list[i + 2] || ''])) {
        breaks.push(at);
        start = at;
      }
      at += word.length;
    });

    // 後ろの節点から順に入れる（前の位置がずれないように）
    let end = text.length;
    for (let n = nodes.length - 1; n >= 0; n--) {
      const node = nodes[n];
      const from = end - node.nodeValue.length;
      const keep = node.parentElement.closest('.nb');
      while (breaks.length && breaks[breaks.length - 1] > from) {
        const pos = breaks.pop();
        const mark = document.createElement('wbr');
        if (!keep) {
          if (pos < end) node.splitText(pos - from);
          node.after(mark);
        } else if (pos === end && !(nodes[n + 1] && keep.contains(nodes[n + 1]))) {
          keep.after(mark);
        }
      }
      end = from;
    }
  });
  document.documentElement.classList.add('phrase-js');
}

document.addEventListener('DOMContentLoaded', () => {
  applyTourState();
  try {
    breakAtPhrases(document.body);
  } catch (e) { /* 改行の補助が動かなくても、本文とフォームには影響させない */ }

  // 1. メニュー（スマホ・タブレット）
  const menuToggle = document.getElementById('menuToggle');
  const nav = document.getElementById('nav');
  if (menuToggle && nav) {
    const setMenuOpen = (open) => {
      nav.classList.toggle('active', open);
      menuToggle.setAttribute('aria-expanded', String(open));
      menuToggle.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
      document.body.style.overflow = open ? 'hidden' : '';
    };
    menuToggle.addEventListener('click', () => setMenuOpen(!nav.classList.contains('active')));
    document.querySelectorAll('.nav a, .hd-apply').forEach((link) => {
      link.addEventListener('click', () => setMenuOpen(false));
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && nav.classList.contains('active')) {
        setMenuOpen(false);
        menuToggle.focus();
      }
    });
    // 古い iPhone（iOS 13 以前）にはこの命令がない。ここで止まると、下の申込フォームまで動かなくなる
    const wide = window.matchMedia('(min-width: 1025px)');
    if (wide.addEventListener) wide.addEventListener('change', () => setMenuOpen(false));
  }

  // 2. #privacy などで移動したとき、閉じている項目を開いてから見せる
  const openByHash = (behavior) => {
    const target = window.location.hash.length > 1 && document.getElementById(window.location.hash.slice(1));
    if (target && target.tagName === 'DETAILS') {
      target.open = true;
      target.scrollIntoView({ behavior });
    }
  };
  openByHash('instant');
  window.addEventListener('hashchange', () => openByHash('auto'));
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', () => {
      if (link.getAttribute('href') === window.location.hash) openByHash('auto');
    });
  });

  // 3. 申込フォーム（/tour2/）
  const form = document.getElementById('bookingForm');
  if (!form) return;

  const byId = (id) => document.getElementById(id);
  const valueOf = (id) => byId(id).value.trim();
  const modal = byId('successModal');
  const errorSummary = byId('formErrorSummary');
  const button = form.querySelector('.btn-submit');
  const participantsSelect = byId('participants');

  // 2人目は受付側に専用の列があるため、id（companion_*）を変えない
  const COMPANION_IDS = {
    2: { name: 'companion_name', age: 'companion_age', rel: 'companion_relationship' },
    3: { name: 'companion3_name', age: 'companion3_age', rel: 'companion3_relationship' },
    4: { name: 'companion4_name', age: 'companion4_age', rel: 'companion4_relationship' },
    5: { name: 'companion5_name', age: 'companion5_age', rel: 'companion5_relationship' }
  };
  const participantsCount = () => parseInt(participantsSelect.value, 10) || 1;

  // 電話番号の書き方の違いをそろえる（全角数字→半角、ハイフン・空白・かっこを取る）
  const PHONE_PATTERN = /^[0-9]{10,13}$/;
  const EMAIL_PATTERN = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  const normalizePhone = (value) => value
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
    .replace(/[\s　\-‐‑‒–—―−－ーｰ()（）]/g, '');

  // 必須の項目と確認の内容。画面の並び順に書く（上から順に最初の誤りへ移動する）
  const required = (message) => (v) => (v === '' ? message : null);
  const checks = [
    ['participants', required('参加される人数を選択してください。')],
    ['place_status', required('今後のお住まいの検討状況を選択してください。')],
    ['access_method', required('JR東郷駅までお越しになる手段を選択してください。')],
    ['name', required('お名前を入力してください。')],
    ['age', (v) => (v === '' ? '年齢を入力してください。' : !(parseInt(v, 10) > 0) ? '正しい年齢を入力してください。' : null)],
    ['email', (v) => (v === '' ? 'メールアドレスを入力してください。' : !EMAIL_PATTERN.test(v) ? '有効なメールアドレス形式で入力してください。' : null)],
    ['phone', (v) => (normalizePhone(v) === '' ? '電話番号を入力してください。' : !PHONE_PATTERN.test(normalizePhone(v)) ? '有効な電話番号を入力してください。' : null)],
    ['address', required('ご住所を入力してください。')]
  ];
  [2, 3, 4, 5].forEach((n) => {
    const ids = COMPANION_IDS[n];
    const ifJoining = (check) => (v) => (participantsCount() >= n ? check(v) : null);
    checks.push(
      [ids.name, ifJoining(required('同行者様のお名前を入力してください。'))],
      [ids.age, ifJoining((v) => (v === '' ? '同行者様の年齢を入力してください。' : !(parseInt(v, 10) >= 0) ? '正しい年齢を入力してください。' : null))],
      [ids.rel, ifJoining(required('代表者様との関係を選択してください。'))]
    );
  });

  const setText = (el, text) => {
    el.textContent = text;
    try {
      breakAtPhrases(el);
    } catch (e) { /* 改行の補助が動かなくても、文は表示済み */ }
  };

  const setError = (el, message) => {
    const field = el.closest('.field');
    let box = field.querySelector('.form-error-msg');
    if (message && !box) {
      box = document.createElement('div');
      box.className = 'form-error-msg';
      box.id = el.id + '_error';
      box.setAttribute('role', 'alert');
      if (el.type === 'checkbox') field.append(box);
      else el.after(box);
    }
    field.classList.toggle('has-error', Boolean(message));
    if (message) {
      setText(box, message);
      el.setAttribute('aria-invalid', 'true');
    } else {
      if (box) box.textContent = '';
      el.removeAttribute('aria-invalid');
    }
  };

  const showSummary = (message) => {
    setText(errorSummary, message);
    errorSummary.classList.add('active');
    errorSummary.scrollIntoView({ block: 'center' });
    errorSummary.focus({ preventScroll: true });
  };

  checks.forEach(([id, check]) => {
    const el = byId(id);
    if (el.tagName === 'SELECT') {
      el.addEventListener('change', () => { if (check(el.value) === null) setError(el, null); });
      return;
    }
    el.addEventListener('blur', () => {
      if (id === 'phone') el.value = normalizePhone(el.value);
      setError(el, check(el.value.trim()));
    });
    el.addEventListener('input', () => { if (check(el.value.trim()) === null) setError(el, null); });
  });
  const privacyAgree = byId('privacy_agree');
  privacyAgree.addEventListener('change', () => { if (privacyAgree.checked) setError(privacyAgree, null); });

  // 同行者の欄は、選んだ人数の分だけ見せる。減らした分は中身も消す
  const updateCompanions = () => {
    const n = participantsCount();
    byId('companions').hidden = n < 2;
    [2, 3, 4, 5].forEach((i) => {
      const show = n >= i;
      byId('companion_block_' + i).hidden = !show;
      if (!show) {
        Object.values(COMPANION_IDS[i]).forEach((id) => {
          byId(id).value = '';
          setError(byId(id), null);
        });
      }
    });
  };
  participantsSelect.addEventListener('change', updateCompanions);

  const selectedText = (select) => (select.selectedIndex >= 0 ? select.options[select.selectedIndex].text : '');

  // 受付側（GAS）が受け取る24項目。使っていない項目も空のまま送り、並びを保つ
  const collect = () => {
    const n = participantsCount();
    const extra = [];
    for (let i = 3; i <= n; i++) {
      const ids = COMPANION_IDS[i];
      extra.push(i + '人目：' + valueOf(ids.name) + '（' + valueOf(ids.age) + '歳・' + selectedText(byId(ids.rel)) + '）');
    }
    const data = {
      name: valueOf('name'),
      age: valueOf('age'),
      email: valueOf('email'),
      phone: normalizePhone(valueOf('phone')),
      address: valueOf('address'),
      participants: participantsSelect.value,
      course: byId('tour_course').value,
      course_wish_1: '',
      course_wish_2: '',
      course_wish_3: '',
      children: '',
      companions_extra: extra.join('／'),
      car_count: '',
      bento_count: '',
      residence_city: '',
      place_status: byId('place_status').value,
      // 規約8（お名前と世帯人数をハウスメーカー等へお知らせ）は、規約への一括同意に含む
      partner_agree: privacyAgree.checked && privacyAgree.hasAttribute('data-includes-partner') ? '同意する' : '',
      considering_area: valueOf('considering_area'),
      move_timing: byId('move_timing').value,
      access_method: byId('access_method').value,
      allergy: '',
      lunch_note: valueOf('lunch_note'),
      how_found: Array.from(form.querySelectorAll('input[name="how_found"]:checked'), (el) => el.value).join('／'),
      inquiry: valueOf('inquiry')
    };
    if (n >= 2) {
      data.companionName = valueOf(COMPANION_IDS[2].name);
      data.companionAge = valueOf(COMPANION_IDS[2].age);
      data.companionRelationship = selectedText(byId(COMPANION_IDS[2].rel));
    }
    return new URLSearchParams(data);
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    // 締切前に開いたままのページから、締切後に送られるのを防ぐ
    if (applyTourState() === 'closed') {
      byId('booking').scrollIntoView();
      return;
    }

    let firstInvalid = null;
    let errors = 0;
    const mark = (el, message) => {
      setError(el, message);
      if (message) {
        errors += 1;
        firstInvalid = firstInvalid || el;
      }
    };
    checks.forEach(([id, check]) => mark(byId(id), check(byId(id).value.trim())));
    mark(privacyAgree, privacyAgree.checked ? null : '規約と個人情報保護方針への同意が必要です。');

    if (firstInvalid) {
      setText(errorSummary, '入力内容に ' + errors + ' 件の未入力・誤りがあります。赤く表示された項目をご確認ください。');
      errorSummary.classList.add('active');
      firstInvalid.closest('.field').scrollIntoView({ block: 'center' });
      firstInvalid.focus({ preventScroll: true });
      return;
    }
    errorSummary.classList.remove('active');

    const label = button.textContent;
    button.disabled = true;
    button.textContent = '送信中...';
    form.setAttribute('aria-busy', 'true');
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), SEND_TIMEOUT_MS);

    try {
      const response = await fetch(GAS_WEB_APP_URL, {
        method: 'POST',
        body: collect(),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        signal: abort.signal
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const result = await response.json();
      if (result.result !== 'success') {
        console.error('GAS Error:', result.error);
        showSummary('お申し込みの送信に失敗しました。少し時間をおいてから再度お試しいただくか、事務局（' + DESK + '）までご連絡ください。');
        return;
      }
      if (typeof gtag === 'function') {
        gtag('event', 'generate_lead', { event_category: 'booking_form', event_label: 'tour_application' });
      }
      form.reset();
      updateCompanions();
      if (modal.showModal) modal.showModal();
      else modal.setAttribute('open', '');
    } catch (error) {
      console.error('Submission error:', error);
      // 応答が届かなかっただけで、受付は済んでいることがある。二重の申し込みを防ぐ案内にする
      showSummary('送信できたかどうかを確認できませんでした。受付確認メールが届いていれば、お申し込みは完了しています。数分たっても届かない場合は、電波の良い場所でもう一度お試しいただくか、事務局（' + DESK + '）までご連絡ください。入力した内容は残っています。');
    } finally {
      clearTimeout(timer);
      button.disabled = false;
      button.textContent = label;
      form.removeAttribute('aria-busy');
    }
  });

  const closeModal = () => {
    if (modal.close) modal.close();
    else modal.removeAttribute('open');
  };
  byId('modalCloseBtn').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

  // ここまで動いたら、送信ボタンを押せるようにする
  button.disabled = false;
});
