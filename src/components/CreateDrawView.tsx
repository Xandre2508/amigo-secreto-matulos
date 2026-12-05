import { FormEvent, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Gift,
  Plus,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  buildShareUrl,
  createDraw,
  mergeParticipants,
  parseParticipantInput,
} from '../lib/secretSanta';
import { MatulosLogo } from './MatulosLogo';

interface CreateDrawViewProps {
  onOpenToken: (token: string) => void;
  onBackHome: () => void;
}

export function CreateDrawView({ onOpenToken, onBackHome }: CreateDrawViewProps) {
  const [title, setTitle] = useState('Natal da Família Matulos');
  const [nameInput, setNameInput] = useState('');
  const [participants, setParticipants] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [generatedToken, setGeneratedToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  const addNamesFromRaw = (raw: string): string[] => {
    const parsed = parseParticipantInput(raw);
    if (parsed.length === 0) return participants;

    const { nextList, addedCount, duplicates } = mergeParticipants(participants, parsed);
    setParticipants(nextList);
    setGeneratedToken(null);
    setCopied(false);

    if (duplicates.length > 0 && addedCount === 0) {
      setFeedback(`"${duplicates[0]}" já está na lista.`);
    } else if (duplicates.length > 0) {
      setFeedback(`Adicionados ${addedCount} nomes (ignorados duplicados: ${duplicates.join(', ')}).`);
    } else {
      setFeedback(null);
    }

    return nextList;
  };

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    addNamesFromRaw(nameInput);
    setNameInput('');
    inputRef.current?.focus();
  };

  const handleRemoveParticipant = (indexToRemove: number) => {
    setParticipants((prev) => prev.filter((_, idx) => idx !== indexToRemove));
    setGeneratedToken(null);
    setCopied(false);
    setFeedback(null);
  };

  const handleClearAll = () => {
    setParticipants([]);
    setGeneratedToken(null);
    setCopied(false);
    setFeedback(null);
    inputRef.current?.focus();
  };

  const handleGenerateDraw = () => {
    let listToUse = participants;
    if (nameInput.trim()) {
      listToUse = addNamesFromRaw(nameInput);
      setNameInput('');
    }

    if (listToUse.length < 2) {
      setFeedback('Adiciona pelo menos 2 participantes para fazer o sorteio.');
      inputRef.current?.focus();
      return;
    }

    try {
      const { token } = createDraw(listToUse, title);
      setGeneratedToken(token);
      setCopied(false);
      setFeedback(null);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erro ao criar o sorteio.');
    }
  };

  const shareUrl = generatedToken
    ? buildShareUrl(window.location.origin, window.location.pathname, generatedToken)
    : '';

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = shareUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    }
  };

  const whatsappUrl = shareUrl
    ? `https://wa.me/?text=${encodeURIComponent(
        `🎄 *${title.trim() || 'Amigo Secreto — Família Matulos'}*\nAbre este link, escolhe o teu nome (atenção: depois fica bloqueado no teu browser!) e gira a roleta:\n${shareUrl}`,
      )}`
    : '';

  return (
    <div className="page-shell">
      <div className="top-nav-row">
        <button type="button" className="text-btn" onClick={onBackHome}>
          <ArrowLeft size={15} />
          <span>Voltar à página inicial</span>
        </button>
      </div>

      <header className="hero hero--compact">
        <MatulosLogo size="sm" />
        <h1 className="hero-title">Criar Sorteio da Família Matulos</h1>
        <p className="hero-subtitle">
          Coloca os nomes dos participantes e gera o link único para enviar ao grupo.
        </p>
      </header>

      {!generatedToken ? (
        <section className="card organizer-card">
          <div className="field-group">
            <label className="field-label" htmlFor="event-title">
              Nome do sorteio <span className="muted">(opcional)</span>
            </label>
            <input
              id="event-title"
              type="text"
              className="text-input"
              placeholder="Ex.: Natal da Família Matulos"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={60}
            />
          </div>

          <form className="field-group" onSubmit={handleAddSubmit}>
            <label className="field-label" htmlFor="participant-name">
              Participantes
            </label>
            <div className="input-row">
              <input
                ref={inputRef}
                id="participant-name"
                type="text"
                className="text-input"
                placeholder="Escreve um nome (ou cola vários separados por vírgula)"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                maxLength={250}
              />
              <button type="submit" className="btn btn-secondary">
                <Plus size={18} />
                <span>Adicionar</span>
              </button>
            </div>
            <p className="field-hint">
              Dica: podes colar uma lista inteira de uma vez, ex.: <em>Alexandre, Maria, João</em>.
            </p>
          </form>

          {feedback && (
            <div className="alert alert-warning" role="status">
              {feedback}
            </div>
          )}

          <div className="participants-section">
            <div className="participants-header">
              <span className="participants-count">
                <Users size={16} />
                <span>
                  {participants.length}{' '}
                  {participants.length === 1 ? 'participante' : 'participantes'}
                </span>
              </span>
              {participants.length >= 2 && (
                <button type="button" className="text-btn" onClick={handleClearAll}>
                  <Trash2 size={14} />
                  <span>Limpar lista</span>
                </button>
              )}
            </div>

            {participants.length === 0 ? (
              <div className="empty-list">
                Ainda não adicionaste ninguém. Começa por escrever os nomes acima!
              </div>
            ) : (
              <ul className="chip-grid" aria-label="Lista de participantes">
                {participants.map((person, index) => (
                  <li key={`${person}-${index}`} className="person-chip">
                    <span className="person-chip-index">{index + 1}</span>
                    <span className="person-chip-name">{person}</span>
                    <button
                      type="button"
                      className="person-chip-remove"
                      onClick={() => handleRemoveParticipant(index)}
                      aria-label={`Remover ${person}`}
                    >
                      <X size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {participants.length === 2 && (
              <p className="soft-note">
                Com 2 pessoas já funciona (cada um tira o outro), mas com 3 ou mais o mistério é
                muito maior!
              </p>
            )}
          </div>

          <div className="guarantee-banner">
            <ShieldCheck size={18} />
            <span>
              Garantido: ninguém tira a si próprio e, após escolher o nome, o browser bloqueia nessa
              pessoa para evitar curiosos.
            </span>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-lg btn-full"
            onClick={handleGenerateDraw}
            disabled={participants.length < 2 && !nameInput.trim()}
          >
            <Sparkles size={18} />
            <span>Gerar Link do Amigo Secreto</span>
          </button>
        </section>
      ) : (
        <section className="card share-card">
          <div className="share-success-header">
            <div className="success-icon-circle">
              <Check size={24} />
            </div>
            <div>
              <h2 className="section-title">Sorteio da Família Matulos pronto!</h2>
              <p className="section-subtitle">
                {participants.length} participantes · ninguém se calha a si próprio
              </p>
            </div>
          </div>

          <div className="share-box">
            <label className="field-label" htmlFor="share-link-input">
              Link único para enviar à família
            </label>
            <div className="share-url-row">
              <input
                id="share-link-input"
                type="text"
                readOnly
                value={shareUrl}
                className="text-input share-url-input"
                onClick={(e) => e.currentTarget.select()}
              />
              <button type="button" className="btn btn-primary" onClick={handleCopyLink}>
                {copied ? <Check size={17} /> : <Copy size={17} />}
                <span>{copied ? 'Copiado!' : 'Copiar'}</span>
              </button>
            </div>
          </div>

          <div className="share-actions-grid">
            <a
              href={whatsappUrl}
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
              onClick={() => onOpenToken(generatedToken)}
            >
              <Gift size={17} />
              <span>Abrir link e girar a minha roleta</span>
            </button>
          </div>

          <div className="share-footer-links">
            <button
              type="button"
              className="text-btn"
              onClick={() => {
                const { token } = createDraw(participants, title);
                setGeneratedToken(token);
                setCopied(false);
              }}
            >
              <RefreshCw size={14} />
              <span>Baralhar novo sorteio</span>
            </button>
            <button
              type="button"
              className="text-btn"
              onClick={() => {
                setGeneratedToken(null);
                setCopied(false);
              }}
            >
              <span>Editar participantes</span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
