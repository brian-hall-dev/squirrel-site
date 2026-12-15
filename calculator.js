(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const hours = get('daily-hours');
  const minutes = get('daily-minutes');
  const daily = get('daily-range');
  const reduction = get('reduction-range');
  const marks = [...get('year-grid').children];
  const format = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
  const increment = 15;
  const nearestStep = value => Math.round(value / increment) * increment;
  const clamp = (n, min, max) => Math.min(max, Math.max(min, Math.round(n)));
  const duration = (min, long = false) => {
    const h = Math.floor(min / 60), m = min % 60;
    const hour = long ? (h === 1 ? ' hour' : ' hours') : ' h';
    const minute = long ? (m === 1 ? ' minute' : ' minutes') : ' min';
    return [h ? h + hour : '', m || !h ? m + minute : ''].filter(Boolean).join(' ');
  };
  const track = el => el.style.setProperty('--range-progress', (Number(el.max) ? Number(el.value) / Number(el.max) * 100 : 0) + '%');
  let current = 240, desiredReduction = 30;
  let announcementTimer;
  function render() {
    const saved = Math.min(current, desiredReduction);
    const annualHours = current * 365 / 60;
    const annualDays = annualHours / 24;
    const savedHours = saved * 365 / 60;
    const savedDays = savedHours / 24;
    // Exact manual entries remain authoritative; the drag control rests on the nearest quarter hour.
    daily.value = nearestStep(current);
    daily.setAttribute('aria-valuetext', duration(Number(daily.value), true));
    minutes.max = current >= 1440 ? 0 : 59;
    // Round the drag range ceiling up so its last stop can represent the exact remaining daily time.
    const reductionCeiling = Math.ceil(current / increment) * increment;
    reduction.max = reductionCeiling;
    reduction.value = saved === current ? reductionCeiling : nearestStep(saved);
    reduction.disabled = current === 0;
    reduction.setAttribute('aria-valuetext', duration(saved, true));
    track(daily); track(reduction);
    get('year-days').textContent = format.format(annualDays);
    get('week-hours').textContent = format.format(current * 7 / 60) + ' h';
    get('month-hours').textContent = format.format(annualHours / 12) + ' h';
    get('year-hours').textContent = format.format(annualHours) + ' h';
    get('reduction-value').textContent = duration(saved);
    get('saved-days').textContent = format.format(savedDays) + (format.format(savedDays) === '1' ? ' day' : ' days');
    for (let i = 0; i < marks.length; i++) {
      const fill = Math.min(1, Math.max(0, annualDays - i));
      marks[i].className = fill >= 1 ? 'full' : fill > 0 ? 'partial' : '';
      if (fill > 0 && fill < 1) marks[i].style.setProperty('--fill', fill * 100 + '%');
      else marks[i].style.removeProperty('--fill');
    }
    clearTimeout(announcementTimer);
    announcementTimer = setTimeout(() => {
      get('result-announcement').textContent = format.format(annualDays) + ' days, or ' + format.format(annualHours) + ' hours per year.';
      get('reduction-announcement').textContent = 'Reducing by ' + duration(saved, true) + ' per day could save ' + format.format(savedDays) + ' days per year.';
    }, 250);
  }
  function syncFields() {
    hours.value = Math.floor(current / 60);
    minutes.value = current % 60;
  }
  function fromFields(normalize) {
    if (!normalize && (hours.value === '' || minutes.value === '')) return;
    const h = clamp(Number(hours.value) || 0, 0, 24);
    const m = clamp(Number(minutes.value) || 0, 0, 59);
    current = clamp(h * 60 + m, 0, 1440);
    if (normalize || h === 24) syncFields();
    render();
  }
  for (const field of [hours, minutes]) {
    field.disabled = false;
    field.addEventListener('input', () => fromFields(false));
    field.addEventListener('change', () => fromFields(true));
  }
  daily.disabled = false;
  const applyDailyDrag = () => {
    current = clamp(nearestStep(Number(daily.value)), 0, 1440);
    syncFields(); render();
  };
  daily.addEventListener('input', applyDailyDrag);
  // A tap at the existing thumb position should also select its quarter-hour value after exact entry.
  daily.addEventListener('pointerup', () => {
    if (Number(daily.value) !== current) applyDailyDrag();
  });
  reduction.addEventListener('input', () => {
    desiredReduction = clamp(nearestStep(Number(reduction.value)), 0, Number(reduction.max));
    render();
  });
  render();
})();
