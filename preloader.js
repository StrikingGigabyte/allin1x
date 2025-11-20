/* ===== preloader.js ===== */
(() => {
  // --- элементы UI
  const mask   = document.getElementById('preloaderMask');
  const fill   = mask?.querySelector('.pre-bar__fill');
  const label  = document.getElementById('prePercent');

  // когда всё готово — скрыть и стартануть игру
  function finish() {
    requestAnimationFrame(() => {
      mask?.classList.add('is-hidden');
      // небольшой запас, чтобы анимация уходa не резала первую сцену
      setTimeout(() => { window.startGame?.(); }, 280);
    });
  }

  // безопасный апдейт прогресса
  let lastShown = 0;
  function setProgress(p) {
    const clamped = Math.max(0, Math.min(100, Math.round(p)));
    // сглаживание: не откатывать назад
    if (clamped < lastShown) return;
    lastShown = clamped;
    if (fill)  fill.style.width = clamped + '%';
    if (label) label.textContent = clamped + '%';
  }

  // собрать манифест ассетов
  function buildManifest() {
    // базовый список (все WebP/видео, что есть в проекте)
    const fixed = [
      // фон/стол
      'img/bg.webp','img/table.webp','img/tablet_tab.webp','img/tablet_tab2.webp','img/tablet_mob.webp',
      // борд/карты
      'img/cards/field.webp','img/cards/card_back.webp',
      'img/cards/qh.webp','img/cards/jh.webp','img/cards/kc.webp',
      'img/cards/ad.webp','img/cards/5h.webp',
      'img/cards/9h.webp','img/cards/kh.webp',
      'img/cards/card_player.webp',
      // UI
      'img/bottom_container.webp','img/bottom_container_tab.webp','img/bottom_container_tab2.webp','img/bottom_container_mob.webp',
      'img/text_box.webp','img/text_box_tab.webp','img/text_box_mob.webp',
      'img/prize_pool.webp','img/prize_pool_tab.webp','img/prize_pool_tab2.webp','img/prize_pool_mob.webp',
      'img/btn_disable.webp','img/btn_enable.webp','img/btn_enable_tab.webp','img/btn_enable_mob.webp',
      'img/coin.webp','img/me_coin.webp',
      'img/popup_bg.webp','img/close.webp','img/7btc.webp','img/7btc@2x.webp'
    ];

    // из DOM (на случай будущих добавлений)
    const dynamic = Array.from(document.querySelectorAll('img'))
      .map(el => el.currentSrc || el.src)
      .filter(Boolean);

    // источники <source> (видео)
    const sources = Array.from(document.querySelectorAll('source'))
      .map(s => s.src)
      .filter(Boolean);

    // уникализируем
    const set = new Set([...fixed, ...dynamic, ...sources]);
    return Array.from(set);
  }

  // prefetch изображения (декодинг)
  function preloadImage(url) {
    return new Promise(res => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => res(true);
      img.onerror = () => res(false);
      img.src = url;
    });
  }

  // «мягкая» подготовка видео — не скачиваем целиком, ждём canplaythrough с таймаутом
  function preloadVideo(url, timeout = 4000) {
    // только для видео-форматов
    if (!/\.(webm|mp4|mov|m4v|ogg)$/i.test(url)) return Promise.resolve(true);
    return new Promise(resolve => {
      const v = document.createElement('video');
      v.preload = 'auto';
      v.muted = true; // на всякий
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(true); } };
      const to = setTimeout(finish, timeout);
      v.addEventListener('canplaythrough', () => { clearTimeout(to); finish(); }, { once:true });
      v.addEventListener('error',          () => { clearTimeout(to); finish(); }, { once:true });
      v.src = url;
      // Safari иногда требует принудительного загрузочного тика
      try { v.load(); } catch(_) {}
    });
  }

  async function preloadAll() {
    // ждём шрифты
    try { await document.fonts?.ready; } catch(_) {}

    const manifest = buildManifest();
    if (!manifest.length) { setProgress(100); return; }

    let done = 0;
    const inc = () => { done++; setProgress((done / manifest.length) * 100); };

    // грузим батчами (ускоряет без ддос)
    const concurrency = 6;
    let i = 0;

    const workers = Array.from({ length: concurrency }, async () => {
      while (i < manifest.length) {
        const url = manifest[i++];

        if (/\.(webp|png|jpg|jpeg|gif|svg)$/i.test(url)) {
          await preloadImage(url);
          inc();
        } else if (/\.(webm|mp4|mov|m4v|ogg)$/i.test(url)) {
          await preloadVideo(url);
          inc();
        } else {
          // неизвестное — попробуем как картинку
          await preloadImage(url).catch(()=>{});
          inc();
        }
      }
    });

    await Promise.all(workers);

    // небольшой «полировочный» тик
    await new Promise(r => setTimeout(r, 120));
    setProgress(100);
  }

  // старт процесса
  (async () => {
    try {
      await preloadAll();
    } catch(e) {
      // даже при ошибке — не блокируем
      setProgress(100);
    } finally {
      finish();
    }
  })();
})();
