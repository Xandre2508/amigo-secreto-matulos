import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Gift,
  Link2,
  Lock,
  Share2,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { buildShareUrl } from '../lib/secretSanta';
import { LastCreatedDraw, LastDrawSession } from '../lib/storage';
import { MatulosLogo } from './MatulosLogo';

interface HomeWelcomeViewProps {
  lastSession: LastDrawSession | null;
  lastCreatedDraw: LastCreatedDraw | null;
  onResumeToken: (token: string) => void;
  onStartOrganizer: () => void;
  onOpenLastCreated: () => void;
}

export function HomeWelcomeView({
  lastSession,
  lastCreatedDraw,
  onResumeToken,
  onStartOrganizer,
  onOpenLastCreated,
}: HomeWelcomeViewProps) {
  const [copiedCreated, setCopiedCreated] = useState(false);

  const createdShareUrl = lastCreatedDraw
    ? buildShareUrl(window.location.origin, window.location.pathname, lastCreatedDraw.token)
    : '';

  const createdWhatsappUrl = createdShareUrl
    ? `https://wa.me/?text=${encodeURIComponent(
        `🎄 *${lastCreatedDraw?.title || 'Amigo Secreto — Família Matulos'}*\nAbre este link, escolhe o teu nome (atenção: depois fica bloqueado no teu browser!) e gira a roleta:\n${createdShareUrl}`,
      )}`
    : '';

  const handleCopyCreated = async () => {
    if (!createdShareUrl) return;
    try {
      await navigator.clipboard.writeText(createdShareUrl);
      setCopiedCreated(true);
      window.setTimeout(() => setCopiedCreated(false), 2500);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = createdShareUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedCreated(true);
      window.setTimeout(() => setCopiedCreated(false), 2500);
    }
  };

  return (
    <div className="page-shell">
      {lastSession && (
        <section className="card resume-session-card" aria-label="Sessão guardada">
          <div className="resume-session-header">
            <div className="resume-session-icon">
              {lastSession.lockedGiverName ? <UserCheck size={22} /> : <Gift size={22} />}
            </div>
            <div>
              <span className="resume-session-badge">Sessão guardada neste browser</span>
              <h2 className="section-title">
                {lastSession.lockedGiverName
                  ? `Entraste como ${lastSession.lockedGiverName}`
                  : 'Sorteio aberto recentemente'}
              </h2>
              <p className="section-subtitle">
                {lastSession.title || 'Família Matulos'} · Mesmo que voltes atrás, o teu acesso
                continua guardado aqui.
              </p>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-lg btn-full"
            onClick={() => onResumeToken(lastSession.token)}
          >
            <Gift size={18} />
            <span>
              {lastSession.lockedGiverName
                ? `Voltar ao meu Amigo Secreto (${lastSession.lockedGiverName})`
                : 'Voltar ao sorteio'}
            </span>
          </button>
        </section>
      )}

      {lastCreatedDraw && (
        <section className="card created-draw-card" aria-label="Último link criado">
          <div className="resume-session-header">
            <div className="created-draw-icon">
              <Link2 size={22} />
            </div>
            <div>
              <span className="created-draw-badge">Último sorteio que criaste</span>
              <h2 className="section-title">{lastCreatedDraw.title || 'Família Matulos'}</h2>
              <p className="section-subtitle">
                {lastCreatedDraw.participantCount} participantes · O link continua guardado aqui
                mesmo depois de voltares atrás.
              </p>
            </div>
          </div>

          <div className="share-url-row">
            <input
              type="text"
              readOnly
              aria-label="Link do último sorteio gerado"
              value={createdShareUrl}
              className="text-input share-url-input"
              onClick={(e) => e.currentTarget.select()}
            />
            <button type="button" className="btn btn-primary" onClick={handleCopyCreated}>
              {copiedCreated ? <Check size={17} /> : <Copy size={17} />}
              <span>{copiedCreated ? 'Copiado!' : 'Copiar Link'}</span>
            </button>
          </div>

          <div className="share-actions-grid">
            <a
              href={createdWhatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-whatsapp"
            >
              <Share2 size={17} />
              <span>Enviar no WhatsApp</span>
            </a>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onResumeToken(lastCreatedDraw.token)}
            >
              <Gift size={17} />
              <span>Abrir roleta deste sorteio</span>
            </button>
          </div>

          <div className="subtle-footer">
            <button type="button" className="text-btn" onClick={onOpenLastCreated}>
              Editar participantes ou baralhar novo sorteio
            </button>
          </div>
        </section>
      )}

      <section className="card welcome-card">
        <div className="welcome-hero">
          <MatulosLogo size="lg" />

          <div className="welcome-kicker">
            <Sparkles size={15} />
            <span>Edição Oficial de Natal</span>
          </div>

          <h1 className="hero-title welcome-title">Amigo Secreto da Família Matulos</h1>

          <div className="family-letter">
            <p className="family-letter-greeting">Querida Família Matulos,</p>
            <p>
              Chegou a hora mais esperada do ano: descobrir quem vai dar prenda a quem sem ninguém
              tirar a si próprio e sem ninguém ir comprar meias à última hora!
            </p>
            <p>
              As regras da casa são simples: cada Matulo abre o link, escolhe o seu nome uma única
              vez e gira a roleta. Depois de dizeres quem és, o teu telemóvel fica{' '}
              <strong>bloqueado no teu nome</strong> para matar a tentação dos curiosos!
            </p>
          </div>
        </div>

        <div className="welcome-steps" aria-label="Como funciona">
          <div className="welcome-step">
            <span className="welcome-step-icon">
              <Users size={18} />
            </span>
            <div>
              <strong>1. Lista da Família</strong>
              <span>Adiciona os nomes de todos os Matulos e gera um link único.</span>
            </div>
          </div>

          <div className="welcome-step">
            <span className="welcome-step-icon">
              <ShieldCheck size={18} />
            </span>
            <div>
              <strong>2. Sem mesma casa</strong>
              <span>Ninguém tira a si próprio nem familiares da mesma casa (pais e filhos).</span>
            </div>
          </div>

          <div className="welcome-step">
            <span className="welcome-step-icon">
              <Lock size={18} />
            </span>
            <div>
              <strong>3. Anti-curiosos</strong>
              <span>Após escolheres quem és, não dá para trocar e ver o dos outros.</span>
            </div>
          </div>
        </div>

        <div className="welcome-actions">
          <button
            type="button"
            className={`btn btn-lg btn-full ${lastSession || lastCreatedDraw ? 'btn-secondary' : 'btn-primary'}`}
            onClick={onStartOrganizer}
          >
            <span>Organizar Novo Sorteio da Família Matulos</span>
            <ArrowRight size={18} />
          </button>
        </div>
      </section>
    </div>
  );
}
