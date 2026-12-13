// The brand and founder X profiles have separate Apple campaigns.
const socialCampaigns = new Map([
  ['tiktok', 'https://apps.apple.com/app/apple-store/id6803664355?pt=129273880&ct=v2_tiktok&mt=8'],
  ['instagram', 'https://apps.apple.com/app/apple-store/id6803664355?pt=129273880&ct=v2_instagram&mt=8'],
  ['x', 'https://apps.apple.com/app/apple-store/id6803664355?pt=129273880&ct=v2_x_brand&mt=8'],
  ['x_founder', 'https://apps.apple.com/app/apple-store/id6803664355?pt=129273880&ct=v2_x_founder&mt=8'],
  ['youtube', 'https://apps.apple.com/app/apple-store/id6803664355?pt=129273880&ct=v2_youtube&mt=8']
]);

function applySocialSource() {
  const params = new URLSearchParams(location.search);
  const sources = params.getAll('utm_source');
  const media = params.getAll('utm_medium');
  if (sources.length !== 1 || media.length !== 1 || media[0] !== 'organic_social') return;
  const source = sources[0];
  const campaign = socialCampaigns.get(source);
  if (!campaign) return;
  for (const link of document.querySelectorAll('a[href]')) {
    const target = new URL(link.href);
    if (target.origin === 'https://apps.apple.com' && target.pathname === '/app/apple-store/id6803664355') {
      link.href = campaign;
    } else if (target.origin === location.origin && target.protocol === location.protocol &&
               (target.pathname.endsWith('/') || target.pathname.endsWith('.html')) &&
               !link.getAttribute('href').startsWith('#')) {
      target.searchParams.set('utm_source', source);
      target.searchParams.set('utm_medium', 'organic_social');
      link.href = target.href;
    }
  }
}
applySocialSource();

// App Store metadata uses this legacy fragment. The footer link also works
// as an ordinary policy destination with scripting disabled.
function openLegacyPrivacyLink() {
  const policy = document.querySelector('footer #privacy');
  if (location.hash === '#privacy' && policy) location.replace(policy.href);
}
openLegacyPrivacyLink();
window.addEventListener('hashchange', openLegacyPrivacyLink);

const menu = document.querySelector('.mobile-nav');
const header = document.querySelector('.masthead');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Keep native details/summary behavior as the fallback. During a closing
// animation the panel remains painted, but its links no longer receive focus.
function disclosure(details, panel) {
  const summary = details.querySelector('summary');
  let animation;
  let expanded = details.open;

  function setOpen(open, animate) {
    const height = details.open ? panel.getBoundingClientRect().height : 0;
    if (animation) {
      animation.onfinish = null;
      animation.cancel();
      animation = undefined;
    }
    expanded = open;
    panel.inert = !open;
    summary.setAttribute('aria-expanded', String(open));
    if (!animate || reducedMotion.matches || typeof panel.animate !== 'function') {
      details.open = open;
      return;
    }
    details.open = true;
    const end = open ? panel.scrollHeight : 0;
    try {
      animation = panel.animate([{height: height + 'px'}, {height: end + 'px'}], {
        duration: open ? 240 : 170,
        easing: 'cubic-bezier(.32,.72,0,1)', fill: 'both'
      });
    } catch {
      details.open = open;
      return;
    }
    animation.onfinish = () => {
      details.open = open;
      animation.cancel();
      animation = undefined;
    };
  }

  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches && animation) setOpen(expanded, false);
  });
  summary.addEventListener('click', event => {
    event.preventDefault();
    setOpen(!expanded, event.detail !== 0);
  });
  return (restoreFocus = false, animate = true) => {
    if (!expanded && !details.open) return;
    setOpen(false, animate);
    if (restoreFocus) summary.focus({preventScroll: true});
  };
}

const closeMenu = disclosure(menu, menu.querySelector('nav'));
menu.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  closeMenu(false, false);
  if (link.hash && link.origin === location.origin) {
    document.getElementById(link.hash.slice(1))?.focus({preventScroll: true});
  }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.open) closeMenu(true, false);
});
document.addEventListener('pointerdown', event => {
  if (menu.open && !header.contains(event.target)) closeMenu();
});
menu.addEventListener('focusout', event => {
  if (event.relatedTarget && !menu.contains(event.relatedTarget)) closeMenu(false, false);
});
matchMedia('(min-width: 721px)').addEventListener('change', () => closeMenu(false, false));

function updateHeader() { header.classList.toggle('scrolled', window.scrollY > 32); }
header.classList.add('pinned');
updateHeader();
window.addEventListener('scroll', updateHeader, {passive: true});

// Directory links use the public canonical paths over HTTP and open directly from disk for review.
if (location.protocol === 'file:') {
  for (const link of document.links) {
    const target = new URL(link.href);
    if (target.protocol === 'file:' && target.pathname.endsWith('/')) {
      target.pathname += 'index.html';
      link.href = target.href;
    }
  }
}

// Keep the link navigable in browsers without native modal dialogs.
const filmDialog = document.querySelector('.film-dialog');
if (filmDialog && typeof filmDialog.showModal === 'function') {
  const trigger = document.querySelector('.film-link');
  const closeButton = filmDialog.querySelector('button');
  const video = filmDialog.querySelector('video');
  let returnPosition;
  let transition;
  let closing = false;
  let backdropPress = false;
  trigger.setAttribute('aria-haspopup', 'dialog');

  function dismiss() {
    if (!filmDialog.open || closing) return;
    closing = true;
    video.pause();
    transition?.cancel();
    if (reducedMotion.matches || !filmDialog.animate) {
      filmDialog.close();
      return;
    }
    filmDialog.classList.add('is-closing');
    transition = filmDialog.animate([{opacity: 1}, {opacity: 0}], {duration: 135, easing: 'ease-in', fill: 'both'});
    transition.onfinish = () => filmDialog.close();
  }

  trigger.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    returnPosition = [scrollX, scrollY];
    filmDialog.showModal();
    event.preventDefault();
    closeButton.focus({preventScroll: true});
    if (!video.hasAttribute('src')) video.src = trigger.href;
    if (!reducedMotion.matches && filmDialog.animate) {
      transition = filmDialog.animate([{transform: 'translateY(5px)'}, {transform: 'none'}],
        {duration: 180, easing: 'ease-out'});
    }
    video.play().catch(() => {}); // Native controls remain usable when playback requires a second tap.
  });
  closeButton.addEventListener('click', dismiss);
  filmDialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
  filmDialog.addEventListener('pointerdown', event => { backdropPress = event.target === filmDialog; });
  filmDialog.addEventListener('click', event => { if (backdropPress && event.target === filmDialog) dismiss(); });
  filmDialog.addEventListener('close', () => {
    transition?.cancel();
    filmDialog.classList.remove('is-closing');
    closing = false;
    video.pause();
    trigger.focus({preventScroll: true});
    if (returnPosition) window.scrollTo({left: returnPosition[0], top: returnPosition[1], behavior: 'instant'});
  });
  reducedMotion.addEventListener('change', () => {
    if (!reducedMotion.matches || !filmDialog.open) return;
    transition?.cancel();
    if (closing) filmDialog.close();
  });
}
