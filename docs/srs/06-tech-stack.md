# Tech stack and tools

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

## 1.10. Tools and Technology with Reasoning

To develop UniSpace – a university-based skill-sharing, peer-tutoring and freelance marketplace, we selected a modern, cohesive technology stack that supports rapid Agile iterations, strict transactional consistency, real-time audio/video streaming, and cloud scalability within an academic budget.

**Development Approach and Tool Support**

- **Agile Iterative Methodology:** Work is organized into monthly development and testing cycles so core modules (authentication, escrow, bookings, and the Smart Virtual Room) are validated early and continuously.

- **Git and GitHub:** Used for distributed version control, feature branching, pull request peer reviews, and collaborative source code management.

- **Visual Studio Code and Claude Code:** VS Code is the primary IDE for its lightweight performance and rich JavaScript, SQL, and REST debugging ecosystem. Claude Code (Anthropic) is used as an AI-assisted development environment: folder-scoped CLAUDE.md files hold the frontend and backend rules, each feature is specified and planned before it is built, and a single API contract file keeps both sides in sync.

- **Postman & Figma:** Postman is used for testing backend API endpoints and the Safepay and AssemblyAI webhooks, while Figma is used to prototype responsive UI wireframes prior to frontend implementation.

**Frontend Technologies**

- **Next.js (React, App Router, JavaScript):** Chosen for building fast, component-based, responsive pages. Requests to /api are rewritten by Next.js to the backend, so the browser sees a single origin and httpOnly cookies work reliably.

- **Tailwind CSS:** Selected for rapid utility-first, mobile-first UI styling with consistent loading, empty, and error states.

**Backend & Real-Time Media Technologies**

- **Node.js with Express.js:** Chosen so the team can use a unified JavaScript stack across frontend and backend. The backend follows fixed layers (route, middleware, validator, service, Prisma), so routes stay thin and all business rules and queries live in services.

- **Authentication (bcrypt, JWT, Nodemailer):** Passwords are hashed with bcrypt, the 6-digit email OTP is stored only as a hash and sent through Nodemailer over Brevo SMTP, with Gmail SMTP as a fallback by changing the configuration only (same code; see decision 0003) (the same mechanism, with its own purpose, carries the forgot-password reset code, and a password change ends old sessions), and a 15-minute access token and 7-day refresh token are kept in httpOnly cookies.

- **node-cron:** Runs the scheduled jobs inside the backend: expiring unanswered booking requests, sending confirmation reminders, and escalating unconfirmed bookings to the administrator.

- **HTTP polling for chat:** The booking and barter chat refreshes every 10 seconds while a thread is visible, so no WebSocket server is needed and the free Render plan is enough.

- **Agora Video SDK:** Integrated to power low-latency, one-on-one live video and audio tutoring sessions directly inside the browser, with tokens issued only to the two session participants. The Agora Web SDK also provides screen sharing in tutoring and barter sessions; there is no whiteboard or code scratchpad.

- **Browser MediaRecorder API:** Used to capture the live session directly in the browser, offloading heavy media encoding from the backend server.

- **AssemblyAI API:** Used to transcribe recorded sessions into timestamped text segments, enabling keyword search and jump-to-moment playback.

- **Safepay API (Sandbox):** Integrated to simulate Real Coin top-ups without handling live funds; the backend credits money only after a verified webhook, never from the browser redirect.

**Database and Cloud Storage**

- **PostgreSQL with Prisma ORM:** Selected as the primary relational database because ACID compliance, database transactions, and row-level locking are essential for preventing double-spending, escrow double-release, and duplicate reviews. Prisma provides type-safe, maintainable data access.

- **Cloudflare R2:** Used for durable, S3-compatible object storage of session recordings with no download (egress) fees; the browser uploads directly using a short-lived presigned URL created by the backend with the standard S3 SDK, and private files are accessed the same way. R2 also holds chat attachments, freelance delivery files and gig cover images (JPG, PNG or WebP up to 5 MB), all inside the free 10 GB.

**Deployment, Hosting & Collaboration**

- **Cloud Hosting:** The Next.js frontend is deployed on Vercel, the Express backend on Render, and the managed PostgreSQL database on Neon, all on their free plans.

- **Project Management & Communication:** Microsoft Project is used for Gantt scheduling and CPM tracking, while WhatsApp is used for daily team coordination.

**Constraints and Considerations**

All selected tools leverage open-source frameworks and developer/student free tiers (Vercel, Render, Neon, Cloudflare R2, Agora’s free monthly minutes, AssemblyAI free credits, Brevo SMTP free tier (Gmail SMTP as fallback), GitHub Student Pack and the Safepay Sandbox) to stay within a low academic budget while meeting the 162-working-day academic deadline.
