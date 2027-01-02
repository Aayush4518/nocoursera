import { useEffect, useState } from "react"
import ArrowFillButton from "./components/ArrowFillButton"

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
    answerInputs: {
        type: string
        label: string
        required: boolean
    }[]

    rolePlay: {
        latestCoachMessage: string | null
        composerAvailable: boolean
    } | null

    questions: {
        prompt: string
        format: "single-choice" | "multi-select" | "descriptive" | "unknown"
        choices: string[]
    }[]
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

type AISuggestionResponse = {
    ok: boolean
    reason?: string
    suggestion?: AIQuestionResult
    retryAfterSeconds?: number
    apiMessage?: string
}

type AIQuestionResult = {
    type: "single_choice" | "multi_choice" | "descriptive" | "unknown"
    selectedOptions: { label: string; text: string }[]
    answer: string
    explanation: string
}

type AnswerSuggestion = {
    prompt: string
    result?: AIQuestionResult
    error?: string
}

type AISettingsResponse = {
    ok: boolean
    configured?: boolean
    reason?: string

}

const playbackRates = [0.75, 1, 1.25, 1.5, 1.75, 2]



function getStatusTone(status: string, hasObservation: boolean) {
    if (/checking|setting/i.test(status)) return "busy"
    if (/could not|blocked|not a supported/i.test(status)) return "error"
    return hasObservation ? "active" : "idle"
}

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
    const [aiConfigured, setAiConfigured] = useState<boolean | null>(null)
    const [apiKeyInput, setApiKeyInput] = useState("")
    const [aiSettingsStatus, setAiSettingsStatus] = useState("Checking AI settings...")
    const [aiSettingsBusy, setAiSettingsBusy] = useState(false)
    const [answerSuggestions, setAnswerSuggestions] = useState<AnswerSuggestion[]>([])
    const [answerStatus, setAnswerStatus] = useState("")
    const [answerBusy, setAnswerBusy] = useState(false)




    useEffect(() => {
        chrome.runtime.sendMessage(
            { type: "GET_AI_SETTINGS" },
            (response?: AISettingsResponse) => {
                if (chrome.runtime.lastError || !response?.ok) {
                    setAiConfigured(false)
                    setAiSettingsStatus("Could not read AI settings.")
                    return
                }
                const configured = Boolean(response.configured)
                setAiConfigured(configured)
                setAiSettingsStatus(
                    configured
                        ? "Groq key is saved."
                        : "Add a Groq API key to enable AI suggestions.")
            }
        )
    }, [])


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
    function applyPlaybackRate(rate: number) {
        setStatus(`Setting playback speed to ${rate}x...`)

        chrome.runtime.sendMessage(
            { type: "SET_PLAYBACK_SPEED", rate },
            (response?: PlaybackResponse) => {
                if (chrome.runtime.lastError) {
                    setStatus("Could not contact the video on this tab.")
                    return
                }

                if (!response?.ok) {
                    setStatus(`Could not set that speed: ${response?.reason ?? "unknown error"}`)
                    return
                }

                if (response.playbackRate !== rate) {
                    setStatus(
                        `Requested ${rate}x; the player reports ${response.playbackRate}x after 500ms.`,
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
                setStatus(response.enabled ? "Relax, Autopilot's got it" : "Autopilot's off. You've got this")
            }
        )
    }

    function saveAIKey() {
        const apiKey = apiKeyInput.trim()
        if (!apiKey) {
            setAiSettingsStatus("Enter your Groq API key first")
            return
        }

        setAiSettingsBusy(true)
        chrome.runtime.sendMessage(
            { type: "SAVE_AI_SETTINGS", apiKey },
            (response?: AISettingsResponse) => {
                setAiSettingsBusy(false)
                if (chrome.runtime.lastError || !response?.ok) {
                    setAiSettingsStatus("Could not save the Groq API key")
                    return
                }
                setApiKeyInput("")
                setAiConfigured(true)
                setAiSettingsStatus("Groq API Key saved successfully")
            }
        )
    }

    function disconnectAI() {
        setAiSettingsBusy(true)
        chrome.runtime.sendMessage(
            { type: "DISCONNECT_AI" },
            (response?: AISettingsResponse) => {
                setAiSettingsBusy(false)
                if (chrome.runtime.lastError || !response?.ok) {
                    setAiSettingsStatus("We tried breaking up. Groq disagreed.")        //couldnt delete key
                    return

                }
                setApiKeyInput("")
                setAiConfigured(false)
                setAiSettingsStatus("Breakup successful. Key removed")                  //key deleted
            }
        )
    }

    function testAIConnection() {
        setAiSettingsBusy(true)
        setAiSettingsStatus("Testing Groq connection...")

        chrome.runtime.sendMessage(
            { type: "TEST_AI_CONNECTION" },
            (response?: AISettingsResponse) => {
                setAiSettingsBusy(false)
                if (chrome.runtime.lastError) {
                    setAiSettingsStatus("Background worker has left the chat")          //couldnt connect to background worker
                    return
                }
                if (response?.ok) {
                    setAiSettingsStatus("We're so back")
                    return
                }

                const reason = response?.reason ?? "UNKNOWN_ERROR"

                if (reason === "KEY_REJECTED") {
                    setAiSettingsStatus("Groq said nope, Check the key")                    //key rejected by groq
                } else if (reason === "GROQ_UNREACHABLE") {
                    setAiSettingsStatus("Groq's not picking up. Check your connection")     //groq unreachable
                } else if (reason === "NO_API_KEY") {
                    setAiSettingsStatus("No key, No party. Save a key first")               //key didn't save
                } else {
                    setAiSettingsStatus(`Groq ghosted us: ${reason}`)                       //connection failed
                }
            }
        )
    }

    function requestQuestionSuggestion(
        question: PageObservation["questions"][number],
    ): Promise<AISuggestionResponse> {
        return new Promise((resolve) => {
            chrome.runtime.sendMessage(
                {
                    type: "GENERATE_AI_SUGGESTION",
                    question: question.prompt,
                    questionType: question.format,
                    choices: question.choices,
                },
                (response?: AISuggestionResponse) => {
                    if (chrome.runtime.lastError) {
                        resolve({ ok: false, reason: "BACKGROUND_UNAVAILABLE" })
                        return
                    }

                    resolve(response ?? { ok: false, reason: "UNKNOWN_ERROR" })
                },
            )
        })
    }

    async function answerAllQuestions() {
        const questions = observation?.questions ?? []

        if (questions.length === 0) return

        if (aiConfigured !== true) {
            setAnswerStatus("Save a Groq key before requesting suggestions.")
            return
        }

        setAnswerBusy(true)
        setAnswerSuggestions([])
        const results: AnswerSuggestion[] = []
        let stopMessage = ""

        for (const [index, question] of questions.entries()) {
            if (index > 0) {
                setAnswerStatus(`Giving Groq a moment before question ${index + 1}...`)
                await new Promise((resolve) => window.setTimeout(resolve, 2000))
            }
            setAnswerStatus(`Groq cooking answer ${index + 1} of ${questions.length}...`)

            const response = await requestQuestionSuggestion(question)

            if (!response.ok && response.reason === "RATE_LIMITED") {
                stopMessage = response.retryAfterSeconds
                    ? `Groq rate limit reached. Try again in about ${response.retryAfterSeconds} seconds.`
                    : "Groq rate limit reached. Wait a bit, then try again."
                break
            }

            if (!response.ok && response.reason?.startsWith("GROQ_HTTP_400")) {
                stopMessage = response.apiMessage
                    ? `Groq rejected the request: ${response.apiMessage}`
                    : "Groq rejected the request (400)."
                break
            }

            results.push(
                response.ok && response.suggestion
                    ? { prompt: question.prompt, result: response.suggestion }
                    : {
                        prompt: question.prompt,
                        error: `Suggestion unavailable (${response.reason ?? "UNKNOWN_ERROR"})${response.apiMessage ? `: ${response.apiMessage}` : ""}.`,
                    },
            )
        }

        setAnswerSuggestions(results)
        setAnswerStatus(
            stopMessage || `Finished: ${results.length} question suggestions processed.`,
        )
        setAnswerBusy(false)
    }

    const statusTone = getStatusTone(status, Boolean(observation))

    return (
        <main className="app-shell">
            <header className="topbar">
                <h1>nocoursera</h1>
                <button className="quiet-button" type="button" onClick={checkActiveTab}>
                    Check tab
                </button>
            </header>

            <div className={`status status--${statusTone}`} role="status" aria-live="polite">
                <span className="status-dot" aria-hidden="true" />
                <p>{status}</p>
            </div>

            <section className="automation-row" aria-label="Automatic navigation">
                <div>
                    <p className="row-label">Automatic navigation</p>
                    <p className="row-value">
                        {!observation ? "Check tab to connect" : automationEnabled ? "On" : "Paused"}
                    </p>
                </div>
                <button className="quiet-button" type="button" onClick={toggleAutomation} disabled={!observation}>
                    {automationEnabled ? "Pause" : "Resume"}
                </button>
            </section>

            <section className="chapter-section" aria-label="Current chapter status">
                <div className="chapter-summary">
                    <p className="row-label">Current chapter</p>
                    <span className={`completion-state ${observation?.currentItem?.completed ? "is-complete" : ""}`}>
                        {!observation ? "Waiting" : observation.currentItem?.completed ? "Completed" : "In progress"}
                    </span>
                </div>
                <ArrowFillButton
                    className="next-button"
                    type="button"
                    onClick={navigateToNextItem}
                    disabled={!observation?.safeNavigationCandidate}
                    btnText="Go to next item"
                />
            </section>

            <section className="inspection-summary" aria-label="Page activity and navigation safety">
                <div className="inspection-row">
                    <span>Navigation safety check</span>
                    <strong>
                        {!observation
                            ? "Waiting"
                            : observation.safeNavigationCandidate
                                ? `Ready · ${observation.safeNavigationCandidate.text || observation.safeNavigationCandidate.ariaLabel || "Next item"}`
                                : observation.currentItem?.completed
                                    ? "No safe control"
                                    : "Waiting for completion"}
                    </strong>
                </div>
                <div className="inspection-row">
                    <span>Activity confidence</span>
                    <strong>{activity ? `${Math.round(activity.confidence * 100)}% · ${activity.type}` : "Unknown"}</strong>
                </div>
            </section>

            <section className="playback-section" aria-label="Playback speed">
                <div className="playback-slot">
                    {videoAvailable ? (
                        <div className="playback-controls">
                            <div className="speed-control">
                                <label className="sr-only" htmlFor="playback-rate">Playback speed</label>
                                <select
                                    id="playback-rate"
                                    value={selectedRate}
                                    onChange={(event) => {
                                        const rate = Number(event.target.value)
                                        setSelectedRate(rate)
                                        applyPlaybackRate(rate)
                                    }}
                                >
                                    {playbackRates.map((rate) => (
                                        <option key={rate} value={rate}>{rate}x</option>
                                    ))}
                                </select>
                                <span className="speed-caption" aria-hidden="true">Playback speed</span>
                            </div>
                        </div>
                    ) : (
                        <p className="supporting-copy">Check the active tab to show video controls.</p>
                    )}
                </div>
            </section>

            <section className="ai-setup" aria-label="AI settings">
                <div className="ai-setup-heading">
                    <div>
                        <p className="row-label">AI question helper</p>
                        <p className="row-value">
                            {aiConfigured === null
                                ? "Checking settings..."
                                : aiConfigured
                                    ? "Key secured. Let's cook"
                                    : "Groq's waiting for its key"}
                        </p>
                    </div>

                </div>

                {aiConfigured && (
                    <div className="ai-setup-actions">
                        <button
                            className="quiet-button"
                            type="button"
                            onClick={testAIConnection}
                            disabled={aiSettingsBusy}
                        >
                            Test connection
                        </button>
                        <button
                            className="quiet-button"
                            type="button"
                            onClick={disconnectAI}
                            disabled={aiSettingsBusy}
                        >
                            Disconnect
                        </button>
                    </div>
                )}

                {aiConfigured === false && (
                    <div className="ai-key-form">
                        <label htmlFor="groq-api-key">Groq API key</label>
                        <input
                            id="groq-api-key"
                            type="password"
                            value={apiKeyInput}
                            onChange={(event) => setApiKeyInput(event.target.value)}
                            placeholder="Paste your Groq API key"
                            autoComplete="off"
                            autoCapitalize="none"
                            spellCheck={false}
                            disabled={aiSettingsBusy}
                        />
                        <button
                            className="quiet-button"
                            type="button"
                            onClick={saveAIKey}
                            disabled={aiSettingsBusy || !apiKeyInput.trim()}
                        >
                            {aiSettingsBusy ? "Saving..." : "Save key"}
                        </button>
                    </div>
                )}

                <p className="ai-settings-status" role="status">
                    {aiSettingsStatus}
                </p>
                <p className="ai-privacy-note">
                    Your key stays in this browser’s extension storage. Question text and
                    choices will be sent to Groq only when you request a suggestion.
                </p>
            </section>

            <section className="question-summary" aria-label="Detected questions">
                <p>Questions detected: {observation?.questions.length ?? 0}</p>
                <button
                    className="quiet-button answer-all-button"
                    type="button"
                    onClick={answerAllQuestions}
                    disabled={!observation || observation.questions.length === 0 || answerBusy}
                >
                    {answerBusy ? "Asking Groq..." : "Answer 'em all"}
                </button>
                {answerStatus && <p className="answer-status" role="status">{answerStatus}</p>}
                {answerSuggestions.length > 0 && (
                    <ol className="answer-suggestions">
                        {answerSuggestions.map((item, index) => (
                            <li key={`answer-${index}`}>
                                <strong>{item.prompt}</strong>
                                {item.result ? (
                                    <>
                                        <p>Format: {item.result.type.replace("_", " ")}</p>
                                        {item.result.selectedOptions.length > 0 && (
                                            <p>
                                                <strong>Selected options:</strong>{" "}
                                                {item.result.selectedOptions
                                                    .map((option) => option.label)
                                                    .join("; ")}
                                            </p>
                                        )}
                                        {item.result.answer && (
                                            <p><strong>Answer:</strong> {item.result.answer}</p>
                                        )}
                                        {item.result.explanation && (
                                            <p><strong>Why:</strong> {item.result.explanation}</p>
                                        )}
                                    </>
                                ) : (
                                    <p>{item.error}</p>
                                )}
                            </li>
                        ))}
                    </ol>
                )}
            </section>

            <details className="page-details">
                <summary>Page details</summary>
                {observation ? (
                    <div className="details-content">
                        <section>
                            <h2>Page inspection</h2>
                            <p>Videos found: {observation.videos.length}</p>
                            <h3>Current chapter completion</h3>
                            {observation.currentItem ? (
                                <>
                                    <p>{observation.currentItem.ariaLabel}</p>
                                    <p>{observation.currentItem.completed
                                        ? "Chapter marked completed"
                                        : "Chapter not marked completed"}</p>
                                </>
                            ) : <p>No current chapter item detected.</p>}
                            <h3>Visible answer fields</h3>
                            {observation.answerInputs.length === 0 ? (
                                <p>No visible answer fields detected.</p>
                            ) : (
                                <ul>
                                    {observation.answerInputs.map((input, index) => (
                                        <li key={`${input.type}-${index}`}>
                                            {input.label || "Unlabeled field"} ({input.type})
                                            {input.required ? " — required" : ""}
                                        </li>
                                    ))}
                                </ul>
                            )}
                            <h3>Coursera role-play</h3>
                            {observation.rolePlay ? (
                                <>
                                    <p>
                                        Chat composer:{" "}
                                        {observation.rolePlay.composerAvailable ? "Available" : "Unavailable"}
                                    </p>
                                    <p>
                                        Latest coach message:{" "}
                                        {observation.rolePlay.latestCoachMessage || "None detected"}
                                    </p>
                                </>
                            ) : (
                                <p>No role-play session detected.</p>
                            )}

                            <h3>Detected questions</h3>
                            {observation.questions.length === 0 ? (
                                <p>No semantic question groups detected.</p>
                            ) : (
                                <ol>
                                    {observation.questions.map((question, index) => (
                                        <li key={`question-${index}`}>
                                            <p>{question.prompt}</p>
                                            <p>Format: {question.format}</p>
                                            {question.choices.length > 0 && (
                                                <ul>
                                                    {question.choices.map((choice, choiceIndex) => (
                                                        <li key={`choice-${index}-${choiceIndex}`}>
                                                            {choice}
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                        </li>
                                    ))}
                                </ol>
                            )}

                            <h3>Page headings</h3>
                            {observation.headings.length === 0 ? (
                                <p>No visible headings detected.</p>
                            ) : (
                                <ul>{observation.headings.map((heading, index) => (
                                    <li key={`heading-${index}`}>{heading}</li>
                                ))}</ul>
                            )}

                            <h3>Visible controls</h3>
                            {observation.buttons.length === 0 ? (
                                <p>No visible controls detected.</p>
                            ) : (
                                <ul>{observation.buttons.map((button, index) => (
                                    <li key={`${button.text}-${index}`}>
                                        {button.text || button.ariaLabel || "Unlabeled control"}
                                        {button.disabled ? " (disabled)" : ""}
                                    </li>
                                ))}</ul>
                            )}

                            <h3>Possible Next/Continue controls</h3>
                            {observation.navigationCandidates.length === 0 ? (
                                <p>No possible Next/Continue controls detected.</p>
                            ) : (
                                <ul>{observation.navigationCandidates.map((button, index) => (
                                    <li key={`navigation-${index}`}>
                                        {button.text || button.ariaLabel || "Unlabeled control"}
                                        {button.disabled ? " (disabled)" : ""}
                                    </li>
                                ))}</ul>
                            )}

                            <h3>Navigation safety check</h3>
                            {observation.safeNavigationCandidate ? (
                                <p>One enabled candidate: {observation.safeNavigationCandidate.text || observation.safeNavigationCandidate.ariaLabel}</p>
                            ) : (
                                <p>{observation.currentItem?.completed
                                    ? "No unique enabled Next/Continue control found."
                                    : "Navigation is not marked safe until the current chapter is completed."}</p>
                            )}

                            {activity && (
                                <div>
                                    <h3>Current activity: {activity.type}</h3>
                                    <p>Confidence: {Math.round(activity.confidence * 100)}%</p>
                                    <p>{activity.requiresStudent ? "Student attention required" : "No student action required"}</p>
                                    <ul>{activity.evidence.map((item, index) => (
                                        <li key={`evidence-${index}`}>{item}</li>
                                    ))}</ul>
                                </div>
                            )}
                        </section>
                    </div>
                ) : (
                    <p className="details-empty">Check the active tab to inspect page state and controls.</p>
                )}
            </details>
        </main>
    )
}
