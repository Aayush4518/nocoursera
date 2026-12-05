import { useState } from "react"

type PageState = {
    supported: boolean
    pageTitle?: string
    videoDetected?: boolean,
    player?: PlayerState | null

}
type PlayerState = {
    paused: boolean
    currentTime: number
    duration: number | null
    playbackRate: number
    seekableRangeCount: number
}

const playbackRates = [0.75, 1, 1.25, 1.5, 1.75, 2]
type PlaybackResponse = {
    ok: boolean
    reason?: string
    playbackRate?: number
}
export default function App() {

    const [status, setStatus] = useState("Check the active tab to begin with")
    const [selectedRate, setSelectedRate] = useState(1)
    const [videoAvailable, setVideoAvailable] = useState(false)
    async function checkActiveTab() {
        setVideoAvailable(false)
        setStatus("Checking active tab...")

        await new Promise<void>((resolve) => {
            window.setTimeout(resolve, 500)
        })

        chrome.runtime.sendMessage(
            { type: "GET_ACTIVE_PAGE_STATE" },
            (response?: PageState) => {
                if (chrome.runtime.lastError) {
                    setStatus("Could not check the tab")
                    return
                }

                if (!response?.supported) {
                    setStatus("This is not a supported Coursera page")
                    return
                }
                if (!response.videoDetected || !response.player) {
                    setStatus(`Coursera page detected: ${response.pageTitle ?? "Untitled Page"}. No HTML video element detected.`)
                    return
                }
                setVideoAvailable(true)
                const videoStatus = response.videoDetected ? "HTML video element detected" : "No HTML video element detected"
                setStatus(`Coursera page detected: ${response.pageTitle ?? "Untitled page"}. ${videoStatus}`)
                const player = response.player
                const duration = player.duration === null ? "unknown" : `${Math.floor(player.duration)}s`
                setStatus(`Video is ${player.paused ? "paused" : "playing"}
                            rate ${player.playbackRate} x ${Math.floor(player.currentTime)}s / ${duration}
                            browser reported seekable ranges: ${player.seekableRangeCount}`)

            },
        )
    }
    function applyPlaybackRate() {
        setStatus(`Setting playback speed to ${selectedRate}x...`)

        chrome.runtime.sendMessage(
            { type: "SET_PLAYBACK_SPEED", rate: selectedRate },
            (response?: PlaybackResponse) => {
                if (chrome.runtime.lastError) {
                    setStatus("Could not contact the video on this tab.")
                    return
                }

                if (!response?.ok) {
                    setStatus(`Could not set that speed: ${response?.reason ?? "unknown error"}`)
                    return
                }

                if (response.playbackRate !== selectedRate) {
                    setStatus(
                        `Requested ${selectedRate}x; the player reports ${response.playbackRate}x after 500ms.`,
                    )
                    return
                }

                setStatus(`Playback speed is now ${response.playbackRate}x.`)
            },
        )
    }
    return (
        <main>
            <h1>nocoursera</h1>
            <p>Your Coursera companion is ready to set up</p>
            <p className="status">{status}</p>
            <button onClick={checkActiveTab}>Check active tab</button>
            {videoAvailable && (
                <div>
                    <label htmlFor="playback-rate">Playback speed: </label>
                    <select
                        id="playback-rate"
                        value={selectedRate}
                        onChange={(event) => {
                            const rate = Number(event.target.value)
                            setSelectedRate(rate)
                        }}
                    >
                        {playbackRates.map((rate) => (
                            <option key={rate} value={rate}>
                                {rate}x
                            </option>
                        ))}
                    </select>
                    <button type="button" onClick={applyPlaybackRate}>
                        Apply speed
                    </button>
                </div>
            )}
        </main>
    )
}
