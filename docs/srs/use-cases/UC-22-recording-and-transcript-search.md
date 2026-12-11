# UC-22: Recording and Transcript Search

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

| Use Case ID | UC-22 | |
|---|---|---|
| Use Case Name | UC_Recording and Transcript Search | |
| Actors | Student, Central Admin, Cloudflare R2, AssemblyAI | |
| Description | This use case stores the session recording, turns it into a timestamped transcript and lets participants search a word and jump to that moment. | |
| Precondition | A tutoring session has ended with recording consent from both participants. | |
| Basic Flow | **Actor’s Action** | **System’s Response** |
| | 1. Session ends and recording stops. | 2. System gives a presigned URL; the browser uploads the file directly to Cloudflare R2 and the system stores the recording record. |
| | 3. Participant waits for the transcript. | 4. System asks AssemblyAI to transcribe and saves timestamped segments (verified webhook, with polling as a fallback; A10); status becomes READY. |
| | 5. Student opens the recording and searches a word. | 6. System returns the matching segments and the video jumps to the chosen timestamp. |
| Alternate Flows | Upload fails → recording status becomes FAILED. / Transcription fails → status becomes FAILED. / FAILED is final. No retry is offered (team decision). / The booking and escrow are not changed by a failure. / Only the two participants (and the admin during a dispute) can open the recording. | |
| Postconditions | Upload and transcription both succeeded: the recording is READY and the recording and its transcript are available to the allowed users. Either step failed: the recording remains FAILED (final; no retry is offered, team decision), no transcript is offered, and the booking and escrow are unchanged. | |
