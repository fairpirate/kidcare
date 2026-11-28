#!/usr/bin/env python3
"""Generate a KidsCare AI pitch deck PDF.

Covers: the problem, your users, what it depends on, and the launch plan.
Output: /Users/sankarganesh/projects/babycare/KidsCare_AI_Pitch_Deck.pdf
"""

from reportlab.lib.pagesizes import letter, landscape
from reportlab.lib.units import inch
from reportlab.lib.colors import HexColor, white
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER
from reportlab.platypus import (
    BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer,
    Table, TableStyle, PageBreak, NextPageTemplate,
)

PAGE_W, PAGE_H = landscape(letter)  # 792 x 612 pt

PRIMARY   = HexColor("#0B5563")
PRIMARY_D = HexColor("#073B44")
ACCENT    = HexColor("#E8675C")
LIGHT     = HexColor("#F2F6F7")
TEXT      = HexColor("#1F2A33")
MUTED     = HexColor("#6B7A82")
LINE      = HexColor("#D8E2E4")

MARGIN = 0.62 * inch
CONTENT_W = PAGE_W - 2 * MARGIN

def st(name, **kw):
    base = dict(fontName="Helvetica", fontSize=11, leading=15, textColor=TEXT,
                alignment=TA_LEFT, spaceAfter=6)
    base.update(kw)
    return ParagraphStyle(name, **base)

S_COVER_TITLE   = st("cover_title", fontName="Helvetica-Bold", fontSize=40, leading=46, textColor=white, alignment=TA_CENTER, spaceAfter=10)
S_COVER_SUB     = st("cover_sub", fontSize=17, leading=23, textColor=HexColor("#CFE8EC"), alignment=TA_CENTER, spaceAfter=4)
S_COVER_TAG     = st("cover_tag", fontName="Helvetica-Bold", fontSize=13, leading=18, textColor=ACCENT, alignment=TA_CENTER, spaceAfter=18)
S_COVER_META    = st("cover_meta", fontSize=10.5, leading=15, textColor=HexColor("#9FD4DB"), alignment=TA_CENTER)

S_H1 = st("h1", fontName="Helvetica-Bold", fontSize=23, leading=28, textColor=PRIMARY, spaceBefore=2, spaceAfter=10)
S_H1_SEC = st("h1_sec", fontName="Helvetica-Bold", fontSize=15, leading=19, textColor=white, spaceAfter=0)
S_BODY = st("body", fontSize=11.5, leading=16.5, spaceAfter=7)
S_BULLET = st("bullet", fontSize=11.5, leading=16.5, leftIndent=16, firstLineIndent=-16, spaceAfter=5)
S_SMALL = st("small", fontSize=9.5, leading=13, textColor=MUTED, spaceAfter=4)
S_CAP = st("cap", fontName="Helvetica-Bold", fontSize=9, leading=12, textColor=MUTED, spaceAfter=3)
S_CELL = st("cell", fontSize=10, leading=13.5, spaceAfter=0)
S_CELL_B = st("cell_b", fontName="Helvetica-Bold", fontSize=10, leading=13.5, textColor=PRIMARY_D, spaceAfter=0)
S_CELL_W = st("cell_w", fontName="Helvetica-Bold", fontSize=10.5, leading=14, textColor=white, spaceAfter=0)

def cover_page(canvas, doc):
    canvas.saveState()
    canvas.setFillColor(PRIMARY)
    canvas.rect(0, PAGE_H - 2.15 * inch, PAGE_W, 2.15 * inch, stroke=0, fill=1)
    canvas.setFillColor(ACCENT)
    canvas.rect(0, PAGE_H - 2.22 * inch, PAGE_W, 0.07 * inch, stroke=0, fill=1)
    canvas.setFillColor(PRIMARY_D)
    canvas.rect(0, 0, PAGE_W, 1.05 * inch, stroke=0, fill=1)
    canvas.setFillColor(ACCENT)
    canvas.rect(0, 1.05 * inch, PAGE_W, 0.05 * inch, stroke=0, fill=1)

    canvas.setFillColor(white)
    canvas.setFont("Helvetica-Bold", 20)
    canvas.drawCentredString(PAGE_W / 2, PAGE_H - 1.28 * inch, "KidsCare AI")
    canvas.setFont("Helvetica", 11.5)
    canvas.setFillColor(HexColor("#9FD4DB"))
    canvas.drawCentredString(PAGE_W / 2, PAGE_H - 1.58 * inch, "Intelligent care. Safer surroundings. Happier childhood.")

    canvas.setFillColor(HexColor("#CFE8EC"))
    canvas.setFont("Helvetica", 11)
    canvas.drawCentredString(PAGE_W / 2, 0.62 * inch, "Voice-first \u2022 Privacy-respecting \u2022 Hybrid-AI childcare assistant")
    canvas.setFont("Helvetica", 9.5)
    canvas.drawCentredString(PAGE_W / 2, 0.42 * inch, "For parents and caregivers of children aged 1\u201310 years")
    canvas.setFillColor(white)
    canvas.setFont("Helvetica", 9)
    canvas.drawCentredString(PAGE_W / 2, 0.22 * inch, "Pitch Deck  \u2022  KidsCare AI  \u2022  Ionic React, Firebase, MediaPipe & Wispr Flow")
    canvas.restoreState()

def deck_page(canvas, doc):
    canvas.saveState()
    canvas.setFillColor(PRIMARY)
    canvas.rect(0, PAGE_H - 0.52 * inch, PAGE_W, 0.52 * inch, stroke=0, fill=1)
    canvas.setFillColor(ACCENT)
    canvas.rect(0, PAGE_H - 0.57 * inch, PAGE_W, 0.05 * inch, stroke=0, fill=1)
    canvas.setFillColor(white)
    canvas.setFont("Helvetica-Bold", 10.5)
    canvas.drawString(MARGIN, PAGE_H - 0.34 * inch, "KIDSCARE AI  \u2022  PITCH DECK")
    canvas.setFont("Helvetica", 9)
    canvas.setFillColor(HexColor("#CFE8EC"))
    canvas.drawRightString(PAGE_W - MARGIN, PAGE_H - 0.34 * inch, "Problem  \u2022  Users  \u2022  Dependencies  \u2022  Launch Plan")
    canvas.setStrokeColor(LINE)
    canvas.setLineWidth(0.6)
    canvas.line(MARGIN, 0.5 * inch, PAGE_W - MARGIN, 0.5 * inch)
    canvas.setFillColor(MUTED)
    canvas.setFont("Helvetica", 8)
    canvas.drawString(MARGIN, 0.36 * inch, "Assistive childcare tool \u2014 not a replacement for adult supervision. Not a medical device.")
    canvas.drawRightString(PAGE_W - MARGIN, 0.36 * inch, f"Page {doc.page}")
    canvas.restoreState()

def bullets(items, style=S_BULLET):
    return [Paragraph(f"•  {t}", style) for t in items]

def section_header(text):
    t = Table([[Paragraph(text, S_H1_SEC)]], colWidths=[CONTENT_W])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), PRIMARY),
        ("LEFTPADDING", (0, 0), (-1, -1), 14),
        ("RIGHTPADDING", (0, 0), (-1, -1), 14),
        ("TOPPADDING", (0, 0), (-1, -1), 9),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 9),
    ]))
    return t

def data_table(header, rows, col_widths, align_center_cols=()):
    data = [[Paragraph(h, S_CELL_W) for h in header]] + [
        [Paragraph(c, S_CELL_B if i == 0 else S_CELL) for i, c in enumerate(row)]
        for row in rows
    ]
    t = Table(data, colWidths=col_widths, repeatRows=1)
    style = [
        ("BACKGROUND", (0, 0), (-1, 0), PRIMARY),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [white, LIGHT]),
        ("GRID", (0, 0), (-1, -1), 0.5, LINE),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]
    for c in align_center_cols:
        style.append(("ALIGN", (c, 0), (c, -1), "CENTER"))
    t.setStyle(TableStyle(style))
    return t

story = []

# ================= COVER =================
story.append(Spacer(1, 0.5 * inch))
story.append(Paragraph("KidsCare AI", S_COVER_TITLE))
story.append(Paragraph("A voice-first, privacy-respecting, hybrid-AI childcare assistant "
                       "and supervised safety companion for families.", S_COVER_SUB))
story.append(Paragraph("Speak, Care, Protect & Grow", S_COVER_TAG))
story.append(Paragraph("Problem  \u2022  Users  \u2022  Dependencies  \u2022  Launch Plan", S_COVER_META))
story.append(Spacer(1, 0.25 * inch))
story.append(Paragraph("Ionic React  \u2022  Firebase  \u2022  Firebase AI Logic Hybrid SDK  \u2022  MediaPipe Tasks Vision  \u2022  Wispr Flow", S_COVER_META))
story.append(NextPageTemplate("deck"))
story.append(PageBreak())

# ================= THE PROBLEM =================
story.append(section_header("1  The Problem"))
story.append(Spacer(1, 12))
story.append(Paragraph(
    "Caring for a child aged 1\u201310 is rewarding\u2014and relentless. Feeding, sleep, hygiene, "
    "learning, safety, and health records are scattered across paper notes, messaging apps, and memory. "
    "Modern families need one trusted place that works while their hands are full.", S_BODY))
story.append(Paragraph("Today\u2019s gaps:", S_BODY))
story.extend(bullets([
    "<b>Fragmented routines.</b> Meals, naps, medicines, and activities are logged inconsistently\u2014often forgotten until bedtime.",
    "<b>Safety blind spots.</b> Toddlers move fast. Standard baby monitors are audio-only; cloud cameras raise privacy questions and cost a premium.",
    "<b>Logging friction.</b> Typing entries mid-caregiving is impractical. Voice-first logging barely exists outside generic assistants.",
    "<b>Caregiver coordination.</b> Parents, grandparents, and nannies have no shared, role-based view of the child\u2019s day.",
    "<b>Child-data privacy risk.</b> Photos and health notes are routinely uploaded to cloud AI without clear consent or on-device safeguards.",
]))
story.append(Paragraph(
    "KidsCare AI closes these gaps: a privacy-by-design, voice-first assistant that logs care by speaking, "
    "watches play areas locally with on-device camera AI, and keeps the whole caregiving circle in sync\u2014"
    "without treating a phone as a substitute for adult supervision.", S_BODY))

# ================= YOUR USERS =================
story.append(section_header("2  Your Users"))
story.append(Spacer(1, 12))
story.append(Paragraph("Primary users: parents and caregivers of children aged 1\u201310.", S_BODY))

story.append(Paragraph("Key personas", S_CAP))
story.append(data_table(
    ["Persona", "Who", "What they need", "How KidsCare AI helps"],
    [
        ["Maya, 34", "Working mother of two (ages 3 & 7), dual-income family",
         "One place to log meals, naps, and medicines; shared visibility with her partner",
         "Voice-first \u201cSpeak & Care\u201d logging, shared family dashboard, routine reminders"],
        ["Arun & Priya", "Parents of a 2-year-old, first-time parents",
         "Peace of mind when the child plays in another room; no cloud privacy risk",
         "Local camera monitoring with parent-drawn safe/restricted zones; on-device AI only"],
        ["Ramesh, 58", "Grandparent / authorized caregiver",
         "Simple way to log what he did with the child and flag concerns to parents",
         "Role-based access (authorized_caregiver), simple manual + voice logging"],
        ["Lin, 29", "Nanny caring for an 18-month-old",
         "Fast, low-friction activity logging during the day; end-of-day summary for parents",
         "Quiet-hours-aware voice announcements, caregiver summaries, daily timeline"],
    ],
    col_widths=[0.92 * inch, 1.85 * inch, 2.05 * inch, 1.70 * inch],
))
story.append(Spacer(1, 10))

story.append(Paragraph("User segments by child age", S_CAP))
story.append(data_table(
    ["Segment", "Focus", "Relevant KidsCare AI features"],
    [
        ["1\u20132 years (toddler)", "Safety, feeding, sleep",
         "Guardian camera monitoring, sleep charts, allergy-filtered meal suggestions, safety-only voice mode"],
        ["3\u20135 years (preschool)", "Routines, learning, play",
         "Smart daily routines, screen-free learning activities, multilingual stories (EN / TA / HI)"],
        ["6\u201310 years (school age)", "Independence, health, habits",
         "Health journal, appointment & medication tracking, positive stories, shared caregiver insights"],
    ],
    col_widths=[1.55 * inch, 1.55 * inch, 3.42 * inch],
))

# ================= WHAT IT DEPENDS ON =================
story.append(section_header("3  What It Depends On"))
story.append(Spacer(1, 12))

story.append(Paragraph("Core technical stack", S_CAP))
story.append(data_table(
    ["Dependency", "Role in the product"],
    [
        ["Firebase (Auth, Firestore, Storage)", "User accounts, multi-family sync, offline persistence, and security rules"],
        ["Firebase AI Logic Hybrid SDK", "Hybrid AI with PREFER_ON_DEVICE / ONLY_ON_DEVICE modes; private health journal is on-device only"],
        ["MediaPipe Tasks Vision (EfficientDet lite0)", "Local, in-browser camera object detection for Guardian play-area monitoring"],
        ["Ionic React + Capacitor", "Single codebase running on the web, iOS, and Android"],
        ["Browser Speech Recognition + Wispr Flow", "Voice-first logging in en-IN / ta-IN / hi-IN, plus optional Wispr Flow dictation"],
        ["Device hardware (camera, mic, storage, battery)", "Adaptive frame sampling, battery-saving mode, local-first storage with cloud sync when online"],
    ],
    col_widths=[2.35 * inch, 4.17 * inch],
))
story.append(Spacer(1, 10))

story.append(Paragraph("Human & trust dependencies", S_CAP))
story.extend(bullets([
    "<b>Consent.</b> Camera monitoring, incident photo capture, cloud uploads, face-blur settings, and voice transcription all require explicit parent consent (ConsentState).",
    "<b>Adult supervision.</b> KidsCare AI is assistive\u2014it cannot guarantee safety or replace a responsible adult. Every screen carries a safety disclaimer.",
    "<b>Connectivity.</b> Core features work offline-first (LocalStorage + sync queue); cloud AI fallback and multi-device sync need Wi-Fi or cellular.",
]))
story.append(Spacer(1, 4))

story.append(Paragraph("Regulatory & compliance context", S_CAP))
story.extend(bullets([
    "Children\u2019s privacy: designed around COPPA-style principles and the Indian DPDP Act context\u2014minimal collection, local-first sensitive data, parental control.",
    "Not a medical device: no diagnosis, treatment, or emergency-response claims; symptom/temperature journaling is informational only.",
    "Role-based access control: owner / parent / authorized_caregiver / read_only_caregiver with strict Firestore and Storage security rules.",
]))

# ================= LAUNCH PLAN =================
story.append(section_header("4  Launch Plan"))
story.append(Spacer(1, 12))

story.append(data_table(
    ["Phase", "Timeline", "Goal", "Key deliverables"],
    [
        ["Phase 1 \u2014 Closed beta", "Weeks 1\u20134",
         "Validate with 20\u201350 families",
         "Hackathon Demo Mode (no Firebase keys needed), core voice logging, local guardian monitoring, feedback loop"],
        ["Phase 2 \u2014 Public MVP", "Weeks 5\u20138",
         "Launch on web, iOS, and Android",
         "Firebase Auth + Firestore, multi-caregiver roles, routines & health journal, on-device-only AI mode"],
        ["Phase 3 \u2014 Scale features", "Months 3\u20136",
         "Differentiate on AI + voice",
         "Hybrid AI cloud tier, Wispr Flow integration, AI Photo Assistant, multilingual stories (EN/TA/HI)"],
        ["Phase 4 \u2014 Growth", "Months 6\u201312",
         "Reach and revenue",
         "Pediatric clinic / daycare partnerships, premium subscription tier, insights & analytics dashboard"],
    ],
    col_widths=[1.35 * inch, 0.95 * inch, 1.55 * inch, 2.67 * inch],
))
story.append(Spacer(1, 12))

story.append(Paragraph("Success metrics (first 12 months)", S_CAP))
story.extend(bullets([
    "5,000 active families; 40% month-over-month caregiver retention",
    "80% of care events logged via voice (Speak & Care)",
    "< 200 ms average on-device inference per frame in Guardian mode",
    "90%+ consent-rate on camera monitoring and photo capture (trust signal)",
]))
story.append(Spacer(1, 6))

story.append(Paragraph("Business model", S_CAP))
story.extend(bullets([
    "<b>Freemium.</b> Core routines, journal, and on-device guardian monitoring free.",
    "<b>Premium subscription.</b> Hybrid cloud AI, AI Photo Assistant, multi-child insights, extended video retention.",
    "<b>B2B2C.</b> Licensed accounts for pediatric clinics and daycare centers.",
]))

# ================= CLOSING =================
story.append(section_header("5  The Ask & Next Steps"))
story.append(Spacer(1, 12))
story.append(Paragraph(
    "KidsCare AI is built, offline-first, and privacy-by-design. With seed support we move from closed beta to "
    "a public MVP in eight weeks\u2014giving parents a voice-first way to care, protect, and grow with their children.", S_BODY))
story.append(Spacer(1, 10))
story.append(Paragraph("Ready to demo. Let\u2019s speak, care, protect & grow.",
                       st("closing", fontName="Helvetica-Bold", fontSize=13, leading=17, textColor=PRIMARY_D, alignment=TA_CENTER)))
story.append(Spacer(1, 14))
story.append(Paragraph(
    "Safety disclaimer: KidsCare AI is an assistive childcare tool, not a replacement for responsible adult supervision. "
    "AI may miss hazards or produce inaccurate observations. Camera monitoring cannot guarantee a child\u2019s safety. "
    "Not a medical device or emergency response system.", S_SMALL))

# ---------------------------------------------------------------------------
# Build
# ---------------------------------------------------------------------------
OUT = "/Users/sankarganesh/projects/babycare/KidsCare_AI_Pitch_Deck.pdf"

doc = BaseDocTemplate(
    OUT,
    pagesize=landscape(letter),
    leftMargin=MARGIN, rightMargin=MARGIN,
    topMargin=0.75 * inch, bottomMargin=0.7 * inch,
    title="KidsCare AI \u2014 Pitch Deck",
    author="KidsCare AI",
    subject="Pitch deck: problem, users, dependencies, launch plan",
)

cover_frame = Frame(MARGIN, 0.6 * inch, CONTENT_W, PAGE_H - 3.2 * inch, id="cover")
deck_frame = Frame(MARGIN, 0.75 * inch, CONTENT_W, PAGE_H - 1.6 * inch, id="deck")

doc.addPageTemplates([
    PageTemplate(id="cover", frames=[cover_frame], onPage=cover_page),
    PageTemplate(id="deck", frames=[deck_frame], onPage=deck_page),
])

doc.build(story)
print(f"Wrote {OUT}")
