import { inspectPage } from "./dom-inspector"
import { classifyActivity } from "./activity-classifier"
import { findSafeNavigationElement } from "./dom-inspector"

function getPageState() {
    const observation = inspectPage()
    const hostname = window.location.hostname
    const supported = hostname === "coursera.org" || hostname.endsWith(".coursera.org")


    return {
        supported,
        pageTitle: observation.title,
        videoDetected: observation.videos.length > 0,
        player: observation.videos[0] ?? null,
        observation,
        activity: classifyActivity(observation),
        automationEnabled

    }
}

let lastNavigationKey=""
let pendingNavigationFromItem: string | null = null
let inspectionTimer: number | undefined
let lastObservationKey = ""
let automationEnabled= true

function schedulePageObservation(){
    if(inspectionTimer!==undefined){
        window.clearTimeout(inspectionTimer)
    }
    inspectionTimer = window.setTimeout(publishPageObservation, 250)
}

function publishPageObservation() {
    const pageState = getPageState()
    const observationKey = JSON.stringify(pageState)

    if (observationKey === lastObservationKey) {
        return
    }
    lastObservationKey = observationKey

    chrome.runtime.sendMessage({
        type: "PAGE_OBSERVATION_CHANGED",
        pageState
    })

    const currentItemLabel= pageState.observation.currentItem?.ariaLabel

    if(pendingNavigationFromItem){
        if(!currentItemLabel || currentItemLabel === pendingNavigationFromItem) return
        pendingNavigationFromItem=null
    }

    if(automationEnabled && pageState.observation.safeNavigationCandidate && currentItemLabel){
        const navigationKey= `${window.location.pathname}|${currentItemLabel}`
        if(lastNavigationKey!==navigationKey){
            const target= findSafeNavigationElement()

            if(target){
                lastNavigationKey=navigationKey
                pendingNavigationFromItem=currentItemLabel
                target.click()
            }
        }
    }
}

//built in web api by the browser
const pageObserver = new MutationObserver(() => {
    schedulePageObservation()
})

//for <html>  observations
if (document.documentElement) {
    pageObserver.observe(document.documentElement, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: ["aria-label", "aria-disabled", "disabled", "role"],
    })
    document.addEventListener("loadedmetadata", schedulePageObservation, true)
    publishPageObservation()
    document.addEventListener("ended", schedulePageObservation, true)
}


//reaches the target and one click per chapter
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {

    if(message?.type === "SET_AUTOMATION_ENABLED"){
        if(typeof message.enabled!=="boolean"){
            sendResponse({ok: false, reason: "INVALID_ENABLED_STATE"})
            return
        }
        automationEnabled=message.enabled

        if(automationEnabled){
            lastObservationKey=""
            publishPageObservation()

        }

        sendResponse({ok:true, enabled: automationEnabled})
        return
    }
    if(message?.type === "NAVIGATE_NEXT"){
        const target = findSafeNavigationElement()
        const currentItemLabel = document
        .querySelector<HTMLAnchorElement>(
            '[data-current-item="true"] a[aria-label]',
        )
        ?.getAttribute("aria-label")
        ?.trim()

        if(!target || !currentItemLabel){
            sendResponse({ok: false, reason: "NAVIGATION_NOT_SAFE"})
            return
        }

        const navigationKey = `${window.location.pathname}|${currentItemLabel}`
        if(lastNavigationKey === navigationKey){
            sendResponse({ok: false, reason :"ALREADY_NAVIGATED"})
            return
        }

        lastNavigationKey = navigationKey
        pendingNavigationFromItem= currentItemLabel
        target.click()
        sendResponse({ok: true})
        return
    }


    if (message?.type === "SET_PLAYBACK_SPEED") {
        const allowedRate = [0.75, 1, 1.25, 1.5, 1.75, 2]

        if (!allowedRate.includes(message.rate)) {
            sendResponse({ ok: false, reason: "INVALID_RATE" })
            return
        }

        const video = document.querySelector("video")

        if (!video) {
            sendResponse({ ok: false, reason: "NO_VIDEO" })
            return
        }
        try {
            video.playbackRate = message.rate
            window.setTimeout(() => {
                sendResponse({
                    ok: true,
                    playbackRate: video.playbackRate,
                    requestedRate: message.rate,
                })
            }, 500)
            return true
        } catch {
            sendResponse({
                ok: false,
                reason: "RATE_REJECTED",
                playbackRate: video.playbackRate
            })
        }
        return
    }

    if (message?.type !== "GET_PAGE_STATE") {
        return
    }

    sendResponse(getPageState())
})