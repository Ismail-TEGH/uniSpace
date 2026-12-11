# System sequence, sequence and collaboration diagrams

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

## 3.3. System Sequence Diagram

A system sequence diagram shows, for one scenario, the events that actors send to the system when it is treated as a single black box. Time runs from top to bottom. The events become the system operations whose effects are written as operation contracts in Section 3.6.

**SSD 1: Registration and Verification (UC-01)**

Figure 3.2 shows the system sequence diagram of Registration and Verification (UC-01): the events that the actors send to the system and the replies of the system.

![ssd1.png](diagrams/ssd1.png)

*Figure 3.2: System Sequence Diagram: Registration and Verification (UC-01)*

**SSD 2: Create Gig (UC-05)**

Figure 3.3 shows the system sequence diagram of Create Gig (UC-05): the events that the actors send to the system and the replies of the system.

![ssd2.png](diagrams/ssd2.png)

*Figure 3.3: System Sequence Diagram: Create Gig (UC-05)*

**SSD 3: Request Tutoring Booking (UC-09)**

Figure 3.4 shows the system sequence diagram of Request Tutoring Booking (UC-09): the events that the actors send to the system and the replies of the system.

![ssd3.png](diagrams/ssd3.png)

*Figure 3.4: System Sequence Diagram: Request Tutoring Booking (UC-09)*

**SSD 4: Respond to Booking Request (UC-11)**

Figure 3.5 shows the system sequence diagram of Respond to Booking Request (UC-11): the events that the actors send to the system and the replies of the system.

![ssd4.png](diagrams/ssd4.png)

*Figure 3.5: System Sequence Diagram: Respond to Booking Request (UC-11)*

**SSD 5: Confirm Completion or Report Problem (UC-12)**

Figure 3.6 shows the system sequence diagram of Confirm Completion or Report Problem (UC-12): the events that the actors send to the system and the replies of the system.

![ssd5.png](diagrams/ssd5.png)

*Figure 3.6: System Sequence Diagram: Confirm Completion or Report Problem (UC-12)*

**SSD 6: Resolve Dispute (UC-18)**

Figure 3.7 shows the system sequence diagram of Resolve Dispute (UC-18): the events that the actors send to the system and the replies of the system.

![ssd6.png](diagrams/ssd6.png)

*Figure 3.7: System Sequence Diagram: Resolve Dispute (UC-18)*

**SSD 7: Smart Virtual Room Session and Transcript Search (UC-21, UC-22)**

Figure 3.8 shows the system sequence diagram of Smart Virtual Room Session and Transcript Search (UC-21, UC-22): the events that the actors send to the system and the replies of the system.

![ssd7.png](diagrams/ssd7.png)

*Figure 3.8: System Sequence Diagram: Smart Virtual Room Session and Transcript Search (UC-21, UC-22)*

**SSD 8: Send a Booking Message (UC-23)**

Figure 3.9 shows the system sequence diagram of Send a Booking Message (UC-23): the events that the actors send to the system and the replies of the system.

![ssd7.png](diagrams/ssd7-2.png)

*Figure 3.9: System Sequence Diagram: Send a Booking Message (UC-23)*

## 3.4. Sequence Diagram

A sequence diagram shows how the objects of the design work together over time to realize a use case. Every object carries a stereotype: «boundary» objects are the pages the user sees, «control» objects are the services that hold the logic, «entity» objects are the stored records, and «external» objects wrap a third-party service. Each scenario below is coordinated by one service, so the services call the entities and external wrappers in a fixed order. The messages shown here become the operations of the design classes.

**Sequence Diagram 1: Registration and Verification**

Figure 3.10 shows the sequence diagram of Registration and Verification, with the objects that take part and the order of their messages.

![sd1.png](diagrams/sd1.png)

*Figure 3.10: Sequence Diagram: Registration and Verification*

**Sequence Diagram 2: Create Gig with Cheating Filter**

Figure 3.11 shows the sequence diagram of Create Gig with Cheating Filter, with the objects that take part and the order of their messages.

![sd2.png](diagrams/sd2.png)

*Figure 3.11: Sequence Diagram: Create Gig with Cheating Filter*

**Sequence Diagram 3: Request Tutoring Booking**

Figure 3.12 shows the sequence diagram of Request Tutoring Booking, with the objects that take part and the order of their messages.

![sd3.png](diagrams/sd3.png)

*Figure 3.12: Sequence Diagram: Request Tutoring Booking*

**Sequence Diagram 4: Respond to Booking Request**

Figure 3.13 shows the sequence diagram of Respond to Booking Request, with the objects that take part and the order of their messages.

![sd4.png](diagrams/sd4.png)

*Figure 3.13: Sequence Diagram: Respond to Booking Request*

**Sequence Diagram 5: Confirm Completion or Report Problem**

Figure 3.14 shows the sequence diagram of Confirm Completion or Report Problem, with the objects that take part and the order of their messages.

![sd5.png](diagrams/sd5.png)

*Figure 3.14: Sequence Diagram: Confirm Completion or Report Problem*

**Sequence Diagram 6: Resolve Dispute**

Figure 3.15 shows the sequence diagram of Resolve Dispute, with the objects that take part and the order of their messages.

![sd6.png](diagrams/sd6.png)

*Figure 3.15: Sequence Diagram: Resolve Dispute*

**Sequence Diagram 7: Recording and Transcript**

Figure 3.16 shows the sequence diagram of Recording and Transcript, with the objects that take part and the order of their messages.

![sd7.png](diagrams/sd7.png)

*Figure 3.16: Sequence Diagram: Recording and Transcript*

**Sequence Diagram 8: Send a Booking Message**

Figure 3.17 shows the sequence diagram of Send a Booking Message, with the objects that take part and the order of their messages.

![sd7.png](diagrams/sd7-2.png)

*Figure 3.17: Sequence Diagram: Send a Booking Message*

## 3.5. Collaboration Diagram

A collaboration diagram shows the same interactions as a sequence diagram but stresses the links between objects. Each arrow is a message and its number gives the order in which the messages are sent; return messages are not drawn. The diagrams correspond one to one with the sequence diagrams of Section 3.4.

**Collaboration Diagram 1: Registration and Verification**

Figure 3.18 shows the collaboration diagram of Registration and Verification, with the links between the objects and the numbered messages.

![c_sd1.png](diagrams/c_sd1.png)

*Figure 3.18: Collaboration Diagram: Registration and Verification*

**Collaboration Diagram 2: Create Gig with Cheating Filter**

Figure 3.19 shows the collaboration diagram of Create Gig with Cheating Filter, with the links between the objects and the numbered messages.

![c_sd2.png](diagrams/c_sd2.png)

*Figure 3.19: Collaboration Diagram: Create Gig with Cheating Filter*

**Collaboration Diagram 3: Request Tutoring Booking**

Figure 3.20 shows the collaboration diagram of Request Tutoring Booking, with the links between the objects and the numbered messages.

![c_sd3.png](diagrams/c_sd3.png)

*Figure 3.20: Collaboration Diagram: Request Tutoring Booking*

**Collaboration Diagram 4: Respond to Booking Request**

Figure 3.21 shows the collaboration diagram of Respond to Booking Request, with the links between the objects and the numbered messages.

![c_sd4.png](diagrams/c_sd4.png)

*Figure 3.21: Collaboration Diagram: Respond to Booking Request*

**Collaboration Diagram 5: Confirm Completion or Report Problem**

Figure 3.22 shows the collaboration diagram of Confirm Completion or Report Problem, with the links between the objects and the numbered messages.

![c_sd5.png](diagrams/c_sd5.png)

*Figure 3.22: Collaboration Diagram: Confirm Completion or Report Problem*

**Collaboration Diagram 6: Resolve Dispute**

Figure 3.23 shows the collaboration diagram of Resolve Dispute, with the links between the objects and the numbered messages.

![c_sd6.png](diagrams/c_sd6.png)

*Figure 3.23: Collaboration Diagram: Resolve Dispute*

**Collaboration Diagram 7: Recording and Transcript**

Figure 3.24 shows the collaboration diagram of Recording and Transcript, with the links between the objects and the numbered messages.

![c_sd7.png](diagrams/c_sd7.png)

*Figure 3.24: Collaboration Diagram: Recording and Transcript*

**Collaboration Diagram 8: Send a Booking Message**

Figure 3.25 shows the collaboration diagram of Send a Booking Message, with the links between the objects and the numbered messages.

![c_sd7.png](diagrams/c_sd7-2.png)

*Figure 3.25: Collaboration Diagram: Send a Booking Message*
