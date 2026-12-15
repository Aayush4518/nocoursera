import { inspectPage } from "./dom-inspector"
import { classifyActivity } from "./activity-classifier"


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
        activity: classifyActivity(observation)

    }
}

let inspectionTimer: number | undefined
let lastObservationKey = ""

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

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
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