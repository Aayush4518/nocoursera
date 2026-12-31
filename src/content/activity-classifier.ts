import type { PageObservation } from "./dom-inspector";

export type ActivityType =
    | "video"
    | "reading"
    | "practice"
    | "graded-assessment"
    | "assignment"
    | "discussion"
    | "completion"
    | "unknown"
    | "loading"
    | "audio"
    | "role-play"

export type ActivityClassification = {
    type: ActivityType
    confidence: number
    requiresStudent: boolean
    evidence: string[]

}

export function classifyActivity(observation: PageObservation): ActivityClassification {

    const videos = observation.videos
    const audios = observation.audio
    const evidence = videos.length > 1 ? "Multiple video elements were detected" : videos.length === 1 ? "A video element was detected, but duration is unknown"
        : audios.length > 1 ? "Multiple audio elements were detected" : audios.length === 1 ? "An audio element was detected, but duration is unknown"
            : "No video or audio elements were detected"

    if (observation.rolePlay) {
        return {
            type: "role-play",
            confidence: 0.95,
            requiresStudent: true,
            evidence: [
                observation.rolePlay.latestCoachMessage
                    ? "Coursera role-play chat and coach message detected"
                    : "Coursera role-play chat detected, but no coach message was found",
            ],
        }
    }

    if (videos.length === 1 && videos[0].ended) {
        return {
            type: "completion",
            confidence: 0.95,
            requiresStudent: false,
            evidence: ["The video element reports playback ended"]
        }
    }

    if (videos.length === 1 && videos[0].readyState === 0) {
        return {
            type: "loading",
            confidence: 0.9,
            requiresStudent: false,
            evidence: ["Video metadata has not loaded yet"],
        }
    }

    if (videos.length === 1 && videos[0].duration !== null) {
        return {
            type: "video",
            confidence: 0.9,
            requiresStudent: false,
            evidence: ["One video element with a known duration was detected"],
        }
    }
    if (videos.length === 0 && audios.length === 1 && audios[0].readyState === 0) {
        return {
            type: "loading",
            confidence: 0.8,
            requiresStudent: false,
            evidence: ["Audio metadata has not loaded yet"]
        }
    }

    if (videos.length === 0 && audios.length === 1 && audios[0].duration !== null) {
        return {
            type: "audio",
            confidence: 0.9,
            requiresStudent: false,
            evidence: ["One audio element with a known duration was detected"]
        }
    }
    if (observation.answerInputs.length > 0) {
        return {
            type: "unknown",
            confidence: 0.4,
            requiresStudent: true,
            evidence: [`Visible answer fields detected: ${observation.answerInputs.length}. Activity type is not verified`]
        }
    }
    return {
        type: "unknown",
        confidence: 0.25,
        requiresStudent: true,
        evidence: [evidence]

    }
}