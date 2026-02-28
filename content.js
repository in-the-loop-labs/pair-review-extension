// SPDX-License-Identifier: GPL-3.0-or-later
// pair-review Chrome extension — content script

(() => {
  "use strict";

  const BUTTON_ID = "pair-review-open-btn";

  // The pair-review logo — rotated infinity/link path from the app
  const PR_LOGO_PATH = '<path transform="rotate(-50 12 12)" d="M18.178 8c5.096 0 5.096 8 0 8-5.095 0-7.133-8-12.356-8-5.096 0-5.096 8 0 8 5.223 0 7.26-8 12.356-8z"/>';

  // GitHub tab icon — skip the "octicon" class which forces 16px sizing.
  // Use our own class for layout and render at 24px like the app.
  const TAB_ICON_SVG = `<svg aria-hidden="true" focusable="false" class="pair-review-tab-icon mr-1 d-none d-sm-inline-block" viewBox="0 0 24 24" fill="none" stroke="#d97706" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${PR_LOGO_PATH}</svg>`;

  // Graphite button icon
  const BUTTON_ICON_SVG = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${PR_LOGO_PATH}</svg>`;

  // ---------------------------------------------------------------------------
  // URL parsing
  // ---------------------------------------------------------------------------

  const GITHUB_RE =
    /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/pull\/(\d+)/;
  const GRAPHITE_RE =
    /^https:\/\/app\.graphite\.(?:dev|com)\/github\/pr\/([^/]+)\/([^/]+)\/(\d+)/;

  function parsePR(url) {
    let m = url.match(GITHUB_RE);
    if (m) return { site: "github", owner: m[1], repo: m[2], number: m[3] };

    m = url.match(GRAPHITE_RE);
    if (m) return { site: "graphite", owner: m[1], repo: m[2], number: m[3] };

    return null;
  }

  // ---------------------------------------------------------------------------
  // Button creation
  // ---------------------------------------------------------------------------

  function openInPairReview(pr) {
    chrome.runtime.sendMessage({
      action: "openPR",
      owner: pr.owner,
      repo: pr.repo,
      number: pr.number,
    });
  }

  function createButton(pr) {
    const btn = document.createElement("button");
    btn.id = BUTTON_ID;
    btn.type = "button";
    btn.className = "pair-review-btn";
    btn.title = "Open in pair-review";
    btn.innerHTML = `${BUTTON_ICON_SVG}<span>pair-review</span>`;
    btn.addEventListener("click", () => openInPairReview(pr));
    return btn;
  }

  function createGitHubTab(pr) {
    // Clone classes from an INACTIVE tab so we don't inherit the
    // selected/active styling.  CSS modules hashes change on every deploy,
    // so we can't hardcode class names.
    const inactiveTab = document.querySelector(
      '[role="tablist"] a[role="tab"][tabindex="-1"]'
    );
    if (!inactiveTab) return null;

    const tab = document.createElement("a");
    tab.id = BUTTON_ID;
    tab.href = "#";
    tab.role = "tab";
    tab.className = inactiveTab.className;
    tab.innerHTML = `${TAB_ICON_SVG}pair-review`;
    tab.setAttribute("aria-selected", "false");
    tab.classList.add("pair-review-tab");
    tab.addEventListener("click", (e) => {
      e.preventDefault();
      openInPairReview(pr);
    });
    return tab;
  }

  // ---------------------------------------------------------------------------
  // Injection targets
  // ---------------------------------------------------------------------------

  function removeExisting() {
    const old = document.getElementById(BUTTON_ID);
    if (old) old.remove();
  }

  function injectGitHub(pr) {
    // Insert as a tab in the PR tab nav (Conversation | Commits | … | Files changed)
    // using role="tablist" as the stable anchor.  Clone classes from a
    // sibling tab so CSS-modules hashes are always correct.
    const tablist = document.querySelector('[role="tablist"]');
    if (!tablist) return false;

    const tab = createGitHubTab(pr);
    if (!tab) return false;

    tablist.appendChild(tab);
    return true;
  }

  function injectGraphite(pr) {
    // Graphite PR page: look for the toolbar/header area
    const targets = [
      // Main PR header toolbar
      () =>
        document.querySelector(
          '[class*="PullRequestHeader"] [class*="actions"], [class*="toolbar"], [data-testid="pr-header-actions"]'
        ),
      // Fallback: first flex row in the PR page header
      () => {
        const title = document.querySelector(
          '[class*="PullRequestTitle"], [class*="pr-title"], h1'
        );
        return title?.closest('[class*="header"], [class*="Header"]');
      },
    ];

    for (const findTarget of targets) {
      const target = findTarget();
      if (target) {
        const btn = createButton(pr);
        target.appendChild(btn);
        return true;
      }
    }
    return false;
  }

  // ---------------------------------------------------------------------------
  // Main injection logic
  // ---------------------------------------------------------------------------

  let lastUrl = "";
  let retryTimer = null;

  function tryInject() {
    const url = window.location.href;
    const pr = parsePR(url);

    // Not on a PR page — clean up
    if (!pr) {
      removeExisting();
      lastUrl = url;
      return;
    }

    // Already injected for this URL
    if (url === lastUrl && document.getElementById(BUTTON_ID)) {
      return;
    }

    // Remove stale button from a different PR
    removeExisting();
    lastUrl = url;

    const injected =
      pr.site === "github" ? injectGitHub(pr) : injectGraphite(pr);

    // If injection failed (DOM not ready yet), retry a few times
    if (!injected) {
      clearTimeout(retryTimer);
      let attempts = 0;
      const retry = () => {
        if (attempts++ > 10) return;
        if (document.getElementById(BUTTON_ID)) return;
        const ok =
          pr.site === "github" ? injectGitHub(pr) : injectGraphite(pr);
        if (!ok) retryTimer = setTimeout(retry, 500);
      };
      retryTimer = setTimeout(retry, 300);
    }
  }

  // ---------------------------------------------------------------------------
  // SPA navigation handling
  // ---------------------------------------------------------------------------

  // GitHub uses Turbo (formerly turbolinks / pjax)
  document.addEventListener("turbo:load", tryInject);

  // Generic fallback: watch for URL changes via MutationObserver
  let observedUrl = window.location.href;
  const observer = new MutationObserver(() => {
    if (window.location.href !== observedUrl) {
      observedUrl = window.location.href;
      // Small delay to let the new page DOM settle
      setTimeout(tryInject, 150);
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });

  // Initial injection
  tryInject();
})();
