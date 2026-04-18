# AI Codenames - Game Flow, Prompt Construction & State Transitions

## Context
Documentation of how the AI Codenames game loop works — the state machine, how prompts are built, what context each AI player receives, and what triggers every transition.

---

## Part 1: The Big Picture

The game is an **async state machine** in [orchestrator.ts](src/engine/orchestrator.ts). There is **no multi-turn chat** with any AI — every API call is a single `system + user` message pair, rebuilt from scratch with full context.

```
runGame()
  |- board_reveal
  |- LOOP per team:
  |    |- spymaster_thinking  ->  AI call (spymaster)
  |    |- clue_reveal         ->  parsed clue displayed
  |    |- team_conversation   ->  AI calls (captain, then each operative, then captain wrap-up)
  |    |- guessing            ->  AI calls (captain, in loop until done)
  |    |- guess_reactions     ->  AI calls (each operative)
  |    |- rotate captain, switch team
  |- GAME_OVER when win/assassin/stop
```

---

## Part 2: Prompt Construction (Line by Line)

Every AI call uses the same API shape:

```typescript
callOpenRouter(modelId, userPrompt, onChunk?, systemPrompt?)
// -> messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userPrompt }]
// -> temperature: 0.8, max_tokens: 1024, stream: true (when onChunk provided)
```

The **system prompt is always identical** for all players in all phases:
```
"You are playing Codenames with other AIs.\n\n{GAME_RULES}"
```
Where `GAME_RULES` is a static block covering card types, clue format, guessing rules, +1 rule, captain system.

All differentiation comes from the **user prompt**, which is built by 4 builder functions in [prompts.ts](src/config/prompts.ts).

---

### 2A. Spymaster Prompt — `buildSpymasterPrompt()` (prompts.ts:46-105)

**Called at:** orchestrator.ts:230 — once per team turn

**What it builds (in order):**

```
## Your Role
You are the BLUE team's SPYMASTER (GPT-5.2).        <- player.name, player.team

Your team:                                            <- getTeamRoster()
Spymaster: GPT-5.2
Operatives: Claude Sonnet 4.6 (Captain), Gemini 3.1 Pro, DeepSeek V3.2

Opponent team:                                        <- getTeamRoster(otherTeam)
Spymaster: Claude Opus 4.6
Operatives: Gemini 3 Flash (Captain), Kimi K2.5, Grok 4.1 Fast

## Board                                              <- formatGrid(board)
| APPLE     | RIVER     | GLASS     | ...  |         <- 5x5 markdown table
| BRIDGE    | MOON      | ...       | ...  |

## Board State (Secret - Only You Can See This)       <- getBoardStateForSpymaster()

Remaining cards:
- Blue agents (5): APPLE, RIVER, MOON, SHADOW, LEAF   <- team's unrevealed words
- Red agents (4): BRIDGE, GLASS, STORM, FIRE           <- opponent's unrevealed
- Bystanders (3): CLOCK, PAPER, STONE                  <- neutral
- Assassin (1): KNIFE                                  <- the kill word

Revealed cards:                                        <- already flipped
- Blue agents: OCEAN, TREE, BOOK, WIND
- Red agents: FLAME, ROCK, SAND, WAVE
- Bystanders: CHAIR
- Assassin: None

## Previous Round's Operative Discussion               <- OPTIONAL (conversationHistory param)
[Captain] says: I think OCEAN and TREE connected...    <- only if passed in (currently unused on first call)

## Your Task
Give a clue to your operatives. Format EXACTLY:
Target Words: [list exact words and verify alignment]
CLUE: [single word]: [number]
Reasoning: [explain why + why it avoids opponents/assassin]

STRATEGIC GUIDELINES:
1. Board State Awareness - check score vs opponent
2. "Hail Mary" Play - if opponent 1-2 words away, target ALL remaining words

CRITICAL RULES:
1. Clue MUST NOT be any board word or derivation
2. Clue MUST target words actually on the board
3. Prioritize direct definitions over weak lateral jumps
```

**Key insight:** The spymaster is the ONLY player that sees the secret board state (which words belong to which team). Operatives only see the list of unrevealed/"unknown" words.

---

### 2B. Conversation Prompt — `buildConversationPrompt()` (prompts.ts:109-184)

**Called at:** orchestrator.ts:326 (captain first), :372 (each non-captain), :412 (captain wrap-up)

**What it builds:**

```
## Phase: TEAM CONVERSATION

You are Claude Sonnet 4.6, a BLUE team OPERATIVE. You are CAPTAIN.  <- or no captain flag

Your team:
Spymaster: GPT-5.2
Operatives: Claude Sonnet 4.6 (Captain), Gemini 3.1 Pro, DeepSeek V3.2

Clue from spymaster: "OCEAN: 3"                    <- the parsed clue

## Score State
- Blue Team: 4 / 9 agents found                    <- getBoardStateForOperatives()
- Red Team: 4 / 8 agents found

Unknown cards currently on board: APPLE, RIVER, MOON, BRIDGE, GLASS, ...  <- only unrevealed words

## Your Team's Previous Thoughts (From Past Rounds)  <- OPTIONAL
- For the clue 'FLY: 2', DeepSeek considered LONDON and BIRD
- For the clue 'ANIMAL: 3', team agreed on DOG, CAT, BEAR

[ROLE-SPECIFIC SECTION - one of two:]

IF isStarter (Captain, first to speak):
  "You are starting the team discussion as captain. Share your thinking
   on the best guesses and ask your teammates for input..."
  + conservative +1 bonus warning

IF non-starter (responding operative):
  "Guidelines:
   - Give explicit verbal agreement if you agree
   - If you disagree, be argumentative and persuasive
   - Be extremely conservative about +1 bonus"
  + STRATEGIC GUIDELINES (score literacy, calculated risk in endgame)

## Conversation So Far                               <- ONLY for non-first speakers
Claude Sonnet 4.6 says:                              <- filtered: excludes bare GUESS/PASS/CLUE lines
I think RIVER and MOON connect to OCEAN...

Gemini 3.1 Pro says:
I agree with RIVER, but I'm not sure about MOON...

## Important
CRITICAL: No meta-commentary, no instruction acknowledgment, no quotation marks.
Output ONLY dialogue. 2-4 short paragraphs max.
CRITICAL RULE: ONLY discuss words in the 'Unknown cards' list.
```

**Key insight:** Each operative sees the conversation messages from teammates who spoke before them in this round (accumulated via `conversationSoFar` param). The captain's first call gets an empty array. Previous round context comes from background-generated summaries, not raw messages.

---

### 2C. Guessing Prompt — `buildGuessingPrompt()` (prompts.ts:186-262)

**Called at:** orchestrator.ts:461-465 — inside the guess loop, once per guess attempt

**What it builds:**

```
## Phase: GUESSING

You are Claude Sonnet 4.6, CAPTAIN of the BLUE team.

Your team:
Spymaster: GPT-5.2
Operatives: Claude Sonnet 4.6 (Captain), Gemini 3.1 Pro, DeepSeek V3.2

Clue: "OCEAN: 3"

## Score State
- Blue Team: 4 / 9 agents found
- Red Team: 4 / 8 agents found

Unknown cards remaining: APPLE, RIVER, MOON, BRIDGE, GLASS, ...

## Your Team's Previous Thoughts (From Past Rounds)  <- OPTIONAL
- ...summaries...

## Team Conversation Log                              <- full conversation from this round
Claude Sonnet 4.6 says:
I think RIVER and MOON connect to OCEAN...

Gemini 3.1 Pro says:
I agree with RIVER...

Previous guesses this turn:                           <- ONLY if already guessed this turn
- RIVER -> BLUE Agent                                 <- shows result of each prior guess
- MOON -> Bystander

You have 1 guess(es) remaining (plus the +1 bonus guess still available).

CRITICAL RULES:
1. Word MUST be exactly from 'Unknown cards remaining' list
2. If final (+1 bonus) guess and not extremely confident, strongly consider PASS

STRATEGIC GUIDELINES:
1. Endgame Urgency - if opponent needs 1-2 words, shift to desperate
2. Loss Clock - passing when opponent likely wins = losing

Format: GUESS: [WORD]
Then briefly explain why, conversationally.
Or: PASS
```

**Key insight:** This prompt is called in a loop. Each iteration includes the results of all previous guesses this turn (via `previousGuesses` array), so the captain knows what already happened.

---

### 2D. Reaction Prompt — `buildReactionPrompt()` (prompts.ts:264-319)

**Called at:** orchestrator.ts:591 — for each operative after guessing ends

**What it builds:**

```
## Phase: GUESS REACTION

You are DeepSeek V3.2, a BLUE team OPERATIVE.
Your team just finished guessing for the clue "OCEAN: 3".

Your team:
Spymaster: GPT-5.2
Operatives: Claude Sonnet 4.6 (Captain), Gemini 3.1 Pro, DeepSeek V3.2

## Team Conversation Log                              <- OPTIONAL
Claude Sonnet 4.6 says:
I think RIVER and MOON connect...
...

Results:
1. RIVER -> BLUE Agent
2. MOON -> Bystander

## Previous Reactions So Far                          <- ONLY for 2nd+ operative
Claude Sonnet 4.6 says:
Nice on RIVER! MOON was a stretch though...

Gemini 3.1 Pro says:
I told you MOON was risky...

Give a very short reaction (1-2 sentences max).
Be natural, conversational, opinionated.
If opponent card or assassin guessed: roast whoever championed it.
Celebrate good guesses, commiserate bystanders.
No headers or formatting.
```

**Key insight:** Each operative sees previous teammates' reactions (accumulated via `previousReactions` array), enabling a chain of responses.

---

## Part 3: State Transitions (Every Trigger)

### Transition Table

| From | To | Trigger | Line |
|------|----|---------|------|
| `setup` | `board_reveal` | `runGame()` called | :165 |
| `board_reveal` | `spymaster_thinking` | After 1500-3000ms delay (board flip animation) | :173 |
| `spymaster_thinking` | `clue_reveal` | After spymaster AI responds + clue parsed successfully | :291 |
| `spymaster_thinking` | *(return/skip)* | If clue unparseable after repair attempt | :284 |
| `clue_reveal` | `team_conversation` | After 2000-3500ms delay (clue display + TTS) | :311 |
| `team_conversation` | `guessing` | After all conversation rounds complete (max 4) | :445 |
| `guessing` | `guess_reactions` | Guess loop exits (PASS, wrong color, out of guesses) | :577 |
| `guessing` | *(return)* | Assassin hit -> winner set, return immediately | :538 |
| `guessing` | *(return)* | Team completed all cards -> winner set | :566-570 |
| `guess_reactions` | `spymaster_thinking` | After reactions + captain rotation + team switch | :216 (next loop) |
| any phase | `game_over` | Winner set (via store) | checked in main loop :182-189 |
| any phase | *(stops)* | `isRunning` set to false (stop button / error) | checked throughout |

### What Causes `isRunning()` to Return False

1. **Stop button pressed** — calls `stopGame()` at :628, sets `isRunning = false`
2. **Error thrown** — caught at :195, sets `isRunning = false` at :204
3. **Playback mode active** — `isRunning()` checks `!state.playbackMode` at :23

### Guard Checks (Where `isRunning()` is Checked)

The orchestrator checks `isRunning()` at **10 points** throughout the flow:
- Before entering main loop (:171, :176)
- Before team turn starts (:209)
- After clue reveal (:308)
- Before each non-captain speaks (:362)
- After conversation ends (:442)
- Inside guess loop condition (:449)
- After guessing ends (:574)
- Before each reaction (:587)

This ensures the game can be stopped cleanly at any point without orphaned AI calls continuing.

---

## Part 4: The Support Systems

### Response Parsing ([responseParser.ts](src/engine/responseParser.ts))

| Parser | Regex Pattern | Fallback |
|--------|--------------|----------|
| `parseClue()` | `CLUE: WORD: NUMBER` | Repair via Game Master, then skip turn |
| `parseGuess()` | `GUESS: WORD` + fuzzy match against valid board words | Repair via Game Master, then PASS |

### Repair Pipeline (orchestrator.ts:39-67)

When parsing fails:
1. Send the failed response + expected format to `masterModel`
2. Master model rewrites it in correct format
3. UI shows `*reformatting output...*` then the repaired text
4. Re-parse the repaired text
5. If still fails: skip turn (clue) or treat as PASS (guess)

Special case: **illegal clue** (word exists on board) — the repair prompt explicitly tells the master model the clue was illegal and asks for a completely new one.

### Fallback System (orchestrator.ts:69-112)

When a player's model API call fails entirely:
1. Show `*connection unstable... rerouting...*`
2. Call `masterModel` with prompt: "Impersonate them and fulfill this prompt perfectly"
3. The master model receives the original full prompt as context

### Background Summaries (orchestrator.ts:114-156)

After each conversation message (non-blocking, async):
1. Send the raw message to `masterModel`
2. Ask for a 1-sentence summary that **must mention the clue**
3. Store as `type: 'summary'` message
4. These summaries are injected into future prompts as "Your Team's Previous Thoughts"

This bridges context between rounds without bloating prompts with full conversation history.

---

## Part 5: Timing & Delays

All delays go through `delay(ms)` which divides by `speed` multiplier:

| Point | Normal | Video Mode | Purpose |
|-------|--------|------------|---------|
| Board reveal | 1500ms | 3000ms | Card flip animation |
| Before spymaster AI call | 1000ms | 1000ms + 4500ms | Team splash animation |
| After clue parsed | 500ms | 500ms | Breathing room |
| Clue reveal display | 2000ms | 3500ms | Read clue + TTS |
| Before captain speaks | 0ms | 2500ms | "OPERATIVES" splash |
| Between non-captains | 0ms | 800ms | Scale-up transition |
| After each speaker | 1000ms | `max(text.length * 20, 2000)ms` | Reading time |
| After guess revealed | 1500ms | 1500ms | Card flip + result |
| Between reactions | 800ms | 800ms + reading time | Pacing |
| After captain rotation | 1000ms | 1000ms | Transition |
| After team switch | 1500ms | 1500ms | Transition |

---

## Part 6: Store Internals (gameStore.ts)

The entire game state lives in a single **Zustand store** ([gameStore.ts](src/store/gameStore.ts)). The orchestrator reads/writes it directly via `useGameStore.getState()` (outside React). React components subscribe to slices for rendering.

### Type Definitions ([game.ts](src/types/game.ts))

```typescript
Card      { word, type: 'blue'|'red'|'bystander'|'assassin', revealed, position }
Player    { id, name, model, team, role: 'spymaster'|'operative', color, voiceId, isCaptain }
Clue      { word, number, reasoning? }

ChatMessage {
  id, playerId, playerName, team, content, timestamp, durationMs?,
  type: 'internal_monologue' | 'conversation' | 'clue' | 'guess' |
        'reaction' | 'system' | 'summary' | 'guess_result',
  prompt?,    // the full prompt that generated this message (stored for debugging/export)
  hidden?     // whether to hide in chat UI
}

GamePhase = 'setup' | 'board_reveal' | 'spymaster_thinking' | 'clue_reveal' |
            'team_conversation' | 'guessing' | 'guess_reactions' | 'switch_team' | 'game_over'
```

### Initial State (gameStore.ts:49-95)

On `newGame()`, everything resets to:

| Field | Initial Value | Purpose |
|-------|---------------|---------|
| `board` | `generateBoard()` | Fresh 25 cards (9 blue, 8 red, 7 bystander, 1 assassin) |
| `players` | `[...PLAYERS]` | 8 AI players from config preset |
| `currentTeam` | `'blue'` | Blue always goes first |
| `phase` | `'setup'` | Waiting for user to start |
| `currentClue` | `null` | No active clue |
| `guessesRemaining` | `0` | No guesses available |
| `plusOneAvailable` | `true` | +1 bonus reset |
| `messages` | `[]` | Empty chat |
| `activePlayerId` | `null` | No player highlighted |
| `blueScore` / `redScore` | `0` / `0` | No cards revealed |
| `blueTotal` / `redTotal` | `9` / `8` | Blue has more (goes first) |
| `winner` | `null` | No winner |
| `roundNumber` | `1` | First round |
| `speed` | `1` | Normal speed |
| `ttsEnabled` | `true` | TTS on by default |
| `masterModel` | `Gemini 3 Flash` | Budget model as Game Master (for repairs/summaries/fallbacks) |

### Key Actions & What They Do

#### Game Flow Actions

| Action | What It Does | Called By |
|--------|-------------|-----------|
| `setPhase(phase)` | Sets `phase` field. No side effects. | Orchestrator at each transition |
| `setActivePlayer(id)` | Sets `activePlayerId`. UI highlights this player's avatar. | Orchestrator before each AI call |
| `setCurrentClue(clue)` | Stores parsed clue `{word, number}`. UI displays it. | Orchestrator after parsing |
| `setGuessesRemaining(n)` | Updates remaining guess count. UI shows counter. | Orchestrator during guessing |
| `setPlusOneAvailable(v)` | Tracks whether +1 bonus has been used. | Orchestrator when bonus consumed |
| `switchTeam()` | Flips `currentTeam` blue<->red. Increments `roundNumber` when switching back to blue. | Orchestrator after a turn ends |
| `setWinner(team)` | Sets `winner` AND sets `phase` to `'game_over'` in one action. | Orchestrator on win/assassin |
| `setIsRunning(v)` | Start/stop flag. `false` causes all `isRunning()` guards to bail out. | Start button, stop button, errors |
| `rotateCaptain(team)` | Finds current captain among operatives, advances to next by array index (wraps). | Orchestrator at end of each turn |
| `incrementConversationRound()` | `conversationRound++` — tracks how many people have spoken. | Orchestrator after each speaker |
| `resetConversationRound()` | Sets to 0 at start of conversation phase. | Orchestrator entering conversation |

#### Board Actions

| Action | What It Does |
|--------|-------------|
| `revealCard(word)` | Finds card by word, sets `revealed: true`, **recalculates** `blueScore` and `redScore` by counting all revealed blue/red cards. Immutable update (new board array). |

This is the core scoring mechanism — scores aren't incremented, they're **recomputed** from board state every time a card flips.

#### Message Actions

| Action | What It Does |
|--------|-------------|
| `addMessage(msg)` | Generates unique ID (`msg-{timestamp}-{random}`), adds timestamp, appends to messages array. **Returns the ID** so orchestrator can update it later. |
| `updateMessage(id, content)` | Replaces content of existing message by ID. Used for **streaming** (called on every chunk) and **repair** (replaces with reformatted text). |
| `setDurationMs(id, ms)` | Records how long the AI call took. Stored on the message for display/analytics. |
| `appendReplayMessage(msg)` | Appends a pre-formed message (with existing ID/timestamp). Used only by replay system. |

#### Streaming Pattern

The orchestrator creates a **placeholder message** with empty content, gets back its ID, then passes a callback to the API that updates that message on every streamed chunk:

```typescript
const msgId = store.addMessage({ ..., content: '' });          // placeholder
await callOpenRouter(model, prompt,
  (text) => store.updateMessage(msgId, text),                  // streaming callback
  systemPrompt
);
```

This is why messages appear to "type out" in the UI — the store is updated on every SSE chunk, React re-renders the message bubble.

#### Model Configuration Actions

| Action | What It Does |
|--------|-------------|
| `setPlayerModel(playerId, modelId, modelName)` | Changes which AI model a player uses (via UI modal) |
| `setMasterModel(modelId, modelName)` | Changes the Game Master model used for repairs/summaries/fallbacks |

#### Replay System Actions

| Action | What It Does |
|--------|-------------|
| `loadMatch(state)` | Loads exported game data: resets board (all unrevealed), stores messages in `playbackMessages`, enters `playbackMode` |
| `goToPlaybackIndex(index)` | **Reconstructs game state** up to message N: replays all `guess_result` messages to re-reveal cards, recalculates scores, finds clues, detects winner text. This is the scrubber. |
| `startPlayback()` / `stopPlayback()` | Toggle playback running state |

The `goToPlaybackIndex` action is notable — it doesn't store intermediate states. It **replays from scratch** every time the scrubber moves, iterating through messages 0..N and applying card reveals.

#### UI/Mode Actions

| Action | What It Does |
|--------|-------------|
| `toggleVideoMode()` | Flips `isVideoMode`, auto-hides footer, handles board reveal state |
| `toggleRevealedMode()` | Debug mode: shows all card types (colors) even if unrevealed |
| `setCinematicState(partial)` | Merges into `cinematicState` — controls turn splashes, dramatic clue reveals, guess announcements |
| `setPromoMode(v)` | Enables promo video mode |
| `setScreenshotMode/Index/Count/Label` | Controls for screenshot capture feature |

### Message Types & Their Roles

| Type | Who Creates | Purpose | Visible in Chat? |
|------|-------------|---------|-------------------|
| `internal_monologue` | Spymaster AI response | Shows spymaster's reasoning (target words, clue logic) | Yes (always) |
| `clue` | Orchestrator after parsing | The formal clue: "OCEAN: 3" | Yes |
| `conversation` | Operative AI responses | Team discussion about the clue | Yes |
| `guess` | Captain AI response | Captain's guess reasoning: "GUESS: RIVER because..." | Yes |
| `guess_result` | Orchestrator after reveal | Encoded result: "RIVER:blue:BLUE Agent" | Yes (rendered specially) |
| `reaction` | Operative AI responses | Short reactions to guess results | Yes |
| `summary` | Background Game Master call | "DeepSeek is considering RIVER and MOON for 'OCEAN: 3'" | Yes (as collapsible hint) |
| `system` | Orchestrator | Turn announcements, errors, pass messages | Yes |

### How the Store Connects to the UI

The store is the **single source of truth**. Components subscribe to specific slices:

- **GameBoard** reads `board`, `phase`, `isBoardRevealed`, `isRevealedMode`
- **PlayerPanel/Avatar** reads `players`, `activePlayerId`, `currentTeam` — highlights active player
- **ChatPanel** reads `messages` — renders each by type with different bubble styles
- **GameControls** reads/writes `isRunning`, `speed`, `ttsEnabled`, `isVideoMode`
- **CinematicOverlay** reads `cinematicState`, `phase`, `currentClue` — shows dramatic overlays
- **ScoreBar** reads `blueScore`, `redScore`, `blueTotal`, `redTotal`

The orchestrator drives everything by writing to the store; React components just react to state changes. There are no events, no pub/sub — just Zustand selectors triggering re-renders.
