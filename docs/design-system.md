# Tethx design direction

## Approved identity

- **Name:** Tethx, or TETHX in deliberate all-caps settings. Never Tetheex or Tethr.
- **Tagline:** One asset. One active claim.
- **Positioning:** open collateral coordination infrastructure on Solana for participating lenders, owners, custodians and independent verifiers. Warehouse receipts are the current prototype, not the whole product.
- **Mission:** make collateral commitments transparent, verifiable and interoperable.
- **Personality and voice:** precise, intelligent, trustworthy, sophisticated and transparent. Explain only implemented capabilities and state limitations plainly.
- **Primary sculpture:** the supplied copper and champagne interlocking ribbon, isolated at `public/brand/sculpture-isolated.png`. It represents an authorized commitment. Preserve its interlocking form; do not replace it with a generic chain icon.
- **Compact monogram and favicon:** the supplied T ribbon, isolated on genuine transparency at `public/brand/tethx-mark.png` and `app/icon.png`. Use at small sizes in app navigation and browser chrome. The transparent asset works on dark and light surfaces.
- **Logo usage:** pair the monogram with the exact Tethx wordmark set in Satoshi Medium, around weight 500, without a decorative full stop. Maintain clear space around the mark. Never stretch, recolor into blue, or place it on a busy low-contrast field.
- **Supporting materials:** warm copper, champagne, soft bronze, espresso brown and warm cream. Use these for physical depth and contrast rather than decorative gradients.
- **Spacing:** use an 8 px base rhythm with 16, 24, 40, 64 and 96 px steps; increase breathing room in editorial sections and keep forms compact.
- **Components:** functional application controls use General Sans, clear borders, visible focus states, restrained coral accents and explicit loading/error/empty states. Wallet addresses and code use a readable monospace face.
- **Motion:** movement must explain registration, commitment, conflict rejection and release. Keep animation subtle on first load, avoid scroll hijacking, and provide a static/reduced-motion fallback.
- **Terminology:** say collateral infrastructure, asset registry, registered assets, active commitments and public verification. Use warehouse receipt only for the current receipt-specific implementation and technical account. Never describe Tethx as a bank, lending marketplace or physical-inventory validator.
- **Limitations:** the devnet prototype verifies Tethx program state for an issuer-scoped registered identity. It does not independently establish legal title, external liens, physical inventory, or legal priority. The program is not independently audited.

All supplied images and videos are intentional references for the later website phase. This includes every typography poster, the Hematogenix, Labozen, Nestive and Cardee screenshots, and the attached animation videos. The earlier instruction to ignore three typography posters was corrected by the user. Study the strongest qualities of each reference and combine them into a distinct Tethx identity; do not directly copy a site.

## Typography and palette

- **Satoshi** is the primary display typeface for oversized editorial headlines.
- **General Sans** is the secondary typeface for body text, navigation, controls and the application interface.
- Use properly licensed font files. Do not silently substitute unrelated fonts.
- Warm blush `#F4C6C3`, soft coral `#E98E8A`, off-white `#F8F5F1`, warm ivory `#F1ECE7`, deep charcoal `#111114`, soft graphite `#2A2A2E`, muted burgundy `#8F4E54`, dusty rose `#DDA7A4`.

## Experience

The landing page should be premium, immersive and editorial: oversized typography, intentional compositions, generous whitespace, a sculptural 3D interlocking form, smooth scroll-based animation and seamless transitions. Use refined interactions, responsive layouts and reduced-motion support. The hero says **“One asset. One active claim.”** with the supporting line **“Shared infrastructure for verifiable collateral commitments on Solana.”** The primary CTA is **“Launch app”** and the secondary CTA is **“Explore the protocol.”**

The application dashboard should be professional, functional and accessible, with a more restrained visual rhythm than the landing page. Avoid generic blue fintech templates, standard SaaS layouts, neon crypto styling, decorative coins, excessive glassmorphism and generic AI-generated aesthetics. The agricultural receipt use case should not become agriculture-themed branding.

## Phase 5 marketing homepage — mandatory creative brief

The application dashboard is a functional interface and **must not** become the visual blueprint for `/`. The marketing homepage must be an immersive, premium, animation-led experience comparable in craft to a high-end Awwwards product site. Review **every** supplied Pinterest video and website screenshot, including all posters, before designing it. Keep the functional application separate.

Build a continuous, scroll-driven 3D narrative of the real Tethx mechanism:

1. A sculptural object represents a registered asset.
2. A second structure approaches and securely interlocks with it as an authorized collateral commitment.
3. A competing structure attempts to connect and is visibly blocked.
4. The original structure releases, returning the asset to the available state.

Use Three.js and React Three Fiber for the scene, GSAP ScrollTrigger for choreography, smooth object and camera transitions, coordinated background colour changes, oversized editorial type, minimal navigation, premium materials, lighting and realistic shadows. Compose separately for desktop and mobile. Include reduced-motion behavior and lazy-load optimized 3D assets.

Use Satoshi for primary headings and General Sans for body and interface text. Palette: warm coral, blush, ivory, charcoal and complementary warm neutrals. Use properly licensed fonts.

Avoid a generic SaaS hero and repeating feature-card grid, blue fintech styling, burst lines, generic crypto coins, unnecessary shields, meaningless rotating objects, fabricated statistics, excessive glassmorphism and stock agriculture as the primary identity. The result should feel like an art-directed interactive product film whose motion explains the protocol.

Implement this homepage in **Phase 5**, after Phase 3 core functionality and Phase 4 data integration have been reported and verified. Do not reinterpret the current dashboard as a marketing layout.

## Liquid glass refinement — current implementation

The hero preserves the approved isolated copper and champagne sculpture and adds two curved translucent CSS layers with soft highlights, restrained backdrop blur and pointer parallax. GSAP choreographs entrance, scroll movement, lifecycle state labels, the product screenshot reveal and the closing composition. The asset carousel uses six individual optimized editorial images, including a separate warehouse storage photograph. It moves continuously while visible, pauses on hover, focus, touch and by user control, and becomes a static horizontally scrollable gallery under reduced motion. Every category opens a detail panel with an explicit implementation status. The actual app dashboard screenshot appears in the product section.

The source sculpture is a single image. Its shallow tilt and float are image-based motion, **not** a reconstructed 3D model or a true 360-degree rotation. The CSS glass layers are a visual approximation, **not** physically simulated optical refraction. The lifecycle shares a sticky sculpture and changes conceptual state labels as visitors scroll; it does not physically separate and reconnect individual ribbons. A faithful 3D reconstruction or pre-rendered animation remains a future improvement, and these effects must not be described as already shipped.
