const { DEFAULT_LEVEL, fireConfetti } = window.AtlassianConfetti;
const POPUP_EXTREME_DURATION_MS = 3000;

document.addEventListener('DOMContentLoaded', () => {
  chrome.storage.sync.get(['confettiLevel'], (result) => {
    const level = result.confettiLevel || DEFAULT_LEVEL;
    const radio = document.querySelector(`input[value="${level}"]`);
    if (radio) {
      radio.checked = true;
    }
  });
});

document.querySelectorAll('input[name="confettiLevel"]').forEach((radio) => {
  radio.addEventListener('change', (e) => {
    chrome.storage.sync.set({ confettiLevel: e.target.value }, () => {
      showStatus('Settings saved!');
    });
  });
});

document.getElementById('testBtn').addEventListener('click', () => {
  const selectedLevel = document.querySelector('input[name="confettiLevel"]:checked').value;
  showStatus(selectedLevel === 'extreme' ? 'EXTREME MODE! (3s preview)' : 'Testing confetti...');
  fireConfetti(selectedLevel, { extremeDurationMs: POPUP_EXTREME_DURATION_MS });
});

function showStatus(message) {
  const status = document.getElementById('status');
  status.textContent = message;
  status.style.opacity = '1';

  setTimeout(() => {
    status.style.opacity = '0';
  }, 2000);
}
