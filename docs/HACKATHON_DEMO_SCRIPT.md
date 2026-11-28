# KidsCare AI — three-minute competition demo

Record the actual Web app in desktop Chrome. Use English narration or English subtitles, synthetic profiles, and a public YouTube upload. Prepare the local model before recording. The video must show actual AI execution; do not use mocked responses or portray local rules as Gemini.

| Time | Show | Suggested narration |
| --- | --- | --- |
| 0:00–0:15 | Home and synthetic child profile | “KidsCare helps busy caregivers turn daily notes into reviewed care records, with control over where AI runs.” |
| 0:15–0:45 | Settings: ready local model; Verify on-device AI; actual On-device AI result | “Firebase AI Logic runs this prompt on the device. The source shown here is reported by the SDK.” |
| 0:45–1:20 | Speak & Care: demo sentence → extract → edit → save → timeline | “I describe meals, play, and sleep in one note. I review the structured records before saving them.” |
| 1:20–1:55 | Second Chrome profile without local availability: explicit cloud opt-in, same feature, actual Cloud AI result | “On a device without the local model, the same Firebase hybrid request falls back to cloud AI after consent.” |
| 1:55–2:20 | Prepared local model offline; local-only verification; private health journal | “With the model prepared, local AI can work offline. Private health journal entries stay on this browser and are not sent to AI or cloud sync.” |
| 2:20–2:40 | Guardian supported detection or photo inspection using staged objects | “Local vision offers reviewable observations with clear limits. It supports adult supervision and cannot guarantee safety.” |
| 2:40–3:00 | App Check verification; privacy settings; repository/demo links | “The project combines Firebase AI Logic, Authentication, Firestore, and App Check. Judges can reproduce these checks using our setup guide.” |

If local inference does not work on your recording machine, fix the setup or use compatible hardware before recording. Forced cloud verification is useful evidence of cloud access, but demonstrate automatic fallback separately using `PREFER_ON_DEVICE`. Keep network/model preparation delays out of the final cut without misrepresenting outcomes.
