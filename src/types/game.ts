export type Team = 'blue' | 'red';
export type CardType = 'blue' | 'red' | 'bystander' | 'assassin';
export type PlayerRole = 'spymaster' | 'operative';

export interface Card {
  word: string;
  type: CardType;
  revealed: boolean;
  position: number;
}

export interface Player {
  id: string;
  name: string;
  model: string;
  team: Team;
  role: PlayerRole;
  color: string;
  voiceId: string;
  isCaptain: boolean;
}

export interface Clue {
  word: string;
  number: number;
  reasoning?: string;
}

export interface Guess {
  word: string;
  result: CardType | null;
}

export interface ContextSlide {
  title: string;
  subtitle?: string;
  duration?: number;
}

export interface CinematicState {
  showTurnSplash: boolean;
  splashText: string;
  showTeamTurnSplash: boolean;
  showDramaticClue: boolean;
  guessAnnouncement: { word: string; result: 'pending' | 'correct' | 'wrong' | 'assassin' } | null;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  team: Team;
  content: string;
  type: 'internal_monologue' | 'conversation' | 'clue' | 'guess' | 'reaction' | 'system' | 'summary' | 'guess_result';
  prompt?: string;
  hidden?: boolean;
  timestamp: number;
  durationMs?: number;
}

export type GamePhase =
  | 'setup'
  | 'board_reveal'
  | 'spymaster_thinking'
  | 'clue_reveal'
  | 'team_conversation'
  | 'guessing'
  | 'guess_reactions'
  | 'switch_team'
  | 'game_over';

export interface GameState {
  board: Card[];
  players: Player[];
  currentTeam: Team;
  phase: GamePhase;
  currentClue: Clue | null;
  guessesRemaining: number;
  plusOneAvailable: boolean;
  messages: ChatMessage[];
  activePlayerId: string | null;
  blueScore: number;
  redScore: number;
  blueTotal: number;
  redTotal: number;
  winner: Team | null;
  roundNumber: number;
  isRunning: boolean;
  speed: number;
  ttsEnabled: boolean;
  conversationRound: number;
  isRevealedMode: boolean;
  isVideoMode: boolean;
  isBoardRevealed: boolean;
  isFooterHidden: boolean;
  masterModel: { id: string; name: string };
  promoMode: boolean;
  activeContextSlide: ContextSlide | null;
  playbackMode: boolean;
  playbackMessages: ChatMessage[];
  playbackSpeed: number;
  currentPlaybackIndex: number;
  originalReplayBoard: Card[];
  cinematicState: CinematicState;
  screenshotMode: boolean;
  screenshotFrameIndex: number;
  screenshotFrameCount: number;
  screenshotFrameLabel: string;
}
