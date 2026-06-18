# Safety & Responsible Use — SahhaAI

**SahhaAI is decision support for trained health workers. It is NOT a doctor and NOT a diagnosis.**

## Intended use
- Assist a **trained nurse / community health worker** in a low-connectivity setting.
- Suggest wound-care steps, locally-available materials, and **red-flag triage**.
- Help communicate with patients across French / Arabic / Darija / English.

## NOT intended for
- Autonomous diagnosis or treatment without a human in the loop.
- Replacing emergency services or specialist referral.
- Self-treatment by untrained patients for serious injuries.

## Built-in safety design
- Every protocol ships **RED FLAGS** → explicit "STOP and evacuate" rules.
- Output is capped and framed as a suggestion, never a verdict.
- A disclaimer is shown on every screen and every CLI run.
- Conservative defaults: when in doubt, the guidance escalates to "go to a health center."

## Model limitations
- Small VLMs can be **wrong or hallucinate**. Treat output as a prompt for the nurse's own judgment.
- Image quality, lighting, and framing strongly affect results.
- Segmentation is approximate; it highlights, it does not measure clinically.
- Not validated as a medical device. **Not CE/FDA cleared.**

## Privacy
- All inference is **on-device**. No image, text, or result is uploaded.
- No analytics, no accounts, no tracking.
- Hosting (Vercel) serves only static assets; it never receives patient data.

## For deployers
- Have a **licensed clinician review** protocols before field use in your region.
- Localize materials and red flags to local standards of care.
- Pair with a clear escalation/evacuation path.

## Emergency principle
> Life-threatening signs (spurting blood, unconsciousness, large/airway burns, shock): **stabilize and evacuate immediately.** Do not wait on the app.

— *Jad Tounsi El Azzouzi*
