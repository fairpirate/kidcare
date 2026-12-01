#!/usr/bin/env python3
"""Build the KidsCare AI pitch deck. Requires reportlab; run from any directory."""
from html import escape
from pathlib import Path

from reportlab.lib.colors import HexColor, white
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph

OUT = Path(__file__).resolve().with_name('KidsCare_AI_Pitch_Deck.pdf')
W, H = 960, 540
TEAL, DARK, CORAL = '#0B5563', '#073B44', '#E8675C'
INK, MUTED, BG, LINE = '#1F2A33', '#576D76', '#F2F6F7', '#D8E2E4'
APP = 'https://kidcare-8aad3.web.app'
REPO = 'https://github.com/fairpirate/kidcare'
TOTAL = 10

# Embed fonts when available; retain portable built-in fallbacks.
font_dir = Path('/System/Library/Fonts/Supplemental')
FONT, BOLD = 'Helvetica', 'Helvetica-Bold'
if (font_dir / 'Arial.ttf').exists() and (font_dir / 'Arial Bold.ttf').exists():
    pdfmetrics.registerFont(TTFont('DeckArial', str(font_dir / 'Arial.ttf')))
    pdfmetrics.registerFont(TTFont('DeckArialBold', str(font_dir / 'Arial Bold.ttf')))
    FONT, BOLD = 'DeckArial', 'DeckArialBold'

c = canvas.Canvas(str(OUT), pagesize=(W, H))
c.setTitle('KidsCare AI | Speak, Care, Protect & Grow')
c.setAuthor('KidsCare AI')
c.setSubject('Updated prototype pitch: Firebase hybrid AI, verified capabilities, privacy, and pilot plan')


def rect(x, top, width, height, color, radius=0):
    c.setFillColor(HexColor(color))
    if radius:
        c.roundRect(x, H-top-height, width, height, radius, stroke=0, fill=1)
    else:
        c.rect(x, H-top-height, width, height, stroke=0, fill=1)


def text(value, x, top, width, size=15, color=INK, bold=False, max_height=400):
    style = ParagraphStyle('deck', fontName=BOLD if bold else FONT, fontSize=size,
                           leading=size*1.4, textColor=HexColor(color), spaceAfter=0)
    p = Paragraph(escape(value).replace('\n', '<br/>'), style)
    _, height = p.wrap(width, max_height)
    if height > max_height:
        raise ValueError(f'Text overflow ({height:.1f} > {max_height}): {value[:70]}')
    if top < 500 and top+height > H-40:
        raise ValueError(f'Text crosses footer: {value[:70]}')
    p.drawOn(c, x, H-top-height)
    return height


def link(label, url, x, top, width, color=TEAL, size=14):
    height = text(label, x, top, width, size, color, bold=True)
    c.linkURL(url, (x, H-top-height, x+width, H-top), relative=0)


def page(number, eyebrow, title, subtitle):
    rect(0, 0, W, H, '#FFFFFF')
    rect(0, 0, W, 7, TEAL)
    text(f'KIDSCARE AI  /  {eyebrow.upper()}', 44, 26, 850, 11, TEAL, True)
    text(title, 44, 60, 872, 30, DARK, True, 85)
    text(subtitle, 44, 112, 872, 14, MUTED, max_height=44)
    c.setStrokeColor(HexColor(LINE))
    c.line(44, 39, W-44, 39)
    text('Assistive prototype. Adult supervision required. Not a medical device.', 44, 509, 700, 9, MUTED, max_height=14)
    text(f'{number:02d} / {TOTAL:02d}', 862, 509, 58, 9, MUTED, max_height=14)


def card(x, top, width, height, label, body, color=BG):
    rect(x, top, width, height, color, 12)
    title_height = text(label, x+18, top+15, width-36, 18, TEAL, True, 60)
    body_top = top+15+title_height+10
    text(body, x+18, body_top, width-36, 14, INK, max_height=top+height-16-body_top)


def finish():
    c.showPage()


# 1 — cover
rect(0, 0, W, H, DARK)
rect(0, 0, 13, H, CORAL)
text('A WORKING WEB PROTOTYPE  /  UPDATED 29 NOV 2026', 52, 38, 850, 12, '#A7D7DC', True)
text('KidsCare AI', 52, 112, 850, 57, '#FFFFFF', True, 90)
text('Speak, Care, Protect & Grow', 55, 202, 840, 25, '#F69A90', True)
text('Less care-log friction. Clearer family handoffs.\nPractical AI help with explicit privacy choices.', 55, 262, 820, 22, '#FFFFFF', max_height=90)
text('For parents and caregivers of children aged 1–10.\nFirebase AI Logic hybrid inference + local MediaPipe vision.', 55, 367, 820, 16, '#B6D9DE', max_height=60)
link('OPEN LIVE DEMO  →  kidcare-8aad3.web.app', APP, 55, 461, 640, '#FFFFFF', 16)
finish()

# 2 — problem and users
page(2, 'Problem & users', 'Care happens everywhere. Records get scattered.',
     'Parents, grandparents, and authorized caregivers need a shared view without extra work.')
card(44, 176, 278, 242, 'Hands are full',
     'Meals, naps, and activities are easy to forget while caring for a child.\n\nSpeak or type a note, review the extracted records, then save.')
card(341, 176, 278, 242, 'Handoffs lose context',
     'Daily routines and observations sit across chats, notebooks, and memory.\n\nBring care records and profiles into a family-scoped timeline.')
card(638, 176, 278, 242, 'AI needs clear choices',
     'Families need to know when data stays on the device and when it may go to cloud AI.\n\nShow consent controls, capability status, and the response source.')
text('Starting audience: families who want practical daily-care support and screen-free activities.', 48, 448, 864, 16, TEAL, True)
finish()

# 3 — product
page(3, 'Product', 'One place to speak, review, and care.',
     'Demo mode uses synthetic profiles and records so the core experience is immediately accessible.')
card(44, 168, 426, 140, 'Speak & Care',
     'Voice or typed notes become editable care records. Review before saving; local parsing is labeled when AI is unavailable.')
card(490, 168, 426, 140, 'Ask, learn & unwind',
     'Parenting questions, weekly learning plans, and bedtime stories with English, Tamil, and Hindi options.')
card(44, 326, 426, 140, 'Guardian & photo assistant',
     'Local object detection, caregiver-drawn zones, and reviewable observations. Selected photos can use consented hybrid AI.')
card(490, 326, 426, 140, 'Everyday care',
     'Child profiles, flexible routines, allergy-filtered meal ideas, sleep charts, and a private local health journal.')
finish()

# 4 — main requirement
page(4, 'Main technology requirement', 'Firebase AI Logic is part of the working runtime.',
     'A shared hybrid AI service powers care extraction, questions, plans, stories, and photo assistance.')
card(44, 174, 425, 248, 'Actual SDK integration',
     'getAI() + GoogleAIBackend\ngetGenerativeModel()\ngenerateContent()\n\nAll four inference modes are supported. Device preparation includes download progress and cached model sessions.')
card(489, 174, 427, 248, 'Source reporting & consent',
     'Prefer on-device inference where supported. Cloud fallback requires explicit caregiver consent.\n\nResponses show the SDK-reported source. Local rule-based fallbacks are labeled as non-generative.')
rect(44, 438, 872, 45, '#E8F3EF', 9)
text('Verified: live cloud replies and App Check token acquisition. On-device inference still needs compatible-hardware validation.', 59, 448, 842, 13, TEAL, True, 30)
finish()

# 5 — architecture
page(5, 'Architecture & dependencies', 'Two local capabilities. One explicit cloud boundary.',
     'Ionic React + TypeScript + Vite + Zustand; Firebase supplies the hosted backend.')
card(44, 181, 270, 217, '1  Local input & review',
     'Speech or typed care notes\nSelected JPEG/PNG photos\n\nMediaPipe EfficientDet Lite runs vision detection locally. Private journals remain in browser storage.')
card(345, 181, 270, 217, '2  Hybrid AI routing',
     'Firebase AI Logic checks mode and consent.\n\nOn-device AI needs supported desktop Chrome and model preparation. Camera detection is a separate local model.')
card(646, 181, 270, 217, '3  Firebase services',
     'Authentication + Firestore\nStorage + Cloud Functions\nHosting + App Check\n\nConsented cloud inference uses the Gemini Developer API through Firebase AI Logic.')
text('→', 320, 263, 24, 24, CORAL, True)
text('→', 620, 263, 24, 24, CORAL, True)
text('Local-first care writes and a retryable sync queue support intermittent connectivity.', 48, 439, 864, 16, TEAL, True)
finish()

# 6 — privacy and boundaries
page(6, 'Privacy & honest scope', 'Trust depends on visible boundaries.',
     'The prototype makes its limits explicit; it does not claim clinical or regulatory certification.')
card(44, 175, 426, 292, 'Implemented choices',
     'Cloud AI starts off and requires opt-in.\n\nPrivate health journals stay local and out of cloud sync. Browser storage is not an encrypted clinical record.\n\nFamily roles and backend rules restrict access.\n\nIncident images remain local; voice transcription has a separate consent control.')
card(490, 175, 426, 292, 'Current limitations',
     'Detection can miss hazards and produce false positives; it cannot guarantee safety.\n\nCaregiver invitations store pending requests; email and redemption are not implemented.\n\nNative iOS/Android hybrid inference is not validated.\n\nWispr Flow external dictation is supported; its API path is not claimed as verified.')
finish()

# 7 — reliability
page(7, 'Reliability & evidence', 'A useful AI feature needs a complete waiting state.',
     'Latest validation: 29 November 2026. Automated checks and live evidence are reported separately.')
rect(44, 170, 220, 130, TEAL, 12)
text('51', 65, 184, 178, 45, '#FFFFFF', True, 70)
text('automated tests passed', 65, 251, 180, 13, '#FFFFFF', max_height=22)
card(284, 170, 303, 130, 'Checks passed',
     'TypeScript, lint, production build, and Chrome browser smoke checks.')
card(607, 170, 309, 130, 'Live evidence',
     'Cloud replies verified on the hosted app and Docker demo; App Check exchange returned HTTP 200.')
card(44, 311, 426, 151, 'Consistent AI interactions',
     'Up to 60 seconds for AI actions, immediate loaders, a longer-wait message, Cancel, retry, and formatted Markdown responses.')
card(490, 311, 426, 151, 'Meaningful test boundaries',
     'Tests cover cancellation, privacy routing, family isolation, sync, and navigation. SDK mocks and synthetic camera tests do not establish model accuracy.')
finish()

# 8 — demo
page(8, 'Live demo & open source', 'Try the core workflow in a few minutes.',
     'Use fictional information. Demo mode does not require a new account.')
card(44, 171, 278, 220, '01  Launch demo',
     'Open the hosted app and choose Launch Hackathon Demo Mode.\n\nExplore the synthetic child profiles, care timeline, and daily routines.')
card(341, 171, 278, 220, '02  Review a care note',
     'In Speak & Care, type a note or load the demo sentence.\n\nExtract records, review or edit them, save, and inspect the timeline.')
card(638, 171, 278, 220, '03  Ask a real question',
     'Enable Allow cloud AI when needed, then ask for a 15-minute calm bedtime activity.\n\nCheck the response source; use Settings for explicit AI verification.')
link('LIVE APP  /  kidcare-8aad3.web.app', APP, 47, 418, 865, size=16)
link('PUBLIC SOURCE  /  github.com/fairpirate/kidcare', REPO, 47, 449, 865, size=15)
link('MIT license recognized by GitHub; complete LICENSE in repository root.', REPO+'/blob/main/LICENSE', 47, 478, 865, size=11)
finish()

# 9 — proposed rollout
page(9, 'Launch plan', 'Validate on the web, then expand deliberately.',
     'Proposed next steps; these are plans, not reported traction, committed dates, or measured outcomes.')
card(44, 176, 278, 255, 'Next  /  Caregiver pilot',
     'Recruit a small opt-in group using synthetic data first.\n\nObserve care-log completion, review corrections, accessibility, and handoff clarity.\n\nValidate on-device inference on compatible desktop hardware.')
card(341, 176, 278, 255, 'Then  /  Harden the MVP',
     'Improve device and language coverage, sync reliability, and error recovery.\n\nComplete invitation and retention workflows.\n\nEvaluate detection under varied lighting and camera placement.')
card(638, 176, 278, 255, 'Later  /  Explore growth',
     'Validate native integrations before claiming mobile support.\n\nExplore optional paid cloud features and caregiver-organization pilots.\n\nBusiness model and pricing remain hypotheses to test.')
text('Track task completion, record corrections, AI latency/error rates, and repeat caregiver use.', 48, 451, 864, 14, TEAL, True)
finish()

# 10 — close
page(10, 'The ask', 'Help us make everyday care easier to share.',
     'KidsCare AI turns everyday notes into reviewed records and practical, source-labeled AI assistance.')
card(44, 180, 426, 230, 'What we need next',
     'Parents and caregivers for usability feedback.\n\nCompatible desktop devices for live on-device verification.\n\nTechnical feedback on accessibility, family data workflows, and the hybrid AI experience.')
card(490, 180, 426, 230, 'What is ready today',
     'A deployed web prototype with synthetic demo mode.\n\nVerified cloud AI, local vision integration, explicit consent, and reviewable outputs.\n\nPublic source with an MIT license and reproducible checks.')
link('TRY KIDSCARE AI  →  kidcare-8aad3.web.app', APP, 48, 443, 862, size=18)
text('Intelligent care. Safer surroundings. Happier childhood.', 48, 480, 862, 14, MUTED)
finish()

c.save()
print(f'Wrote {OUT} ({TOTAL} slides)')
