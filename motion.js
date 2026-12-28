// Мышь управляет только декоративной графикой на широком экране.
const poster = document.querySelector('#top');
const trio = poster.querySelector('.trio');
const motion = matchMedia('(min-width: 981px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');

function reset() {
  trio.style.removeProperty('--dx');
  trio.style.removeProperty('--dy');
}

function follow(event) {
  if (event.pointerType !== 'mouse') return;
  const bounds = poster.getBoundingClientRect();
  const x = event.clientX - bounds.left;
  const y = event.clientY - bounds.top;
  trio.style.setProperty('--dx', Math.round(14 * (x / bounds.width - 0.5)) + 'px');
  trio.style.setProperty('--dy', Math.round(10 * (y / bounds.height - 0.5)) + 'px');
}

function syncMotion() {
  if (motion.matches) {
    poster.addEventListener('pointermove', follow);
    poster.addEventListener('pointerleave', reset);
  } else {
    poster.removeEventListener('pointermove', follow);
    poster.removeEventListener('pointerleave', reset);
    reset();
  }
}

motion.addEventListener('change', syncMotion);
syncMotion();
