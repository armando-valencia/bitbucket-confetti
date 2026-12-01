(function () {
  "use strict";

  const { triggerConfetti } = window.AtlassianConfetti;

  const FLAG_SELECTOR = '[data-testid*="flag"], [role="alert"], [role="status"]';
  const ISSUE_KEY = "[A-Z][A-Z0-9_]+-\\d+";
  const QUOTE = "[\"'“”‘’]?";
  const CREATED_PATTERNS = [
    new RegExp(`Created\\s+(?:[A-Za-z][\\w-]*\\s+){0,4}?${QUOTE}(${ISSUE_KEY})`),
    new RegExp(`You['’]ve created\\s+${QUOTE}(${ISSUE_KEY})`),
    new RegExp(`(${ISSUE_KEY})${QUOTE}\\s+has been (?:successfully )?created`),
  ];

  const UPDATED_WITH_KEY_PATTERNS = [
    new RegExp(`(?:^|[^A-Za-z])Updated\\s+(?:[A-Za-z][\\w-]*\\s+){0,4}?${QUOTE}${ISSUE_KEY}`),
    new RegExp(`You['’]ve updated\\s+(?:[A-Za-z][\\w-]*\\s+){0,4}?${QUOTE}${ISSUE_KEY}`),
    new RegExp(`${ISSUE_KEY}${QUOTE}\\s+(?:has been|was) (?:successfully )?(?:updated|saved)`),
  ];
  // Toasts that don't name the ticket only count while a ticket is open.
  const UPDATED_WITHOUT_KEY_PATTERNS = [
    /\b(?:issue|work item|ticket|task|story|bug|epic)\s+(?:has been |was )?(?:successfully )?(?:updated|saved)\b/i,
    /\b(?:changes|updates?)\s+(?:have been |has been |were |was )?(?:successfully )?saved\b/i,
  ];
  const OPEN_ISSUE_PATH = new RegExp(`/(?:browse|issues)/${ISSUE_KEY}(?:/|$)`);
  const UPDATE_COOLDOWN_MS = 2000;

  // Most edits save without a toast, so they are detected from the save
  // action itself: arm on Save/Update, celebrate once the editor closes.
  const SAVE_BUTTON_TEXT = /^(save|update)$/i;
  const CREATE_BUTTON_TEXT = /^create$/i;
  const SUMMARY_SELECTOR = '[data-testid*="summary"]';
  const DESCRIPTION_SELECTOR = '[data-testid*="description"]';
  const COMMENT_SELECTOR = '[data-testid*="comment"], [data-testid*="activity"]';
  const SAVE_WATCH_MS = 10000;
  const SAVE_POLL_MS = 250;

  const celebratedKeys = new Set();
  const celebratedUpdateFlags = new WeakSet();
  let lastUpdateCelebrationAt = 0;
  const pendingFlags = new Set();
  let isScanScheduled = false;
  let saveWatch = null;

  function findCreatedIssueKey(text) {
    for (const pattern of CREATED_PATTERNS) {
      const match = text.match(pattern);
      if (match) {
        return match[1];
      }
    }

    return null;
  }

  function isIssueOpen() {
    return (
      OPEN_ISSUE_PATH.test(location.pathname) ||
      new URLSearchParams(location.search).has("selectedIssue")
    );
  }

  function isUpdatedText(text) {
    if (location.pathname.startsWith("/wiki")) {
      return false;
    }

    if (UPDATED_WITH_KEY_PATTERNS.some((pattern) => pattern.test(text))) {
      return true;
    }

    return isIssueOpen() && UPDATED_WITHOUT_KEY_PATTERNS.some((pattern) => pattern.test(text));
  }

  function fireUpdateConfetti() {
    if (Date.now() - lastUpdateCelebrationAt >= UPDATE_COOLDOWN_MS) {
      lastUpdateCelebrationAt = Date.now();
      triggerConfetti();
    }
  }

  function celebrateCreated(issueKey) {
    if (!celebratedKeys.has(issueKey)) {
      celebratedKeys.add(issueKey);
      triggerConfetti();
    }
  }

  // A ticket can be edited many times, so updates are deduped per toast
  // (plus a short cooldown for nested toast elements), not per ticket.
  function celebrateUpdated(flag) {
    if (celebratedUpdateFlags.has(flag)) {
      return;
    }

    celebratedUpdateFlags.add(flag);
    fireUpdateConfetti();
  }

  function stopWatchingSave() {
    clearInterval(saveWatch);
    saveWatch = null;
  }

  function watchForSave(isSaved) {
    stopWatchingSave();
    const armedUntil = Date.now() + SAVE_WATCH_MS;

    saveWatch = setInterval(() => {
      if (Date.now() >= armedUntil) {
        stopWatchingSave();
      } else if (isSaved()) {
        stopWatchingSave();
        fireUpdateConfetti();
      }
    }, SAVE_POLL_MS);
  }

  function hasButtonText(button, pattern) {
    return pattern.test(button.textContent.trim());
  }

  function countSaveButtons() {
    let count = 0;
    for (const button of document.querySelectorAll("button")) {
      if (hasButtonText(button, SAVE_BUTTON_TEXT)) {
        count += 1;
      }
    }

    return count;
  }

  // A failed save leaves the editor (and its Save button) open, so the save
  // only counts once there are fewer Save buttons than before.
  function watchForEditorToClose() {
    const openEditors = countSaveButtons();
    if (openEditors > 0) {
      watchForSave(() => countSaveButtons() < openEditors);
    }
  }

  function isCommentEditor(element) {
    const section = element.parentElement?.closest(
      `${DESCRIPTION_SELECTOR}, ${COMMENT_SELECTOR}`
    );

    return Boolean(section) && !section.matches(DESCRIPTION_SELECTOR);
  }

  function isCreateForm(element) {
    const dialog = element.closest('[role="dialog"]');
    if (!dialog) {
      return false;
    }

    return [...dialog.querySelectorAll("button")].some((button) =>
      hasButtonText(button, CREATE_BUTTON_TEXT)
    );
  }

  function isIssueEdit(element) {
    if (location.pathname.startsWith("/wiki") || isCommentEditor(element) || isCreateForm(element)) {
      return false;
    }

    const dialog = element.closest('[role="dialog"]');
    return isIssueOpen() || Boolean(dialog && new RegExp(ISSUE_KEY).test(dialog.textContent));
  }

  function findSummaryField(button) {
    if (button.type !== "submit") {
      return null;
    }

    return (
      button
        .closest("form")
        ?.querySelector(`${SUMMARY_SELECTOR} :is(input, textarea), :is(input, textarea)${SUMMARY_SELECTOR}`) ?? null
    );
  }

  function handleClick(event) {
    const button = event.target.closest?.("button");
    if (!button) {
      return;
    }

    // Any other button (Cancel, etc.) abandons a save that was being watched.
    stopWatchingSave();

    if (!isIssueEdit(button)) {
      return;
    }

    if (hasButtonText(button, SAVE_BUTTON_TEXT)) {
      watchForEditorToClose();
      return;
    }

    const summaryField = findSummaryField(button);
    if (summaryField) {
      watchForSave(() => !summaryField.isConnected);
    }
  }

  function handleKeydown(event) {
    if (event.key === "Escape") {
      stopWatchingSave();
      return;
    }

    const target = event.target;
    if (event.key !== "Enter" || event.isComposing || !target.closest || !isIssueEdit(target)) {
      return;
    }

    if (event.metaKey || event.ctrlKey) {
      if (target.closest('[contenteditable="true"], textarea')) {
        watchForEditorToClose();
      }
    } else if (!event.shiftKey && target.matches("input, textarea") && target.closest(SUMMARY_SELECTOR)) {
      watchForSave(() => !target.isConnected);
    }
  }

  function scanPendingFlags() {
    isScanScheduled = false;

    for (const flag of pendingFlags) {
      const text = flag.textContent;
      const createdKey = findCreatedIssueKey(text);

      if (createdKey) {
        celebrateCreated(createdKey);
      } else if (isUpdatedText(text)) {
        celebrateUpdated(flag);
      }
    }

    pendingFlags.clear();
  }

  function collectFlags(node) {
    const isElement = node.nodeType === Node.ELEMENT_NODE;
    const enclosingFlag = (isElement ? node : node.parentElement)?.closest(FLAG_SELECTOR);
    if (enclosingFlag) {
      pendingFlags.add(enclosingFlag);
    }

    if (isElement) {
      node.querySelectorAll(FLAG_SELECTOR).forEach((flag) => pendingFlags.add(flag));
    }
  }

  function handleMutations(mutations) {
    for (const mutation of mutations) {
      mutation.addedNodes.forEach(collectFlags);
    }

    if (pendingFlags.size > 0 && !isScanScheduled) {
      isScanScheduled = true;
      setTimeout(scanPendingFlags, 0);
    }
  }

  document.addEventListener("click", handleClick, true);
  document.addEventListener("keydown", handleKeydown, true);

  new MutationObserver(handleMutations).observe(document.body, {
    childList: true,
    subtree: true,
  });
})();
