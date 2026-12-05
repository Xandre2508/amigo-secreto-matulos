import { ArrowRight, Lock, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { MatulosLogo } from './MatulosLogo';

interface HomeWelcomeViewProps {
  onStartOrganizer: () => void;
}

export function HomeWelcomeView({ onStartOrganizer }: HomeWelcomeViewProps) {
  return (
    <div className="page-shell">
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

        <button
          type="button"
          className="btn btn-primary btn-lg btn-full"
          onClick={onStartOrganizer}
        >
          <span>Organizar Sorteio da Família Matulos</span>
          <ArrowRight size={18} />
        </button>
      </section>
    </div>
  );
}
