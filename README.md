# pair-review Chrome Extension

A Chrome extension that adds a **"pair-review"** button to GitHub and Graphite PR pages. Clicking the button opens the PR in [pair-review](https://github.com/in-the-loop-labs/pair-review) for AI-assisted code review.

## How it works

The extension injects a small button into the PR header on supported sites. The button links to `pair-review://pr/owner/repo/number`, which the OS hands off to the local pair-review CLI via the registered protocol handler.

## Supported sites

- **GitHub** — `github.com/owner/repo/pull/123`
- **Graphite** — `app.graphite.dev/github/pr/owner/repo/123` and `app.graphite.com`

## Installation (development)

1. Clone this repo
2. Open `chrome://extensions` in Chrome
3. Enable **Developer mode** (toggle in top-right)
4. Click **Load unpacked** and select this directory
5. Navigate to a GitHub or Graphite PR — the button should appear in the header

## Prerequisites

- [pair-review](https://github.com/in-the-loop-labs/pair-review) installed and the `pair-review://` protocol handler registered on your system.

## Permissions

This extension requires no special permissions. It only injects a content script on matching PR pages — no background scripts, no API access, no data collection.
