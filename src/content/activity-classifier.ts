import type { PageObservation } from "./dom-inspector";

export type ActivityType=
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

export type ActivityClassification = {
    type: ActivityType
    confidence : number
    requiresStudent: boolean
    evidence : string[]

}

export function classifyActivity(observation: PageObservation): ActivityClassification{
    const videos = observation.videos
    const audios = observation.audio

    if(videos.length===1 && videos[0].readyState===0){
        return{
            type: "loading",
            confidence: 0.9,
            requiresStudent: false,
            evidence: ["Video metadata has not loaded yet"],
        }
    }

    if(videos.length===1 && videos[0].duration!==null){
        return {
            type: "video",
            confidence: 0.9,
            requiresStudent: false,
            evidence: ["One video element with a known duration was detected"],
        }
    }
    if(videos.length===0 && audios.length===1 && audios[0].readyState===0){
        return{
            type: "loading",
            confidence: 0.8,
            requiresStudent: false,
            evidence:["Audio metadata has not loaded yet"]
        }
    }

    if(videos.length===0 && audios.length===1 && audios[0].duration!==null){
        return{
            type: "audio",
            confidence: 0.9,
            requiresStudent: false,
            evidence:["One audio element with a known duration was detected"]
        }
    }
    return {
        type: "unknown",
        confidence: 0.25,
        requiresStudent: true,
        evidence: [videos.length===0? "No video element was detected": videos.length>1? "Multiple video elements were detected":"A video was detected, but the duration was unknown"]
    }
}