// ===== helpers =====
const wait = (ms) => new Promise(r => setTimeout(r, ms));
function qs(sel, root=document){ return root.querySelector(sel); }
function qsa(sel, root=document){ return [...root.querySelectorAll(sel)]; }

// ассеты кнопки по брейкпоинту
function pickBtnSrc(enabled = false) {
  const w = window.innerWidth;
  if (w < 768) {
    return enabled ? 'img/btn_enable_mob.webp'  : 'img/btn_disable_mob.webp';
  }
  if (w < 1024) {
    return enabled ? 'img/btn_enable_tab.webp'  : 'img/btn_disable_tab.webp';
  }
  return enabled ? 'img/btn_enable.webp' : 'img/btn_disable.webp';
}

// создаём 3D карту (для борда)
function makeFlopCard({ back, front }) {
  const wrap  = document.createElement('div');
  wrap.className = 'card3d appear';
  const inner = document.createElement('div');
  inner.className = 'inner';

  const imgBack  = document.createElement('img');  imgBack.className = 'back';  imgBack.src  = back;
  const imgFront = document.createElement('img'); imgFront.className = 'front'; imgFront.src = front;

  inner.append(imgBack, imgFront);
  wrap.append(inner);

  // снять класс появления
  wrap.addEventListener('animationend', () => wrap.classList.remove('appear'), { once:true });
  return wrap;
}

// ===== Этап 1: раздача, флоп, подсветка =====
async function runStep1() {
  // корректный ассет кнопки (disabled) под текущий брейкпоинт
  const btn0 = qs('.btn-allin');
  const btn0Img = btn0?.querySelector('img');
  if (btn0Img) btn0Img.src = pickBtnSrc(false);

  // клик по приз-пулу открывает попап
  qs('.prize-pool')?.addEventListener('click', showWinPopup);

  const comboValue = qs('#comboValue');
  let comboText = '';
  if (comboValue){ comboText = comboValue.textContent.trim(); comboValue.textContent = ''; }

  // 1) оппоненты — по очереди
  for (const el of qsa('.opp-hand')) { el.classList.add('show'); await wait(260); }

  // 2) карты игрока «влетают»
  const my = qsa('.hand .card');
  if (my[0]) { my[0].classList.add('show'); await wait(260); }
  if (my[1]) { my[1].classList.add('show'); await wait(360); }

  // 3) флоп — кладём 3 back-карты и переворачиваем
  const board = qs('.board-fields'); if (!board) return;
  const fields = qsa('.field', board);
  const fronts = ['img/cards/qh.webp','img/cards/jh.webp','img/cards/kc.webp'];

  for (let i=0;i<3;i++){
    if (!fields[i]) break;
    const card = makeFlopCard({ back:'img/cards/card_back.webp', front:fronts[i] });
    board.replaceChild(card, fields[i]);
    await wait(200);
  }

  const flops = qsa('.card3d', board).slice(0,3);
  for (let i=0;i<flops.length;i++){
    await wait(600);
    flops[i].classList.add('flip');

    if (i === 2){
      await wait(500);
      flops[i].classList.add('raise'); // подсветка: +10px

      const comboValue2 = qs('#comboValue');
      if (comboValue2){
        comboValue2.textContent = comboText || 'King High';
        comboValue2.classList.add('reveal');
      }
    }
  }

  await wait(500);
  await runStep2();
}

// ===== Этап 2: пас оппонентов, all-in, клик игрока, тёрн/ривер =====
async function runStep2() {
  const scene   = qs('.scene');
  const boardEl = qs('.board-fields');
  const oppAll  = qsa('.opp-hand');
  const allInOpp = oppAll[2]; // оставляем top-right

  // цель — центр стола чуть выше борда
  const sceneRect = scene.getBoundingClientRect();
  const boardRect = boardEl.getBoundingClientRect();
  const targetX = sceneRect.left + sceneRect.width / 2;
  const targetY = boardRect.top + 10;

  // пасуют по очереди, «летя» к центру (но не долетая)
  for (const el of oppAll) {
    if (el === allInOpp) continue;

    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top  + r.height / 2;

    const dxFull = Math.round(targetX - cx);
    const dyFull = Math.round(targetY - cy);

    // летим до ~78–84% пути, чтобы исчезали раньше
    const k = 0.78 + Math.random() * 0.06;
    const dx = Math.round(dxFull * k);
    const dy = Math.round(dyFull * k);

    el.style.setProperty('--fold-dx', `${dx}px`);
    el.style.setProperty('--fold-dy', `${dy}px`);
    el.classList.add('fold-anim');

    await wait(220);
  }
  await wait(700); // дать последнему раствориться

  // показать фишки и бейдж ALL-IN у оппонента
  qsa('.chips').forEach(el => el.classList.add('show'));

  const allinVideo = qs('.allin-video');
  if (allinVideo){
    allinVideo.classList.add('show');
    allinVideo.loop = false;
    allinVideo.muted = true;
    allinVideo.playsInline = true;
    try { await allinVideo.play(); } catch(_){}
    const resume = () => { allinVideo.play().catch(()=>{}); window.removeEventListener('pointerdown', resume); };
    window.addEventListener('pointerdown', resume, { once:true });
  }

  // разблокировать кнопку (ставим корректный enabled ассет)
  const btn = qs('.btn-allin');
  const btnImg = btn?.querySelector('img');
  if (btn && btnImg){
    btn.classList.remove('is-disabled');
    btn.removeAttribute('aria-disabled');
    btn.setAttribute('tabindex','0');
    btnImg.src = pickBtnSrc(true);
  }

  // ждать клик
  await new Promise(res => { if (!btn) return res(); btn.addEventListener('click', res, { once:true }); });

  // скрыть кнопку, вывести фишки игрока и видео-бейдж
  if (btn){ btn.classList.add('is-hidden'); btn.blur?.(); }

  let meChips = qs('.me-chips');
  if (!meChips){
    meChips = document.createElement('img');
    meChips.src = 'img/me_coin.webp';
    meChips.className = 'me-chips';
    qs('.ui-layer').appendChild(meChips);
    await wait(30);
  }
  meChips.classList.add('show');

  const meAllin = qs('.me-allin-video');
  if (meAllin){
    meAllin.classList.add('show');
    meAllin.loop = false; meAllin.muted = true; meAllin.playsInline = true;
    try { await meAllin.play(); } catch(_){}
    const resume = () => { meAllin.play().catch(()=>{}); window.removeEventListener('pointerdown', resume); };
    window.addEventListener('pointerdown', resume, { once:true });
  }

  await dealTurnRiver();
}

// тёрн и ривер (и вернуть короля на уровень остальных)
async function dealTurnRiver(){
  const board = qs('.board-fields');
  if (!board) return;

  const placeholders = [...board.children];
  const targets = [3,4].map(i => placeholders[i]).filter(Boolean);
  const fronts  = ['img/cards/ad.webp','img/cards/5h.webp'];

  // как только начинаем тёрн — вернуть короля
  const thirdFlop = qsa('.card3d', board)[2];
  if (thirdFlop) thirdFlop.classList.remove('raise');

  for (let i=0;i<targets.length;i++){
    const back = makeFlopCard({ back:'img/cards/card_back.webp', front:fronts[i] });
    board.replaceChild(back, targets[i]);
    await wait(240);
  }

  const lastTwo = qsa('.card3d', board).slice(3,5);
  for (let i=0;i<lastTwo.length;i++){
    await wait(650);
    lastTwo[i].classList.add('flip');
  }

  // финал хода: шоудаун
  await postRiverShowdown();
}

// ===== Этап 3: шоудаун — игрок, затем оппонент; попап + конфетти =====
async function postRiverShowdown(){
  // 1) пауза и скрыть нижнюю панель
  await wait(1000);
  const bottomBar = qs('.bottom-bar');
  bottomBar?.classList.add('is-hidden');

  // спрятать ALL-IN бейджи
  qs('.allin-video')?.classList.add('is-hidden');
  qs('.me-allin-video')?.classList.add('is-hidden');

  // 2) карты игрока — смещение, уменьшение и «тосс»
  const hand = qs('.hand');
  if (hand){
    hand.classList.add('is-showdown');
    const [c1, c2] = qsa('.card', hand);
    if (c1){ c1.style.animation = 'toss .55s cubic-bezier(.2,.8,.2,1) both'; }
    if (c2){ c2.style.animation = 'toss2 .55s cubic-bezier(.2,.8,.2,1) both'; }
  }

  // 3) mini-bar игрока «Flush»
  ensureMiniBarMe();

  // 4) показать карты оппонента (флип рубашки → бросок двух карт) и мини-бар
  await showOpponentShowdown();

  // 5) сразу попап + параллельно конфетти над попапом
  afterOpponentShowdownFinished();
}

// мини-плашка игрока
function ensureMiniBarMe(){
  let bar = qs('.mini-bar--me');
  if (!bar){
    bar = document.createElement('div');
    bar.className = 'mini-bar mini-bar--me';
    bar.innerHTML = `
      <img class="mini-bg" src="img/bottom_container2.webp" alt="">
      <img class="mini-box" src="img/text_box.webp" alt="">
      <div class="mini-text">
        <div class="cap">Your combination</div>
        <div class="val">Flush</div>
      </div>`;
    qs('.ui-layer').appendChild(bar);
    requestAnimationFrame(()=> bar.classList.add('show'));
  } else {
    bar.classList.remove('show');
    requestAnimationFrame(()=> bar.classList.add('show'));
  }
}

// мягкий показ карт оппонента без placeholder'ов: рубашка улетает и исчезает
async function showOpponentShowdown(){
  const ui = qs('.ui-layer');

  // контейнер для открытых карт (координаты задаются через CSS --opp-sd-left/top)
  let cont = qs('.opp-showdown');
  if (!cont){
    cont = document.createElement('div');
    cont.className = 'opp-showdown';
    ui.appendChild(cont);
    await wait(0);
  }

  // «старая» карта-рубашка оппонента (top-right — индекс 2)
  const oppAnchor = qsa('.opp-hand')[2];

  if (oppAnchor){
    const ar = oppAnchor.getBoundingClientRect();
    const ax = ar.left + ar.width/2;
    const ay = ar.top  + ar.height/2;

    const cr = cont.getBoundingClientRect();
    const cx = cr.left + cr.width/2;
    const cy = cr.top  + cr.height/2;

    const dx = Math.round(cx - ax);
    const dy = Math.round(cy - ay);

    oppAnchor.style.setProperty('--reveal-dx', `${dx}px`);
    oppAnchor.style.setProperty('--reveal-dy', `${dy}px`);
    oppAnchor.classList.add('show');
    oppAnchor.classList.add('reveal-out');

    oppAnchor.addEventListener('transitionend', () => {
      oppAnchor.classList.add('is-hidden');
    }, { once:true });
  }

  // две открытые карты
  const c1 = document.createElement('img');
  c1.src = 'img/cards/jc.webp';
  const c2 = document.createElement('img');
  c2.src = 'img/cards/kd.webp';

  [c1, c2].forEach(img => {
    img.className = 'opp-card';
    img.style.opacity = '0';
    img.style.transform = 'translateY(-8px) scale(.92)';
    img.style.transition = 'transform .65s cubic-bezier(.2,.8,.2,1), opacity .65s ease';
    cont.appendChild(img);
  });

  requestAnimationFrame(() => {
    c1.style.opacity = '1';
    c1.style.transform = 'rotate(-10deg) translateY(6px)';
    c2.style.opacity = '1';
    c2.style.transform = 'rotate(8deg) translate(-36px,10px)';
  });

  // мини-панель оппонента
  let bar = qs('.mini-bar--opp');
  if (!bar){
    bar = document.createElement('div');
    bar.className = 'mini-bar mini-bar--opp';
    bar.innerHTML = `
      <img class="mini-bg"  src="img/bottom_container2.webp" alt="">
      <img class="mini-box" src="img/text_box.webp" alt="">
      <div class="mini-text">
        <div class="cap">His combination</div>
        <div class="val">Two Pairs</div>
      </div>`;
    ui.appendChild(bar);
    requestAnimationFrame(() => bar.classList.add('show'));
  } else {
    bar.classList.remove('show');
    requestAnimationFrame(() => bar.classList.add('show'));
  }

  await wait(700);
}

/* ===== POPUP ===== */
function showWinPopup() {
  const mask = qs('#winMask');
  const closeBtn = qs('#winClose');
  if (!mask) return;
  mask.classList.add('show');
  mask.setAttribute('aria-hidden', 'false');

  const close = () => {
    mask.classList.remove('show');
    mask.setAttribute('aria-hidden', 'true');
  };
  closeBtn?.addEventListener('click', close, { once: true });
  // клик по фону
  mask.addEventListener('click', (e) => { if (e.target === mask) close(); }, { once: true });
}

/* ===== CONFETTI (ровный поток, мягкое завершение) ===== */
const Confetti = (() => {
  let raf = 0, particles = [], ctx, cw, ch, endAt = 0, stopRespawn = false;

  function resize() {
    const canvas = document.getElementById('confettiCanvas');
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    ctx = canvas.getContext('2d');
    cw = canvas.width;
    ch = canvas.height;
  }

  function ensureTopLayer() {
    const canvas = document.getElementById('confettiCanvas');
    if (!canvas) return;
    canvas.style.zIndex = '1002';          // выше попапа
    canvas.style.pointerEvents = 'none';
    canvas.style.position = 'fixed';
    canvas.style.inset = '0';
  }

  function spawn(count = 200) {
    const colors = ['#ff5252','#ffd452','#4dd0e1','#a3e635','#7c4dff','#ff8a65'];
    particles = Array.from({ length: count }, () => {
      const y0 = -Math.random() * ch;   // [-ch, 0] — часть уже «в пути»
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 3.5;
      return {
        x: Math.random() * cw,
        y: y0,
        vx: Math.cos(angle) * speed * 0.35,
        vy: 1.6 + Math.random() * 2.4,
        g: 0.012 + Math.random() * 0.02,
        w: 6 + Math.random() * 8,
        h: 10 + Math.random() * 14,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.25,
        color: colors[(Math.random() * colors.length) | 0],
        dead: false,
      };
    });
  }

  function step(ts) {
    if (!ctx) return;

    if (ts >= endAt) stopRespawn = true;

    ctx.clearRect(0, 0, cw, ch);

    let aliveCount = 0;

    for (const p of particles) {
      if (p.dead) continue;

      // физика
      p.vy += p.g;
      p.x  += p.vx;
      p.y  += p.vy;
      p.rot += p.vr;

      // рисование — «бумажки»
      const wobble = Math.sin(p.y * 0.05 + p.rot) * 0.6;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-(p.w + wobble)/2, -p.h/2, p.w + wobble, p.h);
      ctx.restore();

      // выход за границы
      if (p.x < -40)  p.x = cw + 40;
      if (p.x > cw+40) p.x = -40;

      if (p.y > ch + 30) {
        if (stopRespawn) {
          p.dead = true;   // даём упасть и не возрождаем
        } else {
          p.y = -20;
          p.x = Math.random() * cw;
          p.vy = 1.6 + Math.random() * 2.4;
          p.vx = (Math.random() - 0.5) * 1.2;
        }
      }

      if (!p.dead) aliveCount++;
    }

    if (aliveCount > 0) {
      raf = requestAnimationFrame(step);
    } else {
      cancelAnimationFrame(raf);
      raf = 0;
      ctx.clearRect(0, 0, cw, ch);
      stopRespawn = false;
    }
  }

  function start(ms = 5000, count = 200) {
    ensureTopLayer();
    resize();
    spawn(count);
    endAt = performance.now() + ms;
    stopRespawn = false;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(step);
  }

  window.addEventListener('resize', () => { if (raf) resize(); });
  return { start };
})();

// вызывать после завершения шоудауна оппонента — без ожидания
async function afterOpponentShowdownFinished(){
  const POPUP_DELAY_MS = 1000;      // ← меняй тут, если нужно
  Confetti.start(5000);             // запускаем конфетти сразу
  await wait(POPUP_DELAY_MS);       // ждём 1s
  showWinPopup();                   // открываем попап
}

// ===== старт =====
window.addEventListener('load', runStep1);

// следим за изменением брейкпоинта и обновляем ассет кнопки
window.addEventListener('resize', () => {
  const btn = qs('.btn-allin');
  const img = btn?.querySelector('img');
  if (!btn || !img || btn.classList.contains('is-hidden')) return;
  const enabled = !btn.classList.contains('is-disabled');
  img.src = pickBtnSrc(enabled);
});
