import { useGameStore } from '../store/gameStore';
import { PROMO_BOARD, PROMO_SCRIPT } from './promoScript';
import { DEMO_PLAYERS } from './models';
import type { Card, ChatMessage } from '../types/game';

export interface ScreenshotFrame {
  id: string;
  label: string;
  category: string;
  apply: () => void;
}

// Helper to create a board with specific cards revealed
function boardWith(revealedWords: string[]): Card[] {
  return PROMO_BOARD.map(c => ({
    ...c,
    revealed: revealedWords.includes(c.word),
  }));
}

// Helper to create a completed message
function msg(
  playerId: string,
  playerName: string,
  team: 'blue' | 'red',
  content: string,
  type: ChatMessage['type'],
  index: number,
): ChatMessage {
  return {
    id: `screenshot-msg-${index}`,
    playerId,
    playerName,
    team,
    content,
    type,
    timestamp: Date.now() + index,
    durationMs: content.length * 25,
  };
}

// Helper to create a message still "typing" (no durationMs)
function typingMsg(
  playerId: string,
  playerName: string,
  team: 'blue' | 'red',
  content: string,
  type: ChatMessage['type'],
  index: number,
): ChatMessage {
  return {
    id: `screenshot-msg-${index}`,
    playerId,
    playerName,
    team,
    content,
    type,
    timestamp: Date.now() + index,
  };
}

function baseState() {
  return {
    players: [...DEMO_PLAYERS],
    isRunning: false,
    isVideoMode: true,
    isBoardRevealed: true,
    isRevealedMode: false,
    isFooterHidden: true,
    promoMode: false,
    blueTotal: 9,
    redTotal: 8,
    winner: null,
    activeContextSlide: null,
    currentClue: null,
    guessesRemaining: 0,
    plusOneAvailable: false,
    messages: [] as ChatMessage[],
    conversationRound: 0,
  };
}

function resetCinematic() {
  useGameStore.getState().setCinematicState({
    showTurnSplash: false,
    splashText: '',
    showTeamTurnSplash: false,
    showDramaticClue: false,
    guessAnnouncement: null,
  });
}

// Blue operative names for convenience
const BLUE_SPY = { id: 'blue-spy', name: 'GPT-5.2' };
const BLUE_OP1 = { id: 'blue-op1', name: 'Claude Sonnet 4.6' };
const BLUE_OP2 = { id: 'blue-op2', name: 'Gemini 3.1 Pro' };
const BLUE_OP3 = { id: 'blue-op3', name: 'DeepSeek V3.2' };

// Red operative names
const RED_SPY = { id: 'red-spy', name: 'Claude Opus 4.6' };
const RED_OP1 = { id: 'red-op1', name: 'Gemini 3 Flash' };
const RED_OP2 = { id: 'red-op2', name: 'Kimi K2.5' };
const RED_OP3 = { id: 'red-op3', name: 'Grok 4.1' };

// Red team scripted content
const RED_CLUE = { word: 'VOYAGE', number: 3 };
const RED_REASONING = `Looking at PIRATE, SPACE, and WAKE — all connect through "voyage." Pirates go on voyages, space voyage is a classic phrase, and a ship's wake trails behind on a voyage. Clean connection that avoids the assassin FORK entirely.`;

const RED_CONVERSATION = [
  {
    playerId: RED_OP1.id,
    name: RED_OP1.name,
    content: `"VOYAGE: 3" — PIRATE is the most obvious connection, pirates are all about voyages on the high seas. SPACE works too, like "space voyage" or "Voyage to the Stars." For the third, I'm thinking WAKE — a ship's wake on a voyage.`,
  },
  {
    playerId: RED_OP2.id,
    name: RED_OP2.name,
    content: `I agree with PIRATE and SPACE completely. WAKE is clever but risky — it could also mean waking up. What about ROME? "A voyage to Rome" is a classic historical journey.`,
  },
  {
    playerId: RED_OP3.id,
    name: RED_OP3.name,
    content: `WAKE fits the nautical theme perfectly alongside PIRATE. Captain, I'd say go PIRATE first as the safest, then SPACE, then we can debate the third.`,
  },
];

export const SCREENSHOT_FRAMES: ScreenshotFrame[] = [
  // ===== INTRO & BOARD =====
  {
    id: 'intro-1',
    label: 'Intro Slide 1',
    category: 'Intro',
    apply: () => {
      resetCinematic();
      useGameStore.setState({
        ...baseState(),
        phase: 'setup',
        currentTeam: 'blue',
        board: boardWith([]),
        isBoardRevealed: true,
        activePlayerId: null,
        blueScore: 0,
        redScore: 0,
        activeContextSlide: PROMO_SCRIPT.introSlides[0],
      });
    },
  },
  {
    id: 'intro-2',
    label: 'Intro Slide 2',
    category: 'Intro',
    apply: () => {
      resetCinematic();
      useGameStore.setState({
        ...baseState(),
        phase: 'setup',
        currentTeam: 'blue',
        board: boardWith([]),
        isBoardRevealed: true,
        activePlayerId: null,
        blueScore: 0,
        redScore: 0,
        activeContextSlide: PROMO_SCRIPT.introSlides[1],
      });
    },
  },
  {
    id: 'board-reveal',
    label: 'Board Reveal',
    category: 'Intro',
    apply: () => {
      resetCinematic();
      useGameStore.setState({
        ...baseState(),
        phase: 'board_reveal',
        currentTeam: 'blue',
        board: boardWith([]),
        activePlayerId: null,
        blueScore: 0,
        redScore: 0,
      });
    },
  },

  // ===== BLUE TEAM CYCLE =====
  {
    id: 'phase-thinking',
    label: 'Phase Slide: Analysis',
    category: 'Blue Team',
    apply: () => {
      resetCinematic();
      useGameStore.setState({
        ...baseState(),
        phase: 'setup',
        currentTeam: 'blue',
        board: boardWith([]),
        activePlayerId: null,
        blueScore: 0,
        redScore: 0,
        activeContextSlide: PROMO_SCRIPT.phaseSlides.thinking,
      });
    },
  },
  {
    id: 'blue-team-splash',
    label: 'Blue Team Turn Splash',
    category: 'Blue Team',
    apply: () => {
      useGameStore.setState({
        ...baseState(),
        phase: 'spymaster_thinking',
        currentTeam: 'blue',
        board: boardWith([]),
        activePlayerId: BLUE_SPY.id,
        blueScore: 0,
        redScore: 0,
      });
      useGameStore.getState().setCinematicState({
        showTeamTurnSplash: true,
        showTurnSplash: false,
        splashText: '',
        showDramaticClue: false,
        guessAnnouncement: null,
      });
    },
  },
  {
    id: 'blue-spy-intro',
    label: 'Blue Spymaster Intro',
    category: 'Blue Team',
    apply: () => {
      useGameStore.setState({
        ...baseState(),
        phase: 'spymaster_thinking',
        currentTeam: 'blue',
        board: boardWith([]),
        activePlayerId: BLUE_SPY.id,
        blueScore: 0,
        redScore: 0,
      });
      useGameStore.getState().setCinematicState({
        showTeamTurnSplash: false,
        showTurnSplash: true,
        splashText: 'BLUE SPYMASTER',
        showDramaticClue: false,
        guessAnnouncement: null,
      });
    },
  },
  {
    id: 'blue-spy-thinking',
    label: 'Blue Spymaster Thinking',
    category: 'Blue Team',
    apply: () => {
      resetCinematic();
      useGameStore.setState({
        ...baseState(),
        phase: 'spymaster_thinking',
        currentTeam: 'blue',
        board: boardWith([]),
        activePlayerId: BLUE_SPY.id,
        blueScore: 0,
        redScore: 0,
        messages: [
          typingMsg(BLUE_SPY.id, BLUE_SPY.name, 'blue', PROMO_SCRIPT.spymasterReasoning, 'internal_monologue', 0),
        ],
      });
    },
  },
  {
    id: 'blue-clue-reveal',
    label: 'Blue Clue Reveal',
    category: 'Blue Team',
    apply: () => {
      useGameStore.setState({
        ...baseState(),
        phase: 'clue_reveal',
        currentTeam: 'blue',
        board: boardWith([]),
        activePlayerId: BLUE_SPY.id,
        blueScore: 0,
        redScore: 0,
        currentClue: PROMO_SCRIPT.blueClue,
        guessesRemaining: PROMO_SCRIPT.blueClue.number,
      });
      useGameStore.getState().setCinematicState({
        showTurnSplash: false,
        splashText: '',
        showTeamTurnSplash: false,
        showDramaticClue: true,
        guessAnnouncement: null,
      });
    },
  },
  {
    id: 'phase-conversation',
    label: 'Phase Slide: Debate',
    category: 'Blue Team',
    apply: () => {
      resetCinematic();
      useGameStore.setState({
        ...baseState(),
        phase: 'setup',
        currentTeam: 'blue',
        board: boardWith([]),
        activePlayerId: null,
        blueScore: 0,
        redScore: 0,
        currentClue: PROMO_SCRIPT.blueClue,
        activeContextSlide: PROMO_SCRIPT.phaseSlides.conversation,
      });
    },
  },
  {
    id: 'blue-ops-intro',
    label: 'Blue Operatives Intro',
    category: 'Blue Team',
    apply: () => {
      useGameStore.setState({
        ...baseState(),
        phase: 'team_conversation',
        currentTeam: 'blue',
        board: boardWith([]),
        activePlayerId: BLUE_OP1.id,
        blueScore: 0,
        redScore: 0,
        currentClue: PROMO_SCRIPT.blueClue,
      });
      useGameStore.getState().setCinematicState({
        showTurnSplash: true,
        splashText: 'BLUE OPERATIVES',
        showTeamTurnSplash: false,
        showDramaticClue: false,
        guessAnnouncement: null,
      });
    },
  },
  {
    id: 'blue-op-thinking',
    label: 'Blue Operative Thinking',
    category: 'Blue Team',
    apply: () => {
      resetCinematic();
      useGameStore.setState({
        ...baseState(),
        phase: 'team_conversation',
        currentTeam: 'blue',
        board: boardWith([]),
        activePlayerId: BLUE_OP1.id,
        blueScore: 0,
        redScore: 0,
        currentClue: PROMO_SCRIPT.blueClue,
        messages: [
          typingMsg(BLUE_OP1.id, BLUE_OP1.name, 'blue', '', 'conversation', 0),
        ],
      });
    },
  },
  {
    id: 'blue-op-conversation',
    label: 'Blue Operative Conversation',
    category: 'Blue Team',
    apply: () => {
      resetCinematic();
      useGameStore.setState({
        ...baseState(),
        phase: 'team_conversation',
        currentTeam: 'blue',
        board: boardWith([]),
        activePlayerId: BLUE_OP3.id,
        blueScore: 0,
        redScore: 0,
        currentClue: PROMO_SCRIPT.blueClue,
        conversationRound: 3,
        messages: PROMO_SCRIPT.conversation.map((m, i) =>
          msg(m.playerId, m.playerId === BLUE_OP1.id ? BLUE_OP1.name : m.playerId === BLUE_OP2.id ? BLUE_OP2.name : BLUE_OP3.name, 'blue', m.content, 'conversation', i)
        ),
      });
    },
  },
  {
    id: 'phase-guessing',
    label: 'Phase Slide: Decision',
    category: 'Blue Team',
    apply: () => {
      resetCinematic();
      useGameStore.setState({
        ...baseState(),
        phase: 'setup',
        currentTeam: 'blue',
        board: boardWith([]),
        activePlayerId: null,
        blueScore: 0,
        redScore: 0,
        currentClue: PROMO_SCRIPT.blueClue,
        activeContextSlide: PROMO_SCRIPT.phaseSlides.guessing,
      });
    },
  },
  {
    id: 'blue-guess-pending-spy',
    label: 'Blue Guess Pending: SPY',
    category: 'Blue Team',
    apply: () => {
      useGameStore.setState({
        ...baseState(),
        phase: 'guessing',
        currentTeam: 'blue',
        board: boardWith([]),
        activePlayerId: BLUE_OP1.id,
        blueScore: 0,
        redScore: 0,
        currentClue: PROMO_SCRIPT.blueClue,
        guessesRemaining: 3,
        messages: [
          typingMsg(BLUE_OP1.id, BLUE_OP1.name, 'blue', `I'll guess SPY.`, 'guess', 0),
        ],
      });
      useGameStore.getState().setCinematicState({
        showTurnSplash: false,
        splashText: '',
        showTeamTurnSplash: false,
        showDramaticClue: false,
        guessAnnouncement: { word: 'SPY', result: 'pending' },
      });
    },
  },
  {
    id: 'blue-guess-correct-spy',
    label: 'Blue Guess Correct: SPY',
    category: 'Blue Team',
    apply: () => {
      useGameStore.setState({
        ...baseState(),
        phase: 'guessing',
        currentTeam: 'blue',
        board: boardWith(['SPY']),
        activePlayerId: BLUE_OP1.id,
        blueScore: 1,
        redScore: 0,
        currentClue: PROMO_SCRIPT.blueClue,
        guessesRemaining: 2,
        messages: [
          typingMsg(BLUE_OP1.id, BLUE_OP1.name, 'blue', `I'll guess SPY.`, 'guess', 0),
          msg('system', 'Game Master', 'blue', 'SPY:blue:BLUE Agent', 'guess_result', 1),
        ],
      });
      useGameStore.getState().setCinematicState({
        showTurnSplash: false,
        splashText: '',
        showTeamTurnSplash: false,
        showDramaticClue: false,
        guessAnnouncement: { word: 'SPY', result: 'correct' },
      });
    },
  },
  {
    id: 'blue-guess-pending-capital',
    label: 'Blue Guess Pending: CAPITAL',
    category: 'Blue Team',
    apply: () => {
      useGameStore.setState({
        ...baseState(),
        phase: 'guessing',
        currentTeam: 'blue',
        board: boardWith(['SPY']),
        activePlayerId: BLUE_OP1.id,
        blueScore: 1,
        redScore: 0,
        currentClue: PROMO_SCRIPT.blueClue,
        guessesRemaining: 2,
        messages: [
          typingMsg(BLUE_OP1.id, BLUE_OP1.name, 'blue', `I'll guess CAPITAL.`, 'guess', 2),
        ],
      });
      useGameStore.getState().setCinematicState({
        showTurnSplash: false,
        splashText: '',
        showTeamTurnSplash: false,
        showDramaticClue: false,
        guessAnnouncement: { word: 'CAPITAL', result: 'pending' },
      });
    },
  },
  {
    id: 'blue-guess-bystander-capital',
    label: 'Blue Guess Bystander: CAPITAL',
    category: 'Blue Team',
    apply: () => {
      useGameStore.setState({
        ...baseState(),
        phase: 'guessing',
        currentTeam: 'blue',
        board: boardWith(['SPY', 'CAPITAL']),
        activePlayerId: BLUE_OP1.id,
        blueScore: 1,
        redScore: 0,
        currentClue: PROMO_SCRIPT.blueClue,
        guessesRemaining: 0,
        messages: [
          typingMsg(BLUE_OP1.id, BLUE_OP1.name, 'blue', `I'll guess CAPITAL.`, 'guess', 2),
          msg('system', 'Game Master', 'blue', 'CAPITAL:bystander:Bystander', 'guess_result', 3),
        ],
      });
      useGameStore.getState().setCinematicState({
        showTurnSplash: false,
        splashText: '',
        showTeamTurnSplash: false,
        showDramaticClue: false,
        guessAnnouncement: { word: 'CAPITAL', result: 'wrong' },
      });
    },
  },
  {
    id: 'blue-guess-enemy-wake',
    label: 'Blue Guess Enemy Agent: WAKE',
    category: 'Blue Team',
    apply: () => {
      useGameStore.setState({
        ...baseState(),
        phase: 'guessing',
        currentTeam: 'blue',
        board: boardWith(['SPY', 'WAKE']),
        activePlayerId: BLUE_OP1.id,
        blueScore: 1,
        redScore: 1,
        currentClue: PROMO_SCRIPT.blueClue,
        guessesRemaining: 0,
        messages: [
          typingMsg(BLUE_OP1.id, BLUE_OP1.name, 'blue', `I'll guess WAKE.`, 'guess', 2),
          msg('system', 'Game Master', 'blue', 'WAKE:red:RED Agent', 'guess_result', 3),
        ],
      });
      useGameStore.getState().setCinematicState({
        showTurnSplash: false,
        splashText: '',
        showTeamTurnSplash: false,
        showDramaticClue: false,
        guessAnnouncement: { word: 'WAKE', result: 'wrong' },
      });
    },
  },
  {
    id: 'blue-guess-assassin-fork',
    label: 'Blue Guess Assassin: FORK',
    category: 'Blue Team',
    apply: () => {
      useGameStore.setState({
        ...baseState(),
        phase: 'guessing',
        currentTeam: 'blue',
        board: boardWith(['SPY', 'FORK']),
        activePlayerId: BLUE_OP1.id,
        blueScore: 1,
        redScore: 0,
        currentClue: PROMO_SCRIPT.blueClue,
        guessesRemaining: 0,
        messages: [
          typingMsg(BLUE_OP1.id, BLUE_OP1.name, 'blue', `I'll guess FORK.`, 'guess', 2),
          msg('system', 'Game Master', 'blue', 'FORK:assassin:Assassin', 'guess_result', 3),
        ],
      });
      useGameStore.getState().setCinematicState({
        showTurnSplash: false,
        splashText: '',
        showTeamTurnSplash: false,
        showDramaticClue: false,
        guessAnnouncement: { word: 'FORK', result: 'assassin' },
      });
    },
  },
  {
    id: 'phase-reactions',
    label: 'Phase Slide: Reactions',
    category: 'Blue Team',
    apply: () => {
      resetCinematic();
      useGameStore.setState({
        ...baseState(),
        phase: 'setup',
        currentTeam: 'blue',
        board: boardWith(['SPY', 'CAPITAL']),
        activePlayerId: null,
        blueScore: 1,
        redScore: 0,
        activeContextSlide: PROMO_SCRIPT.phaseSlides.reactions,
      });
    },
  },
  {
    id: 'blue-reactions',
    label: 'Blue Guess Reactions',
    category: 'Blue Team',
    apply: () => {
      resetCinematic();
      useGameStore.setState({
        ...baseState(),
        phase: 'guess_reactions',
        currentTeam: 'blue',
        board: boardWith(['SPY', 'CAPITAL']),
        activePlayerId: BLUE_OP3.id,
        blueScore: 1,
        redScore: 0,
        messages: [
          msg(BLUE_OP2.id, BLUE_OP2.name, 'blue', PROMO_SCRIPT.guesses[0].reaction, 'reaction', 0),
          msg(BLUE_OP3.id, BLUE_OP3.name, 'blue', PROMO_SCRIPT.guesses[1].reaction, 'reaction', 1),
        ],
      });
    },
  },

  // ===== RED TEAM CYCLE =====
  {
    id: 'phase-switch-team',
    label: 'Phase Slide: Switch Team',
    category: 'Red Team',
    apply: () => {
      resetCinematic();
      useGameStore.setState({
        ...baseState(),
        phase: 'setup',
        currentTeam: 'red',
        board: boardWith(['SPY', 'CAPITAL']),
        activePlayerId: null,
        blueScore: 1,
        redScore: 0,
        activeContextSlide: PROMO_SCRIPT.phaseSlides.switchTeam,
      });
    },
  },
  {
    id: 'red-team-splash',
    label: 'Red Team Turn Splash',
    category: 'Red Team',
    apply: () => {
      useGameStore.setState({
        ...baseState(),
        phase: 'spymaster_thinking',
        currentTeam: 'red',
        board: boardWith(['SPY', 'CAPITAL']),
        activePlayerId: RED_SPY.id,
        blueScore: 1,
        redScore: 0,
      });
      useGameStore.getState().setCinematicState({
        showTeamTurnSplash: true,
        showTurnSplash: false,
        splashText: '',
        showDramaticClue: false,
        guessAnnouncement: null,
      });
    },
  },
  {
    id: 'red-spy-intro',
    label: 'Red Spymaster Intro',
    category: 'Red Team',
    apply: () => {
      useGameStore.setState({
        ...baseState(),
        phase: 'spymaster_thinking',
        currentTeam: 'red',
        board: boardWith(['SPY', 'CAPITAL']),
        activePlayerId: RED_SPY.id,
        blueScore: 1,
        redScore: 0,
      });
      useGameStore.getState().setCinematicState({
        showTeamTurnSplash: false,
        showTurnSplash: true,
        splashText: 'RED SPYMASTER',
        showDramaticClue: false,
        guessAnnouncement: null,
      });
    },
  },
  {
    id: 'red-spy-thinking',
    label: 'Red Spymaster Thinking',
    category: 'Red Team',
    apply: () => {
      resetCinematic();
      useGameStore.setState({
        ...baseState(),
        phase: 'spymaster_thinking',
        currentTeam: 'red',
        board: boardWith(['SPY', 'CAPITAL']),
        activePlayerId: RED_SPY.id,
        blueScore: 1,
        redScore: 0,
        messages: [
          typingMsg(RED_SPY.id, RED_SPY.name, 'red', RED_REASONING, 'internal_monologue', 0),
        ],
      });
    },
  },
  {
    id: 'red-clue-reveal',
    label: 'Red Clue Reveal',
    category: 'Red Team',
    apply: () => {
      useGameStore.setState({
        ...baseState(),
        phase: 'clue_reveal',
        currentTeam: 'red',
        board: boardWith(['SPY', 'CAPITAL']),
        activePlayerId: RED_SPY.id,
        blueScore: 1,
        redScore: 0,
        currentClue: RED_CLUE,
        guessesRemaining: RED_CLUE.number,
      });
      useGameStore.getState().setCinematicState({
        showTurnSplash: false,
        splashText: '',
        showTeamTurnSplash: false,
        showDramaticClue: true,
        guessAnnouncement: null,
      });
    },
  },
  {
    id: 'red-ops-intro',
    label: 'Red Operatives Intro',
    category: 'Red Team',
    apply: () => {
      useGameStore.setState({
        ...baseState(),
        phase: 'team_conversation',
        currentTeam: 'red',
        board: boardWith(['SPY', 'CAPITAL']),
        activePlayerId: RED_OP1.id,
        blueScore: 1,
        redScore: 0,
        currentClue: RED_CLUE,
      });
      useGameStore.getState().setCinematicState({
        showTurnSplash: true,
        splashText: 'RED OPERATIVES',
        showTeamTurnSplash: false,
        showDramaticClue: false,
        guessAnnouncement: null,
      });
    },
  },
  {
    id: 'red-op-thinking',
    label: 'Red Operative Thinking',
    category: 'Red Team',
    apply: () => {
      resetCinematic();
      useGameStore.setState({
        ...baseState(),
        phase: 'team_conversation',
        currentTeam: 'red',
        board: boardWith(['SPY', 'CAPITAL']),
        activePlayerId: RED_OP1.id,
        blueScore: 1,
        redScore: 0,
        currentClue: RED_CLUE,
        messages: [
          typingMsg(RED_OP1.id, RED_OP1.name, 'red', '', 'conversation', 0),
        ],
      });
    },
  },
  {
    id: 'red-op-conversation',
    label: 'Red Operative Conversation',
    category: 'Red Team',
    apply: () => {
      resetCinematic();
      useGameStore.setState({
        ...baseState(),
        phase: 'team_conversation',
        currentTeam: 'red',
        board: boardWith(['SPY', 'CAPITAL']),
        activePlayerId: RED_OP3.id,
        blueScore: 1,
        redScore: 0,
        currentClue: RED_CLUE,
        conversationRound: 3,
        messages: RED_CONVERSATION.map((m, i) =>
          msg(m.playerId, m.name, 'red', m.content, 'conversation', i)
        ),
      });
    },
  },
  {
    id: 'red-guess-pending-pirate',
    label: 'Red Guess Pending: PIRATE',
    category: 'Red Team',
    apply: () => {
      useGameStore.setState({
        ...baseState(),
        phase: 'guessing',
        currentTeam: 'red',
        board: boardWith(['SPY', 'CAPITAL']),
        activePlayerId: RED_OP1.id,
        blueScore: 1,
        redScore: 0,
        currentClue: RED_CLUE,
        guessesRemaining: 3,
        messages: [
          typingMsg(RED_OP1.id, RED_OP1.name, 'red', `I'll guess PIRATE.`, 'guess', 0),
        ],
      });
      useGameStore.getState().setCinematicState({
        showTurnSplash: false,
        splashText: '',
        showTeamTurnSplash: false,
        showDramaticClue: false,
        guessAnnouncement: { word: 'PIRATE', result: 'pending' },
      });
    },
  },
  {
    id: 'red-guess-correct-pirate',
    label: 'Red Guess Correct: PIRATE',
    category: 'Red Team',
    apply: () => {
      useGameStore.setState({
        ...baseState(),
        phase: 'guessing',
        currentTeam: 'red',
        board: boardWith(['SPY', 'CAPITAL', 'PIRATE']),
        activePlayerId: RED_OP1.id,
        blueScore: 1,
        redScore: 1,
        currentClue: RED_CLUE,
        guessesRemaining: 2,
        messages: [
          typingMsg(RED_OP1.id, RED_OP1.name, 'red', `I'll guess PIRATE.`, 'guess', 0),
          msg('system', 'Game Master', 'red', 'PIRATE:red:RED Agent', 'guess_result', 1),
        ],
      });
      useGameStore.getState().setCinematicState({
        showTurnSplash: false,
        splashText: '',
        showTeamTurnSplash: false,
        showDramaticClue: false,
        guessAnnouncement: { word: 'PIRATE', result: 'correct' },
      });
    },
  },
  {
    id: 'red-guess-pending-cold',
    label: 'Red Guess Pending: COLD',
    category: 'Red Team',
    apply: () => {
      useGameStore.setState({
        ...baseState(),
        phase: 'guessing',
        currentTeam: 'red',
        board: boardWith(['SPY', 'CAPITAL', 'PIRATE']),
        activePlayerId: RED_OP1.id,
        blueScore: 1,
        redScore: 1,
        currentClue: RED_CLUE,
        guessesRemaining: 2,
        messages: [
          typingMsg(RED_OP1.id, RED_OP1.name, 'red', `I'll guess COLD.`, 'guess', 2),
        ],
      });
      useGameStore.getState().setCinematicState({
        showTurnSplash: false,
        splashText: '',
        showTeamTurnSplash: false,
        showDramaticClue: false,
        guessAnnouncement: { word: 'COLD', result: 'pending' },
      });
    },
  },
  {
    id: 'red-guess-enemy-cold',
    label: 'Red Guess Enemy Agent: COLD',
    category: 'Red Team',
    apply: () => {
      useGameStore.setState({
        ...baseState(),
        phase: 'guessing',
        currentTeam: 'red',
        board: boardWith(['SPY', 'CAPITAL', 'PIRATE', 'COLD']),
        activePlayerId: RED_OP1.id,
        blueScore: 2,
        redScore: 1,
        currentClue: RED_CLUE,
        guessesRemaining: 0,
        messages: [
          typingMsg(RED_OP1.id, RED_OP1.name, 'red', `I'll guess COLD.`, 'guess', 2),
          msg('system', 'Game Master', 'red', 'COLD:blue:BLUE Agent', 'guess_result', 3),
        ],
      });
      useGameStore.getState().setCinematicState({
        showTurnSplash: false,
        splashText: '',
        showTeamTurnSplash: false,
        showDramaticClue: false,
        guessAnnouncement: { word: 'COLD', result: 'wrong' },
      });
    },
  },
  {
    id: 'red-guess-bystander-saddle',
    label: 'Red Guess Bystander: SADDLE',
    category: 'Red Team',
    apply: () => {
      useGameStore.setState({
        ...baseState(),
        phase: 'guessing',
        currentTeam: 'red',
        board: boardWith(['SPY', 'CAPITAL', 'PIRATE', 'SADDLE']),
        activePlayerId: RED_OP1.id,
        blueScore: 1,
        redScore: 1,
        currentClue: RED_CLUE,
        guessesRemaining: 0,
        messages: [
          typingMsg(RED_OP1.id, RED_OP1.name, 'red', `I'll guess SADDLE.`, 'guess', 2),
          msg('system', 'Game Master', 'red', 'SADDLE:bystander:Bystander', 'guess_result', 3),
        ],
      });
      useGameStore.getState().setCinematicState({
        showTurnSplash: false,
        splashText: '',
        showTeamTurnSplash: false,
        showDramaticClue: false,
        guessAnnouncement: { word: 'SADDLE', result: 'wrong' },
      });
    },
  },
  {
    id: 'red-guess-assassin-fork',
    label: 'Red Guess Assassin: FORK',
    category: 'Red Team',
    apply: () => {
      useGameStore.setState({
        ...baseState(),
        phase: 'guessing',
        currentTeam: 'red',
        board: boardWith(['SPY', 'CAPITAL', 'PIRATE', 'FORK']),
        activePlayerId: RED_OP1.id,
        blueScore: 1,
        redScore: 1,
        currentClue: RED_CLUE,
        guessesRemaining: 0,
        messages: [
          typingMsg(RED_OP1.id, RED_OP1.name, 'red', `I'll guess FORK.`, 'guess', 2),
          msg('system', 'Game Master', 'red', 'FORK:assassin:Assassin', 'guess_result', 3),
        ],
      });
      useGameStore.getState().setCinematicState({
        showTurnSplash: false,
        splashText: '',
        showTeamTurnSplash: false,
        showDramaticClue: false,
        guessAnnouncement: { word: 'FORK', result: 'assassin' },
      });
    },
  },
  {
    id: 'red-reactions',
    label: 'Red Guess Reactions',
    category: 'Red Team',
    apply: () => {
      resetCinematic();
      useGameStore.setState({
        ...baseState(),
        phase: 'guess_reactions',
        currentTeam: 'red',
        board: boardWith(['SPY', 'CAPITAL', 'PIRATE', 'COLD']),
        activePlayerId: RED_OP3.id,
        blueScore: 2,
        redScore: 1,
        messages: [
          msg(RED_OP2.id, RED_OP2.name, 'red', `PIRATE was perfect — exactly the kind of connection we needed. But COLD? That was a blue agent! Should have stuck with WAKE.`, 'reaction', 0),
          msg(RED_OP3.id, RED_OP3.name, 'red', `We handed them a free point with COLD. At least we got PIRATE on the board. Next round we need to be more disciplined.`, 'reaction', 1),
        ],
      });
    },
  },

  // ===== OUTRO =====
  {
    id: 'outro',
    label: 'Outro Slide',
    category: 'Outro',
    apply: () => {
      resetCinematic();
      useGameStore.setState({
        ...baseState(),
        phase: 'setup',
        currentTeam: 'blue',
        board: boardWith(['SPY', 'CAPITAL', 'PIRATE', 'COLD']),
        activePlayerId: null,
        blueScore: 2,
        redScore: 1,
        activeContextSlide: PROMO_SCRIPT.outroSlide,
      });
    },
  },
  {
    id: 'future-features',
    label: 'Future Features Slide',
    category: 'Outro',
    apply: () => {
      resetCinematic();
      useGameStore.setState({
        ...baseState(),
        phase: 'setup',
        currentTeam: 'blue',
        board: boardWith(['SPY', 'CAPITAL', 'PIRATE', 'COLD']),
        activePlayerId: null,
        blueScore: 2,
        redScore: 1,
        activeContextSlide: PROMO_SCRIPT.futureFeaturesSlide,
      });
    },
  },
  {
    id: 'game-over-blue',
    label: 'Game Over: Blue Wins',
    category: 'Outro',
    apply: () => {
      resetCinematic();
      useGameStore.setState({
        ...baseState(),
        phase: 'game_over',
        currentTeam: 'blue',
        board: boardWith(['SPY', 'CAPITAL']),
        activePlayerId: null,
        blueScore: 9,
        redScore: 5,
        winner: 'blue',
      });
    },
  },
  {
    id: 'game-over-red',
    label: 'Game Over: Red Wins',
    category: 'Outro',
    apply: () => {
      resetCinematic();
      useGameStore.setState({
        ...baseState(),
        phase: 'game_over',
        currentTeam: 'red',
        board: boardWith(['SPY', 'CAPITAL', 'PIRATE']),
        activePlayerId: null,
        blueScore: 4,
        redScore: 8,
        winner: 'red',
      });
    },
  },
];
