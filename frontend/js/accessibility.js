function applyAccessibilityMode() {
  const enabled = localStorage.getItem('a11y_large') === 'true';
  if (enabled) {
    document.body.classList.add('a11y-large');
  } else {
    document.body.classList.remove('a11y-large');
  }
}

function toggleAccessibility() {
  const enabled = localStorage.getItem('a11y_large') === 'true';
  localStorage.setItem('a11y_large', (!enabled).toString());
  applyAccessibilityMode();
}

window.addEventListener('DOMContentLoaded', () => {
  applyAccessibilityMode();
  document.querySelectorAll('.accessibility-toggle').forEach((btn) => {
    btn.addEventListener('click', toggleAccessibility);
  });
});
