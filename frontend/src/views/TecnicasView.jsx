import { useEffect, useState } from 'react';
import axios from 'axios';
import { Plus, Pencil, Ban, RotateCcw } from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';

// ---------------------------------------------------------------
// Catálogo de técnicas (/tecnicas), para administrador e fisioterapeuta.
// As técnicas não se apagam: desativam-se. Uma técnica inativa deixa de
// aparecer nas consultas novas, mas mantém-se nas consultas antigas.
// ---------------------------------------------------------------

const API = '/api';
const headers = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` });

export default function TecnicasView() {
  const [tecnicas, setTecnicas] = useState([]);
  const [aCarregar, setACarregar] = useState(true);
  const [erro, setErro] = useState('');

  // Modal de criar/editar: null = fechado; sem id = técnica nova
  const [form, setForm] = useState(null);
  const [erroForm, setErroForm] = useState('');
  const [aGuardar, setAGuardar] = useState(false);
  const [aDesativar, setADesativar] = useState(null);

  useEffect(() => {
    axios.get(`${API}/tecnicas?todas=true`, { headers: headers() })
      .then((r) => setTecnicas(r.data || []))
      .catch(() => setErro('Não foi possível carregar as técnicas.'))
      .finally(() => setACarregar(false));
  }, []);

  // Põe a técnica gravada na lista (nova ou alterada), por ordem alfabética
  const atualizarLista = (tecnica) =>
    setTecnicas((lista) =>
      [...lista.filter((t) => t.id !== tecnica.id), tecnica].sort((a, b) => a.nome.localeCompare(b.nome, 'pt'))
    );

  const abrirForm = (tecnica) => {
    setErroForm('');
    setForm(tecnica
      ? { id: tecnica.id, nome: tecnica.nome, categoria: tecnica.categoria || '' }
      : { nome: '', categoria: '' });
  };

  const guardar = async (e) => {
    e.preventDefault();
    const nome = form.nome.trim();
    if (!nome) {
      setErroForm('Escreva o nome da técnica.');
      return;
    }
    const dados = { nome, categoria: form.categoria.trim() || null };
    setErroForm('');
    setAGuardar(true);
    try {
      const res = form.id
        ? await axios.put(`${API}/tecnicas/${form.id}`, dados, { headers: headers() })
        : await axios.post(`${API}/tecnicas`, dados, { headers: headers() });
      atualizarLista(res.data);
      setForm(null);
    } catch (error) {
      setErroForm(
        error.response?.status === 409
          ? 'Já existe uma técnica com esse nome (pode estar inativa).'
          : error.response?.data?.erro || 'Erro ao guardar a técnica.'
      );
    } finally {
      setAGuardar(false);
    }
  };

  const desativar = async () => {
    const tecnica = aDesativar;
    setADesativar(null);
    setErro('');
    try {
      await axios.delete(`${API}/tecnicas/${tecnica.id}`, { headers: headers() });
      atualizarLista({ ...tecnica, ativa: false });
    } catch (error) {
      setErro(error.response?.data?.erro || 'Erro ao desativar a técnica.');
    }
  };

  const reativar = async (tecnica) => {
    setErro('');
    try {
      const res = await axios.put(`${API}/tecnicas/${tecnica.id}`, { ativa: true }, { headers: headers() });
      atualizarLista(res.data);
    } catch (error) {
      setErro(error.response?.data?.erro || 'Erro ao reativar a técnica.');
    }
  };

  const categorias = [...new Set(tecnicas.map((t) => t.categoria).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt'));

  return (
    <div>
      <div className="page-header">
        <h2 className="page-title">Técnicas</h2>
        <button className="btn btn-primary" onClick={() => abrirForm(null)}>
          <Plus size={20} /> Nova Técnica
        </button>
      </div>

      {erro && <p role="alert" style={{ color: 'var(--color-danger)', marginBottom: 'var(--space-4)' }}>{erro}</p>}

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>Nome</th>
              <th>Categoria</th>
              <th>Estado</th>
              <th className="actions">Ações</th>
            </tr>
          </thead>
          <tbody>
            {tecnicas.length === 0 ? (
              <tr>
                <td colSpan="4" className="empty">{aCarregar ? 'A carregar…' : 'Nenhuma técnica registada.'}</td>
              </tr>
            ) : (
              tecnicas.map((t) => (
                <tr key={t.id}>
                  <td>{t.nome}</td>
                  <td>{t.categoria || '-'}</td>
                  <td>
                    <span className={`badge ${t.ativa ? 'badge-success' : 'badge-neutral'}`}>{t.ativa ? 'Ativa' : 'Inativa'}</span>
                  </td>
                  <td className="actions">
                    <button className="btn-icon" title="Editar técnica" onClick={() => abrirForm(t)}>
                      <Pencil size={18} />
                    </button>
                    {t.ativa ? (
                      <button className="btn-icon danger" title="Desativar técnica" onClick={() => setADesativar(t)}>
                        <Ban size={18} />
                      </button>
                    ) : (
                      <button className="btn-icon" title="Reativar técnica" onClick={() => reativar(t)}>
                        <RotateCcw size={18} />
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {form && (
        <div className="modal-overlay">
          <div className="modal">
            <h2 className="modal-title modal-header">{form.id ? 'Editar Técnica' : 'Nova Técnica'}</h2>
            <form onSubmit={guardar}>
              <div className="field">
                <label htmlFor="tecnica-nome">Nome</label>
                <input
                  id="tecnica-nome"
                  className="input"
                  type="text"
                  required
                  maxLength={150}
                  placeholder="Ex: Ultrassons"
                  value={form.nome}
                  onChange={(e) => setForm({ ...form, nome: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="tecnica-categoria">Categoria</label>
                <input
                  id="tecnica-categoria"
                  className="input"
                  type="text"
                  list="categorias-tecnica"
                  maxLength={100}
                  placeholder="Ex: Eletroterapia"
                  value={form.categoria}
                  onChange={(e) => setForm({ ...form, categoria: e.target.value })}
                />
                <datalist id="categorias-tecnica">
                  {categorias.map((c) => <option key={c} value={c} />)}
                </datalist>
              </div>

              {erroForm && <p role="alert" style={{ margin: 0, color: 'var(--color-danger)', fontSize: 'var(--font-size-sm)' }}>{erroForm}</p>}

              <div className="btn-row">
                <button type="button" className="btn btn-secondary" onClick={() => setForm(null)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={aGuardar}>{form.id ? 'Guardar' : 'Criar'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={!!aDesativar}
        icon={Ban}
        title="Desativar Técnica"
        message={`"${aDesativar?.nome}" deixa de aparecer nas consultas novas. As consultas onde já foi usada não mudam, e podes reativá-la quando quiseres.`}
        confirmLabel="Sim, desativar"
        variant="danger"
        onConfirm={desativar}
        onCancel={() => setADesativar(null)}
      />
    </div>
  );
}
