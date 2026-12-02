# BuzzIt

A live quiz room where a Host asks questions, in person or over a video call, and Players race to buzz in from their own phones.

## People and rooms

**Playroom**:
One quiz session, created by its Host and joined by Players through its link or QR code.
_Avoid_: Room, game, session, salle

**Host**:
The person who created the Playroom, runs the questions and judges answers.
_Avoid_: Admin, animator, animateur, owner

**Closing**:
Ending play in a Playroom: buzzers stop, and the Host and Players see the final scores. A closed Playroom still exists.
_Avoid_: Ending, finishing, fermer

**Deleting**:
Removing a Playroom and everything in it for good. It happens automatically a few minutes after Closing, so the Host has time to download the results.
_Avoid_: Closing, archiving, shutting down

**Deletion time**:
The moment, set when the Host closes a Playroom, after which anyone may delete it.
_Avoid_: Expiry, TTL

**Player**:
A person taking part in a Playroom from their own device.
_Avoid_: Participant, user, joueur, contestant

## Buzzing

**Buzz**:
A Player's press on their buzzer while it is open for the current question.
_Avoid_: Answer, response, reponse, click

**Shared clock**:
The one time reference every device in a Playroom agrees on, so that moments on different phones can be compared.
_Avoid_: Server time, local time

**Buzzer opening**:
The moment, set on the Shared clock, when every Player's buzzer becomes pressable at once for a question.
_Avoid_: Start, go, reponses

**Press time**:
The Shared-clock moment a Player pressed their buzzer, as opposed to when their Buzz arrived.
_Avoid_: Arrival time, timestamp, date

**Late opening**:
A buzzer that became pressable after the Buzzer opening because its device learned of it too late; its Press time is counted as if it had opened on time.
_Avoid_: Missed start

**Unstable connection**:
A device whose Shared-clock reading is uncertain enough to blur Margins involving its Player.
_Avoid_: Bad sync, lag

**Early press**:
A press made before the Buzzer opening. It is ignored.
_Avoid_: False start, jump

**Collection window**:
The short wait after the first Buzz arrives during which later-arriving Buzzes can still win, before the Winner is declared.
_Avoid_: Grace period, delay

**Winner**:
The Player whose Buzz has the earliest Press time for a question, and who gets to answer.
_Avoid_: First answer, first to arrive, premiereReponse, responder

**Margin**:
How much later a Buzz's Press time was than the Winner's.
_Avoid_: Delta, lag

**Close call**:
A question whose Winner beat the next Buzz by a Margin too small to be sure of; the Host may overrule it.
_Avoid_: Tie, draw

**Buzz order**:
The list of a question's Buzzes by Press time, with their Margins, shown to everyone once the Winner is declared.
_Avoid_: Leaderboard, results, classement
