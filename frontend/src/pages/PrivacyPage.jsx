/**
 * Politica de privacidade alinhada ao que o projeto realmente armazena.
 * Texto sujeito a revisao juridica antes de publicacao definitiva.
 */
import { Mail, Scale, Shield, Sparkles, Wallet } from 'lucide-react';
import BackToHub from '../components/BackToHub';

const text = { color: 'var(--text-secondary)', lineHeight: 1.6 };

export default function PrivacyPage({ onBackToHub, onBack, onOpenTerms }) {
  return (
    <div className="animate-fade-in" style={{ width: '100%', maxWidth: 820, margin: '0 auto', display: 'grid', gap: 16, padding: '24px 16px 48px' }}>
      {onBackToHub ? <BackToHub onClick={onBackToHub} embedded /> : (
        <button type="button" className="btn-secondary" onClick={onBack}>
          Voltar ao início
        </button>
      )}

      <header className="card" style={{ padding: 24 }}>
        <h2 style={{ margin: '0 0 8px' }}>Política de Privacidade</h2>
        <p style={{ ...text, margin: 0 }}>
          O Python Arcade APC é um projeto educacional de apoio à aprendizagem de programação introdutória, no contexto de Algoritmos e Programação de Computadores (APC). Esta página descreve o tratamento de dados da versão atual. Não é aconselhamento jurídico e deve ser revisada antes de ser tratada como política definitiva.
        </p>
      </header>

      <section className="card" style={{ padding: 24 }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 0 }}>
          <Mail size={18} aria-hidden="true" />
          Conta Google e Firebase
        </h3>
        <p style={{ ...text, marginBottom: 0 }}>
          O acesso público usa o Firebase Authentication com o provedor Google. Quando o Google disponibiliza esses dados, a sessão pode incluir nome, e-mail e foto. O identificador da conta é o da autenticação. A sessão fica no navegador para a pessoa continuar conectada. O projeto não oferece, nesta página, cadastro por e-mail e senha, recuperação de senha nem a opção de lembrar senha.
        </p>
      </section>

      <section className="card" style={{ padding: 24 }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 0 }}>
          <Shield size={18} aria-hidden="true" />
          O que fica armazenado
        </h3>
        <p style={text}>
          A finalidade é educacional: reconhecer a conta, retomar o estudo e mostrar o progresso disponível na plataforma. O perfil no Firestore pode guardar nome, e-mail, pontuação de minigames, pontos de aprendizagem e exercícios registrados como resolvidos.
        </p>
        <p style={text}>
          As conversas dos tutores ficam vinculadas à conta autenticada. O servidor usa o identificador do token e não aceita um identificador escolhido pelo navegador. O registro pode incluir o tutor, o título, as datas, as mensagens e, quando a conversa tem um, o enunciado do exercício. A solução de referência de um exercício gerado permanece no servidor e não é exibida ao estudante.
        </p>
        <p style={text}>
          Submissões de código feitas na plataforma também podem ser gravadas com a conta, o enunciado associado e o resultado. O ranking global, visível para quem está autenticado, mostra nome, parte do e-mail, foto quando existe e as pontuações. O placar de aprendizados não inclui o e-mail.
        </p>
        <p style={{ ...text, marginBottom: 0 }}>
          A prova XML importada e o gabarito dela ficam na memória da sessão do navegador. Esse arquivo não entra no histórico de conversas. As mensagens não são o lugar de chave de API, senha ou token.
        </p>
      </section>

      <section className="card" style={{ padding: 24 }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 0 }}>
          <Sparkles size={18} aria-hidden="true" />
          Tutores e API Gemini
        </h3>
        <p style={text}>
          O texto enviado aos tutores segue para o serviço de modelo usado pelo projeto, hoje a API Gemini do Google, junto com o contexto pedagógico da atividade. Na continuação de uma conversa, o modelo recebe o trecho recente necessário para responder, não o arquivo completo do histórico.
        </p>
        <p style={{ ...text, marginBottom: 0 }}>
          As respostas podem conter erros. Os tutores orientam o estudo e não substituem professor, correção oficial nem avaliação da disciplina.
        </p>
      </section>

      <section className="card" style={{ padding: 24 }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 0 }}>
          <Wallet size={18} aria-hidden="true" />
          Chave Gemini pessoal
        </h3>
        <p style={text}>
          Quem optar por uma chave própria a informa no painel da conta. Nesta versão, a chave digitada no painel fica na memória da aba e é enviada na chamada enquanto a opção estiver ativa. O perfil ainda pode conter uma chave enviada por uma versão anterior do recurso, porque existe um registro de configuração no perfil. As cotas, os custos e os limites dependem do modelo e das regras vigentes do Google. Este projeto não garante um número fixo de requisições gratuitas.
        </p>
        <p style={{ ...text, marginBottom: 0 }}>
          A pessoa que usa chave própria precisa conhecer as condições do fornecedor. O projeto não se responsabiliza por cobrança feita por esse fornecedor.
        </p>
      </section>

      <section className="card" style={{ padding: 24 }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 0 }}>
          <Scale size={18} aria-hidden="true" />
          Serviços externos, segurança e direitos
        </h3>
        <p style={text}>
          Além do Firebase Authentication, o funcionamento atual depende de Firestore, Firebase Hosting, Cloud Functions e da API Gemini. A geração de alguns enunciados também pode usar o OpenRouter. Esses serviços têm as próprias regras e podem ficar indisponíveis.
        </p>
        <p style={text}>
          Não há, nesta versão, anonimização, prazo automático de retenção nem exclusão automática de conta, conversas ou submissões. Arquivar uma conversa apenas a esconde da lista recente. Ela não é apagada. Pedidos de acesso, correção ou exclusão podem ser enviados para pygamesunb@gmail.com. O atendimento depende de conferência da conta e do que estiver implementado no momento do pedido.
        </p>
        <p style={{ ...text, marginBottom: 0 }}>
          Não envie senha, documento pessoal nem dado de outra pessoa nas conversas. O uso previsto é o estudo de programação.
          {' '}
          {onOpenTerms && (
            <button type="button" className="landing-link" onClick={onOpenTerms}>
              Leia também os Termos de Uso
            </button>
          )}
        </p>
      </section>
    </div>
  );
}
