import { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { decodeDrawToken, getWheelOptionsForGiver } from '../lib/secretSanta';
import { playWinChime } from '../lib/sound';
import {
  DrawIdentityLock,
  loadIdentityLock,
  lockIdentity,
  markSpinCompleted,
  saveLastDrawSession,
} from '../lib/storage';
import { MatulosLogo } from './MatulosLogo';
import { RouletteWheel } from './RouletteWheel';

interface ParticipantViewProps {
  token: string;
  onGoHome: () => void;
}

export function ParticipantView({ token, onGoHome }: ParticipantViewProps) {
  const decoded = useMemo(() => decodeDrawToken(token), [token]);

  const [identityLock, setIdentityLock] = useState<DrawIdentityLock | null>(() =>
    decoded.ok ? loadIdentityLock(decoded.draw.id, decoded.draw.participants.length) : null,
  );
  const [pendingIndex, setPendingIndex] = useState<number | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const [hasSpunNow, setHasSpunNow] = useState(false);
  // Start hidden if reopening a previously completed spin so nobody peeks over the shoulder
  const [resultHidden, setResultHidden] = useState(() =>
    decoded.ok
      ? Boolean(loadIdentityLock(decoded.draw.id, decoded.draw.participants.length)?.hasSpun)
      : false,
  );
  const [soundEnabled, setSoundEnabled] = useState(true);

  const draw = decoded.ok ? decoded.draw : null;
  const lockedIndex = identityLock?.lockedGiverIndex ?? null;

  const wheelData = useMemo(
    () => (draw && lockedIndex !== null ? getWheelOptionsForGiver(draw, lockedIndex) : null),
    [draw, lockedIndex],
  );

  useEffect(() => {
    if (!decoded.ok || !draw) return;
    saveLastDrawSession({
      token,
      drawId: draw.id,
      title: draw.title,
      lockedGiverName: lockedIndex !== null ? draw.participants[lockedIndex] : undefined,
      updatedAt: Date.now(),
    });
  }, [decoded.ok, draw, token, lockedIndex]);

  if (!decoded.ok || !draw) {
    return (
      <div className="page-shell">
        <section className="card error-card">
          <MatulosLogo size="sm" />
          <h1 className="section-title">Link inválido</h1>
          <p className="section-subtitle">{!decoded.ok ? decoded.error : 'Link inválido.'}</p>
          <button type="button" className="btn btn-primary btn-lg" onClick={onGoHome}>
            Ir para a página inicial da Família Matulos
          </button>
        </section>
      </div>
    );
  }

  const showResultCard = !isSpinning && (hasSpunNow || Boolean(identityLock?.hasSpun));

  const handleConfirmPermanentIdentity = (index: number) => {
    const locked = lockIdentity(draw.id, index, draw.participants.length);
    saveLastDrawSession({
      token,
      drawId: draw.id,
      title: draw.title,
      lockedGiverName: draw.participants[locked.lockedGiverIndex],
      updatedAt: Date.now(),
    });
    setIdentityLock(locked);
    setPendingIndex(null);
    setIsSpinning(false);
    setHasSpunNow(false);
    setResultHidden(locked.hasSpun);
  };

  const handleSpinStart = () => {
    setIsSpinning(true);
    setHasSpunNow(false);
  };

  const handleSpinEnd = () => {
    setIsSpinning(false);
    setHasSpunNow(true);
    setResultHidden(false);

    const updated = markSpinCompleted(draw.id, draw.participants.length);
    if (updated) {
      setIdentityLock(updated);
    }

    playWinChime(soundEnabled);

    try {
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!prefersReducedMotion) {
        void confetti({
          particleCount: 70,
          spread: 65,
          origin: { y: 0.62 },
          colors: ['#D94A38', '#1E4D3E', '#E5A93C', '#FAF6F0'],
        });
      }
    } catch {
      // Ignore confetti canvas errors
    }
  };

  return (
    <div className="page-shell">
      <header className="hero hero--compact">
        <MatulosLogo size="sm" />
        <p className="event-label">{draw.title || 'Família Matulos'}</p>

        {lockedIndex === null ? (
          <>
            <h1 className="hero-title">Quem és tu?</h1>
            <p className="hero-subtitle">
              Bem-vindo ao Amigo Secreto da <strong>Família Matulos</strong>! Escolhe o teu nome
              abaixo — depois de confirmares, não poderás mudar neste browser.
            </p>
          </>
        ) : (
          <>
            <h1 className="hero-title">Olá, {draw.participants[lockedIndex]}!</h1>
            <p className="hero-subtitle">
              Gira a roleta para descobrir a quem vais dar prenda neste Natal.
            </p>
          </>
        )}
      </header>

      {lockedIndex === null ? (
        <section className="card select-card">
          <div className="anti-curiosity-note">
            <Lock size={17} />
            <span>
              <strong>Regra Anti-Curiosos:</strong> cada pessoa só pode ver o seu próprio amigo
              secreto. Depois de confirmares o teu nome, o acesso fica trancado nessa escolha.
            </span>
          </div>

          <div className="participant-grid" role="list">
            {draw.participants.map((name, idx) => {
              const isPending = pendingIndex === idx;

              return (
                <button
                  key={`${name}-${idx}`}
                  type="button"
                  role="listitem"
                  className={`name-card ${isPending ? 'name-card--selected' : ''}`}
                  onClick={() => setPendingIndex(idx)}
                >
                  <span className="name-card-avatar">{name.charAt(0).toUpperCase()}</span>
                  <span className="name-card-info">
                    <span className="name-card-label">{name}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {pendingIndex !== null && (
            <div className="confirm-panel" role="region" aria-live="polite">
              <div className="confirm-panel-text">
                <AlertTriangle size={20} />
                <div>
                  <strong>Confirmas que és {draw.participants[pendingIndex]}?</strong>
                  <p>
                    Atenção: assim que confirmares, este browser fica bloqueado em{' '}
                    <strong>{draw.participants[pendingIndex]}</strong> e não poderás trocar para
                    ver o amigo secreto de mais ninguém.
                  </p>
                </div>
              </div>
              <div className="confirm-panel-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setPendingIndex(null)}
                >
                  Escolher outro antes de confirmar
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => handleConfirmPermanentIdentity(pendingIndex)}
                >
                  <UserCheck size={17} />
                  <span>Sim, sou {draw.participants[pendingIndex]}</span>
                </button>
              </div>
            </div>
          )}
        </section>
      ) : (
        wheelData && (
          <section className="card roulette-card">
            <div className="roulette-topbar">
              <span className="identity-locked-pill">
                <Lock size={14} />
                <span>Identidade fixa: {draw.participants[lockedIndex]}</span>
              </span>

              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setSoundEnabled((v) => !v)}
                aria-label={soundEnabled ? 'Desativar som' : 'Ativar som'}
              >
                {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
                <span>{soundEnabled ? 'Som ligado' : 'Sem som'}</span>
              </button>
            </div>

            <div className="guarantee-banner guarantee-banner--compact">
              <ShieldCheck size={17} />
              <span>
                {wheelData.excludedHouseholdNames.length > 0 ? (
                  <>
                    O teu nome (<strong>{draw.participants[lockedIndex]}</strong>) e quem é da tua
                    casa (<strong>{wheelData.excludedHouseholdNames.join(', ')}</strong>) ficaram
                    fora da roleta — não trocam prendas entre si.
                  </>
                ) : (
                  <>
                    O teu nome (<strong>{draw.participants[lockedIndex]}</strong>) foi removido da
                    roleta e este browser ficou trancado apenas para ti.
                  </>
                )}
              </span>
            </div>

            <RouletteWheel
              key={lockedIndex}
              options={wheelData.options}
              targetSliceIndex={wheelData.targetSliceIndex}
              soundEnabled={soundEnabled}
              hasRevealed={showResultCard}
              onSpinStart={handleSpinStart}
              onSpinEnd={handleSpinEnd}
            />

            {showResultCard && (
              <div className="result-reveal" role="status" aria-live="polite">
                <p className="result-kicker">O teu amigo secreto é:</p>
                {resultHidden ? (
                  <div className="result-hidden-box">
                    <span>Resultado escondido para evitar olhares curiosos</span>
                  </div>
                ) : (
                  <div className="result-name-box">{wheelData.receiverName}</div>
                )}

                <div className="result-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setResultHidden((v) => !v)}
                  >
                    {resultHidden ? <Eye size={16} /> : <EyeOff size={16} />}
                    <span>{resultHidden ? 'Mostrar quem me calhou' : 'Esconder nome'}</span>
                  </button>
                </div>
              </div>
            )}

            <div className="subtle-footer">
              <button
                type="button"
                className="text-btn"
                onClick={onGoHome}
                disabled={isSpinning}
              >
                Página inicial (a tua sessão fica guardada)
              </button>
            </div>
          </section>
        )
      )}
    </div>
  );
}
