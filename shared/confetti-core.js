(function () {
  "use strict";

  const DEFAULT_LEVEL = "a-lot";
  const EXTREME_DURATION_MS = 10000;
  const A_TON_DURATION_MS = 3000;
  const REPLAY_BUTTON_ID = "atlassian-confetti-btn";
  const CONFETTI_Z_INDEX = 2147483647;

  const CONFETTI_CONFIGS = {
    minimal: {
      particleCount: 50,
      spread: 60,
      origin: { y: 0.6 },
    },
    "a-lot": {
      particleCount: 150,
      spread: 90,
      origin: { y: 0.5 },
      ticks: 200,
    },
    "a-ton": {
      particleCount: 300,
      spread: 120,
      origin: { y: 0.4 },
      ticks: 300,
      scalar: 1.2,
    },
    extreme: {
      particleCount: 500,
      spread: 180,
      origin: { y: 0.5 },
      ticks: 400,
      scalar: 1.5,
      gravity: 0.5,
    },
  };

  let animationEndsAt = 0;

  function isAnimating() {
    return Date.now() < animationEndsAt;
  }

  function fireRepeatedly(durationMs, intervalMs, fireBurst) {
    animationEndsAt = Date.now() + durationMs;

    const interval = setInterval(() => {
      if (!isAnimating()) {
        clearInterval(interval);
        return;
      }

      fireBurst();
    }, intervalMs);
  }

  function triggerExtremeMode(config, durationMs) {
    fireRepeatedly(durationMs, 150, () => {
      confetti({
        ...config,
        particleCount: 200,
        angle: 60,
        spread: 100,
        origin: { x: 0, y: 0.6 },
      });

      confetti({
        ...config,
        particleCount: 200,
        angle: 120,
        spread: 100,
        origin: { x: 1, y: 0.6 },
      });

      confetti({
        ...config,
        particleCount: 150,
        angle: 90,
        spread: 120,
        origin: { x: 0.5, y: 0.3 },
      });

      confetti({
        ...config,
        particleCount: 100,
        angle: Math.random() * 360,
        spread: 100,
        origin: { x: Math.random(), y: Math.random() * 0.6 },
      });
    });
  }

  function triggerATonMode(config) {
    fireRepeatedly(A_TON_DURATION_MS, 250, () => {
      confetti({
        ...config,
        particleCount: 100,
        angle: 60,
        spread: 55,
        origin: { x: 0 },
      });

      confetti({
        ...config,
        particleCount: 100,
        angle: 120,
        spread: 55,
        origin: { x: 1 },
      });
    });
  }

  function fireConfetti(level, { extremeDurationMs = EXTREME_DURATION_MS } = {}) {
    if (isAnimating()) {
      return;
    }

    const config = {
      ...(CONFETTI_CONFIGS[level] || CONFETTI_CONFIGS[DEFAULT_LEVEL]),
      zIndex: CONFETTI_Z_INDEX,
    };

    if (level === "extreme") {
      triggerExtremeMode(config, extremeDurationMs);
    } else if (level === "a-ton") {
      triggerATonMode(config);
    } else {
      confetti(config);
    }
  }

  function getConfettiLevel() {
    return new Promise((resolve) => {
      try {
        chrome.storage.sync.get(["confettiLevel"], (result) => {
          resolve(result?.confettiLevel || DEFAULT_LEVEL);
        });
      } catch {
        resolve(DEFAULT_LEVEL);
      }
    });
  }

  async function triggerConfetti() {
    fireConfetti(await getConfettiLevel());
  }

  function createReplayButton() {
    const button = document.createElement("button");
    button.id = REPLAY_BUTTON_ID;
    button.textContent = "🎉 do it again";
    button.style.cssText = `
      position: fixed;
      bottom: 20px;
      right: 20px;
      z-index: 10000;
      padding: 12px 20px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      border: none;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
      transition: all 0.2s ease;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    `;

    button.addEventListener("mouseenter", () => {
      button.style.transform = "translateY(-2px)";
      button.style.boxShadow = "0 6px 16px rgba(102, 126, 234, 0.5)";
    });

    button.addEventListener("mouseleave", () => {
      button.style.transform = "translateY(0)";
      button.style.boxShadow = "0 4px 12px rgba(102, 126, 234, 0.4)";
    });

    button.addEventListener("click", triggerConfetti);

    return button;
  }

  function showReplayButton() {
    if (document.getElementById(REPLAY_BUTTON_ID)) {
      return;
    }

    document.body.appendChild(createReplayButton());
  }

  function hideReplayButton() {
    document.getElementById(REPLAY_BUTTON_ID)?.remove();
  }

  window.AtlassianConfetti = {
    DEFAULT_LEVEL,
    fireConfetti,
    triggerConfetti,
    showReplayButton,
    hideReplayButton,
  };
})();
