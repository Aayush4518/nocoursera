# nocoursera

An independent Chrome side panel for reducing repetitive interactions on Coursera.

**Status: Under development**

## What it does

nocoursera inspects the current Coursera page and helps automate some of the repetitive parts of navigating a course.

### Current features

- Detects Coursera pages and inspects the current course item, visible headings, and available controls.
- Detects video and audio activities, along with a confidence score.
- Classifies unsupported or unrecognized activities as `unknown`.
- Applies a selected video playback speed immediately and reports the rate actually used by the player.
- Checks chapter completion before enabling the next-item action.
- Allows automatic navigation to be paused or resumed.

### Planned

- Recognition for readings, quizzes, assignments, and role-play activities.
- AI-assisted interpretation of unfamiliar course pages and navigation decisions.
- Support for additional learning platforms.

## Running locally

**Requirements:** Node.js, npm, and Google Chrome.

Clone the repository and install dependencies:

```bash
git clone <repository-url>
cd nocoursera
npm install
```

Build the extension:

```bash
npm run build
```

### Load in Chrome

1. Open `chrome://extensions`.
2. Enable Developer mode.
3. Click **Load unpacked**.
4. Select the generated `dist` directory.
5. Open Coursera and launch the nocoursera side panel.

## Current limitations

- Activity detection currently supports video and audio. Other activity types are classified as `unknown`.
- Features and behaviour are still changing as development continues.

## License

License information will be added before the first public release.