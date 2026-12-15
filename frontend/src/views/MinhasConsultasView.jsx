import { useEffect, useState } from 'react';
import axios from 'axios';
import { CalendarClock, CalendarCheck, CalendarDays, Clock, UserRound, Stethoscope, X, Lock } from 'lucide-react';

// ---------------------------------------------------------------
// Área do paciente (/minhas-consultas)
// O paciente só vê as SUAS consultas (as que vai ter e as que já teve)
// e o diagnóstico de cada uma. É só de leitura: não há nada para editar.
// Quem garante que só recebe as suas é a API (GET /api/consultas
// filtra pelo paciente da sessão); esta página só as mostra.
// ---------------------------------------------------------------

const API = '/api';
const headers = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` });

const CLASSE_ESTADO = { agendada: 'badge-primary', realizada: 'badge-success', cancelada: 'badge-danger' };

const mesmoDia = (a, b) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

const formatarHora = (d) => d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
const formatarData = (d) => d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' });
const formatarDiaLongo = (d) => {
  const hoje = new Date();
  const amanha = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1);
  if (mesmoDia(d, hoje)) return 'Hoje';
  if (mesmoDia(d, amanha)) return 'Amanhã';
  const txt = d.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' });
  return txt.charAt(0).toUpperCase() + txt.slice(1);
};

const nomeFisio = (c) => c.fisioterapeuta?.dadosPessoais?.nome || '-';

function Estado({ estado }) {
  return <span className={`badge ${CLASSE_ESTADO[estado] || 'badge-neutral'}`}>{estado || 'agendada'}</span>;
}

function CartaoNumero({ icon: Icon, titulo, valor, cor, fundo }) {
  return (
    <div className="card" style={{ padding: 'var(--space-6)', display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
      <div style={{ width: 48, height: 48, borderRadius: 'var(--radius-md)', backgroundColor: fundo, color: cor, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Icon size={24} />
      </div>
      <div>
        <p className="field-label" style={{ color: 'var(--color-text-muted)' }}>{titulo}</p>
        <p style={{ fontSize: '28px', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-strong)', lineHeight: 1.2 }}>{valor}</p>
      </div>
    </div>
  );
}

// Linha "ícone + texto" usada no cartão da próxima consulta e no modal
function Info({ icon: Icon, children }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)', color: 'var(--color-text)' }}>
      <Icon size={16} style={{ color: 'var(--color-text-muted)' }} /> {children}
    </span>
  );
}

// Modal só de leitura com os detalhes de uma consulta
function DetalhesConsulta({ consulta, onFechar }) {
  const d = new Date(consulta.dataHora);
  const tecnicas = consulta.tecnicas || [];
  const temDiagnostico = !!consulta.diagnostico?.trim();

  return (
    <div className="modal-overlay" onClick={onFechar}>
      <div className="modal" style={{ maxWidth: '520px' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-4)', marginBottom: 'var(--space-6)' }}>
          <div style={{ flex: 1 }}>
            <h2 className="modal-title" style={{ margin: 0 }}>Consulta de {formatarData(d)}</h2>
            <p className="modal-text" style={{ margin: 'var(--space-1) 0 0', fontSize: 'var(--font-size-sm)' }}>
              <Lock size={12} style={{ verticalAlign: '-1px' }} /> Só de leitura
            </p>
          </div>
          <button type="button" className="btn-icon" style={{ color: 'var(--color-text-muted)' }} onClick={onFechar} aria-label="Fechar"><X size={20} /></button>
        </div>

        <div className="field-grid">
          <div className="field">
            <span className="field-label">Hora</span>
            <Info icon={Clock}>{formatarHora(d)}{consulta.duracaoMinutos ? ` · ${consulta.duracaoMinutos} min` : ''}</Info>
          </div>
          <div className="field">
            <span className="field-label">Estado</span>
            <span><Estado estado={consulta.estado} /></span>
          </div>
        </div>

        <div className="field">
          <span className="field-label">Fisioterapeuta</span>
          <Info icon={UserRound}>{nomeFisio(consulta)}</Info>
        </div>

        <div className="field">
          <span className="field-label">Diagnóstico</span>
          <div style={{
            backgroundColor: 'var(--color-surface-muted)',
            border: '1px solid var(--color-border-subtle)',
            borderRadius: 'var(--radius-md)',
            padding: 'var(--space-4)',
            whiteSpace: 'pre-wrap',
            color: temDiagnostico ? 'var(--color-text-strong)' : 'var(--color-text-muted)',
            fontStyle: temDiagnostico ? 'normal' : 'italic',
          }}>
            {temDiagnostico
              ? consulta.diagnostico
              : consulta.estado === 'agendada'
                ? 'O diagnóstico fica disponível depois da consulta.'
                : 'Sem diagnóstico registado.'}
          </div>
        </div>

        {tecnicas.length > 0 && (
          <div className="field">
            <span className="field-label">Tratamentos aplicados</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
              {tecnicas.map((t) => (
                <span key={t.id} className="badge badge-neutral" style={{ textTransform: 'none' }}>
                  {t.nome}{t.ConsultaTecnica?.tempoMinutos ? ` · ${t.ConsultaTecnica.tempoMinutos} min` : ''}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="btn-row">
          <button type="button" className="btn btn-secondary" onClick={onFechar}>Fechar</button>
        </div>
      </div>
    </div>
  );
}

export default function MinhasConsultasView() {
  const [consultas, setConsultas] = useState([]);
  const [nome, setNome] = useState('');
  const [aCarregar, setACarregar] = useState(true);
  const [erro, setErro] = useState('');
  const [aberta, setAberta] = useState(null);

  useEffect(() => {
    axios.get(`${API}/consultas`, { headers: headers() })
      .then((r) => setConsultas(Array.isArray(r.data) ? r.data : []))
      .catch(() => setErro('Não foi possível carregar as tuas consultas. Tenta novamente mais tarde.'))
      .finally(() => setACarregar(false));

    axios.get(`${API}/auth/me`, { headers: headers() })
      .then((r) => setNome((r.data?.nome || '').split(' ')[0]))
      .catch(() => {});
  }, []);

  const agora = new Date();
  const comData = consultas.map((c) => ({ ...c, data: new Date(c.dataHora) }));

  // Próximas: agendadas a partir de agora (da mais próxima para a mais distante)
  const proximas = comData
    .filter((c) => c.estado === 'agendada' && c.data >= agora)
    .sort((a, b) => a.data - b.data);
  // Histórico: tudo o resto (já passou ou foi cancelada), da mais recente para a mais antiga
  const historico = comData
    .filter((c) => !proximas.includes(c))
    .sort((a, b) => b.data - a.data);

  const proxima = proximas[0];
  const realizadas = comData.filter((c) => c.estado === 'realizada').length;

  return (
    <div>
      <div className="page-header" style={{ alignItems: 'flex-start' }}>
        <div>
          <h2 className="page-title">{nome ? `Olá, ${nome}` : 'As minhas consultas'}</h2>
          <p className="page-subtitle">Aqui encontras as tuas consultas e o diagnóstico de cada uma.</p>
        </div>
      </div>

      {erro && (
        <p style={{ backgroundColor: 'var(--color-danger-soft)', color: 'var(--color-danger-hover)', padding: 'var(--space-3) var(--space-4)', borderRadius: 'var(--radius-md)', fontWeight: 'var(--font-weight-semibold)', marginBottom: 'var(--space-6)' }}>
          {erro}
        </p>
      )}

      {/* 1. Próxima consulta em destaque + números */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 'var(--space-5)', marginBottom: 'var(--space-8)' }}>
        <div
          className={`card${proxima ? ' linha-clicavel' : ''}`}
          style={{ padding: 'var(--space-6)', gridColumn: 'span 2', minWidth: 0, cursor: proxima ? 'pointer' : 'default', borderColor: proxima ? '#bae6fd' : undefined, backgroundColor: proxima ? 'var(--color-primary-soft)' : undefined }}
          onClick={() => proxima && setAberta(proxima)}
          title={proxima ? 'Ver detalhes' : undefined}
        >
          <p className="field-label" style={{ color: 'var(--color-primary-hover)', marginBottom: 'var(--space-2)' }}>A tua próxima consulta</p>
          {proxima ? (
            <>
              <p style={{ fontSize: '22px', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-strong)', marginBottom: 'var(--space-3)' }}>
                {formatarDiaLongo(proxima.data)}, às {formatarHora(proxima.data)}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-5)' }}>
                <Info icon={Stethoscope}>{nomeFisio(proxima)}</Info>
                {proxima.duracaoMinutos && <Info icon={Clock}>{proxima.duracaoMinutos} min</Info>}
              </div>
            </>
          ) : (
            <p style={{ color: 'var(--color-text-muted)' }}>
              {aCarregar ? 'A carregar…' : 'Não tens nenhuma consulta marcada. Para marcar, contacta a receção da clínica.'}
            </p>
          )}
        </div>
        <CartaoNumero icon={CalendarDays} titulo="Consultas marcadas" valor={aCarregar ? '…' : proximas.length} cor="var(--color-primary)" fundo="var(--color-primary-soft-strong)" />
        <CartaoNumero icon={CalendarCheck} titulo="Consultas realizadas" valor={aCarregar ? '…' : realizadas} cor="var(--color-success)" fundo="var(--color-success-soft)" />
      </div>

      {/* 2. Próximas consultas */}
      <h3 className="modal-title" style={{ fontSize: 'var(--font-size-md)', margin: '0 0 var(--space-3)' }}>
        <CalendarClock size={18} style={{ verticalAlign: '-3px', marginRight: 6, color: 'var(--color-primary)' }} />
        Próximas consultas
      </h3>
      <div className="card" style={{ marginBottom: 'var(--space-8)' }}>
        <table className="table">
          <thead>
            <tr>
              <th>Data</th>
              <th>Hora</th>
              <th>Fisioterapeuta</th>
              <th>Duração</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {proximas.length === 0 ? (
              <tr><td colSpan="5" className="empty">{aCarregar ? 'A carregar…' : 'Não tens consultas marcadas.'}</td></tr>
            ) : (
              proximas.map((c) => (
                <tr key={c.id} className="linha-clicavel" title="Ver detalhes" onClick={() => setAberta(c)}>
                  <td style={{ fontWeight: 'var(--font-weight-semibold)', color: 'var(--color-text-strong)' }}>{formatarData(c.data)}</td>
                  <td>{formatarHora(c.data)}</td>
                  <td>{nomeFisio(c)}</td>
                  <td>{c.duracaoMinutos ? `${c.duracaoMinutos} min` : '-'}</td>
                  <td><Estado estado={c.estado} /></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* 3. Histórico, com o diagnóstico */}
      <h3 className="modal-title" style={{ fontSize: 'var(--font-size-md)', margin: '0 0 var(--space-3)' }}>
        <CalendarCheck size={18} style={{ verticalAlign: '-3px', marginRight: 6, color: 'var(--color-success)' }} />
        Histórico
      </h3>
      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>Data</th>
              <th>Fisioterapeuta</th>
              <th>Estado</th>
              <th>Diagnóstico</th>
            </tr>
          </thead>
          <tbody>
            {historico.length === 0 ? (
              <tr><td colSpan="4" className="empty">{aCarregar ? 'A carregar…' : 'Ainda não tiveste nenhuma consulta.'}</td></tr>
            ) : (
              historico.map((c) => (
                <tr key={c.id} className="linha-clicavel" title="Ver detalhes e diagnóstico" onClick={() => setAberta(c)}>
                  <td style={{ fontWeight: 'var(--font-weight-semibold)', color: 'var(--color-text-strong)', whiteSpace: 'nowrap' }}>
                    {formatarData(c.data)} <span style={{ color: 'var(--color-text-muted)', fontWeight: 'normal' }}>{formatarHora(c.data)}</span>
                  </td>
                  <td>{nomeFisio(c)}</td>
                  <td><Estado estado={c.estado} /></td>
                  <td style={{ maxWidth: 360, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: c.diagnostico ? 'var(--color-text)' : 'var(--color-text-muted)' }}>
                    {c.diagnostico || '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {aberta && <DetalhesConsulta consulta={aberta} onFechar={() => setAberta(null)} />}
    </div>
  );
}
