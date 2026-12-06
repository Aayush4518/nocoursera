import {inspectPage} from "./dom-inspector"

chrome.runtime.onMessage.addListener((message, _sender, sendResponse)=>{
    if(message?.type === "SET_PLAYBACK_SPEED"){
        const allowedRate = [0.75, 1, 1.25, 1.5, 1.75, 2]

        if(!allowedRate.includes(message.rate)){
            sendResponse({ok: false, reason: "INVALID_RATE"})
            return
        }

        const video = document.querySelector("video")

        if(!video){
            sendResponse({ok: false, reason: "NO_VIDEO"})
            return 
        }
        try{
            video.playbackRate = message.rate
            window.setTimeout(()=>{
                sendResponse({
                    ok: true,
                    playbackRate: video.playbackRate,
                    requestedRate: message.rate,
                })
            }, 500)
            return true
        }catch{
            sendResponse({
                ok: false,
                reason : "RATE_REJECTED",
                playbackRate: video.playbackRate
            })
        }
        return
    }

    if(message?.type !== "GET_PAGE_STATE"){
        return

    }
    const observation = inspectPage()
    const hostname = window.location.hostname
    const isCoursera = hostname=== "coursera.org" || hostname.endsWith(".coursera.org")

    sendResponse({
        supported: isCoursera,
        pageTitle: observation.title,
        videoDetected: observation.videos.length>0,
        player: observation.videos[0]?? null,
        observation,
    })
})