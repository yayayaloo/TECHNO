import { create } from 'zustand';

export type GameState = 'START' | 'PLAYING' | 'GAME_OVER' | 'LEADERBOARD';

interface GameStore {
  score: number;
  clicks: number;
  hits: number;
  gameState: GameState;
  timeLeft: number;
  playerName: string;
  combo: number;
  maxCombo: number;
  shakeTrigger: number;

  // Computed (but we track raw clicks/hits for precision)
  accuracy: () => number;
  multiplier: () => number;

  // Actions
  setGameState: (state: GameState) => void;
  incrementScore: (points: number) => void;
  registerClick: (hit: boolean) => void;
  decrementTime: () => void;
  setPlayerName: (name: string) => void;
  resetGame: () => void;
}

export const useGameStore = create<GameStore>((set, get) => ({
  score: 0,
  clicks: 0,
  hits: 0,
  gameState: 'START',
  timeLeft: 30, // 30 second intense arcade
  playerName: '',
  combo: 0,
  maxCombo: 0,
  shakeTrigger: 0,

  accuracy: () => {
    const { clicks, hits } = get();
    if (clicks === 0) return 0;
    return Math.round((hits / clicks) * 100);
  },

  multiplier: () => {
    const { combo } = get();
    // 1x base, +1 for every 5 consecutive hits
    return Math.floor(combo / 5) + 1;
  },

  setGameState: (gameState) => set({ gameState }),

  incrementScore: (points) => set((state) => {
    const multi = points > 0 ? get().multiplier() : 1;
    return { score: Math.max(0, state.score + (points * multi)) };
  }),

  registerClick: (hit) => set((state) => {
    if (hit) {
      const newCombo = state.combo + 1;
      return {
        clicks: state.clicks + 1,
        hits: state.hits + 1,
        combo: newCombo,
        maxCombo: Math.max(state.maxCombo, newCombo)
      };
    } else {
      // Miss: Penalize score, reset combo, and trigger screen shake
      return {
        clicks: state.clicks + 1,
        score: Math.max(0, state.score - 1),
        combo: 0,
        shakeTrigger: state.shakeTrigger + 1
      };
    }
  }),

  decrementTime: () => set((state) => ({ timeLeft: Math.max(0, state.timeLeft - 1) })),

  setPlayerName: (playerName) => set({ playerName }),

  resetGame: () => set({
    score: 0,
    clicks: 0,
    hits: 0,
    timeLeft: 30,
    combo: 0,
    maxCombo: 0,
    gameState: 'PLAYING'
  }),
}));
