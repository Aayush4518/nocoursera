import type { ButtonObservation } from "./dom-inspector"

function isVisible(element: HTMLElement): boolean {
    const style = window.getComputedStyle(element)

    return (
        style.display !== "none" &&
        style.visibility !== "hidden" &&
        style.opacity !== "0" &&
        element.getClientRects().length > 0
    )
}

export function clickUniqueEnabledNavigationCandidate(
    expected: ButtonObservation | null,
): boolean {
    if (!expected || expected.disabled) return false

    const matches = Array.from(
        document.querySelectorAll<HTMLElement>("button, [role='button']"),
    )
        .filter(isVisible)
        .filter((element) => {
            const text = element.innerText.trim()
            const ariaLabel =
                element.getAttribute("aria-label")?.trim() || undefined
            const disabled =
                (element instanceof HTMLButtonElement && element.disabled) ||
                element.getAttribute("aria-disabled") === "true"

            return (
                !disabled &&
                text === expected.text &&
                ariaLabel === expected.ariaLabel &&
                /\b(next|continue)\b/i.test(`${text} ${ariaLabel ?? ""}`)
            )
        })

    if (matches.length !== 1) return false

    matches[0].click()
    return true
}