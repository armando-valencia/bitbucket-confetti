(function () {
  "use strict";

  const { triggerConfetti, showReplayButton, hideReplayButton } =
    window.AtlassianConfetti;

  const PR_KEY_PATTERN = /^\/[^/]+\/[^/]+\/pull-requests\/\d+/;
  const MERGE_BUTTON_TEXT = /^merge( pull request)?$/i;
  const ARM_WINDOW_MS = 2 * 60 * 1000;
  const MERGE_POLL_MS = 1000;
  const NAVIGATION_POLL_MS = 1000;
  const STATE_BADGE_SELECTOR =
    '[data-testid*="pullrequest-state"], [data-testid*="pull-request-state"]';
  const MERGED_MESSAGE_SELECTOR = '[data-qa="pr-merged-message"]';

  let mergeWatch = null;
  let navigationWatch = null;

  function getPRKey() {
    return location.pathname.match(PR_KEY_PATTERN)?.[0] ?? null;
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

  function stopWatchingForMerge() {
    clearInterval(mergeWatch);
    mergeWatch = null;
  }

  function stopWatchingNavigation() {
    clearInterval(navigationWatch);
    navigationWatch = null;
  }

  function hideReplayButtonWhenLeaving(prKey) {
    stopWatchingNavigation();

    navigationWatch = setInterval(() => {
      if (getPRKey() !== prKey) {
        stopWatchingNavigation();
        hideReplayButton();
      }
    }, NAVIGATION_POLL_MS);
  }

  function watchForMerge(prKey) {
    stopWatchingForMerge();
    const armedUntil = Date.now() + ARM_WINDOW_MS;

    mergeWatch = setInterval(() => {
      if (getPRKey() !== prKey || Date.now() >= armedUntil) {
        stopWatchingForMerge();
        return;
      }

      if (isPRMerged()) {
        stopWatchingForMerge();
        triggerConfetti();
        showReplayButton();
        hideReplayButtonWhenLeaving(prKey);
      }
    }, MERGE_POLL_MS);
  }

  function handleClick(event) {
    const prKey = getPRKey();
    const button = event.target.closest?.("button");

    if (prKey && button && MERGE_BUTTON_TEXT.test(button.textContent.trim())) {
      watchForMerge(prKey);
    }
  }

  document.addEventListener("click", handleClick, true);
})();
