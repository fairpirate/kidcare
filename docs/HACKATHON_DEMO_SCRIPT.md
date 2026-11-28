# KidsCare AI — Hackathon Demo Script

1. **Launch Demo Mode**: Open the app and click **Launch Hackathon Demo Mode** on the sign-in screen. Review the mandatory safety disclaimer.
2. **Scenario 1 (Speak & Care + Wispr Flow)**: Navigate to **Speak & Care**, focus the editable transcript box (use Wispr Flow dictation or click **Load Demo Sentence**), click **Extract Structured Events**, review the editable cards, and click **Confirm & Save**. Observe the automatic TTS spoken confirmation.
3. **Scenario 2 (Guardian Camera Monitoring)**: Navigate to **Guardian**, click **Start Monitoring**, show a staged household item (e.g. scissors or cup) or draw a custom restricted zone polygon on the live canvas. Observe bounding boxes, spoken warning, and captured annotated incident photo.
4. **Scenario 3 (AI Photo Assistant)**: Open **Photo Assistant** from Home, upload a staged playroom photo, ask *"Check this room and tell me if anything could be dangerous for my two-year-old"*, and listen to the spoken findings.
5. **Scenario 4 & 6 (Offline & Private Health Journal)**: Toggle network offline in DevTools. Open **Insights → Private Health**, log a private observation, and verify in **Settings → AI & System Diagnostics** that private journals stay strictly local (`ONLY_ON_DEVICE`) and care events queue for sync.
6. **Scenario 5 (Reconnect & Weekly Learning Plan)**: Reconnect network and click **Generate Weekly Learning Plan** under **Insights → Learn & Stories**.
