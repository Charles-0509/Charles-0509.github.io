/* =========================================================
   Charles · 个人数字名片  —  交互脚本
   - 粒子 / 星空背景（Canvas，随鼠标轻微偏移）
   - 鼠标跟随发光圆点
   - 整屏强吸附翻页（滚轮 / 键盘 / 触摸 / 圆点）
   - 卡片 3D 倾斜 + 高光跟随
   所有效果在触摸设备 / prefers-reduced-motion 下自动降级
   ========================================================= */
(() => {
  'use strict';

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouch = window.matchMedia('(hover: none), (pointer: coarse)').matches;

  /* ---------- 页面加载淡入 ---------- */
  window.addEventListener('load', () => {
    document.body.classList.add('loaded');
  });
  // 兜底：若 load 较慢，1.2s 后强制淡入
  setTimeout(() => document.body.classList.add('loaded'), 1200);

  /* =======================================================
     1. 粒子 / 星空背景（可复用，第一屏 + 第二屏共用）
     ======================================================= */
  function createParticleField(canvas) {
    if (!canvas || prefersReduced) return null;
    const ctx = canvas.getContext('2d', { alpha: true });
    let w = 0, h = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let particles = [];
    const mouse = { x: -9999, y: -9999, tx: 0, ty: 0 }; // tx/ty 为视差偏移
    let raf = null;

    const COLORS = ['rgba(109,93,252,', 'rgba(52,211,255,', 'rgba(176,107,255,'];
    const LINK_DIST = 130;   // 连线距离
    const MOUSE_DIST = 160;  // 鼠标影响半径

    function resize() {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initParticles();
    }

    function initParticles() {
      // 根据屏幕面积自适应数量（性能友好，移动端更少）
      const base = isTouch ? 14000 : 9000;
      const count = Math.min(110, Math.floor((w * h) / base));
      particles = [];
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.25,
          vy: (Math.random() - 0.5) * 0.25,
          r: Math.random() * 1.6 + 0.6,
          c: COLORS[(Math.random() * COLORS.length) | 0],
          tw: Math.random() * Math.PI * 2 // 闪烁相位
        });
      }
    }

    function step() {
      ctx.clearRect(0, 0, w, h);

      // 鼠标视差缓动
      mouse.tx += (mouse.x - mouse.tx) * 0.06;
      mouse.ty += (mouse.y - mouse.ty) * 0.06;
      const offX = mouse.x > -9999 ? (mouse.tx - w / 2) * 0.012 : 0;
      const offY = mouse.y > -9999 ? (mouse.ty - h / 2) * 0.012 : 0;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;

        // 边界回绕
        if (p.x < -20) p.x = w + 20; else if (p.x > w + 20) p.x = -20;
        if (p.y < -20) p.y = h + 20; else if (p.y > h + 20) p.y = -20;

        // 鼠标排斥（轻微）
        if (mouse.x > -9999) {
          const dx = p.x - mouse.x;
          const dy = p.y - mouse.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < MOUSE_DIST * MOUSE_DIST && d2 > 0.01) {
            const d = Math.sqrt(d2);
            const force = (1 - d / MOUSE_DIST) * 0.6;
            p.x += (dx / d) * force;
            p.y += (dy / d) * force;
          }
        }

        // 绘制粒子（带视差偏移 + 闪烁）
        p.tw += 0.02;
        const alpha = 0.5 + Math.sin(p.tw) * 0.3;
        const px = p.x + offX, py = p.y + offY;
        ctx.beginPath();
        ctx.fillStyle = p.c + alpha + ')';
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fill();

        // 连线
        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dx = px - (q.x + offX);
          const dy = py - (q.y + offY);
          const dist = Math.hypot(dx, dy);
          if (dist < LINK_DIST) {
            const a = (1 - dist / LINK_DIST) * 0.18;
            ctx.strokeStyle = 'rgba(120,160,255,' + a + ')';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(q.x + offX, q.y + offY);
            ctx.stroke();
          }
        }
      }
      raf = requestAnimationFrame(step);
    }

    // 鼠标 / 触摸位置（相对 canvas）
    function updateMouse(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      mouse.x = clientX - rect.left;
      mouse.y = clientY - rect.top;
    }
    window.addEventListener('mousemove', (e) => updateMouse(e.clientX, e.clientY), { passive: true });
    window.addEventListener('touchmove', (e) => {
      if (e.touches[0]) updateMouse(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    window.addEventListener('mouseleave', () => { mouse.x = -9999; mouse.y = -9999; });

    // 暴露控制接口，由翻页控制器决定何时运行（省电）
    function start() { if (!raf) raf = requestAnimationFrame(step); }
    function stop() { if (raf) { cancelAnimationFrame(raf); raf = null; } }

    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 200);
    });
    resize();
    return { start, stop, resize };
  }

  const bgField = createParticleField(document.getElementById('bgCanvas'));

  /* =======================================================
     2. 鼠标跟随发光圆点（桌面端）
     ======================================================= */
  const glow = document.getElementById('cursorGlow');
  if (glow && !isTouch) {
    let gx = 0, gy = 0, cx = 0, cy = 0;
    let shown = false;

    window.addEventListener('mousemove', (e) => {
      gx = e.clientX;
      gy = e.clientY;
      if (!shown) { glow.classList.add('active'); shown = true; }
    }, { passive: true });

    // 经过可点击元素时放大
    document.addEventListener('mouseover', (e) => {
      if (e.target.closest('a, button, .card')) glow.classList.add('grow');
    });
    document.addEventListener('mouseout', (e) => {
      if (e.target.closest('a, button, .card')) glow.classList.remove('grow');
    });
    window.addEventListener('mouseleave', () => glow.classList.remove('active'));
    window.addEventListener('mouseenter', () => { if (shown) glow.classList.add('active'); });

    // 平滑跟随
    (function follow() {
      cx += (gx - cx) * 0.18;
      cy += (gy - cy) * 0.18;
      glow.style.transform = `translate(${cx}px, ${cy}px) translate(-50%, -50%)`;
      requestAnimationFrame(follow);
    })();
  }

  /* =======================================================
     3. 整屏翻页控制器（强吸附 · 丝滑翻页，背景固定连续）
     ======================================================= */
  const fullpage = document.getElementById('fullpage');
  const pages = Array.from(document.querySelectorAll('.page'));
  let current = 0;
  let busy = false;                            // 翻页动画进行中，锁定输入
  const TRANSITION_MS = 1000;                  // 与 CSS .fullpage transition 一致

  // 背景全程连续运行（固定层，不随翻页移动）
  if (bgField) bgField.start();

  function render() {
    // 用实测页高计算位移，避免 transform 中 svh 单位的兼容性问题
    const pageH = pages[0] ? pages[0].getBoundingClientRect().height : window.innerHeight;
    fullpage.style.transform = `translate3d(0, -${current * pageH}px, 0)`;
    pages.forEach((pg, i) => {
      pg.classList.toggle('is-active', i === current);
      pg.classList.toggle('is-past', i < current);
    });
  }

  function goTo(index) {
    index = Math.max(0, Math.min(pages.length - 1, index));
    if (index === current || busy) return;
    busy = true;
    current = index;
    render();
    setTimeout(() => { busy = false; }, TRANSITION_MS);
  }
  const next = () => goTo(current + 1);
  const prev = () => goTo(current - 1);

  if (fullpage && pages.length) {
    // 初始渲染（确保第一屏激活）
    render();

    // —— 滚轮 ——（累积小幅滚动，避免触控板误触）
    let wheelAcc = 0, wheelTimer = null;
    window.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (busy) return;
      wheelAcc += e.deltaY;
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => { wheelAcc = 0; }, 200);
      if (Math.abs(wheelAcc) > 30) {
        wheelAcc > 0 ? next() : prev();
        wheelAcc = 0;
      }
    }, { passive: false });

    // —— 键盘 ——
    window.addEventListener('keydown', (e) => {
      if (['ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); next(); }
      else if (['ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); prev(); }
      else if (e.key === 'Home') { e.preventDefault(); goTo(0); }
      else if (e.key === 'End') { e.preventDefault(); goTo(pages.length - 1); }
    });

    // —— 触摸滑动 ——
    let touchStartY = null;
    window.addEventListener('touchstart', (e) => {
      touchStartY = e.touches[0].clientY;
    }, { passive: true });
    window.addEventListener('touchmove', (e) => {
      // 若手指在可内部滚动且确有溢出的容器内，放行（如内容超长的个人信息屏）
      const scroller = e.target.closest('.profile__inner');
      if (scroller && scroller.scrollHeight > scroller.clientHeight) return;
      if (e.cancelable) e.preventDefault();   // 否则阻止整页橡皮筋滚动
    }, { passive: false });
    window.addEventListener('touchend', (e) => {
      if (touchStartY === null || busy) return;
      const dy = touchStartY - e.changedTouches[0].clientY;
      if (Math.abs(dy) > 50) dy > 0 ? next() : prev();
      touchStartY = null;
    }, { passive: true });

    // —— 滚动提示按钮 ——
    document.querySelectorAll('[data-goto]').forEach((el) => {
      el.addEventListener('click', () => goTo(+el.dataset.goto));
    });

    // —— 窗口尺寸变化时重设位移 ——
    window.addEventListener('resize', render);
  }

  /* =======================================================
     4. 卡片 3D 倾斜 + 高光跟随（桌面端）
     ======================================================= */
  const card = document.getElementById('profileCard');
  if (card && !isTouch && !prefersReduced) {
    const MAX = 8; // 最大倾斜角度
    card.addEventListener('mousemove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      const rx = (0.5 - py) * MAX * 2;
      const ry = (px - 0.5) * MAX * 2;
      card.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-4px)`;
      // 高光位置
      card.style.setProperty('--mx', px * 100 + '%');
      card.style.setProperty('--my', py * 100 + '%');
    });
    card.addEventListener('mouseleave', () => {
      card.style.transform = '';
    });
  }
})();
