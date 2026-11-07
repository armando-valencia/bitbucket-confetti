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

  const celebratedKeys = new Set();
  const pendingFlags = new Set();
  let isScanScheduled = false;

  function findCreatedIssueKey(text) {
    for (const pattern of CREATED_PATTERNS) {
      const match = text.match(pattern);
      if (match) {
        return match[1];
      }
    }

    return null;
  }

  function scanPendingFlags() {
    isScanScheduled = false;

    for (const flag of pendingFlags) {
      const issueKey = findCreatedIssueKey(flag.textContent);
      if (issueKey && !celebratedKeys.has(issueKey)) {
        celebratedKeys.add(issueKey);
        triggerConfetti();
      }
    }

    pendingFlags.clear();
  }

  function collectFlags(node) {
    const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    if (!element) {
      return;
    }

    const enclosingFlag = element.closest(FLAG_SELECTOR);
    if (enclosingFlag) {
      pendingFlags.add(enclosingFlag);
    }

    element.querySelectorAll(FLAG_SELECTOR).forEach((flag) => pendingFlags.add(flag));
  }

  function handleMutations(mutations) {
    for (const mutation of mutations) {
      mutation.addedNodes.forEach(collectFlags);
    }

    if (pendingFlags.size > 0 && !isScanScheduled) {
      isScanScheduled = true;
      requestAnimationFrame(scanPendingFlags);
    }
  }

  new MutationObserver(handleMutations).observe(document.body, {
    childList: true,
    subtree: true,
  });
})();
