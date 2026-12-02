#!/usr/bin/env bash
# Teste rápido de segurança do PRC. Correr no Mac, na pasta do projeto:  bash testar-seguranca.sh
B="${1:-http://192.168.56.10}"
J='Content-Type: application/json'
ok=0; falhou=0
verifica() { # descrição  esperado  obtido
  if [ "$2" = "$3" ]; then echo "  OK     $1 ($3)"; ok=$((ok+1)); else echo "  FALHOU $1 (esperado $2, veio $3)"; falhou=$((falhou+1)); fi
}
codigo() { curl -s -o /dev/null -w '%{http_code}' "$@"; }
token() { curl -s "$B/api/auth/login" -H "$J" -d "{\"email\":\"$1\",\"password\":\"$2\"}" | sed -nE 's/.*"token":"([^"]+)".*/\1/p'; }

echo "1) Sem login, a API tem de recusar"
for r in pacientes consultas utilizadores fisioterapeutas tecnicas auth/me; do
  verifica "GET /api/$r sem token" 401 "$(codigo $B/api/$r)"
done

echo "2) Token falso (fabricado com o segredo antigo 'mudar')"
b64() { openssl base64 -A | tr '+/' '-_' | tr -d '='; }
CAB=$(printf '{"alg":"HS256","typ":"JWT"}' | b64)
DADOS=$(printf '{"id":1,"email":"admin@prc.pt","perfis":["administrador"],"exp":%s}' $(( $(date +%s) + 3600 )) | b64)
ASS=$(printf '%s.%s' "$CAB" "$DADOS" | openssl dgst -sha256 -hmac mudar -binary | b64)
FALSO="$CAB.$DADOS.$ASS"
verifica "GET /api/utilizadores com token falso" 401 "$(codigo $B/api/utilizadores -H "Authorization: Bearer $FALSO")"

echo "3) Os 4 perfis entram e só veem o que devem"
A=$(token admin@prc.pt admin123); R=$(token rececao@prc.pt rececao123); F=$(token fisio@prc.pt fisio123); P=$(token paciente@prc.pt paciente123)
for n in A R F P; do [ -z "${!n}" ] && echo "  FALHOU login do perfil $n (palavra-passe mudada? ou base de dados?)" && falhou=$((falhou+1)); done
verifica "admin vê funcionários"            200 "$(codigo $B/api/utilizadores -H "Authorization: Bearer $A")"
verifica "receção vê pacientes"             200 "$(codigo $B/api/pacientes -H "Authorization: Bearer $R")"
verifica "receção NÃO vê funcionários"      403 "$(codigo $B/api/utilizadores -H "Authorization: Bearer $R")"
verifica "fisio vê as suas consultas"       200 "$(codigo $B/api/consultas -H "Authorization: Bearer $F")"
verifica "fisio NÃO cria pacientes"         403 "$(codigo -X POST $B/api/pacientes -H "Authorization: Bearer $F" -H "$J" -d '{"nome":"x","email":"x@x.pt"}')"
verifica "paciente NÃO vê lista de pacientes" 403 "$(codigo $B/api/pacientes -H "Authorization: Bearer $P")"
verifica "paciente NÃO vê funcionários"     403 "$(codigo $B/api/utilizadores -H "Authorization: Bearer $P")"

echo "4) Muitas tentativas de login (com um email que não existe, para não bloquear ninguém)"
ult=""; for i in $(seq 1 14); do ult=$(codigo $B/api/auth/login -H "$J" -d '{"email":"intruso@teste.pt","password":"errada'$i'"}'); done
verifica "ao fim de 14 tentativas fica bloqueado" 429 "$ult"

echo; echo "Resultado: $ok OK, $falhou falharam."
