# Business Model — SahhaAI

**There is no business model. That is the point.**

SahhaAI is a public good for healthcare in neglected, disconnected regions. It is free and open source (Apache-2.0), forever.

## Lean canvas (the "non-profit" version)

| Block | SahhaAI |
|---|---|
| **Problem** | Clinics in isolated zones have no internet, no specialist on-site, and cannot legally/ethically upload patient images to the cloud. |
| **Customer** | Rural nurses, community health workers, NGOs, field clinics — first in Morocco (Merzouga, High Atlas, deep south), then any low-connectivity region. |
| **Solution** | On-device VLM + segmentation for wound/injury assessment, with care steps, locally-available materials, and red-flag triage in 4 languages. |
| **Unique value** | 100% offline, 100% private, 100% free. Runs from a browser tab *or* a Mac. No cloud cost to anyone. |
| **Channels** | QR codes in clinics & nursing schools, GitHub, Moroccan AI community, NGO partnerships. |
| **Revenue** | **$0 by design.** No ads, no data, no paywall. |
| **Cost** | ~$0 to operate — inference runs on the user's device. Optional Vercel hosting is free-tier. Only real cost is volunteer/maintainer time. |
| **Metrics** | # clinics reached, # offline installs, # languages, # community contributors, clinician sign-offs on protocols. |
| **Unfair advantage** | Open source + privacy-by-architecture + Darija/field-grounded content that big-tech medical AI ignores. |

## Why free & open source

1. **Health equity.** The people who need this most cannot pay. A paywall would defeat the mission.
2. **Trust.** Open weights + open code = auditable safety. Critical for medical use.
3. **Resilience.** Forkable by any region/NGO; no single point of failure, no vendor lock-in.
4. **Community.** Built *with* and *for* the Moroccan AI community, not extracted from it.

## Sustainability (without revenue)

- Community maintainership (GitHub).
- Grants / NGO / university partnerships for clinical validation and translation.
- In-kind: clinicians review protocols; volunteers add languages and local-material data.
- Zero marginal cost: each new user brings their own compute.

## What success looks like

Not ARR. **Wounds treated correctly in places a cloud model never reached.**

— *Jad Tounsi El Azzouzi*
