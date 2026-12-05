import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Gift,
  Home,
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
  checkHouseholdFeasibility,
  createDraw,
  decodeDrawToken,
  mergeParticipants,
  parseParticipantInput,
} from '../lib/secretSanta';
import {
  clearOrganizerDraft,
  loadOrganizerDraft,
  saveLastCreatedDraw,
  saveOrganizerDraft,
} from '../lib/storage';
import { MatulosLogo } from './MatulosLogo';

interface CreateDrawViewProps {
  initialToken?: string | null;
  onDrawGenerated?: () => void;
  onOpenToken: (token: string) => void;
  onBackHome: () => void;
}

interface ParticipantDraft {
  name: string;
  house: number;
}

const HOUSE_COLORS = [
  '#D94A38', // Casa 1 - Coral
  '#1E4D3E', // Casa 2 - Spruce
  '#C98A1A', // Casa 3 - Gold
  '#6B4C9A', // Casa 4 - Plum
  '#2E6F95', // Casa 5 - Slate blue
  '#A64B63', // Casa 6 - Berry
];

function getHouseColor(houseId: number): string {
  if (houseId <= 0) return '#76837b';
  return HOUSE_COLORS[(houseId - 1) % HOUSE_COLORS.length];
}

export function CreateDrawView({
  initialToken,
  onDrawGenerated,
  onOpenToken,
  onBackHome,
}: CreateDrawViewProps) {
  const initialDecoded = useMemo(() => {
    if (!initialToken) return null;
    const res = decodeDrawToken(initialToken);
    return res.ok ? res.draw : null;
  }, [initialToken]);

  const savedDraft = useMemo(
    () => (initialToken ? null : loadOrganizerDraft()),
    [initialToken],
  );

  const [title, setTitle] = useState(
    () => initialDecoded?.title ?? savedDraft?.title ?? 'Natal da Família Matulos',
  );
  const [nameInput, setNameInput] = useState('');
  const [participants, setParticipants] = useState<ParticipantDraft[]>(() => {
    if (initialDecoded) {
      return initialDecoded.participants.map((name, idx) => ({
        name,
        house: initialDecoded.houses?.[idx] ?? 0,
      }));
    }
    return savedDraft?.participants ?? [];
  });
  const [feedback, setFeedback] = useState<string | null>(null);
  const [generatedToken, setGeneratedToken] = useState<string | null>(() =>
    initialDecoded && initialToken ? initialToken : null,
  );
  const [copied, setCopied] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (generatedToken) return;
    if (participants.length === 0 && title === 'Natal da Família Matulos') {
      clearOrganizerDraft();
      return;
    }
    saveOrganizerDraft({ title, participants });
  }, [title, participants, generatedToken]);

  const addNamesFromRaw = (raw: string): ParticipantDraft[] => {
    const parsed = parseParticipantInput(raw);
    if (parsed.length === 0) return participants;

    const existingNames = participants.map((p) => p.name);
    const { nextList, addedCount, duplicates } = mergeParticipants(existingNames, parsed);
    const addedNames = nextList.slice(existingNames.length);
    const nextDrafts = [
      ...participants,
      ...addedNames.map((name) => ({ name, house: 0 })),
    ];

    setParticipants(nextDrafts);
    setGeneratedToken(null);
    setCopied(false);

    if (duplicates.length > 0 && addedCount === 0) {
      setFeedback(`"${duplicates[0]}" já está na lista.`);
    } else if (duplicates.length > 0) {
      setFeedback(`Adicionados ${addedCount} nomes (ignorados duplicados: ${duplicates.join(', ')}).`);
    } else {
      setFeedback(null);
    }

    return nextDrafts;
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

  const handleChangeHouse = (index: number, nextHouse: number) => {
    setParticipants((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, house: nextHouse } : item)),
    );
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

  const housesArray = useMemo(() => participants.map((p) => p.house), [participants]);

  const feasibility = useMemo(
    () =>
      participants.length >= 2
        ? checkHouseholdFeasibility(participants.length, housesArray)
        : { ok: true },
    [participants.length, housesArray],
  );

  const highestUsedHouse = useMemo(
    () => participants.reduce((max, p) => Math.max(max, p.house), 0),
    [participants],
  );

  const maxHouseOption = Math.max(3, Math.min(Math.max(participants.length, 3), highestUsedHouse + 1));

  const houseGroups = useMemo(() => {
    const map = new Map<number, string[]>();
    for (const p of participants) {
      if (p.house > 0) {
        const list = map.get(p.house) ?? [];
        list.push(p.name);
        map.set(p.house, list);
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [participants]);

  const handleGenerateDraw = () => {
    let listToUse = participants;
    if (nameInput.trim()) {
      listToUse = addNamesFromRaw(nameInput);
      setNameInput('');
    }

    const names = listToUse.map((p) => p.name);
    const houses = listToUse.map((p) => p.house);

    const check = checkHouseholdFeasibility(names.length, houses);
    if (!check.ok) {
      setFeedback(check.reason ?? 'Não é possível gerar o sorteio com esta configuração.');
      if (names.length < 2) inputRef.current?.focus();
      return;
    }

    try {
      const { draw, token } = createDraw(names, title, houses);
      saveLastCreatedDraw({
        token,
        title: draw.title,
        participantCount: draw.participants.length,
        updatedAt: Date.now(),
      });
      clearOrganizerDraft();
      setGeneratedToken(token);
      setCopied(false);
      setFeedback(null);
      onDrawGenerated?.();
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
          Adiciona os nomes, agrupa quem mora na mesma casa (opcional) e gera o link para o grupo.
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
              Dica: podes colar uma lista inteira de uma vez, ex.: <em>Pai, Mãe, Alexandre</em>.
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
              <>
                <ul className="participant-rows" aria-label="Lista de participantes e casas">
                  {participants.map((person, index) => {
                    const houseColor = getHouseColor(person.house);
                    return (
                      <li key={`${person.name}-${index}`} className="participant-row">
                        <div className="participant-row-main">
                          <span className="person-chip-index">{index + 1}</span>
                          <span className="participant-row-name">{person.name}</span>
                        </div>

                        <div className="participant-row-controls">
                          <div className="house-select-wrap">
                            <span
                              className="house-dot"
                              style={{ backgroundColor: houseColor }}
                              aria-hidden="true"
                            />
                            <select
                              aria-label={`Casa de ${person.name}`}
                              className="house-select"
                              value={person.house}
                              onChange={(e) =>
                                handleChangeHouse(index, Number.parseInt(e.target.value, 10))
                              }
                            >
                              <option value={0}>Sem casa (livre)</option>
                              {Array.from({ length: maxHouseOption }, (_, hIdx) => {
                                const houseId = hIdx + 1;
                                return (
                                  <option key={houseId} value={houseId}>
                                    Casa {houseId}
                                  </option>
                                );
                              })}
                            </select>
                          </div>

                          <button
                            type="button"
                            className="person-chip-remove"
                            onClick={() => handleRemoveParticipant(index)}
                            aria-label={`Remover ${person.name}`}
                          >
                            <X size={15} />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {houseGroups.length === 0 ? (
                  <p className="field-hint house-tip">
                    <Home size={14} />
                    <span>
                      <strong>Regra da mesma casa:</strong> para impedir pais e filhos de trocarem
                      prendas, escolhe a mesma <em>Casa</em> à frente dos nomes deles.
                    </span>
                  </p>
                ) : (
                  <div className="house-summary" aria-label="Resumo das casas">
                    <div className="house-summary-title">
                      <Home size={15} />
                      <span>Pessoas da mesma casa (não trocam prendas entre si):</span>
                    </div>
                    <div className="house-summary-list">
                      {houseGroups.map(([houseId, members]) => (
                        <div key={houseId} className="house-summary-item">
                          <span
                            className="house-badge"
                            style={{ backgroundColor: getHouseColor(houseId) }}
                          >
                            Casa {houseId}
                          </span>
                          <span className="house-members-text">{members.join(', ')}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {participants.length === 2 && houseGroups.length === 0 && (
              <p className="soft-note">
                Com 2 pessoas já funciona (cada um tira o outro), mas com 3 ou mais o mistério é
                muito maior!
              </p>
            )}
          </div>

          {!feasibility.ok && (
            <div className="alert alert-error" role="alert">
              {feasibility.reason}
            </div>
          )}

          <div className="guarantee-banner">
            <ShieldCheck size={18} />
            <span>
              Garantido: ninguém tira a si próprio nem ninguém da mesma casa, e após escolher o nome
              o browser bloqueia nessa pessoa.
            </span>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-lg btn-full"
            onClick={handleGenerateDraw}
            disabled={(participants.length < 2 && !nameInput.trim()) || !feasibility.ok}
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
                {participants.length} participantes
                {houseGroups.length > 0
                  ? ` · ${houseGroups.length} ${houseGroups.length === 1 ? 'casa configurada' : 'casas configuradas'}`
                  : ' · ninguém se calha a si próprio'}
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
                const names = participants.map((p) => p.name);
                const houses = participants.map((p) => p.house);
                const { draw, token } = createDraw(names, title, houses);
                saveLastCreatedDraw({
                  token,
                  title: draw.title,
                  participantCount: draw.participants.length,
                  updatedAt: Date.now(),
                });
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
