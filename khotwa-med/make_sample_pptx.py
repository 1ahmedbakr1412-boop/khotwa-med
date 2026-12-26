"""Generates public/sample.pptx — demo PowerPoint twin of sample.pdf for testing Khotwa."""
from pptx import Presentation
from pptx.util import Inches, Pt

prs = Presentation()
blank = prs.slide_layouts[6] if len(prs.slide_layouts) > 6 else prs.slide_layouts[1]

def textbox(slide, text, top, size=20, bold=False, left=0.6, width=11.8, height=1.2):
    box = slide.shapes.add_textbox(Inches(left), Inches(top), Inches(width), Inches(height))
    tf = box.text_frame
    tf.word_wrap = True
    lines = text.split("\n")
    tf.text = lines[0]
    for extra in lines[1:]:
        tf.add_paragraph().text = extra
    for p in tf.paragraphs:
        p.font.size = Pt(size)
        p.font.bold = bold
    return box

def bullets(slide, items, top=1.7, size=20):
    box = slide.shapes.add_textbox(Inches(0.7), Inches(top), Inches(11.8), Inches(4.5))
    tf = box.text_frame
    tf.word_wrap = True
    tf.text = items[0]
    for it in items[1:]:
        tf.add_paragraph().text = it
    for p in tf.paragraphs:
        p.font.size = Pt(size)
    return box

# 1 — Title
s = prs.slides.add_slide(blank)
textbox(s, "Physical Therapy Rehabilitation after Stroke", 1.2, size=36, bold=True)
textbox(s, "Neurological Physiotherapy — Sample Lecture (built-in test file for Khotwa Med)", 2.6, size=20)

# 2 — Objectives
s = prs.slides.add_slide(blank)
textbox(s, "Learning Objectives", 0.5, size=32, bold=True)
bullets(s, [
    "After this lecture the student will be able to describe the main impairments after stroke.",
    "The student will be able to perform a standard physiotherapy assessment after stroke.",
    "The student will be able to select appropriate interventions and state the precautions.",
], top=1.8)

# 3 — Introduction
s = prs.slides.add_slide(blank)
textbox(s, "Introduction to Stroke", 0.5, size=32, bold=True)
bullets(s, [
    "Stroke is a sudden loss of brain function caused by interruption of blood flow to part of the brain.",
    "It is one of the most common causes of long-term disability in adults.",
    "The site and size of the lesion determine which functions are lost.",
    "Early rehabilitation is important because recovery is fastest in the first weeks and months.",
    "Hemiplegia means weakness or paralysis on one side of the body.",
], top=1.8)

# 4 — Assessment (+ speaker notes)
s = prs.slides.add_slide(blank)
textbox(s, "Assessment in Physiotherapy", 0.5, size=32, bold=True)
bullets(s, [
    "Assessment must come before treatment: history, medications and comorbidities.",
    "Muscle tone is assessed because spasticity is an abnormal increase in muscle tone that resists passive movement.",
    "Range of motion is measured with a goniometer and compared with the unaffected side.",
    "Muscle strength is tested on the Medical Research Council scale from 0 (no contraction) to 5 (normal power).",
    "Balance is assessed in sitting, standing and walking, for example with the Berg Balance Scale.",
    "Figure 1: Standard assessment sequence after stroke — history, tone, range of motion, strength, balance, gait and functional activities.",
], top=1.8)
s.notes_slide.notes_text_frame.text = "Remind students: never start a modality you have not assessed for, because contraindications may be present."

# 5 — Comparison table
s = prs.slides.add_slide(blank)
textbox(s, "Comparison of Muscle Tone after Stroke", 0.5, size=32, bold=True)
rows = [
    ["Feature", "Hypotonia", "Spasticity"],
    ["Muscle tone", "Reduced resistance to passive movement", "Increased resistance, velocity-dependent"],
    ["Typical timing", "Early flaccid stage after stroke", "Develops over days to weeks"],
    ["Effect on movement", "Weak, floppy limb; poor postural control", "Stiff limb; flexor synergy pattern"],
    ["PT focus", "Activation, positioning, weight bearing", "Slow stretch, positioning, task practice"],
]
gt = s.shapes.add_table(len(rows), 3, Inches(0.6), Inches(1.8), Inches(12.1), Inches(3.4)).table
for r, row in enumerate(rows):
    for c, val in enumerate(row):
        cell = gt.cell(r, c)
        cell.text = val
        for p in cell.text_frame.paragraphs:
            p.font.size = Pt(16)
            p.font.bold = r == 0
textbox(s, "Table 1: Comparison of hypotonia and spasticity after stroke. Tone changes over time — reassess at every session.", 5.5, size=16)

# 6 — Treatment steps
s = prs.slides.add_slide(blank)
textbox(s, "Treatment and Interventions", 0.5, size=32, bold=True)
bullets(s, [
    "First, positioning and shoulder care come before walking practice in a patient with hemiplegia.",
    "Then, task-specific training is used: repeated practice of real movements such as sit-to-stand, reaching and stepping.",
    "Next, balance training progresses from sitting, to standing with support, to standing without support, and finally to walking.",
    "Strength training uses progressive resistance within the patient's tolerance.",
    "Gait training may include treadmill training or an ankle-foot orthosis when foot drop is present.",
    "Repetitive, meaningful practice drives neuroplasticity, which is the brain's ability to reorganise after injury.",
], top=1.8)

# 7 — Precautions and red flags
s = prs.slides.add_slide(blank)
textbox(s, "Precautions and Red Flags", 0.5, size=32, bold=True)
bullets(s, [
    "Precautions: avoid strong stretch of a spastic muscle, protect the hemiplegic shoulder during transfers, and check skin integrity daily.",
    "Monitor blood pressure and stop the session if the patient reports chest pain, severe breathlessness or dizziness.",
    "Red flags — stop treatment and refer immediately: sudden worsening weakness, new speech disturbance, reduced consciousness, chest pain, or signs of aspiration.",
    "These may indicate a new stroke, a cardiac event or chest infection. Always document and inform the medical team the same day.",
    "Aspirin 75 mg daily is commonly prescribed after ischaemic stroke (verify dose against current local guidelines).",
], top=1.8)

prs.save("public/sample.pptx")
print("OK → public/sample.pptx, slides:", len(prs.slides._sldIdLst))
