import { useEffect, useState } from "react"

type ButtonObservation = {
    text: string
    ariaLabel?: string
    disabled: boolean
}

type PageObservation = {
    url: string
    title: string
    videos: PlayerState[]
    buttons: ButtonObservation[]
    navigationCandidates: ButtonObservation[]
    headings: string[]
    safeNavigationCandidate: ButtonObservation | null
    currentItem: {
        ariaLabel: string
        completed: boolean
    } | null
}

type PageState = {
    supported: boolean
    pageTitle?: string
    videoDetected?: boolean,
    player?: PlayerState | null
    observation?: PageObservation
    activity?: ActivityClassification
    automationEnabled?: boolean

}
type PlayerState = {
    paused: boolean
    currentTime: number
    duration: number | null
    playbackRate: number
    seekableRangeCount: number
}

type ActivityClassification = {
    type: string
    confidence: number
    requiresStudent: boolean
    evidence: string[]
}

const playbackRates = [0.75, 1, 1.25, 1.5, 1.75, 2]
type PlaybackResponse = {
    ok: boolean
    reason?: string
    playbackRate?: number
}
type NavigationResponse = {
    ok: boolean
    reason?: string
}

type AutomationResponse = {
    ok: boolean
    reason?: string
    enabled?: boolean
}

export default function App() {

    const [status, setStatus] = useState("Check the active tab to begin with")
    const [selectedRate, setSelectedRate] = useState(1)
    const [videoAvailable, setVideoAvailable] = useState(false)
    const [observation, setObservation] = useState<PageObservation | null>(null)
    const [activity, setActivity] = useState<ActivityClassification | null>(null)
    const [automationEnabled, setAutomationEnabled] = useState(true)
    useEffect(() => {
        function handlePageObservation(message: {
            type?: string
            pageState?: PageState
        }) {
            if (message?.type !== "ACTIVE_PAGE_OBSERVATION_CHANGED") {
                return
            }

            const pageState = message.pageState
            if (!pageState?.supported) return
            setObservation(pageState.observation ?? null)
            const player = pageState.player
            const hasVideo = Boolean(pageState.videoDetected && player)
            setVideoAvailable(hasVideo)
            const activity = pageState.activity
            setActivity(activity ?? null)
            setAutomationEnabled(pageState.automationEnabled ?? true)

            if (!hasVideo || !player) {
                setStatus(`Coursera page detected: ${pageState.pageTitle ?? "Untitled page"}. No HTML video element detected`)
                return
            }

            const duration = player.duration === null ? "unknown" : `${Math.floor(player.duration)}s`
            setStatus(`Video is ${player.paused ? "paused" : "playing"} rate ${player.playbackRate} x ${Math.floor(player.currentTime)}s / ${duration} browser reported seekable ranges: ${player.seekableRangeCount}`)
        }
        chrome.runtime.onMessage.addListener(handlePageObservation)
        return () => {
            chrome.runtime.onMessage.removeListener(handlePageObservation)
        }
    }, [])
    async function checkActiveTab() {
        setObservation(null)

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
                setAutomationEnabled(response?.automationEnabled ?? true)

                setObservation(response.observation ?? null)
                setActivity(response.activity ?? null)

                //missing video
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
    function navigateToNextItem() {
        setStatus("Checking whether navigation can be done..")
        chrome.runtime.sendMessage(
            { type: "NAVIGATE_NEXT" },
            (response?: NavigationResponse) => {
                if (chrome.runtime.lastError) {
                    setStatus("Could not contact the Coursera page")
                    return
                } if (!response?.ok) {
                    setStatus(`Navigation Blocked: ${response?.reason ?? "unknown reason"}`)
                    return
                }
                setStatus("Clicked the next item")
            }
        )
    }
    function toggleAutomation() {
        const nextEnabled = !automationEnabled
        chrome.runtime.sendMessage({ type: "SET_AUTOMATION_ENABLED", enabled: nextEnabled },
            (response?: AutomationResponse) => {
                if (chrome.runtime.lastError) {
                    setStatus("Could not contact the Coursera page")
                    return
                }
                if (!response?.ok || response.enabled === undefined) {
                    setStatus(`Could not update automation: ${response?.reason ?? "unknown error"}`)
                    return
                }
                setAutomationEnabled(response.enabled)
                setStatus(response.enabled ? "Automatic navigation resumed" : "Automatic navigation paused")
            }
        )
    }
    return (
        <main>
            <h1>nocoursera</h1>
            <p>Your Coursera companion is ready to set up</p>
            <p className="status">{status}</p>
            <button onClick={checkActiveTab}>Check active tab</button>
            {observation && (
                <button type="button" onClick={toggleAutomation}>
                    {automationEnabled
                        ? "Pause automatic navigation"
                        : "Resume automatic navigation"}
                </button>
            )}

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

            {observation && (
                <section>
                    <h2>Page inspection</h2>
                    <p>Videos found: {observation.videos.length}</p>
                    <h3>Current chapter completion</h3>
                    {observation.currentItem ? (
                        <>
                            <p>{observation.currentItem.ariaLabel}</p>
                            <p>
                                {observation.currentItem.completed
                                    ? "Chapter marked completed"
                                    : "Chapter not marked completed"}
                            </p>
                        </>
                    ) : (
                        <p>No current chapter item detected.</p>
                    )}
                    <h3>Page headings</h3>
                    {observation.headings.length === 0 ? (
                        <p>No visible headings detected.</p>
                    ) : (
                        <ul>
                            {observation.headings.map((heading, index) => (
                                <li key={`heading-${index}`}>{heading}</li>
                            ))}
                        </ul>
                    )}
                    <h3>Visible controls</h3>
                    {observation.buttons.length === 0 ? (
                        <p>No visible controls detected.</p>
                    ) : (
                        <ul>
                            {observation.buttons.map((button, index) => (
                                <li key={`${button.text}-${index}`}>
                                    {button.text || button.ariaLabel || "Unlabeled control"}
                                    {button.disabled ? " (disabled)" : ""}
                                </li>
                            ))}
                        </ul>
                    )}
                    <h3>Possible Next/Continue controls</h3>
                    {observation.navigationCandidates.length === 0 ? (
                        <p>No possible Next/Continue controls detected.</p>
                    ) : (
                        <ul>
                            {observation.navigationCandidates.map((button, index) => (
                                <li key={`navigation-${index}`}>
                                    {button.text || button.ariaLabel || "Unlabeled control"}
                                    {button.disabled ? " (disabled)" : ""}
                                </li>
                            ))}
                        </ul>
                    )}
                    <h3>Navigation safety check</h3>
                    {observation.safeNavigationCandidate ? (
                        <p>
                            One enabled candidate:{" "}
                            {observation.safeNavigationCandidate.text ||
                                observation.safeNavigationCandidate.ariaLabel}
                        </p>
                    ) : (
                        <p>
                            {observation.currentItem?.completed
                                ? "No unique enabled Next/Continue control found."
                                : "Navigation is not marked safe until the current chapter is completed."}
                        </p>
                    )}
                    {activity && (
                        <div>
                            <h3>Current activity: {activity.type}</h3>
                            <p>Confidence: {Math.round(activity.confidence * 100)}%</p>
                            <p>{activity.requiresStudent ? "Student attention required" : "No student action required"}</p>
                            <ul>
                                {activity.evidence.map((item, index) => (
                                    <li key={`evidence-${index}`}>{item}</li>
                                ))}
                            </ul>
                        </div>
                    )}
                    {observation.safeNavigationCandidate && (
                        <button type="button" onClick={navigateToNextItem}>
                            Navigate to next item
                        </button>
                    )}
                </section>
            )}
        </main>
    )
}
