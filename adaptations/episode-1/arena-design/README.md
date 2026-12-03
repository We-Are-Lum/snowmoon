# Minpentai arena: design (DRAFT)

**DRAFT, not approved.** Written by the coding agent (Claude, a closed model by Anthropic) overnight on 2–3 December 2026, from Nate's notes. Everything here except the quoted book text is **this edition's invention** and is labelled so.

This folder fixes one design for the arena where the quarterfinal is played, so every storyboard picture can follow it: the layout and measures, the player pod (the player's space and tools), the holograms, and where each storyboard camera stands. Nate asked for "a longer run with schematics of the arena and working out perspective and a clear design for the pods, player space and tools, and the 3d holograms".

## What the book says (word for word)

> Zei walked into one of the elevator pods on the wall. The door closed, and he could feel the elevator start to descend. A tray opened up, and a robotic voice, this time cute like the robots bringing food and drinks, asked Zei for all electronic devices. Zei took out his hand device, took off his watch, and put both on the tray. The tray retreated back into the side of the elevator. (c4-b77)
>
> A quarter minute later, the elevator door opened, exposing a giant room with over a thousand people watching. A path lit up, showing the way to a giant game console with a chair. (c4-b78)
>
> Zei walked forward. He could make out the silhouettes of three other players walking forward in the distance, but it was too dark to see who they were. He got to the chair, and sat down. (c4-b80)
>
> Drones about the size of a hand device buzzed as they flew around Zei, scanning for any kind of equipment that could be used for cheating. (c4-b81)
>
> Half a minute later, the drones were satisfied, and flew away. A tray slid out from under the game console, offering glasses attached to a long cable. Zei picked up the glasses. He slid them under and behind his arm, so that the cable would rest behind him, and then put the glasses on. (c4-b82)
>
> Zei could see the game field, which at the beginning appeared completely black. He saw in the corner of his display his *symbol*: a pattern of dots that, were a copy of it anywhere on the board, would allow him to see everything within thirty squares. (c4-b93)
>
> He drew a few copies of his symbol in the bottom right corner of the board, where he was allowed to put down squares during the initiation phase. … Almost simultaneously, he also became able to see a few parts of the field at the bottom left. Bai had put down her symbols too. (c4-b94)
>
> Normally, at this stage, the players would be speaking intensely by voice chat, coordinating their strategies. (c4-b99)
>
> The gliders hit the wall that Dza had set up around his home base in the northeast corner, and came together into Zei's symbol for exactly one turn - Zei's next intervention turn. (c4-b113)
>
> The audience was able to see a large detailed map of everything that was happening onscreen. (c4-b114)
>
> Zei, Bai and the audience saw a spaceship flying diagonally northwest, from Zei's homebase, straight toward Pan's. (c4-b125)

From the book we keep: a giant room with over a thousand people; lit paths; each player alone at "a giant game console with a chair", far from the others in the dark; the drones; the tray with glasses on a long cable; each player's own limited view of the field; voice chat between teammates; the audience's large detailed map. Each player's corner of the field: Zei bottom right (south-east), Bai bottom left (south-west), Dza north-east, Pan north-west.

## This edition's design (invented)

**Layout.** A round floor 33 m across, ringed by a 2.4 m wall and 12 steep rows of seats rising to about 11 m, so the crowd sits high and looks down. A round lift (4.4 m across) in the middle. Four pods stand at the four diagonal corners of the floor, 14 m from the middle, each in the corner of its player's part of the field: Zei south-east, Bai south-west, Dza north-east, Pan north-west. Each pod opens straight out to the tiers behind it; its closed back faces the middle. Lit paths run from the lift to each pod.

**The battlefield.** During play it lies over the floor between the pods, 17 × 17 m, hovering about 35 cm above it: made of light, see-through, its raised lands and crystal rocks slightly translucent, gliders as moving points of light, each player's colour glowing where that player can see. The audience sees all of it, as in the book's "large detailed map" (c4-b114); the players, facing out inside their shells, cannot see it or each other, and see only their own view.

**The pod (the player's space).** A tall half-egg shell, 2.8 m high, 2.1 m wide, 2.3 m deep, rising behind and over the player and open across its whole front toward the crowd. Inside: the book's chair and "giant game console" (c4-b78), here a low console with a screen at lap height tilted up to the player, so the crowd still sees the player's face; the book's tray under the console with the glasses on a long cable, the cable running under and behind the arm (c4-b82); a slim headset with a microphone for the team's voice chat (the headset is invented; the voice chat is the book's, c4-b99). The game is seen through the glasses; the screen repeats it.

**The holograms.** (1) Above each pod, with 0.6 m of clear space, the player's hologram: head and shoulders only, about twice life size, see-through with faint scan lines, in colour, copying the player live with no added gestures, facing the way the player faces (out, to the crowd); across the arena people see the back of its head. It is projected from a ring on the top of the shell. (2) Over each screen, a fist-sized see-through hologram of the teammate's head, facing the player; only the player sees its face. (3) The battlefield (above). Before play, each pod shows a flat player card in place of the live hologram.

**Staging (Nate's, 2 December).** The four rise together on the lift into the middle; the player cards come up; they walk out along the lit paths to their pods; once they sit, the live holograms replace the cards and the battlefield appears.

## Where the book and this staging differ (for Nate)

1. In the book the elevator goes **down** and its door opens onto the room (c4-b77, c4-b78), and the four arrive apart in the dark (c4-b80). Here they rise together into the middle of a lit floor, and Bai teases Zei in the lift (in the book she does it earlier, in the waiting area, c4-b73). Both are this edition's choices; keep them, or move closer to the book?
2. The book gives each player glasses and a "display" (c4-b93); the screen in the pod is this edition's. It is kept low so the crowd can see the player.
3. The crowd's "large detailed map" is "onscreen" in the book (c4-b114); here it is a hologram on the floor.

## The references made in code (no model, no cost)

- `arena3d.ts`: a grey-box 3D model of the arena with these measures, rendered from each storyboard camera (`images-out/ep1-arena-design/previs/`), and a camera map. A picture drawn over its render keeps the perspective, sizes and directions.
- `pod-schematic.ts`: the pod sheet (front, side, from above, with the tools) and the hologram sheet (`images-out/ep1-arena-design/schematic/`).
- `../design-pass-2/schematic.ts`: the arena's plan and side view.

Each comes in a labelled copy for people and a copy with no lettering for the image model. Lettering is drawn in code, never by the model.

## The cameras

| # | Shot | Where the camera stands |
|---|---|---|
| 1 | wide-play (X20) | back row of the south tiers, 12 m up, looking at the middle |
| 2 | wide-rise (X22, Q03) | the same, before play |
| 3 | rise-low (Q03b) | on the floor, 6.5 m from the lift, 0.7 m up |
| 4 | walk-overhead (Q07) | 30 m above the middle, a little south |
| 5 | zei-pod-front (Q08) | front row, 3.3 m in front of Zei's pod |
| 6 | zei-front-row (Q10) | fourth row over Zei's pod, looking to the middle |
| 7 | bai-pod-front (Q12) | front row, in front of Bai's pod |
| 8 | side-level | a player's eye level across the floor (a check on heights) |

## The pictures (model)

Made in this pass (`plan.json`, `ledger.json`, `recipes/`): GPT Image 2.5 Sunburst (OpenAI, a closed model) through the AI Gateway, drawn over the code references above; prompts by the coding agent. All DRAFT; nothing published.

**What came out (overnight, $1.23 of the $10 cap):**

- Drawing each picture over its blocking render works: the pods stay at the corners and open outward, the far pods show their backs, people keep their real size, and the holograms float clear above. Before, editing older pictures kept their old pods.
- The pod sheet followed the code drawing once the older pod picture was left out (take 2). The hologram sheet followed it at once.
- The blocking hologram must be a flat head-and-shoulders silhouette: a round 3D shape was drawn back as a glowing disc (K5 and K7, take 1).
- Remaining faults: in K2 the far players' cards face the camera instead of away; in K5 the neighbouring pods show at the frame's edges (they are 20 m away, across the floor; a longer lens would drop them).

**Version 2 of the blocking model (3 December, after Nate's notes: pods still turned inward, Zei put in the crowd, people walking the wrong way):** open pods show a warm lit inside and a glowing orange rim, backs are plain stone; each player and hologram is in that player's own colours, with eyes showing which way it faces; spinning 3D heads above the pods before play, in place of flat cards (Nate: "spinning holograms of their heads… the whole audience could see their face when they pop up"); the teammate's hologram tiny, above and to the side of the screen; one fixed game board in every shot (home bases, walls of many shapes, rocks, symbols, gliders, a spaceship). The code also writes, from the geometry, where each pod is in the picture and which way it opens (`previs/shots.json`), and that sentence goes into the prompt. The model gets only the render, the pod sheet and the characters; the hall's look is in words (clean, a little old, never grimy).

Result (5 test pictures, take 3, $0.42): every pod opens the right way in all five; each hologram is its own pod's player; the board is the same game in every shot; the hall is clean. Small faults left: in Q12, Zei's small hologram faces us rather than Bai and is a little big. The board's design itself is open (Nate: "let's think more about what the game board should look like").

**To use for any arena shot:** add the shot's camera to `SHOTS` in `arena3d.ts`, render, and give the render as Picture 1 with the pod sheet (P1 take 2), its sentence from `shots.json`, and the hall's look in words.
