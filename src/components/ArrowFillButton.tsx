import type { ButtonHTMLAttributes } from "react"

type ArrowFillButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
    btnText: string
}

export default function ArrowFillButton({ btnText, className = "", ...buttonProps }: ArrowFillButtonProps) {
    return (
        <button {...buttonProps} className={`arrow-fill-button ${className}`.trim()}>
            <span className="arrow-fill-button__label">{btnText}</span>
            <span className="arrow-fill-button__icon" aria-hidden="true">
                <svg viewBox="0 0 20 20" focusable="false">
                    <path d="M3.5 10h12M10 4.5l5.5 5.5-5.5 5.5" />
                </svg>
            </span>
        </button>
    )
}
