# SRS index (from the FYP doc)

The FYP documentation split into small markdown files. Read only the file a task needs. The original .docx lives in `docs/original/` and is never read by Claude.

| File | Contents | Read it when |
|---|---|---|
| `00-overview.md` | Introduction, scope, vision, product features | You need the big picture or what is out of scope |
| `01-requirements.md` | System specifications, shall statements, priorities and builds | Writing a spec: trace requirement numbers |
| `02-domain-and-contracts.md` | Domain model, operation contracts (pre/post conditions) | Writing a service: the contract is its rules |
| `03-state-machines.md` | State charts: booking, gig, barter, recording | Any status change |
| `04-data-model.md` | Tables, isolation, constraints, transactions, locking, idempotency | Prisma schema, migrations, any money or booking write |
| `05-decisions.md` | Appendix A, all decisions resolved | A rule looks unclear or contradictory |
| `06-tech-stack.md` | Tools and technology with reasoning | Choosing how to do something |
| `07-design-classes.md` | Boundary, entity and control classes | Naming services, controllers and pages |
| `08-sequence-diagrams.md` | System sequence, sequence and collaboration diagrams | Following a flow step by step |
| `diagrams/` | Images of the diagrams above (ER, state charts, sequences) | Open the one image you need |

## Use cases

| ID | Use case | File |
|---|---|---|
| UC-01 | Registration and Email Verification | `use-cases/UC-01-registration-and-email-verification.md` |
| UC-02 | Login and Session Management | `use-cases/UC-02-login-and-session-management.md` |
| UC-03 | Profile Management | `use-cases/UC-03-profile-management.md` |
| UC-04 | Role and University Access Control | `use-cases/UC-04-role-and-university-access-control.md` |
| UC-05 | Gig Management and Cheating Filter | `use-cases/UC-05-gig-management-and-cheating-filter.md` |
| UC-06 | Browse, Search and Recommendations | `use-cases/UC-06-browse-search-and-recommendations.md` |
| UC-07 | View Provider Profile | `use-cases/UC-07-view-provider-profile.md` |
| UC-08 | Wallet and Top-Up | `use-cases/UC-08-wallet-and-top-up.md` |
| UC-09 | Request Tutoring Booking | `use-cases/UC-09-request-tutoring-booking.md` |
| UC-10 | Request Freelance Booking | `use-cases/UC-10-request-freelance-booking.md` |
| UC-11 | Manage Booking Requests and Fulfilment | `use-cases/UC-11-manage-booking-requests-and-fulfilment.md` |
| UC-12 | Confirm Completion or Report Problem | `use-cases/UC-12-confirm-completion-or-report-problem.md` |
| UC-13 | Barter Pact | `use-cases/UC-13-barter-pact.md` |
| UC-14 | Reviews and Ratings | `use-cases/UC-14-reviews-and-ratings.md` |
| UC-15 | Notification Management | `use-cases/UC-15-notification-management.md` |
| UC-16 | Scheduled Jobs | `use-cases/UC-16-scheduled-jobs.md` |
| UC-17 | Content Moderation | `use-cases/UC-17-content-moderation.md` |
| UC-18 | Dispute Resolution | `use-cases/UC-18-dispute-resolution.md` |
| UC-19 | University and Student Management | `use-cases/UC-19-university-and-student-management.md` |
| UC-20 | Admin Dashboard and Audit Log | `use-cases/UC-20-admin-dashboard-and-audit-log.md` |
| UC-21 | Smart Virtual Room Session | `use-cases/UC-21-smart-virtual-room-session.md` |
| UC-22 | Recording and Transcript Search | `use-cases/UC-22-recording-and-transcript-search.md` |
| UC-23 | Booking and Barter Chat | `use-cases/UC-23-booking-and-barter-chat.md` |
| UC-24 | Password Recovery and Change | `use-cases/UC-24-password-recovery-and-change.md` |
