# RELATÓRIO TÉCNICO DA BASE DE DADOS

## Sistema de Gestão Académica e Pedagógica (SGAP)

**Tecnologia:** PostgreSQL  
**Plataforma:** Supabase  
**Esquema principal:** public  
**Estado:** Base de dados existente e ligação PostgreSQL validada  
**Data:** 23 de dezembro de 2026

---

# 1. Introdução

A base de dados do Sistema de Gestão Académica e Pedagógica (SGAP) foi desenvolvida para suportar a gestão integrada de processos académicos, administrativos e pedagógicos.

A sua estrutura permite organizar informações relacionadas com utilizadores, formandos, formadores, cursos, disciplinas, turmas, matrículas, horários, aulas e assiduidade.

O sistema contempla também mecanismos de autenticação, gestão de permissões, registo de auditoria, controlo de sessões e gestão de presenças através de códigos QR.

A base de dados utiliza PostgreSQL e encontra-se alojada na plataforma Supabase.

# 2. Objetivos da base de dados

A base de dados tem como principais objetivos:

- Centralizar a informação académica e administrativa.
- Organizar os dados de formandos e formadores.
- Gerir cursos, disciplinas e turmas.
- Controlar matrículas e horários.
- Registar aulas e presenças.
- Acompanhar faltas e respetivas justificações.
- Manter o histórico de assiduidade.
- Implementar autenticação e controlo de permissões.
- Registar atividades relevantes através de auditoria.
- Disponibilizar dados para indicadores, dashboards e relatórios.

# 3. Estrutura geral

O esquema public contém 21 tabelas identificadas durante a inspeção.

Estas tabelas podem ser organizadas em sete áreas funcionais.

| Área funcional | Tabelas |
|---|---|
| Gestão de utilizadores | utilizadores, perfis, permissoes, perfil_permissoes, sessoes |
| Gestão académica | cursos, disciplinas |
| Gestão de pessoas | formandos, formadores, formador_disciplinas |
| Gestão de turmas | turmas, matriculas |
| Gestão pedagógica | horarios, aulas |
| Assiduidade | presencas, faltas, historico_presencas, correcoes_presenca |
| Controlo e auditoria | auditoria, marcacoes, codigos_qr |

# 4. Análise das tabelas

## 4.1. Gestão de utilizadores e segurança

### utilizadores
Armazena os dados de acesso e identificação dos utilizadores do sistema.

Inclui informações como:
- Identificador do utilizador.
- Nome.
- Email.
- Hash da palavra-passe.
- Identificador do perfil.
- Estado da conta.

A presença de password_hash permite armazenar palavras-passe sob a forma de hashes, evitando guardar palavras-passe em texto simples.

### perfis
Armazena os diferentes perfis de acesso disponíveis no sistema.

### permissoes
Define as permissões que podem ser atribuídas aos perfis.

### perfil_permissoes
Estabelece a associação entre perfis e permissões.

Esta estrutura permite implementar controlo de acesso baseado em perfis e permissões.

### sessoes
Armazena informações relacionadas com sessões autenticadas.

Inclui refresh_token_hash, permitindo guardar o hash do token de renovação em vez do token original.

## 4.2. Gestão académica

### cursos
Armazena os cursos disponibilizados pela instituição.

### disciplinas
Regista as disciplinas associadas aos cursos.

A estrutura inclui uma restrição de unicidade para evitar duplicação do nome de uma disciplina dentro do mesmo curso.

## 4.3. Gestão de pessoas

### formandos
Armazena os dados específicos dos formandos.

A tabela está relacionada com utilizadores através do identificador do utilizador.

### formadores
Armazena os dados específicos dos formadores.

Também apresenta uma relação com a tabela utilizadores.

### formador_disciplinas
Relaciona formadores com disciplinas, permitindo identificar as disciplinas que cada formador pode lecionar.

## 4.4. Gestão de turmas

### turmas
Armazena informações relativas às turmas.

Entre os campos identificados encontram-se:
- codigo.
- ano.
- turno.
- data_inicio.
- data_fim.
- estado.
- id_curso.

A tabela está relacionada com cursos.

A coluna codigo possui uma restrição de unicidade.

**Limitação identificada:** não foi encontrada uma coluna de capacidade máxima de formandos. Portanto, o sistema não deve apresentar vagas disponíveis ou capacidade total sem uma fonte de dados adicional autorizada.

### matriculas
Relaciona formandos com turmas.

A existência de uma restrição única composta por id_formando e id_turma impede a duplicação da matrícula do mesmo formando na mesma turma.

## 4.5. Gestão pedagógica

### horarios
Armazena os horários associados às atividades pedagógicas.

Relaciona turmas, disciplinas e formadores.

### aulas
Regista as aulas programadas e realizadas.

Pode relacionar-se com:
- Turmas.
- Disciplinas.
- Formadores.
- Horários.

Esta tabela constitui uma das principais fontes de informação para o controlo de assiduidade.

## 4.6. Gestão de assiduidade

### presencas
Regista a presença dos utilizadores nas aulas.

Inclui informações relacionadas com:
- Aula.
- Utilizador.
- Estado da presença.
- Data de registo.
- Método de registo.

Existe uma restrição única composta por id_aula e id_utilizador.

### faltas
Regista faltas associadas aos registos de presença.

### historico_presencas
Mantém informação histórica relacionada com a assiduidade.

### correcoes_presenca
Permite registar correções relacionadas com presenças.

Estas tabelas permitem construir relatórios de assiduidade e acompanhar o histórico dos formandos.

## 4.7. Controlo e registo de presenças

### marcacoes
Armazena informações relacionadas com marcações de aulas.

### codigos_qr
Armazena códigos QR associados ao processo de marcação e registo de presença.

### auditoria
Regista informações relativas às atividades e operações realizadas no sistema.

Esta tabela é importante para rastreabilidade e controlo administrativo.

# 5. Relacionamentos principais

A estrutura relacional apresenta as seguintes associações:

**Utilizadores e segurança**
- utilizadores → perfis.
- perfis → perfil_permissoes.
- permissoes → perfil_permissoes.
- utilizadores → sessoes.
- utilizadores → auditoria.

**Gestão académica**
- cursos → disciplinas.
- cursos → turmas.

**Gestão de pessoas**
- utilizadores → formandos.
- utilizadores → formadores.
- formadores → formador_disciplinas.
- disciplinas → formador_disciplinas.

**Gestão de turmas**
- formandos → matriculas.
- turmas → matriculas.

**Gestão pedagógica**
- turmas → horarios.
- disciplinas → horarios.
- formadores → horarios.
- turmas → aulas.
- disciplinas → aulas.
- formadores → aulas.
- horarios → aulas.

**Assiduidade**
- aulas → presencas.
- utilizadores → presencas.
- presencas → faltas.
- presencas → historico_presencas.
- presencas → correcoes_presenca.

**Marcações e QR**
- aulas → marcacoes.
- marcacoes → codigos_qr.

Estas relações permitem acompanhar o percurso académico desde a criação de um curso até ao registo de assiduidade nas respetivas aulas.

# 6. Integridade e consistência dos dados

Durante a análise foram identificadas várias regras de integridade.

Entre as mais importantes:

- Email único por utilizador.
- Código único por turma.
- Matrícula única por formando e turma.
- Presença única por utilizador e aula.
- Associação única entre formador e disciplina.
- Associação única entre perfil e permissão.
- Disciplina única por curso e nome.
- Associação única entre falta e presença.
- Associação única entre marcação e aula.
- Hash de refresh token único por sessão.

Também foram identificadas chaves estrangeiras com diferentes comportamentos de eliminação:

- RESTRICT.
- CASCADE.
- SET NULL.

Estas regras devem ser respeitadas pelo backend para evitar inconsistências e perda acidental de informação.

# 7. Tipos ENUM identificados

A base de dados utiliza tipos ENUM para controlar estados e categorias.

Foram identificados:

| Tipo ENUM | Finalidade |
|---|---|
| estado_aula | Estado das aulas |
| estado_justificacao | Estado das justificações |
| estado_marcacao | Estado das marcações |
| estado_matricula | Estado das matrículas |
| estado_presenca | Estado das presenças |
| estado_registo | Estado dos registos |
| estado_utilizador | Estado das contas |
| tipo_codigo_qr | Categoria dos códigos QR |

A utilização de ENUMs permite limitar os valores aceites e manter maior consistência nos dados.

O backend deve respeitar os valores efetivamente definidos no PostgreSQL.

# 8. Segurança da base de dados

A estrutura apresenta mecanismos importantes para a segurança:

- Armazenamento de hashes de palavras-passe.
- Armazenamento de hashes de tokens de sessão.
- Associação entre utilizadores, perfis e permissões.
- Registo de auditoria.
- Integridade referencial.
- Restrições de unicidade.
- Ligação PostgreSQL protegida por SSL.

A ligação do backend ao Supabase foi testada com sucesso utilizando validação de certificados ativa.

A configuração utiliza:

rejectUnauthorized: true

O certificado CA é carregado através da configuração do backend.

É importante garantir que a validação de permissões acontece sempre no servidor, independentemente dos controlos apresentados no frontend.

# 9. Potencial de utilização da base de dados

A estrutura atual permite desenvolver diferentes funcionalidades.

| Funcionalidade | Principais tabelas utilizadas |
|---|---|
| Dashboard académico | utilizadores, formandos, formadores, turmas, cursos |
| Gestão de turmas | turmas, cursos, matriculas, formandos |
| Gestão de formadores | formadores, utilizadores, formador_disciplinas |
| Gestão de cursos | cursos, disciplinas |
| Gestão de horários | horarios, turmas, disciplinas, formadores |
| Gestão de aulas | aulas, horarios, turmas |
| Presenças em tempo real | presencas, aulas, utilizadores |
| Histórico de assiduidade | presencas, faltas, historico_presencas |
| Correção de presenças | correcoes_presenca, presencas |
| Registo por QR | codigos_qr, marcacoes, aulas |
| Gestão de acessos | utilizadores, perfis, permissoes |
| Auditoria | auditoria, utilizadores |
| Relatórios académicos | combinação das tabelas académicas e pedagógicas |

# 10. Limitações identificadas

A análise estrutural permite identificar algumas limitações que devem ser consideradas durante o desenvolvimento.

### 10.1. Capacidade das turmas

Não foi identificada uma coluna de capacidade máxima em turmas.

Consequentemente, não é possível calcular vagas disponíveis apenas com os dados atuais.

### 10.2. Dados estatísticos

Os indicadores do dashboard devem ser calculados através de consultas SQL reais.

Não devem ser utilizados valores estáticos ou estimativas apresentadas como dados reais.

### 10.3. Histórico de alterações

É necessário analisar a utilização efetiva da tabela auditoria para confirmar quais as operações registadas e o nível de rastreabilidade disponível.

### 10.4. Autenticação

A existência das tabelas utilizadores e sessoes fornece uma estrutura para autenticação própria.

É necessário validar o funcionamento do login, expiração de sessões, cookies e permissões através de testes HTTP reais.

### 10.5. Segurança e políticas de acesso

A existência das tabelas de perfis e permissões não comprova, por si só, que todas as operações estejam protegidas.

É necessário verificar as políticas RLS aplicáveis e garantir que o acesso à base de dados ocorre através de uma configuração segura.

# 11. Recomendações técnicas

Recomenda-se:

1. Manter o PostgreSQL como fonte central de dados.
2. Utilizar o backend Express como única camada de acesso da aplicação à base de dados.
3. Centralizar as chamadas HTTP no frontend.
4. Implementar validação de dados no backend.
5. Utilizar consultas parametrizadas.
6. Aplicar autenticação e autorização em todas as operações protegidas.
7. Implementar logs e auditoria.
8. Criar consultas SQL otimizadas para dashboards e relatórios.
9. Utilizar paginação no servidor para tabelas com muitos registos.
10. Implementar testes de integração com a base de dados.
11. Manter backups e procedimentos de recuperação.
12. Monitorizar ligações e desempenho do PostgreSQL.

Não se recomenda alterar o esquema atual sem identificar primeiro uma necessidade funcional concreta.

# 12. Conclusão

A base de dados do SGAP apresenta uma estrutura relacional organizada em torno das principais necessidades de um sistema de gestão académica e pedagógica.

As 21 tabelas identificadas abrangem gestão de utilizadores, cursos, disciplinas, formandos, formadores, turmas, matrículas, horários, aulas, assiduidade, marcações, códigos QR e auditoria.

A existência de chaves estrangeiras, restrições de unicidade, tipos ENUM e mecanismos de gestão de sessões constitui uma base técnica importante para o desenvolvimento da aplicação.

A ligação PostgreSQL através de SSL foi validada, e a integração com o backend encontra-se em desenvolvimento.

O próximo objetivo deve ser consolidar a comunicação entre frontend, backend e Supabase, validar a autenticação e concluir os testes funcionais dos módulos.

**Conclusão geral:** a estrutura da base de dados oferece uma fundação adequada para a evolução do SGAP. A prioridade deve ser garantir que todas as funcionalidades da aplicação utilizam corretamente os dados reais, respeitando as regras de integridade e segurança existentes.