chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({
    openPanelOnActionClick: true,
  })
})

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const isPageStateRequest = message?.type === "GET_ACTIVE_PAGE_STATE"
  const isPlaybackRequest = message?.type === "SET_PLAYBACK_SPEED"

  if (!isPageStateRequest && !isPlaybackRequest) return

  if (sender.id !== chrome.runtime.id || sender.tab) {
    sendResponse({ ok: false, reason: "INVALID_SENDER" })
    return
  }

  const allowedRates = [0.75, 1, 1.25, 1.5, 1.75, 2]

  if (isPlaybackRequest && !allowedRates.includes(message.rate)) {
    sendResponse({ ok: false, reason: "INVALID_RATE" })
    return
  }

  chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
    const tabId = tabs[0]?.id

    if (tabId === undefined) {
      sendResponse(
        isPageStateRequest
          ? { supported: false }
          : { ok: false, reason: "NO_ACTIVE_TAB" },
      )
      return
    }

    const request = isPageStateRequest
      ? { type: "GET_PAGE_STATE" }
      : { type: "SET_PLAYBACK_SPEED", rate: message.rate }

    chrome.tabs.sendMessage(tabId, request, (response) => {
      if (chrome.runtime.lastError) {
        sendResponse(
          isPageStateRequest
            ? { supported: false }
            : { ok: false, reason: "CONTENT_SCRIPT_UNAVAILABLE" },
        )
        return
      }

      sendResponse(response)
    })
  })

  return true
})
