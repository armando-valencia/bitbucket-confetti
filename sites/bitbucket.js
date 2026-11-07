(function () {
  "use strict";

  const { triggerConfetti, showReplayButton, hideReplayButton } =
    window.AtlassianConfetti;

  const PR_KEY_PATTERN = /^\/[^/]+\/[^/]+\/pull-requests\/\d+/;
  const MERGE_BUTTON_TEXT = /^merge( pull request)?$/i;
  const ARM_WINDOW_MS = 2 * 60 * 1000;
  const STATE_BADGE_SELECTOR =
    '[data-testid*="pullrequest-state"], [data-testid*="pull-request-state"]';
  const MERGED_MESSAGE_SELECTOR = '[data-qa="pr-merged-message"]';

  let currentPRKey = getPRKey();
  let armedUntil = 0;
  let isCheckScheduled = false;

  function getPRKey() {
    return location.pathname.match(PR_KEY_PATTERN)?.[0] ?? null;
  }

  function isArmed() {
    return currentPRKey !== null && Date.now() < armedUntil;
  }

  function hasMergedLeafLabel() {
    for (const el of document.querySelectorAll("span, div")) {
      if (el.children.length === 0 && el.textContent.trim().toUpperCase() === "MERGED") {
        return true;
      }
    }

    return false;
  }

  function isPRMerged() {
    for (const badge of document.querySelectorAll(STATE_BADGE_SELECTOR)) {
      if (badge.textContent.toLowerCase().includes("merged")) {
        return true;
      }
    }

    return Boolean(document.querySelector(MERGED_MESSAGE_SELECTOR)) || hasMergedLeafLabel();
  }

  function handlePRChange() {
    const prKey = getPRKey();
    if (prKey === currentPRKey) {
      return;
    }

    currentPRKey = prKey;
    armedUntil = 0;
    hideReplayButton();
  }

  function handleMergeClick(event) {
    const button = event.target.closest("button");
    if (!button || !getPRKey()) {
      return;
    }

    if (MERGE_BUTTON_TEXT.test(button.textContent.trim())) {
      currentPRKey = getPRKey();
      armedUntil = Date.now() + ARM_WINDOW_MS;
    }
  }

  function checkForMerge() {
    isCheckScheduled = false;
    handlePRChange();

    if (isArmed() && isPRMerged()) {
      armedUntil = 0;
      triggerConfetti();
      showReplayButton();
    }
  }

  function handleMutations() {
    if (isCheckScheduled) {
      return;
    }

    isCheckScheduled = true;
    requestAnimationFrame(checkForMerge);
  }

  document.addEventListener("click", handleMergeClick, true);

  new MutationObserver(handleMutations).observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["data-testid", "class"],
  });
})();
