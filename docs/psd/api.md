# API da Clínica (PRC)

Documentação dos endpoints do backend (Node.js + Express + Sequelize). Serve de contrato para o frontend.

- **Base URL:** `/api` (em desenvolvimento: `http://localhost:3000/api`; pelo NGINX/HAProxy: `/api`)
- **Formato:** JSON (`Content-Type: application/json`)
- **Autenticação:** token JWT no cabeçalho `Authorization: Bearer <token>`
- **Nomes dos campos:** `camelCase` (por exemplo `dataHora`, `fisioterapeutaId`)

## Perfis

Os perfis vêm no token e em `utilizador.perfis`, sempre em **minúsculas**:

`administrador` · `rececionista` · `fisioterapeuta` · `paciente`

Uma pessoa pode ter mais de um perfil.

## Contas de teste (seed)

| Perfil | Email | Palavra-passe |
|---|---|---|
| administrador | admin@prc.pt | admin123 |
| rececionista | rececao@prc.pt | rececao123 |
| fisioterapeuta | fisio@prc.pt | fisio123 |
| paciente | paciente@prc.pt | paciente123 |

O seed também cria 4 técnicas: Ultrassons, TENS, Mobilização articular e Cinesiterapia.

## Contas novas e ativação

Quem cria uma conta (paciente, fisioterapeuta ou funcionário) pode **não** enviar `password`. Nesse caso a conta fica `pendente`, a pessoa recebe um email com um link (`/ativar-conta?token=...`) e define ela própria a palavra-passe em `POST /api/auth/ativar-conta`. Enquanto estiver `pendente`, o login responde 403.

## Códigos de erro

Todos os erros vêm em JSON.

| Código | Quando | Corpo |
|---|---|---|
| 400 | Campos em falta ou tipo errado | `{ "erro": "Dados inválidos", "em_falta": ["email"], "tipos": ["pacienteId deve ser number"] }` |
| 400 | Valor inválido (validação do modelo, enum, email) | `{ "erro": "Dados inválidos", "campos": [{ "campo": "email", "mensagem": "..." }] }` |
| 401 | Sem token, token inválido ou expirado | `{ "erro": "..." }` |
| 403 | Perfil sem permissão ou dados de outra pessoa | `{ "erro": "..." }` |
| 404 | Recurso não existe | `{ "erro": "... não encontrado(a)" }` |
| 409 | Valor duplicado (ex.: email) ou referência inexistente / registos ligados | `{ "erro": "..." }` |
| 500 | Erro interno | `{ "erro": "Erro interno" }` |

Nos campos numéricos (`pacienteId`, `fisioterapeutaId`, `tecnicaId`) o valor tem de ser **número** no JSON (`1`, não `"1"`).

**Atenção:** as rotas de **utilizadores** (funcionários) respondem com as chaves `error` e `message` (em inglês) em vez de `erro`. Ver a secção respetiva.

---

## Autenticação

### POST /api/auth/login
Público. Corpo: `{ "email": "admin@prc.pt", "password": "admin123" }`

Resposta **200**:
```json
{
  "mensagem": "Autenticação bem-sucedida.",
  "token": "eyJ...",
  "utilizador": { "id": 1, "nome": "Admin Principal", "email": "admin@prc.pt", "estado": "ativo", "perfis": ["administrador"] }
}
```
Erros: 400 (email ou password em falta), 401 (credenciais inválidas), 403 (conta `pendente`, com a mensagem "Conta pendente de ativação", ou `inativo`). A duração do token é a de `JWT_EXPIRES_IN` (por defeito 8 horas).

### GET /api/auth/me
Requer token. Devolve `{ id, nome, email, contacto, estado, perfis }` do utilizador autenticado.

### PUT /api/auth/me
Requer token. Atualiza os dados da própria conta. *(Corpo a confirmar.)*

### PUT /api/auth/me/password
Requer token. Muda a palavra-passe da própria conta. *(Corpo a confirmar.)*

### POST /api/auth/ativar-conta
Público. Corpo: `{ "token": "...", "password": "..." }` (palavra-passe com pelo menos 8 caracteres). O token vem no link do email (`/ativar-conta?token=...`), é de **uso único** e vale **48 horas**. Ativa a conta se estava `pendente`. Respostas: 200 (`{ "mensagem": "Palavra-passe definida. Já pode iniciar sessão." }`), 400 (link inválido ou expirado, ou palavra-passe curta).

### POST /api/auth/recuperar
Público. Corpo: `{ "email": "..." }`. Envia por email um link para definir uma nova palavra-passe (ou para ativar a conta, se estava `pendente`). Responde **sempre 200** com a mesma mensagem, exista o email ou não, para não revelar quem tem conta. Limite de 3 pedidos por hora por email. Cada novo pedido invalida o link anterior.

### GET /api/health
Público. Devolve sempre 200: `{ "status": "ok", "vm": "vm1", "db": "up" }` (`db` pode ser `down`). `vm` indica que VM respondeu.

---

## Pacientes

Todas as rotas exigem token.

| Método | Rota | Perfis | Descrição |
|---|---|---|---|
| GET | `/api/pacientes` | administrador, rececionista, fisioterapeuta | Lista os pacientes (o fisioterapeuta só vê os que têm consultas com ele) |
| GET | `/api/pacientes/:id` | staff, ou o próprio paciente | Obtém um paciente (o fisioterapeuta só se tiver consultas com ele) |
| POST | `/api/pacientes` | administrador, rececionista | Cria paciente |
| PUT | `/api/pacientes/:id` | administrador, rececionista | Atualiza dados pessoais |
| DELETE | `/api/pacientes/:id` | administrador | Apaga paciente |

Um paciente que peça `GET /api/pacientes/:id` de outra pessoa recebe **403**.

**Objeto Paciente**
```json
{
  "id": 1,
  "dadosPessoaisId": 4,
  "dadosPessoais": {
    "id": 4, "utilizadorId": 4, "nome": "Paula Paciente", "email": "paciente@prc.pt",
    "contacto": null, "dataNascimento": null, "morada": null
  }
}
```

**GET /api/pacientes** devolve, para cada paciente, os campos principais soltos e também o objeto `dadosPessoais`:
```json
{
  "id": 1, "nome": "Paula Paciente", "email": "paciente@prc.pt",
  "contacto": null, "dataNascimento": null, "data_nascimento": null, "morada": null,
  "dadosPessoais": { "id": 4, "utilizadorId": 4, "nome": "Paula Paciente", "email": "paciente@prc.pt" }
}
```
`GET /api/pacientes/:id` devolve só o objeto com `dadosPessoais` (sem os campos soltos). No `POST` e no `PUT`, a data de nascimento pode vir como `dataNascimento` ou `data_nascimento`.

**POST /api/pacientes** — corpo:

| Campo | Tipo | Obrigatório |
|---|---|---|
| nome | string | sim |
| email | string | sim (único) |
| contacto | string | não |
| dataNascimento | string `AAAA-MM-DD` | não |
| morada | string | não |
| password | string | não |

Se enviares `password`, a conta fica `ativa` e a pessoa já pode fazer login. Sem `password`, a conta fica `pendente` e a pessoa recebe um email com o link para definir a palavra-passe (`/ativar-conta`). Respostas: **201** (paciente criado), 400, 409 (email já existe).

**PUT /api/pacientes/:id** — corpo com qualquer um de `nome`, `email`, `contacto`, `dataNascimento`, `morada`. Respostas: 200, 400, 404, 409.

**DELETE /api/pacientes/:id** — respostas: **204**, 404, **409** se o paciente tiver consultas (o histórico clínico não se apaga).

---

## Técnicas

Todas as rotas exigem token e perfil `administrador`, `rececionista` ou `fisioterapeuta`. Criar, editar e desativar: `administrador` ou `fisioterapeuta`.

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/tecnicas` | Lista as técnicas **ativas**, por nome. `?todas=true` inclui as inativas |
| GET | `/api/tecnicas/:id` | Obtém uma técnica |
| POST | `/api/tecnicas` | Cria técnica |
| PUT | `/api/tecnicas/:id` | Atualiza (`nome`, `categoria`, `ativa`) |
| DELETE | `/api/tecnicas/:id` | **Desativa** (`ativa = false`), não apaga |

**Objeto Técnica**
```json
{ "id": 1, "nome": "Ultrassons", "categoria": "Eletroterapia", "ativa": true }
```

**POST /api/tecnicas** — corpo: `nome` (string, obrigatório, único), `categoria` (string, opcional). Respostas: 201, 400, 409 (nome repetido).

**DELETE** responde **204**. Uma técnica inativa não pode ser associada a consultas novas, mas continua nas consultas antigas.

---

## Consultas

Todas as rotas exigem token.

| Método | Rota | Perfis | Descrição |
|---|---|---|---|
| GET | `/api/consultas` | todos | Administrador e rececionista veem todas; fisioterapeuta e paciente só as suas |
| GET | `/api/consultas/:id` | todos | Paciente e fisioterapeuta só se for a sua (senão 403) |
| POST | `/api/consultas` | administrador, rececionista | Agenda consulta |
| PUT | `/api/consultas/:id` | administrador, rececionista, fisioterapeuta | Atualiza (o fisioterapeuta só nas suas e só `estado` e a parte clínica) |
| DELETE | `/api/consultas/:id` | administrador | Apaga (o normal é pôr `estado = "cancelada"`) |
| POST | `/api/consultas/:id/tecnicas` | administrador, fisioterapeuta | Associa técnica (o fisioterapeuta só nas suas consultas) |
| DELETE | `/api/consultas/:id/tecnicas/:tecnicaId` | administrador, fisioterapeuta | Remove técnica (o fisioterapeuta só nas suas consultas) |

**GET /api/consultas** — filtros opcionais na query: `pacienteId`, `fisioterapeutaId`, `estado`. Para um paciente, a lista é sempre limitada às suas consultas; para um fisioterapeuta, é limitada às suas e o filtro `fisioterapeutaId` é ignorado. Ordenação: mais recente primeiro.

**Objeto Consulta**
```json
{
  "id": 1,
  "pacienteId": 1,
  "fisioterapeutaId": 1,
  "dataHora": "2026-11-20T10:00:00.000Z",
  "duracaoMinutos": 30,
  "estado": "agendada",
  "diagnostico": null,
  "evolucaoClinica": null,
  "observacoes": null,
  "paciente": { "id": 1, "dadosPessoaisId": 4, "dadosPessoais": { "nome": "Paula Paciente", "email": "paciente@prc.pt" } },
  "fisioterapeuta": { "id": 1, "dadosPessoaisId": 3, "especialidade": "Musculoesquelética", "dadosPessoais": { "nome": "Filipe Fisio", "email": "fisio@prc.pt" } },
  "tecnicas": [
    { "id": 1, "nome": "Ultrassons", "categoria": "Eletroterapia", "ativa": true,
      "ConsultaTecnica": { "consultaId": 1, "tecnicaId": 1, "tempoMinutos": 15, "parametros": "1 MHz" } }
  ]
}
```
(Os objetos `dadosPessoais` trazem também `id`, `utilizadorId`, `contacto`, `dataNascimento` e `morada`; encurtei-os aqui.)

`estado`: `agendada` · `realizada` · `cancelada`. As datas vêm em UTC (`Z`); o frontend converte para a hora local.

**POST /api/consultas** — corpo:

| Campo | Tipo | Obrigatório |
|---|---|---|
| pacienteId | número | sim |
| fisioterapeutaId | número | sim |
| dataHora | string ISO (`2026-11-20T10:00:00`) | sim |
| duracaoMinutos | número | não (por defeito 30) |
| estado | string | não (por defeito `agendada`) |

Respostas: **201**, 400 (campos em falta, `dataHora` inválida ou `estado` inválido), 403 (fisioterapeuta ou paciente), 409 (paciente ou fisioterapeuta não existe).

**PUT /api/consultas/:id** — corpo com qualquer um de `pacienteId`, `fisioterapeutaId`, `dataHora`, `duracaoMinutos`, `estado`, `diagnostico`, `evolucaoClinica`, `observacoes`. Os três últimos ficam vazios até a consulta ser realizada. O fisioterapeuta só pode alterar `estado`, `diagnostico`, `evolucaoClinica` e `observacoes`, e só nas suas consultas; os outros campos são ignorados. Respostas: 200, 400, 403, 404, 409.

**DELETE /api/consultas/:id** — **204** ou 404.

### POST /api/consultas/:id/tecnicas
Corpo: `{ "tecnicaId": 1, "tempoMinutos": 15, "parametros": "1 MHz" }` (só `tecnicaId` é obrigatório).

Respostas: **201** com `{ consultaId, tecnicaId, tempoMinutos, parametros }`; 400 (técnica inativa); 403 (consulta de outro fisioterapeuta); 404 (consulta ou técnica não existe); 409 (técnica já associada a esta consulta).

### DELETE /api/consultas/:id/tecnicas/:tecnicaId
Respostas: **204**, 403 (consulta de outro fisioterapeuta) ou 404 (ligação não existe).

---

## Regras de acesso do fisioterapeuta

O fisioterapeuta (sem perfil de administrador ou rececionista) só trabalha com os **seus** dados:

| Pedido | Comportamento |
|---|---|
| `GET /api/consultas` | Devolve só as suas consultas; qualquer filtro `fisioterapeutaId` enviado é ignorado |
| `GET /api/consultas/:id` | `403` se a consulta for de outro fisioterapeuta |
| `PUT /api/consultas/:id` | Só nas suas consultas (senão `403`) e só altera `estado`, `diagnostico`, `evolucaoClinica` e `observacoes`; os outros campos são ignorados |
| `POST` e `DELETE /api/consultas/:id/tecnicas` | Só nas suas consultas (senão `403`) |
| `GET /api/pacientes` | Só os pacientes que têm (ou tiveram) consultas com ele, sem repetições |
| `GET /api/pacientes/:id` | `403` se o paciente nunca teve consultas com ele |

Administrador e rececionista continuam a ver e alterar tudo. A marcação de consultas (`POST /api/consultas`) é só do administrador e do rececionista, e por isso um fisioterapeuta recebe `403`.

---

## Fisioterapeutas

Todas as rotas exigem token e perfil `administrador`, `rececionista` ou `fisioterapeuta`. Criar, editar e apagar: só `administrador`.

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/fisioterapeutas` | Lista todos |
| GET | `/api/fisioterapeutas/:id` | Obtém um |
| POST | `/api/fisioterapeutas` | Cria fisioterapeuta |
| PUT | `/api/fisioterapeutas/:id` | Atualiza dados pessoais e `especialidade` |
| DELETE | `/api/fisioterapeutas/:id` | Apaga |

**Objeto Fisioterapeuta**
```json
{
  "id": 1,
  "dadosPessoaisId": 3,
  "especialidade": "Musculoesquelética",
  "dadosPessoais": {
    "id": 3, "utilizadorId": 3, "nome": "Filipe Fisio", "email": "fisio@prc.pt",
    "contacto": null, "dataNascimento": null, "morada": null
  }
}
```

**POST /api/fisioterapeutas** — corpo:

| Campo | Tipo | Obrigatório |
|---|---|---|
| nome | string | sim |
| email | string | sim (único) |
| especialidade | string | não |
| contacto | string | não |
| dataNascimento | string `AAAA-MM-DD` | não |
| morada | string | não |
| password | string | não |

Com `password`, a conta fica `ativa` e a pessoa já pode fazer login. Sem `password`, a conta fica `pendente` e a pessoa recebe um email com o link para definir a palavra-passe (`/ativar-conta`). Respostas: **201**, 400, 403, 409 (email já existe).

**PUT /api/fisioterapeutas/:id** — corpo com qualquer um de `nome`, `email`, `contacto`, `dataNascimento`, `morada`, `especialidade`. Respostas: 200, 400, 403, 404, 409.

**DELETE /api/fisioterapeutas/:id** — respostas: **204**, 403, 404, **409** se tiver consultas associadas.

---

## Utilizadores (funcionários)

Gestão de fisioterapeutas, rececionistas e administradores como contas de utilizador. Todas as rotas exigem token e perfil `administrador`.

**Atenção:** estas rotas respondem com `{ "message": "..." }` em caso de sucesso e `{ "error": "..." }` em caso de erro (chaves em inglês), ao contrário das restantes, que usam `erro`.

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/utilizadores` | Lista os funcionários (exclui os pacientes) |
| POST | `/api/utilizadores` | Cria funcionário |
| PUT | `/api/utilizadores/:id` | Edita funcionário |
| DELETE | `/api/utilizadores/:id` | Elimina funcionário |

**GET /api/utilizadores** devolve, para cada funcionário:
```json
{
  "id": 3, "estado": "ativo", "nome": "Filipe Fisio", "email": "fisio@prc.pt",
  "contacto": null, "morada": null, "data_nascimento": null,
  "especialidade": "Musculoesquelética", "tipo": "fisioterapeuta"
}
```
`tipo` é o nome do perfil (`administrador`, `rececionista` ou `fisioterapeuta`). `especialidade` só tem valor nos fisioterapeutas.

**POST /api/utilizadores** — corpo:

| Campo | Tipo | Obrigatório |
|---|---|---|
| nome | string | sim |
| email | string | sim (único) |
| tipo | string `fisioterapeuta` ou `rececionista` | sim |
| especialidade | string | não (só para fisioterapeutas) |
| contacto | string | não |
| dataNascimento | string `AAAA-MM-DD` | não (também aceita `data_nascimento`) |
| morada | string | não |
| password | string | não |

Com `password`, a conta fica `ativa`. Sem `password`, fica `pendente` e a pessoa recebe um email para definir a palavra-passe (`/ativar-conta`). Respostas: **201** `{ "message": "Funcionário criado com sucesso!" }`, 409 (email já existe), 500.

**PUT /api/utilizadores/:id** — corpo com qualquer um de `nome`, `email`, `contacto`, `morada`, `dataNascimento`, `tipo`, `especialidade` (a palavra-passe não se altera aqui). Um administrador não muda de cargo. Respostas: **200** `{ "message": "Atualizado com sucesso!" }`, 404, 409 (email já existe, ou fisioterapeuta com consultas que tenta mudar de cargo), 500.

**DELETE /api/utilizadores/:id** — respostas: **200** `{ "message": "Eliminado." }`, 404, 500 (inclui o caso de um fisioterapeuta com consultas associadas, que não pode ser eliminado).

---

## Rotas de outros módulos

Os endpoints de **rececionistas** (`/api/rececionistas`) ainda não estão disponíveis. Quando estiverem prontos, acrescentam-se aqui.