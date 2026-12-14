# Patas Doadoras · regras de negócio consolidadas (MVP)

**Atores:** tutor, parceiro (clínica, hospital ou banco de sangue), curadoria (admin), sistema (rotinas).

## Estados do pet
`AVAILABLE` (reserva) → `RESERVED` (aceitou chamado) → `COOLDOWN` (90 dias após doar) → `AVAILABLE`.
`PAUSED`: manual (tutor reativa) ou do sistema (volta sozinho: menor de 1 ano, gestação/lactação 90 d, triagem reprovada 30 d).
`INELIGIBLE`: teste infeccioso positivo na triagem. `INELIGIBLE_AGE`: aos 8 anos.

## Critérios (editáveis na curadoria; validar com médico-veterinário)
Idade 1 a <8 anos; cão ≥ 25 kg e dócil; gato ≥ 4 kg, sem acesso à rua, sem FIV/FeLV conhecido (teste é feito na clínica);
sem transfusão prévia; vacina e vermifugação em dia; hematócrito mínimo na triagem (cão 40%, gato 30%).

Peso mínimo do cão varia entre as fontes: Palou (Alemanha) 20 kg, Pet Blood Bank (Reino Unido) mais de 25 kg, Pet Care Hemovet 27 kg, LACVet/UFRGS mais de 28 kg. O site usa 25 kg.

## Casos de uso
- **UC01** Tutor cadastra pet (avaliação em tempo real, consentimento LGPD).
- **UC02** Pausar/reativar. Pet reservado não pode pausar.
- **UC03/04** Curadoria cadastra ou aprova/rejeita/suspende clínicas (CNPJ válido e único, RT e CRMV).
- **UC05** Radar anônimo (código temporário, bairro, km arredondado, raça, idade, peso, tipagem).
- **UC06** Chamado: até 5 convites, urgência crítica/urgente/agendada, veterinário da equipe responsável.
  Coleta agendada só chega a quem aceita doações marcadas. Só banco de sangue chama para repor estoque, sempre com data.
- **UC06, aviso no WhatsApp:** quem autoriza (`tutores.whatsapp_em`, opcional e reversível) tem o telefone e o link do convite mostrados à clínica que o chamou, só enquanto o convite aguarda resposta. A clínica aperta o botão wa.me e envia. Quem não autoriza segue com o contato escondido até o aceite.
  O link responde sem login: a clínica que o recebe também poderia responder por ele. Por isso ele só vai para clínica verificada.
- **UC07** Tutor responde pelo link `/c/<token>` sem login. Aceite libera nome e WhatsApp só à clínica; botão wa.me.
  Aceite atômico; excedente vai para lista de espera e é promovido se alguém desistir.
- **UC08** Chegada → triagem (Ht, tipagem, exame, teste infeccioso) → coleta. Só doação concluída gera descanso de 90 dias.
- **UC09** Convite sem resposta expira (30 min crítica, 2 h urgente, 12 h agendada); aceito que não chega no prazo vira não comparecimento.
- **UC10** Fim do descanso e das pausas e aposentadoria aos 8 anos, automáticos.
- Demanda suprida cancela convites excedentes. Toda ação sensível gera auditoria.

## Fontes dos números da página inicial
O site mostra só os fatos, sem citar empresas. As fontes ficam aqui:
- Até 4 doações por ano e até 12 vidas: [Projeto Pet Doador](https://vetex.vet.br/projeto-pet-doador/). "Até três animais por doação" é a divisão de 12 por 4.
- Cerca de 90 bolsas por mês, abaixo da demanda da região: [reportagem de 22/07/2026](https://jornaldobras.com.br/noticia/131131/wevets-mobiliza-veterinarios-para-ampliar-rede-de-caes-e-gatos-doadores-de-sangue/amp). O número é de um banco, não da cidade toda.

## Fora do MVP
WhatsApp automático (API paga), upload real de alvará, mapa, pagamento, múltiplos usuários por clínica, validação por veterinário dos parâmetros.
