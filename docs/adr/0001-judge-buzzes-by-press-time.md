# Judge Buzzes by synchronized Press time, not arrival order

Players use their own phones on different networks, in the same room and over video calls. Judging the Winner by which Buzz reached the Host first let connection speed decide the race twice: slow phones saw the Buzzer opening late and their Buzzes travelled slowly. In a real test, players who visibly pressed first lost. So every device keeps a Shared clock, the Host schedules the Buzzer opening for a Shared-clock moment slightly in the future so all buzzers light up together, each Buzz carries its Press time, and after a Collection window of about half a second the earliest Press time wins.

## Considered Options

- **First to arrive** (the original behaviour): simplest and cheat-proof, but rewards fast connections over fast players.
- **Reaction time measured on each device** (from that device's own opening to its press): cancels network delay, but can contradict what an in-room audience sees, because buzzers light up at different moments. Kept only as the fallback for a Late opening.
- **Synchronized Press time** (chosen): matches what people in the room see and removes connection speed for remote players. Costs a short pause before the opening and before the Winner is announced.

## Consequences

- Press times are reported by Players' devices. Play is assumed friendly: implausible Press times are rejected and checked against when the database received the Buzz, but a determined cheater is not stopped.
- Clock agreement is only accurate to tens of milliseconds, so Margins that small are shown as Close calls and the Host may overrule them.
- Remote Players still hear the question through their call's own delay, which the app cannot see; the scheduled opening's lead absorbs most of it.
- Touch delay (the time a phone takes to register a touch) differs between phones and is not corrected. Nerd View's Tap test measures it, but only for display: applying it would let a player fake a slow calibration to gain a head start in every later round.
