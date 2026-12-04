chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({
    openPanelOnActionClick: true,
  });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "GET_ACTIVE_PAGE_STATE") return;

  // accept this request from own extension pages ONLY
  if (sender.id !== chrome.runtime.id || sender.tab) {
    sendResponse({ supported: false });
    return;
  }

  chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
    const tabId = tabs[0]?.id;

    if (tabId === undefined) {
      sendResponse({ supported: false });
      return;
    }

    chrome.tabs.sendMessage(
      tabId,
      { type: "GET_PAGE_STATE" },
      (response) => {
        if (chrome.runtime.lastError) {
          sendResponse({ supported: false });
          return;
        }

        sendResponse(response);
      },
    );
  });

  // keep the response channel open while the tab query and message finish
  return true;
});