import { useEffect, useImperativeHandle, useState } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { Plus, Trash2 } from 'lucide-react';
import Autocomplete from './Autocomplete';
import ConfirmModal from './ConfirmModal';

// ---------------------------------------------------------------
// Técnicas aplicadas numa consulta (dentro dos Detalhes da Consulta).
// Adicionar e remover gravam logo na API:
//   POST   /api/consultas/:id/tecnicas            { tecnicaId, tempoMinutos, parametros }
//   DELETE /api/consultas/:id/tecnicas/:tecnicaId
//
// podeEditar: administrador e fisioterapeuta (a rececionista só vê a lista).
// onAlterar(lista): recebe a lista nova, para a página ficar atualizada.
// ref.guardarPendente(): grava a técnica que ficou escolhida mas por adicionar.
//   Devolve false se não conseguiu gravar.
// ---------------------------------------------------------------

const API = '/api';
const headers = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` });
const VAZIO = { tecnicaId: '', tempoMinutos: '', parametros: '' };

export default function TecnicasConsulta({ ref, consultaId, tecnicas, podeEditar, onAlterar }) {
  const [catalogo, setCatalogo] = useState([]);
  const [nova, setNova] = useState(VAZIO);
  const [aRemover, setARemover] = useState(null);
  const [aGuardar, setAGuardar] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (!podeEditar) return;
    axios.get(`${API}/tecnicas`, { headers: headers() }) // só as técnicas ativas
      .then((r) => setCatalogo(r.data || []))
      .catch(() => setErro('Não foi possível carregar a lista de técnicas.'));
  }, [podeEditar]);

  const adicionar = async () => {
    const tecnica = catalogo.find((t) => t.id === Number(nova.tecnicaId));
    if (!tecnica) {
      setErro('Escolha uma técnica da lista.');
      return false;
    }
    const tempo = nova.tempoMinutos === '' ? undefined : Number(nova.tempoMinutos);
    if (tempo !== undefined && (!Number.isInteger(tempo) || tempo < 1)) {
      setErro('O tempo tem de ser um número inteiro de minutos.');
      return false;
    }

    setErro('');
    setAGuardar(true);
    try {
      const res = await axios.post(`${API}/consultas/${consultaId}/tecnicas`, {
        tecnicaId: tecnica.id,
        tempoMinutos: tempo,
        parametros: nova.parametros.trim() || undefined,
      }, { headers: headers() });
      onAlterar([...tecnicas, { ...tecnica, ConsultaTecnica: res.data }]);
      setNova(VAZIO);
      return true;
    } catch (error) {
      setErro(
        error.response?.status === 409
          ? 'Esta técnica já está registada nesta consulta.'
          : error.response?.data?.erro || 'Erro ao adicionar a técnica.'
      );
      return false;
    } finally {
      setAGuardar(false);
    }
  };

  const remover = async () => {
    const tecnica = aRemover;
    setARemover(null);
    setErro('');
    try {
      await axios.delete(`${API}/consultas/${consultaId}/tecnicas/${tecnica.id}`, { headers: headers() });
      onAlterar(tecnicas.filter((t) => t.id !== tecnica.id));
    } catch (error) {
      setErro(error.response?.data?.erro || 'Erro ao remover a técnica.');
    }
  };

  useImperativeHandle(ref, () => ({
    guardarPendente: async () => {
      const vazio = !nova.tecnicaId && nova.tempoMinutos === '' && !nova.parametros.trim();
      return vazio ? true : adicionar();
    },
  }));

  // Enter nestes campos adiciona a técnica, em vez de submeter a consulta toda
  const enterAdiciona = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (!aGuardar) adicionar();
  };

  const detalhe = (t) =>
    [t.ConsultaTecnica?.tempoMinutos ? `${t.ConsultaTecnica.tempoMinutos} min` : null, t.ConsultaTecnica?.parametros]
      .filter(Boolean)
      .join(' · ');

  // As que já estão na consulta não se voltam a oferecer
  const disponiveis = catalogo.filter((t) => !tecnicas.some((x) => x.id === t.id));

  return (
    <div className="field">
      <span className="field-label">Técnicas aplicadas</span>

      {tecnicas.length === 0 ? (
        <p style={{ margin: 0, fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>
          Nenhuma técnica registada nesta consulta.
        </p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)' }}>
          {tecnicas.map((t, i) => (
            <li
              key={t.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-3)',
                padding: 'var(--space-2) var(--space-3)',
                borderTop: i === 0 ? 'none' : '1px solid var(--color-border-subtle)',
              }}
            >
              <div style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                <span style={{ color: 'var(--color-text-strong)', fontWeight: 'var(--font-weight-semibold)' }}>{t.nome}</span>
                {detalhe(t) && (
                  <span style={{ display: 'block', fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>{detalhe(t)}</span>
                )}
              </div>
              {podeEditar && (
                <button type="button" className="btn-icon danger" title="Remover técnica" aria-label={`Remover ${t.nome}`} onClick={() => setARemover(t)}>
                  <Trash2 size={18} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {podeEditar && (
        <div
          style={{
            marginTop: 'var(--space-2)',
            padding: 'var(--space-4)',
            backgroundColor: 'var(--color-surface-muted)',
            border: '1px solid var(--color-border-subtle)',
            borderRadius: 'var(--radius-md)',
          }}
        >
          <div className="field">
            <label htmlFor="nova-tecnica">Adicionar técnica</label>
            <Autocomplete
              key={tecnicas.length} // recomeça vazio depois de adicionar
              id="nova-tecnica"
              placeholder="Escreva o nome ou a categoria..."
              semResultados="Nenhuma técnica disponível com esse nome."
              mensagemInvalida="Escolha uma técnica da lista."
              value={nova.tecnicaId}
              onChange={(id) => setNova((n) => ({ ...n, tecnicaId: id }))}
              opcoes={disponiveis.map((t) => ({ value: t.id, label: t.nome, detalhe: t.categoria }))}
            />
          </div>
          <div className="field-grid">
            <div className="field">
              <label htmlFor="nova-tecnica-tempo">Tempo (minutos)</label>
              <input
                id="nova-tecnica-tempo"
                className="input"
                type="number"
                min="1"
                placeholder="Ex: 15"
                value={nova.tempoMinutos}
                onChange={(e) => setNova((n) => ({ ...n, tempoMinutos: e.target.value }))}
                onKeyDown={enterAdiciona}
              />
            </div>
            <div className="field">
              <label htmlFor="nova-tecnica-parametros">Parâmetros</label>
              <input
                id="nova-tecnica-parametros"
                className="input"
                type="text"
                placeholder="Ex: 80 Hz, 20 mA"
                value={nova.parametros}
                onChange={(e) => setNova((n) => ({ ...n, parametros: e.target.value }))}
                onKeyDown={enterAdiciona}
              />
            </div>
          </div>
          <button type="button" className="btn btn-secondary btn-block" onClick={adicionar} disabled={aGuardar}>
            <Plus size={18} /> Adicionar técnica
          </button>
        </div>
      )}

      {erro && (
        <p role="alert" style={{ margin: 0, fontSize: 'var(--font-size-sm)', color: 'var(--color-danger)' }}>{erro}</p>
      )}

      {createPortal(
        <ConfirmModal
          open={!!aRemover}
          icon={Trash2}
          title="Remover Técnica"
          message={`Remover "${aRemover?.nome}" desta consulta? O tempo e os parâmetros registados também se perdem.`}
          confirmLabel="Sim, remover"
          variant="danger"
          onConfirm={remover}
          onCancel={() => setARemover(null)}
        />,
        document.body
      )}
    </div>
  );
}

