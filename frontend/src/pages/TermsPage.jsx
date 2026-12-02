/**
 * Termos de uso do Python Arcade APC.
 * Texto sujeito a revisao juridica antes de publicacao definitiva.
 */
import { Scale } from 'lucide-react';
import BackToHub from '../components/BackToHub';

const text = { color: 'var(--text-secondary)', lineHeight: 1.6, marginTop: 0 };

export default function TermsPage({ onBackToHub, onBack, onOpenPrivacy }) {
  return (
    <div className="animate-fade-in" style={{ width: '100%', maxWidth: 820, margin: '0 auto', display: 'grid', gap: 16, padding: '24px 16px 48px' }}>
      {onBackToHub ? <BackToHub onClick={onBackToHub} embedded /> : (
        <button type="button" className="btn-secondary" onClick={onBack}>
          Voltar ao início
        </button>
      )}

      <header className="card" style={{ padding: 24 }}>
        <h2 style={{ margin: '0 0 8px', display: 'flex', alignItems: 'center', gap: 8 }}>
          <Scale size={18} aria-hidden="true" />
          Termos de Uso
        </h2>
        <p style={{ ...text, marginBottom: 0 }}>
          Estes termos descrevem o uso do Python Arcade APC na versão atual. Não são aconselhamento jurídico definitivo e precisam de validação antes da publicação como documento oficial.
        </p>
      </header>

      <section className="card" style={{ padding: 24 }}>
        <h3 style={{ marginTop: 0 }}>Finalidade educacional</h3>
        <p style={text}>
          O Python Arcade APC é uma ferramenta de apoio à aprendizagem de programação. Foi desenvolvido no contexto de Algoritmos e Programação de Computadores (APC), da Universidade de Brasília. Não é apresentado como plataforma institucional oficialmente homologada pela UnB.
        </p>
        <h3>Público previsto</h3>
        <p style={text}>
          O uso previsto é de pessoas maiores de 18 anos e de docentes. Quem acessa declara enquadrar-se nesse público.
        </p>
        <h3>Responsabilidade de quem estuda</h3>
        <p style={{ ...text, marginBottom: 0 }}>
          A pessoa deve conferir os resultados da inteligência artificial, respeitar a integridade acadêmica da sua instituição e não usar o sistema para prática ilícita, cola ou para enganar outra pessoa.
        </p>
      </section>

      <section className="card" style={{ padding: 24 }}>
        <h3 style={{ marginTop: 0 }}>Limitações da inteligência artificial</h3>
        <p style={{ ...text, marginBottom: 0 }}>
          As respostas podem apresentar erros. Os tutores orientam o aprendizado com perguntas e dicas e não fornecem o programa final pronto. Eles não substituem professores, monitores nem avaliações pedagógicas.
        </p>
      </section>

      <section className="card" style={{ padding: 24 }}>
        <h3 style={{ marginTop: 0 }}>Uso das APIs</h3>
        <p style={{ ...text, marginBottom: 0 }}>
          Parte das funções depende da API Gemini e de outros serviços externos. Quem optar por uma chave Gemini pessoal deve compreender os limites, os custos e as condições do fornecedor. As cotas mudam conforme o modelo e as regras vigentes do Google. Este projeto não garante uma quantidade fixa de requisições gratuitas.
        </p>
      </section>

      <section className="card" style={{ padding: 24 }}>
        <h3 style={{ marginTop: 0 }}>Propriedade intelectual</h3>
        <p style={{ ...text, marginBottom: 0 }}>
          É preciso respeitar conteúdos, marcas, códigos e direitos autorais de terceiros. A plataforma não pode ser usada para pirataria nem para distribuição não autorizada de material protegido. A prova importada deve ser um XML compatível que a pessoa tenha autorização para estudar.
        </p>
      </section>

      <section className="card" style={{ padding: 24 }}>
        <h3 style={{ marginTop: 0 }}>Disponibilidade</h3>
        <p style={{ ...text, marginBottom: 0 }}>
          Recursos que dependem de Firebase, Gemini ou outros serviços externos podem ficar lentos ou indisponíveis. O projeto não promete funcionamento ininterrupto.
        </p>
      </section>

      <section className="card" style={{ padding: 24 }}>
        <h3 style={{ marginTop: 0 }}>Contato</h3>
        <p style={{ ...text, marginBottom: 0 }}>
          Dúvidas sobre estes termos: pygamesunb@gmail.com.
          {' '}
          {onOpenPrivacy && (
            <button type="button" className="landing-link" onClick={onOpenPrivacy}>
              Leia também a Política de Privacidade
            </button>
          )}
        </p>
      </section>
    </div>
  );
}
