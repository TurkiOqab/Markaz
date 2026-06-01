/* ============ CENTER DASHBOARD INTERACTIONS ============ */

/* 1) Estedaad expand/collapse */
document.querySelectorAll('.estedaad-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const rowId = btn.dataset.target;
    const panel = document.querySelector(`[data-est="${rowId}"]`);
    if (!panel) return;
    const open = panel.classList.toggle('open');
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
});

/* 2) Karaj drag & drop */
(function(){
  let dragged = null;

  document.querySelectorAll('.veh-chip').forEach(chip => {
    chip.setAttribute('draggable', 'true');
    chip.addEventListener('dragstart', e => {
      dragged = chip;
      chip.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', chip.dataset.id || '');
    });
    chip.addEventListener('dragend', () => {
      chip.classList.remove('dragging');
      dragged = null;
      document.querySelectorAll('.karaj-line.drag-over').forEach(l => l.classList.remove('drag-over'));
      updateLineCounts();
    });
  });

  document.querySelectorAll('.karaj-line').forEach(line => {
    const items = line.querySelector('.items');

    line.addEventListener('dragover', e => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      line.classList.add('drag-over');

      if (!dragged) return;
      // find the chip we are hovering over for insertion order
      const after = getAfterElement(items, e.clientY, e.clientX);
      if (after == null) {
        items.appendChild(dragged);
      } else {
        items.insertBefore(dragged, after);
      }
    });
    line.addEventListener('dragleave', e => {
      // only remove if leaving the line entirely
      if (!line.contains(e.relatedTarget)) line.classList.remove('drag-over');
    });
    line.addEventListener('drop', e => {
      e.preventDefault();
      line.classList.remove('drag-over');
    });
  });

  // RTL-aware: determine where to drop using horizontal-then-vertical neighbor
  function getAfterElement(container, y, x){
    const els = [...container.querySelectorAll('.veh-chip:not(.dragging)')];
    return els.reduce((closest, el) => {
      const box = el.getBoundingClientRect();
      // Distance from cursor to chip center
      const cx = box.left + box.width / 2;
      const cy = box.top + box.height / 2;
      // In RTL, "after" means visually to the LEFT
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx*dx + dy*dy);
      // Prefer chips whose center is to the LEFT of cursor (so we insert before them)
      if (dx < 0 && dist < closest.dist){
        return { dist, el };
      }
      return closest;
    }, { dist: Infinity, el: null }).el;
  }

  function updateLineCounts(){
    document.querySelectorAll('.karaj-line').forEach(line => {
      const count = line.querySelectorAll('.veh-chip').length;
      const ct = line.querySelector('.line-head .ct b');
      if (ct) ct.textContent = toArabic(count);
    });
  }

  function toArabic(n){
    return String(n).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[+d]);
  }
})();

/* 3) Tweaks panel — toggle Takmeel state */
(function(){
  const fab = document.getElementById('tweaksFab');
  const panel = document.getElementById('tweaksPanel');
  const closeBtn = document.getElementById('tweaksClose');
  const takmeelEl = document.getElementById('takmeel');

  fab.addEventListener('click', () => panel.classList.toggle('open'));
  closeBtn.addEventListener('click', () => panel.classList.remove('open'));

  function applyTakmeelState(state){
    takmeelEl.classList.remove('is-before', 'is-after');
    takmeelEl.classList.add(`is-${state}`);

    // Toggle visible card-body
    const bodies = takmeelEl.querySelectorAll('.card-body');
    const beforeBody = bodies[0];
    const afterBody  = takmeelEl.querySelector('[data-after]');
    const hint       = takmeelEl.querySelector('.takmeel-hint');
    const beforePill = takmeelEl.querySelector('.before-pill');
    const afterPill  = takmeelEl.querySelector('.after-pill');

    if (state === 'before'){
      beforeBody.style.display = '';
      if (afterBody) afterBody.style.display = 'none';
      if (hint) hint.style.display = '';
      if (beforePill) beforePill.style.display = '';
      if (afterPill)  afterPill.style.display  = 'none';
    } else {
      beforeBody.style.display = 'none';
      if (afterBody) afterBody.style.display = '';
      if (hint) hint.style.display = 'none';
      if (beforePill) beforePill.style.display = 'none';
      if (afterPill)  afterPill.style.display  = '';
      // re-trigger stamp animation
      const stamp = takmeelEl.querySelector('.stamp-corner');
      if (stamp){
        stamp.style.animation = 'none';
        // force reflow
        void stamp.offsetWidth;
        stamp.style.animation = '';
      }
    }
  }

  document.querySelectorAll('.seg[data-tweak="takmeel-state"] button').forEach(btn => {
    btn.addEventListener('click', () => {
      const state = btn.dataset.state;
      document.querySelectorAll('.seg[data-tweak="takmeel-state"] button').forEach(b => b.classList.remove('on'));
      btn.classList.add('on');
      applyTakmeelState(state);
    });
  });

  // "بدء التكميل" jumps to after state for demo
  const startBtn = takmeelEl.querySelector('.btn-start');
  if (startBtn){
    startBtn.addEventListener('click', () => {
      // mimic the toggle
      document.querySelectorAll('.seg[data-tweak="takmeel-state"] button').forEach(b => b.classList.remove('on'));
      document.querySelector('.seg[data-tweak="takmeel-state"] button[data-state="after"]').classList.add('on');
      applyTakmeelState('after');
    });
  }
})();

/* 4) Visit row: complete (toggle done) */
document.querySelectorAll('.row-btn.complete').forEach(btn => {
  btn.addEventListener('click', () => {
    const tr = btn.closest('tr');
    if (!tr) return;
    tr.classList.toggle('done');
    const pill = tr.querySelector('.status-pill');
    if (pill){
      if (tr.classList.contains('done')){
        pill.className = 'status-pill s-done';
        pill.innerHTML = '<span class="d"></span>تمّت';
      } else {
        pill.className = 'status-pill s-wait';
        pill.innerHTML = '<span class="d"></span>قيد الاستعداد';
      }
    }
  });
});

/* 5) Training card → navigate */
document.querySelectorAll('.training').forEach(c => {
  c.addEventListener('click', () => {
    // Placeholder — would go to /training
    console.log('navigate to training page');
  });
});
