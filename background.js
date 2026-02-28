// SPDX-License-Identifier: GPL-3.0-or-later
// pair-review Chrome extension — background service worker

const DEFAULT_PORT = 7247;

/**
 * Check if the pair-review server is running on the given port.
 */
async function isServerRunning(port) {
  try {
    const res = await fetch(`http://localhost:${port}/health`, {
      signal: AbortSignal.timeout(1000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Poll until the server is up, then open the PR URL.
 * Gives up after ~15 seconds.
 */
async function waitForServerAndOpen(port, path) {
  const maxAttempts = 30;
  for (let i = 0; i < maxAttempts; i++) {
    if (await isServerRunning(port)) {
      chrome.tabs.create({ url: `http://localhost:${port}${path}` });
      return;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  // Server never came up — nothing we can do from here
}

/**
 * Handle an "openPR" request from the content script.
 */
async function handleOpenPR({ owner, repo, number }) {
  const port = DEFAULT_PORT;
  const path = `/pr/${owner}/${repo}/${number}`;

  if (await isServerRunning(port)) {
    // Server already up — just open the PR page
    chrome.tabs.create({ url: `http://localhost:${port}${path}` });
  } else {
    // Start the server via protocol handler, then redirect to localhost
    // once it's ready.  The protocol handler will also open a browser tab,
    // but we'll open our own pointed at localhost.
    chrome.tabs.create({ url: `pair-review://pr/${owner}/${repo}/${number}` });
    waitForServerAndOpen(port, path);
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === "openPR") {
    handleOpenPR(message).then(() => sendResponse({ ok: true }));
    return true; // keep the message channel open for async response
  }
});
