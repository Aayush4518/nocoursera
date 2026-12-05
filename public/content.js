chrome.runtime.onMessage.addListener((message, _sender, sendResponse)=>{
    if(message?.type !== "GET_PAGE_STATE") return 

    const hostname= window.location.hostname

    const isCoursera = hostname === "coursera.org" || hostname.endsWith(".coursera.org")

    sendResponse({
        supported: isCoursera,
        pageTitle: document.title,
        videoDetected: document.querySelector("video")!== null
    })
})