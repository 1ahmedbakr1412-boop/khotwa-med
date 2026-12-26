"""Generates public/sample.pdf — a demo PT lecture used to test Khotwa end-to-end."""
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
from reportlab.lib import colors

styles = getSampleStyleSheet()
H = ParagraphStyle("H", parent=styles.Heading1, fontSize=17, leading=21, textColor=colors.HexColor("#144037"))
H2 = ParagraphStyle("H2", parent=styles.Heading2, fontSize=13, leading=16, textColor=colors.HexColor("#1a5f4f"), spaceBefore=14)
B = ParagraphStyle("B", parent=styles.BodyText, fontSize=11, leading=15.5, alignment=TA_LEFT, spaceAfter=6)
CAP = ParagraphStyle("CAP", parent=styles.BodyText, fontSize=9, leading=12, textColor=colors.HexColor("#555555"))

def p(text, style=B): return Paragraph(text, style)
def bullets(items):
    return [p(f"•&nbsp;&nbsp;{t}") for t in items]

story = []
story.append(p("Physical Therapy Rehabilitation after Stroke", H))
story.append(p("Sample Lecture — Neurological Physiotherapy (built-in test file for Khotwa Med)", CAP))
story.append(HRFlowable(width="100%", color=colors.HexColor("#1e7661")))
story.append(Spacer(1, 8))

story.append(p("Learning Objectives", H2))
story += bullets([
    "After this lecture the student will be able to describe the main impairments after stroke.",
    "The student will be able to perform a standard physiotherapy assessment after stroke.",
    "The student will be able to select appropriate interventions and state the precautions.",
])

story.append(p("Introduction to Stroke", H2))
story.append(p("Stroke is a sudden loss of brain function caused by interruption of blood flow to part of the brain. It is one of the most common causes of long-term disability in adults. The site and size of the lesion determine which functions are lost, so two patients with stroke can look very different. Early rehabilitation is important because recovery is fastest in the first weeks and months after the stroke."))
story.append(p("Physiotherapists focus on the impairments that limit activity: weakness, abnormal muscle tone, loss of balance, sensory loss and poor coordination. Hemiplegia means weakness or paralysis on one side of the body. The goal of rehabilitation is to restore the highest possible level of function in daily activities."))

story.append(p("Assessment in Physiotherapy", H2))
story.append(p("Assessment must come before treatment. A complete assessment includes the medical history, the patient's medications, and any comorbidities such as diabetes or heart disease. Muscle tone is assessed because spasticity is an abnormal increase in muscle tone that resists passive movement. Range of motion is measured with a goniometer and compared with the unaffected side. Muscle strength is tested on the Medical Research Council scale from 0 (no contraction) to 5 (normal power). Balance is assessed in sitting, standing and walking, for example with the Berg Balance Scale."))
story.append(p("Figure 1: Standard assessment sequence after stroke — history, tone, range of motion, strength, balance, gait and functional activities."))
story.append(p("The physiotherapist must also screen for dysphagia and aspiration risk before giving oral exercises or food. Assessment results are documented so progress can be measured at review. A key rule: never start a modality you have not assessed for, because contraindications may be present."))

story.append(p("Comparison of Muscle Tone after Stroke", H2))
t = Table([
    ["Feature", "Hypotonia", "Spasticity"],
    ["Muscle tone", "Reduced resistance to passive movement", "Increased resistance, velocity-dependent"],
    ["Typical timing", "Early flaccid stage after stroke", "Develops over days to weeks"],
    ["Effect on movement", "Weak, floppy limb; poor postural control", "Stiff limb; flexor synergy pattern"],
    ["PT focus", "Activation, positioning, weight bearing", "Slow stretch, positioning, task practice"],
], colWidths=[3.4*cm, 6.2*cm, 6.2*cm])
t.setStyle(TableStyle([
    ("BACKGROUND", (0,0), (-1,0), colors.HexColor("#1a5f4f")),
    ("TEXTCOLOR", (0,0), (-1,0), colors.white),
    ("GRID", (0,0), (-1,-1), 0.5, colors.HexColor("#9db8ae")),
    ("FONTSIZE", (0,0), (-1,-1), 9),
    ("VALIGN", (0,0), (-1,-1), "TOP"),
    ("ROWBACKGROUNDS", (0,1), (-1,-1), [colors.white, colors.HexColor("#effaf7")]),
]))
story.append(t)
story.append(p("Table 1: Comparison of hypotonia and spasticity after stroke."))
story.append(p("Table 2 (below in your notes) is a reminder that tone changes over time — the same patient is reassessed at every session because the plan must change with the patient."))

story.append(p("Treatment and Interventions", H2))
story.append(p("First, positioning and shoulder care come before walking practice in a patient with hemiplegia. Then, task-specific training is used: the patient repeatedly practices real movements such as sit-to-stand, reaching and stepping. Next, balance training progresses from sitting, to standing with support, to standing without support, and finally to walking. Strength training uses progressive resistance within the patient's tolerance. Gait training may include treadmill training or an ankle-foot orthosis when foot drop is present."))
story.append(p("Repetitive, meaningful practice drives neuroplasticity, which is the brain's ability to reorganise after injury. Short frequent sessions are usually better than one long exhausting session. Family education is essential, because most practice happens at home between sessions."))
story.append(p("Aspirin 75 mg daily is commonly prescribed after ischaemic stroke (verify dose against current local guidelines)."))

story.append(p("Precautions and Red Flags", H2))
story.append(p("Precautions: avoid strong stretch of a spastic muscle, protect the hemiplegic shoulder during transfers, and check skin integrity daily in patients who cannot move. Monitor blood pressure and stop the session if the patient reports chest pain, severe breathlessness or dizziness."))
story.append(p("Red flags — stop treatment and refer immediately: sudden worsening weakness, new speech disturbance, reduced consciousness, chest pain, or signs of aspiration such as coughing during swallowing with fever. These may indicate a new stroke, a cardiac event or chest infection. Always document and communicate with the medical team the same day."))
story.append(p("Contraindications to electrotherapy include a pacemaker and active infection at the treatment site. When in doubt, do not apply the modality and seek senior advice."))

story.append(p("Prognosis and Summary", H2))
story.append(p("Prognosis depends on the size and site of the lesion, the patient's age, comorbidities and the intensity of early rehabilitation. Most functional recovery occurs in the first three to six months, although gains can continue afterwards. The key message of this lecture: assess thoroughly, treat the activity that matters to the patient, progress gradually, and watch for red flags."))
story.append(p("High-yield point: tone, strength, balance and gait must all be reassessed regularly — a rehabilitation plan written once and never changed is a common student mistake. This lecture follows the 2012 national stroke protocol summary for teaching purposes."))

doc = SimpleDocTemplate("public/sample.pdf", pagesize=A4, leftMargin=2*cm, rightMargin=2*cm, topMargin=1.8*cm, bottomMargin=1.8*cm,
                        title="Sample Lecture: PT Rehabilitation after Stroke", author="Khotwa Med demo")
doc.build(story)
print("OK → public/sample.pdf")
