import React, { useEffect, useState } from 'react';
import { AimTrainer } from './components/AimTrainer';
import { Leaderboard } from './components/Leaderboard';
import { useGameStore } from './store/useGameStore';
import { syncScore } from './lib/supabase';
import { initAudio, playStartChime, playGameOverGong } from './lib/audioEngine';
import { Target, Crosshair, Award, Home, Trophy, User } from 'lucide-react';

function App() {
  const { gameState, score, accuracy, setGameState, resetGame, clicks, hits, timeLeft, playerName, setPlayerName, shakeTrigger } = useGameStore();

  const [localName, setLocalName] = useState(playerName || '');
  const [shake, setShake] = useState(false);

  // Trigger screen shake
  useEffect(() => {
    if (shakeTrigger > 0) {
      setShake(true);
      const timer = setTimeout(() => setShake(false), 300); // Shake duration
      return () => clearTimeout(timer);
    }
  }, [shakeTrigger]);

  // ------------------------------------------------------------------
  // Timer countdown – fires every second while PLAYING and time > 0
  // When timeLeft hits 0 → transition to GAME_OVER right here
  // ------------------------------------------------------------------
  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    // If timer already at 0, immediately end
    if (timeLeft <= 0) {
      setGameState('GAME_OVER');
      return;
    }

    const id = window.setInterval(() => {
      const current = useGameStore.getState().timeLeft;
      if (current <= 1) {
        useGameStore.getState().decrementTime();
        useGameStore.getState().setGameState('GAME_OVER');
        playGameOverGong();
        clearInterval(id);
      } else {
        useGameStore.getState().decrementTime();
      }
    }, 1000);

    return () => clearInterval(id);
  }, [gameState]); // only re-run when gameState changes, NOT on every timeLeft tick

  return (
    <div className={shake ? "animate-shake" : ""} style={{ width: '100vw', height: '100vh', position: 'relative', overflow: 'hidden', background: '#0d0f12' }}>

      {/* Canvas Layer – always mounted */}
      <div style={{ position: 'absolute', inset: 0, zIndex: 1 }}>
        <AimTrainer />
      </div>

      {/* UI Overlay Layer */}
      <div style={{ position: 'absolute', inset: 0, zIndex: 10, pointerEvents: 'none' }}>

        {/* HUD */}
        {gameState === 'PLAYING' && <HUD />}

        {/* Start Screen */}
        {gameState === 'START' && (
          <div className="animate-fade-in" style={{
            position: 'absolute', inset: 0,
            display: 'flex', justifyContent: 'center', alignItems: 'center',
            backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)', pointerEvents: 'auto'
          }}>
            <div className="glass-panel" style={{ textAlign: 'center', maxWidth: '400px', width: '90%' }}>
              <Target size={64} color="var(--primary-color)" style={{ margin: '0 auto 1rem' }} />
              <h1 className="title-glow" style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>Neuro Aim</h1>
              <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
                Test your reflexes. Targets shrink and speed up over time. You have 60 seconds.
              </p>

              {/* Name Input on Start Screen */}
              <div style={{ position: 'relative', marginBottom: '1.5rem' }}>
                <User size={18} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  className="input-field"
                  type="text"
                  placeholder="Enter your name..."
                  maxLength={12}
                  value={localName}
                  onChange={(e) => setLocalName(e.target.value)}
                  style={{ paddingLeft: '42px' }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <button
                  className="btn-primary"
                  style={{ width: '100%', opacity: localName.trim() ? 1 : 0.5, cursor: localName.trim() ? 'pointer' : 'not-allowed' }}
                  disabled={!localName.trim()}
                  onClick={() => {
                    if (localName.trim()) {
                      initAudio(); // Initialize audio context on first user interaction
                      playStartChime();
                      setPlayerName(localName.trim());
                      resetGame();
                    }
                  }}
                >
                  <Crosshair size={20} style={{ verticalAlign: 'middle', marginRight: '8px' }} />
                  Start Training
                </button>
                <button className="btn-primary" style={{ width: '100%', background: 'rgba(255,255,255,0.05)', color: 'var(--text-main)', boxShadow: 'none', border: '1px solid rgba(255,255,255,0.1)' }} onClick={() => {
                  if (localName.trim()) setPlayerName(localName.trim());
                  setGameState('LEADERBOARD');
                }}>
                  <Trophy size={20} style={{ verticalAlign: 'middle', marginRight: '8px', color: '#ffd700' }} />
                  Leaderboard
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Game Over Screen */}
        {gameState === 'GAME_OVER' && (
          <GameOverScreen
            score={score}
            accuracy={accuracy()}
            clicks={clicks}
            hits={hits}
            playerName={playerName}
            goLeaderboard={() => setGameState('LEADERBOARD')}
            goHome={() => setGameState('START')}
          />
        )}

        {/* Leaderboard Screen */}
        {gameState === 'LEADERBOARD' && <Leaderboard />}

      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// HUD Component
// ------------------------------------------------------------------
const HUD: React.FC = () => {
  const { score, accuracy, timeLeft, combo, multiplier } = useGameStore();

  return (
    <div style={{
      position: 'absolute', top: 0, left: 0, right: 0,
      padding: '24px', display: 'flex', justifyContent: 'space-between',
      alignItems: 'flex-start', pointerEvents: 'none'
    }}>
      <div style={{
        display: 'flex', gap: '24px',
        padding: '12px 24px',
        pointerEvents: 'none',
        textShadow: '0 2px 8px rgba(0,0,0,0.8)'
      }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px' }}>Time</span>
          <span style={{ fontSize: '1.8rem', fontWeight: 800, color: timeLeft <= 10 ? 'var(--danger-color)' : '#fff', lineHeight: 1 }}>{timeLeft}s</span>
        </div>
        <div style={{ width: '1px', backgroundColor: 'rgba(255,255,255,0.1)' }} />
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px' }}>Score</span>
          <span style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--primary-color)', lineHeight: 1 }}>{score}</span>
        </div>
        <div style={{ width: '1px', backgroundColor: 'rgba(255,255,255,0.1)' }} />
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px' }}>Combo</span>
          <span style={{ fontSize: '1.8rem', fontWeight: 800, color: combo > 0 ? '#e040fb' : 'var(--text-muted)', lineHeight: 1 }}>
            {combo} <span style={{ fontSize: '1.2rem' }}>x{multiplier()}</span>
          </span>
        </div>
        <div style={{ width: '1px', backgroundColor: 'rgba(255,255,255,0.1)' }} />
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px' }}>Accuracy</span>
          <span style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--secondary-color)', lineHeight: 1 }}>{accuracy()}%</span>
        </div>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------
// Game Over Component (Glassmorphism overlay)
// ------------------------------------------------------------------
const GameOverScreen: React.FC<{
  score: number;
  accuracy: number;
  clicks: number;
  hits: number;
  playerName: string;
  goLeaderboard: () => void;
  goHome: () => void;
}> = ({ score, accuracy, clicks, hits, playerName, goLeaderboard, goHome }) => {
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Auto-submit score once when this screen mounts
  useEffect(() => {
    if (score > 0 && playerName && !submitted) {
      setSubmitting(true);
      syncScore(playerName, score, accuracy).then(() => {
        setSubmitting(false);
        setSubmitted(true);
      });
    } else if (score === 0) {
      setSubmitted(true); // Nothing to submit
    }
  }, [score, accuracy, playerName, submitted]);

  return (
    <div className="animate-fade-in" style={{
      position: 'absolute', inset: 0,
      display: 'flex', justifyContent: 'center', alignItems: 'center',
      backgroundColor: 'rgba(255, 75, 75, 0.08)', backdropFilter: 'blur(16px)', pointerEvents: 'auto'
    }}>
      <div className="glass-panel" style={{ textAlign: 'center', maxWidth: '500px', width: '90%', padding: '3rem 2rem' }}>
        <h2 className="title-glow" style={{
          fontSize: '2.5rem', marginBottom: '1.5rem', color: '#fff',
          background: 'none', textShadow: '0 0 20px rgba(255, 75, 75, 0.5)'
        }}>
          Time's Up!
        </h2>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '32px' }}>
          <div className="stat-box" style={{ background: 'rgba(0, 210, 255, 0.1)', borderColor: 'rgba(0, 210, 255, 0.2)' }}>
            <span className="stat-label" style={{ color: 'rgba(255,255,255,0.7)' }}>Final Score</span>
            <span className="stat-value" style={{ color: 'var(--primary-color)', fontSize: '2rem' }}>{score}</span>
          </div>
          <div className="stat-box" style={{ background: 'rgba(58, 123, 213, 0.1)', borderColor: 'rgba(58, 123, 213, 0.2)' }}>
            <span className="stat-label" style={{ color: 'rgba(255,255,255,0.7)' }}>Accuracy</span>
            <span className="stat-value" style={{ color: 'var(--secondary-color)', fontSize: '2rem' }}>{accuracy}%</span>
          </div>
          <div className="stat-box">
            <span className="stat-label">Targets Hit</span>
            <span className="stat-value">{hits}</span>
          </div>
          <div className="stat-box">
            <span className="stat-label">Total Clicks</span>
            <span className="stat-value">{clicks}</span>
          </div>
        </div>

        <div style={{ marginBottom: '32px', fontSize: '1rem', color: 'var(--text-muted)', textAlign: 'center' }}>
          <span style={{
            color: score >= 80 ? '#ffdd00' : score >= 50 ? 'var(--success-color)' : score >= 25 ? 'var(--secondary-color)' : 'var(--text-muted)',
            fontWeight: 600,
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px'
          }}>
            <Award size={18} />
            {score >= 80 ? '\u{1F525} Legendary! You are a machine!' :
              score >= 50 ? '\u{1F3AF} Insane reflexes! Well played!' :
                score >= 25 ? '\u{1F4AA} Great run! Keep training!' :
                  score >= 10 ? '\u{1F440} Not bad, but you can do better!' :
                    '\u{1F624} Better luck next time! Try again!'}
          </span>
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <button className="btn-primary" style={{ flex: 1, background: 'rgba(255,255,255,0.1)', color: '#fff', boxShadow: 'none' }} onClick={goHome}>
            <Home size={20} style={{ verticalAlign: 'middle', marginRight: '8px' }} />
            Home
          </button>
          <button className="btn-primary" style={{ flex: 2 }} onClick={goLeaderboard}>
            {submitting ? (
              <span className="loading-spinner" style={{ display: 'inline-block', width: '20px', height: '20px', marginRight: '8px', verticalAlign: 'middle', borderWidth: '2px' }} />
            ) : (
              <Trophy size={20} style={{ verticalAlign: 'middle', marginRight: '8px', color: '#ffd700' }} />
            )}
            {submitting ? 'Saving...' : 'View Leaderboard'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default App;
