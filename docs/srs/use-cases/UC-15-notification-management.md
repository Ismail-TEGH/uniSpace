# UC-15: Notification Management

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

| Use Case ID | UC-15 | |
|---|---|---|
| Use Case Name | UC_Notification Management | |
| Actors | Student, Central Admin, Email Service | |
| Description | This use case informs users about important events inside the platform and, where useful, by email. | |
| Precondition | User has an account. | |
| Basic Flow | **Actor’s Action** | **System’s Response** |
| | 1. An event happens (for example a booking request, acceptance, refund, dispute or review). | 2. System creates an in-app notification and sends an email where useful. |
| | 3. User opens the notifications page. | 4. System lists the notifications with their read state. |
| | 5. User marks a notification, or all, as read. | 6. System updates the read state. |
| | 7. User opens the notification settings and switches e-mail on or off for a notification type. | 8. System saves the preference for that user and type; in-app notifications stay on and security e-mails are always sent. |
| Alternate Flows | Email delivery fails → the in-app notification still remains. / E-mail switched off for a type → only the in-app notification is created. | |
| Postconditions | User is informed and notifications are marked as read when requested. | |
