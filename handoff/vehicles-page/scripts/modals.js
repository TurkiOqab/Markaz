/* ============ Modal shared open/close logic ============ */
(function(){
  const openers = document.querySelectorAll('[data-open-modal]');
  const closers = document.querySelectorAll('[data-close-modal]');
  const backdrops = document.querySelectorAll('.modal-backdrop');

  function openModal(id){
    const m = document.getElementById(id);
    if (!m) return;
    m.classList.add('open');
    document.body.style.overflow = 'hidden';
  }
  function closeAll(){
    backdrops.forEach(b => b.classList.remove('open'));
    document.body.style.overflow = '';
  }

  openers.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      openModal(btn.dataset.openModal);
    });
  });
  closers.forEach(btn => btn.addEventListener('click', closeAll));
  backdrops.forEach(b => {
    b.addEventListener('click', (e) => { if (e.target === b) closeAll(); });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAll();
  });

  /* Type card radios */
  document.querySelectorAll('.type-cards').forEach(group => {
    group.querySelectorAll('.type-card').forEach(card => {
      card.addEventListener('click', () => {
        group.querySelectorAll('.type-card').forEach(c => c.classList.remove('on'));
        card.classList.add('on');
      });
    });
  });

  /* Status radios */
  document.querySelectorAll('.status-radios').forEach(group => {
    group.querySelectorAll('.status-radio').forEach(r => {
      r.addEventListener('click', () => {
        group.querySelectorAll('.status-radio').forEach(x => x.classList.remove('on'));
        r.classList.add('on');
      });
    });
  });
})();
