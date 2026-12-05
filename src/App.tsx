import { useState } from "react";

type PageState = {
    supported: boolean
    pageTitle?: string
    videoDetected?: boolean
}




export default function App() {

    const [status, setStatus] = useState("Check the active tab to begin with")
    async function checkActiveTab() {
        setStatus("Checking active tab...");

        await new Promise<void>((resolve) => {
            window.setTimeout(resolve, 500);
        });

        chrome.runtime.sendMessage(
            { type: "GET_ACTIVE_PAGE_STATE" },
            (response?: PageState) => {
                if (chrome.runtime.lastError) {
                    setStatus("Could not check the tab");
                    return;
                }

                if (!response?.supported) {
                    setStatus("This is not a supported Coursera page");
                    return;
                }
                const videoStatus = response.videoDetected? "HTML video element detected": "No HTML video element detected"
                setStatus(`Coursera page detected: ${response.pageTitle ?? "Untitled page"}. ${videoStatus}`);
            },
        );
    }
    return (
        <main>
            <h1>nocoursera</h1>
            <p>Your Coursera companion is ready to set up</p>
            <p className="status">{status}</p>
            <button onClick={checkActiveTab}>Check active tab</button>
        </main>
    );
}