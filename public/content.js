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
                playbackRate: video.playbackRate,
            })
        }
        return
    }
    if(message?.type !== "GET_PAGE_STATE") return 

    const hostname= window.location.hostname

    const isCoursera = hostname === "coursera.org" || hostname.endsWith(".coursera.org")
    const video = document.querySelector("video")

    sendResponse({
        supported: isCoursera,
        pageTitle: document.title,
        videoDetected: document.querySelector("video")!== null,
        player: video?{
            paused:video.paused,
            currentTime: video.currentTime,
            duration: Number.isFinite(video.duration)? video.duration: null,
            playbackRate: video.playbackRate,
            seekableRangeCount: video.seekable.length,
        }: null
    })
})
