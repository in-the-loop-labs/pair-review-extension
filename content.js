// SPDX-License-Identifier: GPL-3.0-or-later
// pair-review Chrome extension — content script

(() => {
  "use strict";

  const BUTTON_ID = "pair-review-open-btn";

  // Inline SVG icon — matches GitHub's octicon format for tab icons
  const ICON_SVG = `<svg aria-hidden="true" focusable="false" class="octicon fg-muted mr-2 d-none d-sm-inline-block" viewBox="0 0 16 16" width="16" height="16" fill="currentColor" display="inline-block" overflow="visible" style="vertical-align:text-bottom"><path d="M1.75 1h12.5c.966 0 1.75.784 1.75 1.75v8.5A1.75 1.75 0 0 1 14.25 13H8.061l-2.574 2.573A1.458 1.458 0 0 1 3 14.543V13H1.75A1.75 1.75 0 0 1 0 11.25v-8.5C0 1.784.784 1 1.75 1ZM1.5 2.75v8.5c0 .138.112.25.25.25h2.5v2.543l2.574-2.574.22-.219H14.25a.25.25 0 0 0 .25-.25v-8.5a.25.25 0 0 0-.25-.25H1.75a.25.25 0 0 0-.25.25ZM3.5 6.25a.75.75 0 0 1 .75-.75h7.5a.75.75 0 0 1 0 1.5h-7.5a.75.75 0 0 1-.75-.75Zm0 3a.75.75 0 0 1 .75-.75h4.5a.75.75 0 0 1 0 1.5h-4.5a.75.75 0 0 1-.75-.75Z"/></svg>`;

  // Simpler icon for non-GitHub contexts (Graphite button)
  const BUTTON_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor"><path d="M1.75 1h12.5c.966 0 1.75.784 1.75 1.75v8.5A1.75 1.75 0 0 1 14.25 13H8.061l-2.574 2.573A1.458 1.458 0 0 1 3 14.543V13H1.75A1.75 1.75 0 0 1 0 11.25v-8.5C0 1.784.784 1 1.75 1ZM1.5 2.75v8.5c0 .138.112.25.25.25h2.5v2.543l2.574-2.574.22-.219H14.25a.25.25 0 0 0 .25-.25v-8.5a.25.25 0 0 0-.25-.25H1.75a.25.25 0 0 0-.25.25ZM3.5 6.25a.75.75 0 0 1 .75-.75h7.5a.75.75 0 0 1 0 1.5h-7.5a.75.75 0 0 1-.75-.75Zm0 3a.75.75 0 0 1 .75-.75h4.5a.75.75 0 0 1 0 1.5h-4.5a.75.75 0 0 1-.75-.75Z"/></svg>`;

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

  function createButton(pr) {
    const href = `pair-review://pr/${pr.owner}/${pr.repo}/${pr.number}`;
    const a = document.createElement("a");
    a.id = BUTTON_ID;
    a.href = href;
    a.className = "pair-review-btn";
    a.title = "Open in pair-review";
    a.innerHTML = `${BUTTON_ICON_SVG}<span>pair-review</span>`;
    return a;
  }

  function createGitHubTab(pr) {
    const href = `pair-review://pr/${pr.owner}/${pr.repo}/${pr.number}`;

    // Clone classes from an INACTIVE tab so we don't inherit the
    // selected/active styling.  CSS modules hashes change on every deploy,
    // so we can't hardcode class names.
    const inactiveTab = document.querySelector(
      '[role="tablist"] a[role="tab"][tabindex="-1"]'
    );
    if (!inactiveTab) return null;

    const tab = document.createElement("a");
    tab.id = BUTTON_ID;
    tab.href = href;
    tab.role = "tab";
    tab.className = inactiveTab.className;
    const iconUrl = chrome.runtime.getURL("icons/icon-16.png");
    tab.innerHTML = `<img aria-hidden="true" class="octicon fg-muted mr-2 d-none d-sm-inline-block" src="${iconUrl}" width="16" height="16" style="vertical-align:text-bottom">pair-review`;
    tab.setAttribute("aria-selected", "false");
    tab.classList.add("pair-review-tab");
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
