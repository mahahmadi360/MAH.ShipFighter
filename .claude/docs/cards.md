# Tactical cards: use cases

What each card lets the active player do, step by step through the UI, and what the player sees as a result. This is the expected behaviour: any change to the cards must keep it, or update this file on purpose.

Terms such as *active board*, *opponent board*, *own board*, *unfired cell* and *action* are defined in [glossary.md](glossary.md). Use them exactly.

## General rules for every card

- When the battle starts, each player gets a random card. **70%** of draws are a **Single shot**. The other **30%** are split evenly between the six special cards: Block, Mine, Horizontal triple, Vertical triple, Double shot and Recon hint. Draws are independent, so the same card can come up several times in a row.
- Only the **active player's card** is shown. The card face shows only an illustration and the card's title. Each card type has its own colour.
- **Layout on a phone (portrait):** the boards never move. Player 1's board is on top, the **action button** is in the middle, and Player 2's board is below. The **active board** gets the larger row and is centred. The **inactive board** shifts to the left, and the **card** sits to its right.
- **Layout on wide screens (desktop, tablet or phone landscape):** Player 1's board is on the left and Player 2's on the right, with the **card above the action button** in the middle column. The active board is the wider one.
- The **active board** (the active player's opponent board, which hides the opponent's fleet) is shown larger. The **inactive board** (the active player's own board) is smaller and can't be clicked. The page background is **blue** on Player 1's turn and **red** on Player 2's turn.
- **Main targeting rule:** every kind of targeting, whatever the card, happens on the **active board** and only on **unfired cells**. Cells already fired at are disabled.
- Clicking a cell only **selects** a target. Nothing happens until the player presses the action button between the two boards. The player can change the selection as often as they like before confirming.
- Pressing the action button is an **action**. Every action ends the turn, unless it wins the game. The next player then sees their own card.
- Every action, by either player and with any card (including **Pass**), counts **every mine on both boards** down by one. See **Mine** below.
- **Results on the active board:** a hit turns the cell red with an explosion icon, and a miss turns it white with a wave icon. The most recent impact is highlighted.
- **Sound:** if the action fired any cell (including a mine blast it triggered), an explosion plays when anything was hit and a splash plays when everything missed.
- Cards, planted mines and active hints are kept if the page is reloaded.
- **Cards off:** the card button next to the sound button in the header turns tactical cards off or on at any time, and the choice is remembered. A card icon means on; a card with a prohibited sign means off. While off, every turn is a **Single shot** and no card is shown; on a phone the inactive board is centred in its row. Hint lines and planted mines are hidden, and mines don't count down. Turning cards on again within the same turn brings back the same card, so the button can't be used to redraw. Any unconfirmed selection is cleared when switching.

---

## Single shot

**Use case:** fire at one cell of the enemy fleet.

1. The player taps an unfired cell on the active board.
2. That cell is outlined in the player's accent colour and shows a crosshair. Tapping a different cell moves the crosshair there, so only one target is selected at a time.
3. The button reads **Confirm shot**. It stays disabled until a cell is selected.
4. When the player presses it, the cell shows a hit or a miss and the matching sound plays.
5. The turn passes to the other player.

---

## Block

**Use case:** the player loses this turn.

1. The card is shown and the shot button reads **Pass** instead of **Confirm shot**. It is enabled straight away.
2. No target can be selected: every cell on both boards is disabled while the Block card is active.
3. When the player presses **Pass**, the turn goes to the opponent immediately. There's no message, no wait and no shot.
4. Pass is still an action, so every mine counts down by one, and a mine that reaches 0 detonates.

---

## Mine

**Use case:** place a mine on the opponent board that blasts a 3×3 area after five more actions.

1. With a Mine card, the player selects an **unfired cell on the active board**, just like a shot. Cells already fired at, and cells that already hold a mine, are disabled.
2. The selected cell shows a mine icon with the number **5**. Tapping another cell moves it there.
3. The button reads **Confirm shot** and is enabled once a cell is selected. Pressing it **plants** the mine on that cell. No shot is fired.
4. The mine stays on that same cell of that board, with a badge showing its countdown, starting at **5**. Both players can see it.
5. **Countdown:** each later **action by either player** (any card, including Pass) lowers the countdown by one. For example:
   - Player 1 plants the mine, and the badge shows 5.
   - Player 2 acts, and it shows 4.
   - Player 1 acts, and it shows 3.
   - Player 2 acts (2), then Player 1 acts (1).
   - On the **fifth** action, Player 2's, the mine detonates.
6. **Detonation:** the blast fires the mine's cell and the eight cells around it, clipped at the board edge, as shots **by the player who planted the mine**, on the board where the mine sits. Hits and misses are revealed there. Cells already fired at are skipped. The mine and its badge then disappear.
7. If the blast hits the last ship cell of the fleet, the **planter wins**, even when the blast was triggered during the opponent's turn.
8. **Multiple mines:** there is no limit. A player can plant a new mine every time they draw the card, so several mines can be on the same board, or on both boards, at once. Mines are planted on different actions, so their countdowns always show different numbers.

---

## Horizontal triple

**Use case:** fire at three cells side by side in a row.

1. The player taps an unfired cell on the active board. That cell becomes the **centre**.
2. The centre and its left and right neighbours are outlined with crosshairs. At the edge of the board, or next to cells already fired at, fewer cells are outlined. Tapping another cell moves the whole group.
3. The button reads **Confirm shot** and is enabled once a centre is selected.
4. When pressed, every outlined cell is fired and shows a hit or a miss. If one of these shots wins the game, the rest aren't fired.
5. The turn passes.

---

## Vertical triple

**Use case:** fire at three cells in a column.

It works exactly like the Horizontal triple, but the group is the centre cell and its **upper and lower** neighbours.

---

## Double shot

**Use case:** fire at two separate cells of the player's choice.

1. The player taps a first unfired cell, which gets the normal crosshair outline.
2. They tap a second, different cell. It is outlined in **gold** to mark it as the second shot.
3. Further taps keep only the **two most recent** selections: the older one drops off and the newest becomes the gold one.
4. The button reads **Confirm shot** and only becomes enabled once **both** cells are selected.
5. When pressed, both cells are fired, the first then the second, and each shows a hit or a miss. If the first shot wins the game, the second isn't fired.
6. The turn passes.

---

## Recon hint

**Use case:** get a clue about where an enemy ship is, then fire as normal.

1. As soon as the turn starts, with no tap needed, one full **row or column** on the active board gets a pale gold highlight. At least one cell of a hidden enemy ship that hasn't been hit yet is on that line. The exact cell is never shown.
2. The player then fires exactly as with a **Single shot**. They can pick **any** unfired cell; the shot doesn't have to be on the highlighted line.
3. After the shot, the highlight is removed and the turn passes.
4. If every enemy ship cell has already been hit, no line is highlighted.
