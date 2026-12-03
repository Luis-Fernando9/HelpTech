CREATE TABLE instituicoes (
  id_instituicao SERIAL PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  tipo VARCHAR(50),
  ativo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE setores (
    id_setor SERIAL PRIMARY KEY,
    id_instituicao INTEGER NOT NULL REFERENCES instituicoes(id_instituicao),
    nome VARCHAR(100) NOT NULL
);

-- Todo usuario nasce como 'solicitante'. Somente um administrador altera o tipo.
CREATE TABLE usuarios (
  id_usuario SERIAL PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  senha VARCHAR(255) NOT NULL,
  tipo VARCHAR(20) NOT NULL DEFAULT 'solicitante'
       CHECK (tipo IN ('solicitante','tecnico','administrador')),
  id_instituicao INTEGER REFERENCES instituicoes,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  data_cadastro TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE chamados (
  id_chamado SERIAL PRIMARY KEY,
  id_usuario INTEGER NOT NULL REFERENCES usuarios,
  id_instituicao INTEGER NOT NULL REFERENCES instituicoes,
  id_setor INTEGER REFERENCES setores,
  id_tecnico INTEGER REFERENCES usuarios,
  equipamento VARCHAR(50),
  titulo VARCHAR(150) NOT NULL,
  descricao TEXT NOT NULL,
  prioridade VARCHAR(20) NOT NULL DEFAULT 'media' CHECK (prioridade IN ('baixa','media','alta')),
  status VARCHAR(20) NOT NULL DEFAULT 'aberto' CHECK (status IN ('aberto','em_atendimento','resolvido')),
  diagnostico TEXT,
  solucao TEXT,
  data_abertura TIMESTAMP NOT NULL DEFAULT NOW(),
  data_conclusao TIMESTAMP
);

CREATE TABLE atendimentos (
  id_atendimento SERIAL PRIMARY KEY,
  id_chamado INTEGER NOT NULL REFERENCES chamados ON DELETE CASCADE,
  id_usuario INTEGER NOT NULL REFERENCES usuarios,
  acao_realizada TEXT NOT NULL,
  data_atendimento TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Dados iniciais de exemplo
INSERT INTO instituicoes (nome, tipo) VALUES
 ('Escola Municipal Exemplo','Escola'),('Hospital Municipal','Hospital'),('Câmara Municipal','Câmara');
INSERT INTO setores (id_instituicao, nome) VALUES
 (1,'Secretaria'),(1,'Laboratório de Informática'),(1,'Direção'),
 (2,'Recepção'),(2,'Triagem'),(2,'Administração'),
 (3,'Gabinete'),(3,'Protocolo');
