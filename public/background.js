chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({
    openPanelOnActionClick: true,
  })
})

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {

  if(message?.type === "PAGE_OBSERVATION_CHANGED"){
    if(sender.id!== chrome.runtime.id || !sender.tab?.id || sender.frameId !==0){
      return
    }

    let senderUrl
    try{
      senderUrl = new URL(sender.url)
    }catch{
      return
    }
    const isCoursera = senderUrl.hostname === "coursera.org" || senderUrl.hostname.endsWith(".coursera.org")

    const pageState= message.pageState
    if(
      !isCoursera || !pageState || typeof pageState.supported!== "boolean" || !pageState.observation || !Array.isArray(pageState.observation.videos) || 
      !Array.isArray(pageState.observation.buttons) || 
      !Array.isArray(pageState.observation.navigationCandidates)
    ){
      return
    }

    chrome.tabs.query({active: true, lastFocusedWindow: true}, (tabs)=>{
      if(tabs[0]?.id !== sender.tab.id) return

      chrome.runtime.sendMessage({
        type: "ACTIVE_PAGE_OBSERVATION_CHANGED",
        pageState,
        tabId: sender.tab.id,
      })
    })
    return
  }

  const isPageStateRequest = message?.type === "GET_ACTIVE_PAGE_STATE"
  const isPlaybackRequest = message?.type === "SET_PLAYBACK_SPEED"
  const isNavigationRequest = message?.type=== "NAVIGATE_NEXT"
  const isAutomationToggleRequest= message?.type==="SET_AUTOMATION_ENABLED"

  if(!isPageStateRequest && !isPlaybackRequest && !isNavigationRequest && !isAutomationToggleRequest) return

  if(sender.id !== chrome.runtime.id || sender.tab){
    sendResponse({ ok: false, reason: "INVALID_SENDER" })
    return
  }

  const allowedRates = [0.75, 1, 1.25, 1.5, 1.75, 2]

  if (isPlaybackRequest && !allowedRates.includes(message.rate)) {
    sendResponse({ ok: false, reason: "INVALID_RATE" })
    return
  }

  if(isAutomationToggleRequest && typeof message.enabled !== "boolean") {
    sendResponse({ok: false, reason: "INVALID_ENABLED_STATE"})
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
      :isPlaybackRequest
      ? { type: "SET_PLAYBACK_SPEED", rate: message.rate }
      :isNavigationRequest
      ?{type: "NAVIGATE_NEXT"}
      :{type: "SET_AUTOMATION_ENABLED", enabled: message.enabled}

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
