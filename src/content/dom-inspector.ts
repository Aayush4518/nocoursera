export type VideoObservation = {
    currentTime: number
    duration: number | null
    paused: boolean
    playbackRate: number
    ended: boolean
    seekableRangeCount: number
    readyState: number

}

export type AudioObservation = {
    duration: number | null
    paused: boolean
    readyState: number
}

export type ButtonObservation = {
    text: string
    ariaLabel?: string
    disabled: boolean
}

export type AnswerInputObservation = {
    type: string
    label: string
    required: boolean
}

export type RolePlayObservation = {
    latestCoachMessage: string | null
    composerAvailable: boolean
}

export type QuestionFormat =
    | "single-choice"
    | "multi-select"
    | "descriptive"
    | "unknown"

export type QuestionObservation = {
    prompt: string
    format: QuestionFormat
    choices: string[]
}

export type PageObservation = {
    url: string
    title: string
    videos: VideoObservation[]
    buttons: ButtonObservation[]
    navigationCandidates: ButtonObservation[]
    headings: string[]
    audio: AudioObservation[]
    safeNavigationCandidate: ButtonObservation | null
    currentItem: {
        ariaLabel: string
        completed: boolean
    } | null
    answerInputs: AnswerInputObservation[]
    rolePlay: RolePlayObservation | null
    questions: QuestionObservation[]

}


function isVisible(element: HTMLElement): boolean {
    const style = window.getComputedStyle(element)

    return (
        style.display !== "none" &&
        style.visibility !== "hidden" &&
        style.opacity !== "0" &&
        element.getClientRects().length > 0
    )
}

export function inspectPage(): PageObservation {
    const videos = Array.from(document.querySelectorAll("video")).map((video) => ({
        currentTime: video.currentTime,
        duration: Number.isFinite(video.duration) ? video.duration : null,
        paused: video.paused,
        playbackRate: video.playbackRate,
        ended: video.ended,
        seekableRangeCount: video.seekable.length,
        readyState: video.readyState

    }))
    const audio = Array.from(document.querySelectorAll("audio")).map((element) => ({
        duration: Number.isFinite(element.duration) ? element.duration : null,
        paused: element.paused,
        readyState: element.readyState
    }))
    const answerInputs = Array.from(
        document.querySelectorAll<
            HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
        >(
            "input:not([type='button']):not([type='submit']):not([type='reset']):not([type='hidden']), textarea, select",
        ),
    )
        .filter(
            (element) =>
                isVisible(element) &&
                !element.closest('[data-testid="role-play-simulation-session"]'),
        )
        .map((element) => ({
            type:
                element instanceof HTMLInputElement
                    ? element.type
                    : element.tagName.toLowerCase(),
            label:
                element.labels?.[0]?.innerText.trim() ||
                element.getAttribute("aria-label")?.trim() ||
                element.getAttribute("placeholder")?.trim() ||
                "",
            required: element.required,
        }))

    const rolePlaySession = document.querySelector<HTMLElement>(
        '[data-testid="role-play-simulation-session"]',
    )

    const coachMessages = rolePlaySession
        ? Array.from(
            rolePlaySession.querySelectorAll<HTMLElement>(
                '[data-testid="coach-message-markdown"]',
            ),
        )
        : []

    const latestCoachMessage = coachMessages[coachMessages.length - 1]?.innerText.trim() ?? null
    const composer = rolePlaySession?.querySelector<HTMLTextAreaElement>(
        `[data-testid="coach-rich-input-field-content"] textarea[aria-label^="Message "]`
    )

    const rolePlay = rolePlaySession ? {
        latestCoachMessage,
        composerAvailable: Boolean(
            composer &&
            isVisible(composer) &&
            !composer.disabled &&
            !composer.readOnly
        )
    } : null

    const questionContainers = Array.from(
        document.querySelectorAll<HTMLElement>(
            'fieldset, [role="group"][aria-labelledby]',
        ),
    ).filter((container) => {
        if (!isVisible(container)) return false

        // Keep one observation for the outer ARIA question group, not its nested groups.
        if (container.matches('[role="group"]')) {
            const hasQuestionControls = (element: HTMLElement) =>
                element.querySelector(
                    'input[type="radio"], input[type="checkbox"], textarea, input[type="text"]',
                ) !== null

            const ancestorGroup = container.parentElement?.closest<HTMLElement>(
                '[role="group"][aria-labelledby]',
            )
            if (
                container.querySelector("fieldset") ||
                (ancestorGroup && hasQuestionControls(ancestorGroup))
            ) {
                return false
            }
        }

        return true
    })

    const questions = questionContainers.flatMap((container): QuestionObservation[] => {
        const radios = Array.from(
            container.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
        ).filter(
            (input) =>
                isVisible(input) ||
                Array.from(input.labels ?? []).some((label) => isVisible(label)),
        )

        const checkboxes = Array.from(
            container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'),
        ).filter(
            (input) =>
                isVisible(input) ||
                Array.from(input.labels ?? []).some((label) => isVisible(label)),
        )

        const textField = Array.from(
            container.querySelectorAll<HTMLTextAreaElement | HTMLInputElement>(
                "textarea, input[type='text']",
            ),
        ).some(isVisible)

        if (radios.length === 0 && checkboxes.length === 0 && !textField) {
            return []
        }

        const radioGroup = container.querySelector<HTMLElement>(
            '[role="radiogroup"][aria-labelledby]',
        )
        const labelSource = radioGroup ?? container
        const promptFromLabel = labelSource
            .getAttribute("aria-labelledby")
            ?.split(/\s+/)
            .map((id) => document.getElementById(id)?.innerText.trim() ?? "")
            .filter(Boolean)
            .join(" ")

        const prompt =
            container.querySelector("legend")?.innerText.trim() ||
            promptFromLabel ||
            ""
        if (!prompt) return []

        const format: QuestionFormat =
            radios.length > 0 && checkboxes.length > 0
                ? "unknown"
                : radios.length > 0
                    ? "single-choice"
                    : checkboxes.length > 0
                        ? "multi-select"
                        : "descriptive"

        const choices = [...radios, ...checkboxes]
            .map(
                (input) =>
                    input.labels?.[0]?.innerText.trim() ||
                    input.getAttribute("aria-label")?.trim() ||
                    "",
            )
            .filter(Boolean)

        return [{ prompt, format, choices }]
    })


    const headings = Array.from(
        document.querySelectorAll<HTMLElement>("h1, h2, h3"),
    )
        .filter(isVisible)
        .map((element) => element.innerText.trim())
        .filter(Boolean)
        .slice(0, 20)

    const buttons = Array.from(document.querySelectorAll<HTMLElement>("button, [role='button']"),
    )
        .filter(isVisible)
        .slice(0, 40)
        .flatMap((element) => {
            const text = element.innerText.trim()
            const ariaLabel = element.getAttribute("aria-label")?.trim() || undefined
            if (!text && !ariaLabel) {
                return []
            }
            return [{
                text,
                ...(ariaLabel ? { ariaLabel } : {}),
                disabled: (element instanceof HTMLButtonElement && element.disabled) ||
                    element.getAttribute("aria-disabled") === "true"
            }]
        })

    const navigationCandidates = buttons.filter((button) =>
        /\b(next|continue)\b/i.test(
            `${button.text} ${button.ariaLabel ?? ""}`,
        ),
    )

    const enabledNavigationCandidates = navigationCandidates.filter((button) => !button.disabled)
    const currentItemLabel = document
        .querySelector<HTMLAnchorElement>(
            '[data-current-item="true"] a[aria-label]',
        )
        ?.getAttribute("aria-label")
        ?.trim() ?? null

    const currentItem = currentItemLabel
        ? {
            ariaLabel: currentItemLabel,
            completed: /(?:^|,\s*)completed(?:,|$)/i.test(currentItemLabel),
        }
        : null
    const safeNavigationCandidate =
        currentItem?.completed && enabledNavigationCandidates.length === 1
            ? enabledNavigationCandidates[0]
            : null

    return {
        url: `${window.location.origin}${window.location.pathname}`,
        title: document.title,
        videos,
        buttons,
        navigationCandidates,
        headings,
        audio,
        safeNavigationCandidate,
        currentItem,
        answerInputs,
        rolePlay,
        questions
    }
}

export function findSafeNavigationElement(): HTMLElement | null {
    const currentItemLabel = document
        .querySelector<HTMLAnchorElement>(
            '[data-current-item="true"] a[aria-label]'
        )
        ?.getAttribute("aria-label")
        ?.trim()

    if (!currentItemLabel || !/(?:^|,\s*)completed(?:,|$)/i.test(currentItemLabel)) {
        return null
    }

    const candidates = Array.from(
        document.querySelectorAll<HTMLElement>("button, [role='button']")
    )
        .filter(isVisible)
        .filter(
            (element) =>
                !(element instanceof HTMLButtonElement && element.disabled) &&
                element.getAttribute("aria-disabled") !== "true"
        )
        .filter((element) =>
            /\b(next|continue)\b/i.test(
                `${element.innerText} ${element.getAttribute("aria-label") ?? ""}`
            )
        )

    return candidates.length === 1 ? candidates[0] : null
}
