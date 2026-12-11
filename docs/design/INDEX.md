# Design index

All screens are in `docs/design/user/`, each as a clean HTML file (exact layout, colours, text) and a PNG of the same name. Admin screens will go in `docs/design/admin/`.

**How to use:** read only the screens a spec names. Use the HTML for exact values and the PNG to see the layout. Shared styles are in `docs/design/design-system.md`; never read all screens at once.

Screens marked *modal/panel* (560 px wide) are states shown inside a page, such as an error card, a dialog or a chat panel.

## Screens by use case

### UC-01: Registration and Email Verification
- `register`
- `register--personal-email-error`
- `register--email-already-exists`
- `verify-email-10-min-timer`
- `verify--wrong-code`
- `verify--code-expired`
- `verify--locked-after-5-attempts`
- `register--university-not-on-unispace`

### UC-02: Login and Session Management
- `log-in`
- `log-in--wrong-password`
- `log-in--unverified-account`
- `log-in--suspended-account`
- `log-in--university-inactive`

### UC-03: Profile Management
- `profile-setup-step-3-of-3`
- `my-profile`
- `settings`

### UC-04: Role and University Access Control
- `log-in`
- `log-in--wrong-password`
- `log-in--unverified-account`
- `log-in--suspended-account`
- `log-in--university-inactive`

### UC-05: Gig Management and Cheating Filter
- `my-gigs-all-states`
- `my-gigs--empty`
- `create-gig--step-1-details`
- `create-gig--step-2-pricing-tutoring-n9`
- `create-gig--step-2-pricing-freelance`
- `create-gig--step-3-preview`
- `result--published`
- `result--pending-review`
- `gig-page--rejected-n16`
- `gig-page--draft`
- `gig-page--archived`
- `create-gig--missing-profile-details`

### UC-06: Browse, Search and Recommendations
- `overview`
- `explore-marketplace-n7`
- `marketplace--no-results`
- `tutoring-gig-detail-n8`
- `freelance-gig-detail`
- `gig-unavailable-paused-archived`

### UC-07: View Provider Profile
- `tutoring-gig-detail-n8`
- `freelance-gig-detail`
- `gig-unavailable-paused-archived`

### UC-08: Wallet and Top-Up
- `request-service--freelance`
- `request--insufficient-balance`
- `wallet`
- `wallet--new-student-2-cc-bonus`
- `top-up-1--amount-n11`
- `top-up-2--safepay-sandbox`
- `top-up-3--waiting-for-confirmation`
- `top-up--success`
- `top-up--failed`
- `top-up--cancelled`

### UC-09: Request Tutoring Booking
- `booking-request--tutoring-n10`
- `booking-request-sent`
- `booking-request--slot-taken`
- `cancel-a-pending-request`
- `pending-request-cancelled--refunded`

### UC-10: Request Freelance Booking
- `request-service--freelance`
- `request--insufficient-balance`
- `booking-request-sent`
- `cancel-a-pending-request`
- `pending-request-cancelled--refunded`

### UC-11: Manage Booking Requests and Fulfilment
- `my-bookings--as-student`
- `my-bookings--as-provider`
- `freelance-booking-00518--in-progress`
- `freelance-00477--delivered-student-view-n5`
- `freelance-00509--deliver-provider-view-n5`
- `request-cancellation--student-n4`
- `cancellation--provider-decides-n4`
- `cancellation--sent-to-admin-n4`
- `cancellation-requested--waiting-for-provider`
- `cancellation-accepted--full-refund`
- `freelance--delivery-overdue`

### UC-12: Confirm Completion or Report Problem
- `my-bookings--as-student`
- `my-bookings--as-provider`
- `freelance-booking-00518--in-progress`
- `freelance-00477--delivered-student-view-n5`
- `freelance-00509--deliver-provider-view-n5`
- `request-cancellation--student-n4`
- `cancellation--provider-decides-n4`
- `cancellation--sent-to-admin-n4`
- `report-a-problem-n6`
- `report-a-problem--result`
- `cancellation-requested--waiting-for-provider`
- `cancellation-accepted--full-refund`
- `tutoring--awaiting-your-confirmation`
- `no-response-in-72-h--admin-review`
- `dispute-resolved--refund-cancelled`
- `dispute-resolved--release-completed`
- `freelance--delivery-overdue`

### UC-13: Barter Pact
- `barter-pacts`
- `create-barter-proposal`
- `review-barter-proposal-ayesha-you`
- `barter-session-2-confirmation`
- `barter--suggest-changes-revise-terms`
- `barter--revised-terms-waiting`
- `barter--accepted-cancel-pact-available`
- `barter--rejected-cancelled`
- `barter--under-dispute-review`
- `barter--resolved-per-session`
- `barter--review-your-partner`

### UC-14: Reviews and Ratings
- `write-review-n14`
- `report-review-n14`

### UC-15: Notification Management
- `overview`
- `settings`
- `notifications-n15`
- `notifications--empty`

### UC-16: Scheduled Jobs
- `report-a-problem-n6`
- `report-a-problem--result`
- `tutoring--awaiting-your-confirmation`
- `no-response-in-72-h--admin-review`
- `dispute-resolved--refund-cancelled`
- `dispute-resolved--release-completed`

### UC-17: Content Moderation
- `my-gigs-all-states`
- `my-gigs--empty`
- `create-gig--step-1-details`
- `create-gig--step-2-pricing-tutoring-n9`
- `create-gig--step-2-pricing-freelance`
- `create-gig--step-3-preview`
- `result--published`
- `result--pending-review`
- `gig-page--rejected-n16`
- `gig-page--draft`
- `gig-page--archived`
- `write-review-n14`
- `report-review-n14`
- `create-gig--missing-profile-details`

### UC-18: Dispute Resolution
- `report-a-problem-n6`
- `report-a-problem--result`
- `no-response-in-72-h--admin-review`
- `dispute-resolved--refund-cancelled`
- `dispute-resolved--release-completed`

### UC-21: Smart Virtual Room Session
- `smart-virtual-room--tutoring-consent-n12`
- `smart-virtual-room--tutoring-live-tutor-view`
- `smart-virtual-room--ended-upload-progress`
- `smart-virtual-room--barter-not-recorded`
- `room--consent-declined-not-recording`
- `room--connection-lost`

### UC-22: Recording and Transcript Search
- `recording-and-transcript-viewer-n13`
- `recording--processing`
- `recording--failed`

### UC-23: Booking and Barter Chat
- `tutoring-booking-00421-conversation-n1a`
- `conversation--blocked-contact-info-n1b`
- `conversation--file-messages-n1c`
- `conversation--read-only-n1d`
- `conversation--admin-in-dispute-n1e`
- `barter-pacts`
- `create-barter-proposal`
- `review-barter-proposal-ayesha-you`
- `active-barter-pact-bp-2026-001-conversation`
- `barter-session-2-confirmation`
- `conversation--upload-progress-and-failure`
- `barter--suggest-changes-revise-terms`
- `barter--revised-terms-waiting`
- `barter--accepted-cancel-pact-available`
- `barter--rejected-cancelled`
- `barter--under-dispute-review`
- `barter--resolved-per-session`
- `barter--review-your-partner`

### UC-24: Password Recovery and Change
- `forgot-password-1--email`
- `forgot-password-2--code`
- `forgot-password-3--new-password`
- `forgot-password-4--success`
- `settings`

## All screens (design order)

| Screen | File (html + png) | Use cases | Size | Kind |
|---|---|---|---|---|
| Register | `register` | UC-01 | 1440x900 | page |
| Register · personal email error | `register--personal-email-error` | UC-01 | 560x800 | modal/panel |
| Register · email already exists | `register--email-already-exists` | UC-01 | 560x760 | modal/panel |
| Verify Email (10-min timer) | `verify-email-10-min-timer` | UC-01 | 1440x900 | page |
| Verify · wrong code | `verify--wrong-code` | UC-01 | 560x600 | modal/panel |
| Verify · code expired | `verify--code-expired` | UC-01 | 560x600 | modal/panel |
| Verify · locked after 5 attempts | `verify--locked-after-5-attempts` | UC-01 | 560x580 | modal/panel |
| Register · university not on UniSpace | `register--university-not-on-unispace` | UC-01 | 560x800 | modal/panel |
| Log In | `log-in` | UC-02, UC-04 | 1440x900 | page |
| Log In · wrong password | `log-in--wrong-password` | UC-02, UC-04 | 560x700 | modal/panel |
| Log In · unverified account | `log-in--unverified-account` | UC-02, UC-04 | 560x600 | modal/panel |
| Log In · suspended account | `log-in--suspended-account` | UC-02, UC-04 | 560x520 | modal/panel |
| Forgot Password 1 · email | `forgot-password-1--email` | UC-24 | 560x500 | modal/panel |
| Forgot Password 2 · code | `forgot-password-2--code` | UC-24 | 560x560 | modal/panel |
| Forgot Password 3 · new password | `forgot-password-3--new-password` | UC-24 | 560x580 | modal/panel |
| Forgot Password 4 · success | `forgot-password-4--success` | UC-24 | 560x440 | modal/panel |
| Profile Setup (Step 3 of 3) | `profile-setup-step-3-of-3` | UC-03 | 1440x2300 | page |
| Overview | `overview` | UC-06, UC-15 | 1440x1500 | page |
| My Profile | `my-profile` | UC-03 | 1440x2200 | page |
| Settings | `settings` | UC-03, UC-15, UC-24 | 1440x1700 | page |
| Notifications (N15) | `notifications-n15` | UC-15 | 1440x1500 | page |
| Notifications · empty | `notifications--empty` | UC-15 | 1440x900 | page |
| Explore Marketplace (N7) | `explore-marketplace-n7` | UC-06 | 1440x1900 | page |
| Marketplace · no results | `marketplace--no-results` | UC-06 | 1440x1300 | page |
| Tutoring Gig Detail (N8) | `tutoring-gig-detail-n8` | UC-06, UC-07 | 1440x2500 | page |
| Freelance Gig Detail | `freelance-gig-detail` | UC-06, UC-07 | 1440x2300 | page |
| Booking Request · tutoring (N10) | `booking-request--tutoring-n10` | UC-09 | 1440x1500 | page |
| Request Service · freelance | `request-service--freelance` | UC-10, UC-08 | 1440x1250 | page |
| Request · insufficient balance | `request--insufficient-balance` | UC-10, UC-08 | 1440x1250 | page |
| Booking Request Sent | `booking-request-sent` | UC-09, UC-10 | 1440x900 | page |
| My Gigs (all states) | `my-gigs-all-states` | UC-05, UC-17 | 1440x2000 | page |
| My Gigs · empty | `my-gigs--empty` | UC-05, UC-17 | 1440x900 | page |
| Create Gig · Step 1 Details | `create-gig--step-1-details` | UC-05, UC-17 | 1440x2200 | page |
| Create Gig · Step 2 Pricing, tutoring (N9) | `create-gig--step-2-pricing-tutoring-n9` | UC-05, UC-17 | 1440x1300 | page |
| Create Gig · Step 2 Pricing, freelance | `create-gig--step-2-pricing-freelance` | UC-05, UC-17 | 1440x1300 | page |
| Create Gig · Step 3 Preview | `create-gig--step-3-preview` | UC-05, UC-17 | 1440x1400 | page |
| Result · Published | `result--published` | UC-05, UC-17 | 1440x900 | page |
| Result · Pending Review | `result--pending-review` | UC-05, UC-17 | 1440x900 | page |
| Gig page · Rejected (N16) | `gig-page--rejected-n16` | UC-05, UC-17 | 1440x1000 | page |
| Gig page · Draft | `gig-page--draft` | UC-05, UC-17 | 1440x1000 | page |
| Gig page · Archived | `gig-page--archived` | UC-05, UC-17 | 1440x1000 | page |
| My Bookings · as student | `my-bookings--as-student` | UC-11, UC-12 | 1440x1650 | page |
| My Bookings · as provider | `my-bookings--as-provider` | UC-11, UC-12 | 1440x1300 | page |
| Tutoring Booking 00421 + Conversation (N1a) | `tutoring-booking-00421-conversation-n1a` | UC-23 | 1440x2000 | page |
| Freelance Booking 00518 · in progress | `freelance-booking-00518--in-progress` | UC-11, UC-12 | 1440x1950 | page |
| Freelance 00477 · delivered, student view (N5) | `freelance-00477--delivered-student-view-n5` | UC-11, UC-12 | 1440x1600 | page |
| Freelance 00509 · deliver, provider view (N5) | `freelance-00509--deliver-provider-view-n5` | UC-11, UC-12 | 1440x1750 | page |
| Request Cancellation · student (N4) | `request-cancellation--student-n4` | UC-11, UC-12 | 1440x1000 | page |
| Cancellation · provider decides (N4) | `cancellation--provider-decides-n4` | UC-11, UC-12 | 1440x1000 | page |
| Cancellation · sent to admin (N4) | `cancellation--sent-to-admin-n4` | UC-11, UC-12 | 1440x900 | page |
| Report a Problem (N6) | `report-a-problem-n6` | UC-12, UC-18, UC-16 | 1440x1050 | page |
| Report a Problem · result | `report-a-problem--result` | UC-12, UC-18, UC-16 | 1440x900 | page |
| Write Review (N14) | `write-review-n14` | UC-14, UC-17 | 1440x900 | page |
| Report Review (N14) | `report-review-n14` | UC-14, UC-17 | 1440x850 | page |
| Conversation · blocked contact info (N1b) | `conversation--blocked-contact-info-n1b` | UC-23 | 560x640 | modal/panel |
| Conversation · file messages (N1c) | `conversation--file-messages-n1c` | UC-23 | 560x700 | modal/panel |
| Conversation · read-only (N1d) | `conversation--read-only-n1d` | UC-23 | 560x600 | modal/panel |
| Conversation · admin in dispute (N1e) | `conversation--admin-in-dispute-n1e` | UC-23 | 560x860 | modal/panel |
| Wallet | `wallet` | UC-08 | 1440x1800 | page |
| Wallet · new student (2 CC bonus) | `wallet--new-student-2-cc-bonus` | UC-08 | 1440x1350 | page |
| Top Up 1 · amount (N11) | `top-up-1--amount-n11` | UC-08 | 1440x1050 | page |
| Top Up 2 · Safepay sandbox | `top-up-2--safepay-sandbox` | UC-08 | 1440x900 | page |
| Top Up 3 · waiting for confirmation | `top-up-3--waiting-for-confirmation` | UC-08 | 1440x900 | page |
| Top Up · success | `top-up--success` | UC-08 | 1440x900 | page |
| Top Up · failed | `top-up--failed` | UC-08 | 1440x900 | page |
| Barter Pacts | `barter-pacts` | UC-13, UC-23 | 1440x1750 | page |
| Create Barter Proposal | `create-barter-proposal` | UC-13, UC-23 | 1440x2200 | page |
| Review Barter Proposal (Ayesha → you) | `review-barter-proposal-ayesha-you` | UC-13, UC-23 | 1440x1500 | page |
| Active Barter Pact BP-2026-001 + Conversation | `active-barter-pact-bp-2026-001-conversation` | UC-23 | 1440x1900 | page |
| Barter Session 2 Confirmation | `barter-session-2-confirmation` | UC-13, UC-23 | 1440x1100 | page |
| Smart Virtual Room · tutoring consent (N12) | `smart-virtual-room--tutoring-consent-n12` | UC-21 | 1440x900 | page |
| Smart Virtual Room · tutoring live, tutor view | `smart-virtual-room--tutoring-live-tutor-view` | UC-21 | 1440x900 | page |
| Smart Virtual Room · ended, upload progress | `smart-virtual-room--ended-upload-progress` | UC-21 | 1440x900 | page |
| Smart Virtual Room · barter, not recorded | `smart-virtual-room--barter-not-recorded` | UC-21 | 1440x900 | page |
| Recording & Transcript Viewer (N13) | `recording-and-transcript-viewer-n13` | UC-22 | 1440x1150 | page |
| Recording · processing | `recording--processing` | UC-22 | 1440x1150 | page |
| Recording · failed | `recording--failed` | UC-22 | 1440x1150 | page |
| Booking request · slot taken | `booking-request--slot-taken` | UC-09 | 1440x750 | page |
| Gig unavailable (paused/archived) | `gig-unavailable-paused-archived` | UC-06, UC-07 | 1440x1000 | page |
| Create Gig · missing profile details | `create-gig--missing-profile-details` | UC-05, UC-17 | 1440x900 | page |
| Cancel a PENDING request | `cancel-a-pending-request` | UC-09, UC-10 | 1440x950 | page |
| PENDING request cancelled · refunded | `pending-request-cancelled--refunded` | UC-09, UC-10 | 1440x800 | page |
| Cancellation requested · waiting for provider | `cancellation-requested--waiting-for-provider` | UC-11, UC-12 | 1440x950 | page |
| Cancellation accepted · full refund | `cancellation-accepted--full-refund` | UC-11, UC-12 | 1440x800 | page |
| Tutoring · awaiting your confirmation | `tutoring--awaiting-your-confirmation` | UC-12, UC-16 | 1440x1500 | page |
| No response in 72 h · admin review | `no-response-in-72-h--admin-review` | UC-12, UC-18, UC-16 | 1440x900 | page |
| Dispute resolved · refund → Cancelled | `dispute-resolved--refund-cancelled` | UC-12, UC-18, UC-16 | 1440x950 | page |
| Dispute resolved · release → Completed | `dispute-resolved--release-completed` | UC-12, UC-18, UC-16 | 1440x950 | page |
| Freelance · delivery overdue | `freelance--delivery-overdue` | UC-11, UC-12 | 1440x1250 | page |
| Top Up · cancelled | `top-up--cancelled` | UC-08 | 1440x900 | page |
| Conversation · upload progress & failure | `conversation--upload-progress-and-failure` | UC-23 | 560x700 | modal/panel |
| Barter · suggest changes (revise terms) | `barter--suggest-changes-revise-terms` | UC-13, UC-23 | 1440x1150 | page |
| Barter · revised terms waiting | `barter--revised-terms-waiting` | UC-13, UC-23 | 1440x1450 | page |
| Barter · accepted, Cancel Pact available | `barter--accepted-cancel-pact-available` | UC-13, UC-23 | 1440x1450 | page |
| Barter · rejected / cancelled | `barter--rejected-cancelled` | UC-13, UC-23 | 1440x1100 | page |
| Barter · under dispute review | `barter--under-dispute-review` | UC-13, UC-23 | 1440x1150 | page |
| Barter · resolved per session | `barter--resolved-per-session` | UC-13, UC-23 | 1440x950 | page |
| Barter · review your partner | `barter--review-your-partner` | UC-13, UC-23 | 1440x900 | page |
| Room · consent declined, not recording | `room--consent-declined-not-recording` | UC-21 | 1440x900 | page |
| Room · connection lost | `room--connection-lost` | UC-21 | 1440x900 | page |
| Log In · university inactive | `log-in--university-inactive` | UC-02, UC-04 | 560x520 | modal/panel |
