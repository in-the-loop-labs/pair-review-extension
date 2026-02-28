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
 * Handle an "openPR" request from the content script.
 */
async function handleOpenPR({ owner, repo, number }) {
  const port = DEFAULT_PORT;

  if (await isServerRunning(port)) {
    // Server already up — open the PR page directly
    chrome.tabs.create({ url: `http://localhost:${port}/pr/${owner}/${repo}/${number}` });
  } else {
    // Server not running — protocol handler starts it and opens the browser
    chrome.tabs.create({ url: `pair-review://pr/${owner}/${repo}/${number}` });
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === "openPR") {
    handleOpenPR(message).then(() => sendResponse({ ok: true }));
    return true; // keep the message channel open for async response
  }
});
