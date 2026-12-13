# Ship Fighter glossary

The words to use for the game, in docs, code comments, UI text and conversation. When describing a rule, use these terms exactly so it's always clear which board and which player is meant.

## Players

- **Player 1 / Player 2:** the two people sharing the device. Player 1 always places their fleet first and takes the first battle turn.
- **Active player:** the player whose turn it is.
- **Opponent:** the other player, from the active player's point of view.

## Fleet and boards

- **Fleet:** a player's five ships (Carrier 5, Battleship 4, Cruiser 3, Submarine 3, Destroyer 2), 17 cells in total.
- **Own board:** the 10×10 grid that hides a player's **own fleet**. Only the opponent fires on it.
- **Opponent board:** the grid that hides the **opponent's fleet**. This is the board a player fires on, and it's where their hits, misses, mines and hint lines appear.
  - Each board is one player's own board and, at the same time, the other player's opponent board. Always name it from a specific player's point of view: "Player 1's opponent board" is the same grid as "Player 2's own board".
- **Active board:** during a turn, the board shown **larger**. It is always the **active player's opponent board**. Every kind of targeting happens here (shots, mine placement, hint lines) and nowhere else.
- **Inactive board:** the smaller board. It is the active player's own board, and it can't be clicked during their turn.
- When the turn passes, the two boards swap size: the board that was inactive becomes the new active player's active board.
- **Setup board:** during fleet placement, the single board where a player arranges their own fleet. It isn't shown to the opponent.

## Cells

- **Cell:** one square of a board, named by column letter A–J and row number 1–10 (for example `A1` or `E5`).
- **Unfired cell:** a cell the active player hasn't fired at yet. **Only unfired cells can ever be targeted**, whatever the card.
- **Hit:** a fired cell with an enemy ship in it, shown in red with an explosion icon.
- **Miss:** a fired cell with only water, shown in white with a wave icon.
- **Last shot:** the most recent cell fired on a board, which gets an extra highlight.
- **Sunk fleet:** all 17 cells of a fleet are hits. The player who hit them wins.

## Turns and actions

- **Turn:** one player's go, from the moment their card is shown until they confirm their action.
- **Card:** what the active player may do this turn. Each turn has exactly one card, drawn at random.
  - **Single shot** is the normal card.
  - **Special cards** are Block, Mine, Horizontal triple, Vertical triple, Double shot and Recon hint.
- **Target / selection:** a cell (or cells) the active player has picked on the active board but not yet confirmed. It's shown with an outline and crosshair, and it can be changed freely until confirmed.
- **Action button:** the button between the boards (below the card on wide screens). It reads **Confirm shot** for most cards and **Pass** for Block.
- **Action:** pressing the action button: a confirmed shot, a Pass, or planting a mine. Every action ends the turn, unless it wins the game.
- **Hand-off:** passing the device to the other player. During fleet setup, a ready screen covers the boards so neither player sees the other's fleet.

## Card effects

- **Mine:** a hidden-charge marker placed on an unfired cell of the active board. It shows a countdown badge on that cell.
- **Countdown:** the number on a mine. It starts at **5** and drops by **1 after every action by either player**. Planting a mine doesn't count down the mine being planted, but it does count down every mine already on the boards.
- **Detonation / blast:** when a countdown reaches **0**, the mine explodes. Its cell and the eight cells around it (clipped at the board edge) are fired as shots by the player who planted it, on the same board. Cells already fired are skipped.
- **Hint line:** the row or column highlighted by a Recon hint on the active board. It contains at least one enemy ship cell that hasn't been hit, but the exact cell is never shown.
- **Block:** a card that only lets the active player **Pass**.

## Game phases

- **Setup:** both players place their fleets, one after the other.
- **Battle:** turns alternate until one fleet is sunk.
- **Finished / results:** a winner is announced. **View results** reveals both fleets on their boards, including the cells that were never found.
