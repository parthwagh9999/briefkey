// BriefKey — Content Script Backfill Worker
async function backfillExpander() {
  try {
    const tabs = await chrome.tabs.query({ url: ["http://*/*", "https://*/*"] });
    for (const t of tabs) {
      if (!t.id) continue;
      try {
        await chrome.scripting.executeScript({
          target: { tabId: t.id, allFrames: true },
          files: ["content/expander.js"]
        });
      } catch {}
    }
  } catch {}
}

chrome.runtime.onInstalled.addListener(backfillExpander);
chrome.runtime.onStartup.addListener(backfillExpander);
