// Homepage enhancement. Native radios, links and details work before this file runs.
(() => {
  const {gsap, ScrollTrigger, SplitText} = window;
  if (!gsap || !ScrollTrigger || !SplitText) return;
  gsap.registerPlugin(ScrollTrigger, SplitText);
  ScrollTrigger.config({ignoreMobileResize: true});

  const $ = selector => document.querySelector(selector);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const finishOnChange = new Set();

  // Keep one full, opaque outgoing screen behind one cropped incoming screen.
  // Reversal rewinds the same cut. A third choice expedites its nearest endpoint.
  const tour = $('.tour');
  const picker = $('.tour-picker');
  const indicator = $('.choice-indicator');
  const buttons = Array.from(picker.querySelectorAll('input'));
  const screens = buttons.map(button => $('.screen.' + button.value));
  const stories = buttons.map(button => $('.story.' + button.value));
  const checked = () => buttons.findIndex(button => button.checked);
  let shown = checked();
  let turn;

  function settleSelection(index) {
    turn?.timeline.kill();
    turn = null;
    shown = index;
    for (let i = 0; i < buttons.length; i++) {
      gsap.set(screens[i], {visibility: i === index ? 'visible' : 'hidden', zIndex: i === index ? 1 : 0, clearProps: 'clipPath'});
      gsap.set(stories[i], {visibility: i === index ? 'visible' : 'hidden', clearProps: 'transform,opacity'});
      stories[i].inert = i !== index;
    }
  }
  function finishTurn(index) {
    settleSelection(index);
    if (checked() !== shown) changeSelection();
  }
  function changeSelection() {
    const index = checked();
    if (reduced.matches || document.hidden) {
      gsap.killTweensOf(indicator);
      gsap.set(indicator, {xPercent: index * 100});
      settleSelection(index);
      return;
    }
    gsap.to(indicator, {xPercent: 100 * index, duration: .34, ease: 'power3.out', overwrite: true});
    if (turn) {
      const {timeline, from, to} = turn;
      if (index === from) timeline.timeScale(1.25).reverse();
      else if (index === to) timeline.timeScale(1).play();
      else if (timeline.progress() < .5) timeline.timeScale(2.6).reverse();
      else timeline.timeScale(2.6).play();
      // There is no reverse-complete crossing if two key events land in one paint.
      if (timeline.reversed() && timeline.time() === 0) finishTurn(from);
      return;
    }
    if (index === shown) return;
    const from = shown;
    const cut = index > from ? 'inset(0% 100% 0% 0%)' : 'inset(0% 0% 0% 100%)';
    const timeline = gsap.timeline({
      paused: true, onComplete: () => finishTurn(index), onReverseComplete: () => finishTurn(from)
    });
    turn = {timeline, from, to: index};
    stories[from].inert = true;
    stories[index].inert = false;
    timeline.set(screens[index], {visibility: 'visible', zIndex: 2, clipPath: cut}, 0)
      .to(screens[index], {clipPath: 'inset(0% 0% 0% 0%)', ease: 'power2.out', duration: .32}, 0)
      .to(stories[from], {opacity: 0, y: -4, duration: .10, ease: 'power1.in'}, 0)
      .set(stories[from], {visibility: 'hidden'}, .10)
      .fromTo(stories[index], {visibility: 'visible', opacity: 0, y: 7},
        {opacity: 1, y: 0, duration: .22, ease: 'power3.out', immediateRender: false}, .10)
      .play();
  }
  tour.classList.add('is-interactive');
  settleSelection(shown);
  gsap.set(indicator, {xPercent: shown * 100});
  picker.addEventListener('change', changeSelection);
  finishOnChange.add(() => {
    gsap.killTweensOf(indicator);
    gsap.set(indicator, {xPercent: checked() * 100});
    settleSelection(checked());
  });
  // Predecode alternative states near the tour without observing scroll for animation.
  if ('IntersectionObserver' in window) {
    const preload = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      preload.disconnect();
      for (const screen of screens) { screen.loading = 'eager'; screen.decode().catch(() => {}); }
    }, {rootMargin: '650px'});
    preload.observe(tour);
  }

  for (const row of document.querySelectorAll('.questions details')) {
    const summary = row.querySelector('summary');
    const answer = row.querySelector('.answer');
    let wanted = row.open;
    let tween;
    function finish() {
      tween?.kill();
      tween = null;
      row.open = wanted;
      gsap.set(answer, {clearProps: 'height'});
    }
    function expand(animate) {
      const start = row.open ? answer.getBoundingClientRect().height : 0;
      tween?.kill();
      answer.inert = !wanted;
      summary.setAttribute('aria-expanded', String(wanted));
      if (!animate || reduced.matches || document.hidden) { finish(); ScrollTrigger.refresh(true); return; }
      row.open = true;
      const full = answer.firstElementChild.getBoundingClientRect().height;
      const end = wanted ? full : 0;
      const distance = Math.abs(end - start) / Math.max(1, full);
      tween = gsap.fromTo(answer, {height: start}, {height: end,
        duration: .12 + .19 * distance, ease: 'power2.inOut',
        onComplete() { finish(); ScrollTrigger.refresh(true); }
      });
    }
    summary.addEventListener('click', event => {
      event.preventDefault();
      wanted = !wanted;
      expand(event.detail !== 0);
    });
    if ('ResizeObserver' in window) {
      let height = 0;
      new ResizeObserver(([entry]) => {
        const next = entry.contentRect.height;
        if (tween && wanted && height && next !== height) expand(true);
        height = next;
      }).observe(answer.firstElementChild);
    }
    finishOnChange.add(() => { if (tween) finish(); });
  }

  // The launch film's native-series coordinates are in the card's 1200 × 678 viewBox.
  // Only the white curtain and the temporary endpoint cover any original image pixels.
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    const overlay = $('.chart-reveal');
    const curtain = $('.chart-curtain');
    const dot = $('.chart-tip');
    const points = Array.from($('#native-series').points);
    const first = points[0], last = points[points.length - 1];
    const state = {progress: 0};
    function paint() {
      const complete = state.progress >= 1;
      overlay.toggleAttribute('data-drawing', !complete);
      if (complete) return;
      const x = first.x + (.24 + .76 * state.progress) * (last.x - first.x);
      const i = points.findIndex(point => point.x >= x);
      const a = points[i - 1], b = points[i];
      const y = a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x);
      curtain.setAttribute('x', x);
      curtain.setAttribute('width', last.x + 12 - x);
      dot.setAttribute('cx', x);
      dot.setAttribute('cy', y);
    }
    const compact = matchMedia('(max-width: 720px)');
    const chart = gsap.timeline({defaults: {duration: 1, ease: 'none'}, scrollTrigger: {
      id: '.chart-window', trigger: '.chart-window', scrub: true,
      start: () => compact.matches ? 'clamp(84% 86%)' : 'clamp(84% 89%)',
      end: () => compact.matches ? 'clamp(84% 56%)' : 'clamp(84% 53%)'
    }});
    chart.to(state, {progress: 1, onUpdate: paint}, 0)
      .fromTo('.portfolio-watermark', {y: 12}, {y: 0}, 0);
    paint();
    return () => overlay.removeAttribute('data-drawing');
  });

  const seen = new Set();
  const active = new Map();
  function settleAll() {
    for (const finish of [...active.values()]) finish();
    for (const finish of finishOnChange) finish();
  }
  function settleVisible() {
    for (const [target, finish] of active) {
      const rect = target.getBoundingClientRect();
      if (rect.top < innerHeight && rect.bottom > 0) finish();
    }
  }
  reduced.addEventListener('change', () => { if (reduced.matches) settleAll(); });
  window.addEventListener('hashchange', settleVisible);
  window.addEventListener('pagehide', settleAll);
  window.addEventListener('pageshow', event => {
    if (event.persisted) { settleAll(); ScrollTrigger.refresh(); }
  });

  // Restore the original heading markup after every reveal. Nothing persists
  // that can freeze the line breaks as text size or viewport width changes.
  function lines(tl, heading, at, lift, duration = .48) {
    const accessibleName = heading.innerText.trim().replace(/\s+/g, ' ');
    const split = SplitText.create(heading, {type: 'lines', tag: 'span', linesClass: 'ink-line', mask: 'lines'});
    heading.setAttribute('aria-label', accessibleName);
    tl.splits.push(split);
    tl.from(split.lines, {y: lift + 'em', opacity: .84, duration, stagger: .045, ease: 'power3.out'}, at);
  }
  const media = gsap.matchMedia();
  function configureScenes() {
    media.add({desktop: '(min-width: 721px)', mobile: '(max-width: 720px)', reduce: '(prefers-reduced-motion: reduce)'}, context => {
      const {desktop, reduce} = context.conditions;
      if (reduce) { settleAll(); return; }
      const records = [];
      const anchored = location.hash && document.getElementById(location.hash.slice(1));
      const restored = performance.getEntriesByType('navigation')[0]?.type === 'back_forward';

      function scene(selector, start, compose, hero = false) {
        const target = $(selector);
        const top = target.getBoundingClientRect().top;
        if (seen.has(target) || (anchored && (anchored.contains(target) || target.contains(anchored))) ||
            (hero ? (scrollY > 8 || anchored || restored || performance.now() > 800) : top < innerHeight * .67)) {
          seen.add(target);
          return;
        }
        const tl = gsap.timeline({paused: true, defaults: {ease: 'power3.out'}});
        tl.splits = [];
        let done = false;
        let trigger;
        function restore(remember) {
          if (done) return;
          done = true;
          if (remember) seen.add(target);
          active.delete(target);
          trigger?.kill();
          tl.revert();
          for (const split of tl.splits) split.revert();
        }
        const finish = () => restore(true);
        active.set(target, finish);
        records.push({target, finish, tl, discard: () => restore(tl.progress() > 0)});
        let prepared = false;
        function prepare() {
          if (done || prepared) return;
          prepared = true;
          try {
            compose(tl);
            tl.eventCallback('onComplete', finish);
          } catch {
            finish();
          }
        }
        if (hero) { prepare(); if (!done) tl.play(); return; }
        trigger = ScrollTrigger.create({
          // Prepare just outside the viewport. The second boundary is the
          // focal point of this composition, where the timed sequence starts.
          trigger: target, start: 'clamp(top 118%)', end: 'clamp(top ' + start + '%)',
          onEnter: prepare,
          onLeave: self => {
            const rect = target.getBoundingClientRect();
            if (rect.bottom < 0 || (self.getVelocity() > 3600 && rect.top < innerHeight * .12)) { finish(); return; }
            prepare();
            if (!done) tl.play();
          },
          onEnterBack: () => { if (tl.progress() > 0) finish(); },
          onLeaveBack: () => { if (tl.progress() > 0) finish(); }
        });
        if (done) trigger.kill();
        else if (trigger.isActive || top <= innerHeight * 1.18) prepare();
      }
      // Each diagram owns one scrubbed timeline. Leaving its range forward
      // releases the inline styles and permanently restores its native pixels.
      function track(selector, start, end, scrub, compose) {
        const target = $(selector);
        const insideAnchor = anchored && (anchored.contains(target) || target.contains(anchored));
        if (seen.has(target) || insideAnchor || (restored && target.getBoundingClientRect().top < innerHeight)) {
          seen.add(target);
          return;
        }
        const tl = gsap.timeline({paused: true, defaults: {duration: 1, ease: 'none'}});
        let trigger;
        let done = false;
        function release(remember) {
          if (done) return;
          done = true;
          if (remember) seen.add(target);
          active.delete(target);
          trigger?.kill(false);
          tl.revert();
        }
        const finish = () => release(true);
        active.set(target, finish);
        records.push({target, finish, discard: () => release(Boolean(trigger?.progress))});
        compose(tl);
        trigger = ScrollTrigger.create({
          id: selector, trigger: target, animation: tl, scrub,
          start: 'clamp(' + start + ')', end: 'clamp(' + end + ')',
          onLeave: finish
        });
        if (done) trigger.kill(false);
        else if (trigger.progress >= 1) finish();
      }

      scene('.opening', 0, tl => {
        tl.from('.hero-copy .line > span', {yPercent: 9, opacity: .89, duration: .46, stagger: .065}, 0)
          .from('.hero-phone', {y: 18, duration: .63}, .02)
          .from('.hero-deck', {y: 5, opacity: .9, duration: .39}, .07)
          .from('.hero-action', {opacity: .91, duration: .30}, .12);
      }, true);

      track('.tour-art', desktop ? 'top 96%' : 'top 93%', desktop ? 'top 49%' : 'top 58%', true, tl => {
        tl.fromTo('.tour-device', {y: desktop ? 12 : 8}, {y: 0}, 0);
      });
      scene('.tour-editorial', 86, tl => {
        tl.from(picker, {y: 5, duration: .37}, 0);
        const story = stories[checked()];
        lines(tl, story.querySelector('h3'), .025, .12);
        tl.from(story.querySelector('p'), {y: 5, opacity: .89, duration: .4}, .08);
      });

      scene('.portfolio-copy', 87, tl => {
        tl.from('.portfolio-name', {x: -9, duration: .39}, 0);
        lines(tl, $('#portfolio-title'), .05, .14, .53);
        tl.from('.portfolio-copy > p:last-child', {y: 5, opacity: .9, duration: .42}, .11);
      });
      scene('.letter', 88, tl => {
        lines(tl, $('#founder-title'), 0, .075, .47);
        tl.from('.letter-body', {y: 4, opacity: .92, duration: .42}, .065);
      });
      scene('.support-heading', 85, tl => {
        tl.from('.support-heading h2', {y: 5, duration: .42})
          .from('.support-heading a', {x: -4, duration: .36}, .055);
      });
      scene('.closing-inner', desktop ? 74 : 77, tl => {
        lines(tl, $('#download-title'), .02, .11, .50);
        tl.fromTo('.closing-curl', {clipPath: 'circle(20% at 63% 58%)', y: 7},
          {clipPath: 'circle(94% at 63% 58%)', y: 0, duration: .66, ease: 'power2.inOut'}, 0)
          .from('.closing-actions', {y: 5, opacity: .94, duration: .38}, .13);
      });

      // Resize and interaction settle live splits before the browser reflows them.
      const settleTour = () => {
        for (const r of records) if (r.target.contains(picker)) r.finish();
      };
      picker.addEventListener('focusin', settleTour);
      picker.addEventListener('pointerdown', settleTour);
      picker.addEventListener('change', settleTour);
      return () => {
        picker.removeEventListener('focusin', settleTour);
        picker.removeEventListener('pointerdown', settleTour);
        picker.removeEventListener('change', settleTour);
        for (const r of records) r.discard();
      };
    });
  }
  let width = innerWidth;
  let resizeJob;
  window.addEventListener('resize', () => {
    if (width === innerWidth) return;
    width = innerWidth;
    // Active masks end before reflow. Rebuild only the entrances still ahead.
    settleVisible();
    media.revert();
    clearTimeout(resizeJob);
    resizeJob = setTimeout(startWhenVisible, 100);
  });
  let ready = false;
  function startWhenVisible() {
    if (!ready || document.hidden) return;
    configureScenes();
    ScrollTrigger.refresh();
  }
  document.addEventListener('visibilitychange', () => {
    clearTimeout(resizeJob);
    if (document.hidden) {
      settleVisible();
      for (const finish of finishOnChange) finish();
      media.revert();
    } else startWhenVisible();
  });
  document.fonts.ready.then(() => { ready = true; startWhenVisible(); });
})();
