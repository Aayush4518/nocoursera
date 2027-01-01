
const storageAccessReady = chrome.storage.local.setAccessLevel({
  accessLevel: "TRUSTED_CONTEXTS"
})
const GROQ_CONFIG_KEY = "groqConfig"
async function readGroqConfig() {
  await storageAccessReady

  const stored = await chrome.storage.local.get(GROQ_CONFIG_KEY)
  const config = stored[GROQ_CONFIG_KEY]

  if (!config || typeof config.apiKey != "string") return null
  return { apiKey: config.apiKey }
}

async function saveGroqKey(apiKey) {
  await storageAccessReady
  await chrome.storage.local.set({
    [GROQ_CONFIG_KEY]: { apiKey }
  })
}

async function deleteGroqKey() {
  await storageAccessReady

  await chrome.storage.local.remove(GROQ_CONFIG_KEY)
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const settingsMessages = [
    "GET_AI_SETTINGS",
    "SAVE_AI_SETTINGS",
    "DISCONNECT_AI",
    "TEST_AI_CONNECTION"
  ]
  if (!settingsMessages.includes(message?.type)) {
    return
  }

  if (sender.id !== chrome.runtime.id || sender.tab) {
    sendResponse({ ok: false, reason: "INVALID_SENDER" })
    return
  }
  (async () => {
    if (message.type === "GET_AI_SETTINGS") {
      const config = await readGroqConfig()
      sendResponse({ ok: true, configured: Boolean(config) })
      return
    }

    if (message.type === "DISCONNECT_AI") {
      await deleteGroqKey()
      sendResponse({ ok: true, configured: false })
      return
    }

    if(message.type === "TEST_AI_CONNECTION"){
      const config = await readGroqConfig()
      if(!config){
        sendResponse({ok: false, reason: "NO_API_KEY"})
        return
      }
      try{
        const response = await fetch("https://api.groq.com/openai/v1/models", {
          headers:{
            Authorization: `Bearer ${config.apiKey}`
          }
        })
        if(!response.ok){
          sendResponse({ok: false, reason: response.status===401 || response.status=== 403? "KEY_REJECTED":`GROQ_HTTP_${response.status}`})
          return
        }
        sendResponse({ok: true})
      }catch{
        sendResponse({ok: false, reason: "GROQ_UNREACHABLE"})
      }
      return
    }

    const apiKey = typeof message.apiKey === "string" ? message.apiKey.trim() : ""
    if (!apiKey || apiKey.length > 512) {
      sendResponse({ ok: false, reason: "INVALID_API_KEY" })
      return
    }

    await saveGroqKey(apiKey)
    sendResponse({ ok: true, configured: true })
  })().catch(() => {
    sendResponse({ ok: false, reason: "STORAGE_ERROR" })
  })
  return true
})

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({
    openPanelOnActionClick: true,
  })
})

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {

  if (message?.type === "PAGE_OBSERVATION_CHANGED") {
    if (sender.id !== chrome.runtime.id || !sender.tab?.id || sender.frameId !== 0) {
      return
    }

    let senderUrl
    try {
      senderUrl = new URL(sender.url)
    } catch {
      return
    }
    const isCoursera = senderUrl.hostname === "coursera.org" || senderUrl.hostname.endsWith(".coursera.org")

    const pageState = message.pageState
    if (
      !isCoursera || !pageState || typeof pageState.supported !== "boolean" || !pageState.observation || !Array.isArray(pageState.observation.videos) ||
      !Array.isArray(pageState.observation.buttons) ||
      !Array.isArray(pageState.observation.navigationCandidates)
    ) {
      return
    }

    chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
      if (tabs[0]?.id !== sender.tab.id) return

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
  const isNavigationRequest = message?.type === "NAVIGATE_NEXT"
  const isAutomationToggleRequest = message?.type === "SET_AUTOMATION_ENABLED"

  if (!isPageStateRequest && !isPlaybackRequest && !isNavigationRequest && !isAutomationToggleRequest) return

  if (sender.id !== chrome.runtime.id || sender.tab) {
    sendResponse({ ok: false, reason: "INVALID_SENDER" })
    return
  }

  const allowedRates = [0.75, 1, 1.25, 1.5, 1.75, 2]

  if (isPlaybackRequest && !allowedRates.includes(message.rate)) {
    sendResponse({ ok: false, reason: "INVALID_RATE" })
    return
  }

  if (isAutomationToggleRequest && typeof message.enabled !== "boolean") {
    sendResponse({ ok: false, reason: "INVALID_ENABLED_STATE" })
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
      : isPlaybackRequest
        ? { type: "SET_PLAYBACK_SPEED", rate: message.rate }
        : isNavigationRequest
          ? { type: "NAVIGATE_NEXT" }
          : { type: "SET_AUTOMATION_ENABLED", enabled: message.enabled }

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
