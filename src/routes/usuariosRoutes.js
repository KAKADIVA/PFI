const express = require('express');
const router = express.Router();
const conexao = require('../config/db');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const path = require('path');

// ==================== CONFIGURAÇÃO DO MULTER (UPLOAD DE ARQUIVOS) ====================

// Configuração do armazenamento para upload de arquivos
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    // Define o diretório onde os arquivos serão salvos
    cb(null, 'uploads/');
  },
  filename: function (req, file, cb) {
    // Gera um nome único para o arquivo com timestamp e número aleatório
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    // Mantém a extensão original do arquivo
    cb(null, 'anexo-' + uniqueSuffix + path.extname(file.originalname));
  }
});

// Configuração completa do multer
const upload = multer({ 
  storage: storage,
  limits: {
    // Define limite máximo de 5MB para upload de arquivos
    fileSize: 5 * 1024 * 1024
  },
  fileFilter: function (req, file, cb) {
    // Define os tipos de arquivo permitidos
    const allowedTypes = /jpeg|jpg|png|gif|pdf|doc|docx/;
    // Verifica a extensão do arquivo
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    // Verifica o tipo MIME do arquivo
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true); // Aceita o arquivo
    } else {
      cb(new Error('Apenas imagens, PDFs e documentos são permitidos'));
    }
  }
});

// ==================== MIDDLEWARE DE VERIFICAÇÃO DE ADMIN ====================

// Middleware para verificar se o usuário é administrador
function verificarAdmin(req, res, next) {
  // Verifica se existe sessão de usuário e se o tipo_usuario é 2 (admin)
  if (req.session.usuario && req.session.usuario.tipo_usuario === 2) {
    next(); // Usuário é admin, continua para a rota
  } else {
    res.status(403).json({ mensagem: 'Acesso negado. Apenas administradores.' });
  }
}

// ==================== ROTAS DE AUTENTICAÇÃO ====================

// Rota para cadastrar novo usuário
router.post('/register', async (req, res) => {
  const { nome, email, senha, profissional } = req.body;

  // Validação de campos obrigatórios
  if (!nome || !email || !senha) {
    return res.status(400).json({ mensagem: 'Preencha todos os campos!' });
  }

  try {
    // Verifica se email já está cadastrado
    const [existe] = await conexao.promise().query(
      'SELECT id FROM usuario WHERE email = ?',
      [email]
    );
    if (existe.length > 0) {
      return res.status(409).json({ mensagem: 'E-mail já cadastrado!' });
    }

    // Criptografa a senha usando bcrypt
    const hash = await bcrypt.hash(senha, 10);
    
    // Insere novo usuário no banco - sempre como tipo_usuario = 1 (usuário comum)
    const [result] = await conexao.promise().query(
       'INSERT INTO usuario (nome, email, senha, profissional, tipo_usuario) VALUES (?, ?, ?, ?, 1)',
       [nome, email, hash, profissional ? 1 : 0]
    );

    // Cria sessão do usuário
    req.session.usuario = { 
      id: result.insertId, 
      nome,
      profissional: profissional || false,
      tipo_usuario: 1  // Sempre define como usuário comum
    };

    res.status(201).json({
      mensagem: 'Usuário cadastrado com sucesso!',
      id: result.insertId,
      nome,
      profissional: profissional || false,
      tipo_usuario: 1
    });
  } catch (erro) {
    console.error('Erro ao cadastrar:', erro);
    res.status(500).json({ mensagem: 'Erro ao cadastrar usuário.' });
  }
});

// Rota para fazer login
router.post('/login', async (req, res) => {
  const { email, senha } = req.body;
  if (!email || !senha) {
    return res.status(400).json({ mensagem: 'Informe e-mail e senha!' });
  }

  try {
    // Busca usuário pelo email incluindo tipo_usuario
    const [rows] = await conexao.promise().query(
      'SELECT id, nome, senha, profissional, tipo_usuario FROM usuario WHERE email = ?',
      [email]
    );

    if (rows.length === 0) {
      return res.status(401).json({ mensagem: 'E-mail ou senha inválidos!' });
    }

    const usuario = rows[0];
    // Compara senha fornecida com hash armazenado
    const senhaCorreta = await bcrypt.compare(senha, usuario.senha);

    if (!senhaCorreta) {
      return res.status(401).json({ mensagem: 'E-mail ou senha inválidos!' });
    }

    // Cria sessão do usuário
    req.session.usuario = { 
      id: usuario.id, 
      nome: usuario.nome,
      profissional: usuario.profissional,
      tipo_usuario: usuario.tipo_usuario
    };

    res.json({ 
      id: usuario.id, 
      nome: usuario.nome,
      profissional: usuario.profissional,
      tipo_usuario: usuario.tipo_usuario
    });
  } catch (erro) {
    console.error('Erro no login:', erro);
    res.status(500).json({ mensagem: 'Erro no servidor ao efetuar login.' });
  }
});

// Rota para verificar sessão do usuário
router.get('/sessao', (req, res) => {
  if (req.session.usuario) {
    res.json(req.session.usuario);
  } else {
    res.status(401).json({ mensagem: 'Não autenticado' });
  }
});

// Rota para fazer logout
router.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error('Erro ao encerrar sessão:', err);
      return res.status(500).json({ mensagem: 'Erro ao sair.' });
    }
    res.clearCookie('connect.sid');
    res.json({ mensagem: 'Logout realizado com sucesso!' });
  });
});

// ==================== ROTAS DO FÓRUM (PERGUNTAS) ====================

// Rota para buscar todas as perguntas do fórum
router.get('/pergunta', async (req, res) => {
  try {
    const [rows] = await conexao.promise().query(`
      SELECT p.id, p.titulo, p.descricao, p.fk_Usuario_id as usuario_id, 
             p.nome_arquivo, u.nome AS autor, u.profissional
      FROM pergunta p
      LEFT JOIN usuario u ON u.id = p.fk_Usuario_id
      ORDER BY p.id DESC
    `);
    res.status(200).json(rows);
  } catch (erro) {
    console.error('Erro ao buscar perguntas:', erro);
    res.status(500).json({ mensagem: 'Erro ao buscar perguntas.' });
  }
});

// Rota para criar pergunta com possibilidade de anexo
router.post('/pergunta', upload.single('anexo'), async (req, res) => {
  try {
    if (!req.session.usuario) {
      return res.status(401).json({ mensagem: 'Usuário não autenticado' });
    }

    const { titulo, descricao } = req.body;
    const usuario_id = req.session.usuario.id;

    if (!titulo || !descricao) {
      return res.status(400).json({ mensagem: 'Título e descrição são obrigatórios' });
    }

    let nome_arquivo = null;
    if (req.file) {
      nome_arquivo = req.file.filename;
    }

    // Insere pergunta no banco de dados
    const query = `
      INSERT INTO pergunta (titulo, descricao, fk_Usuario_id, nome_arquivo) 
      VALUES (?, ?, ?, ?)
    `;
    
    const [result] = await conexao.promise().query(query, [
      titulo, 
      descricao, 
      usuario_id, 
      nome_arquivo
    ]);

    // Busca pergunta criada para retornar dados completos
    const [pergunta] = await conexao.promise().execute(`
      SELECT p.*, u.nome as autor, u.profissional 
      FROM pergunta p 
      JOIN usuario u ON p.fk_Usuario_id = u.id 
      WHERE p.id = ?
    `, [result.insertId]);

    res.status(201).json({
      mensagem: 'Pergunta criada com sucesso!',
      pergunta: pergunta[0]
    });

  } catch (error) {
    console.error('Erro ao criar pergunta:', error);
    
    // Trata erros específicos do multer
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ mensagem: 'Arquivo muito grande. Máximo 5MB.' });
      }
    }
    
    res.status(500).json({ 
      mensagem: 'Erro interno do servidor ao criar pergunta',
      erro: error.message 
    });
  }
});

// Rota para excluir pergunta (apenas o autor pode excluir)
router.delete('/pergunta/:id', async (req, res) => {
  try {
    if (!req.session.usuario) {
      return res.status(401).json({ mensagem: 'Usuário não autenticado' });
    }

    const perguntaId = req.params.id;
    const usuario_id = req.session.usuario.id;

    // Verifica se pergunta existe e se usuário é o autor
    const [perguntas] = await conexao.promise().execute(
      'SELECT * FROM pergunta WHERE id = ? AND fk_Usuario_id = ?',
      [perguntaId, usuario_id]
    );

    if (perguntas.length === 0) {
      return res.status(404).json({ mensagem: 'Pergunta não encontrada ou você não tem permissão para excluí-la' });
    }

    // Primeiro exclui respostas associadas à pergunta
    await conexao.promise().execute(
      'DELETE FROM resposta WHERE fk_Pergunta_id = ?',
      [perguntaId]
    );

    // Depois exclui a pergunta
    await conexao.promise().execute(
      'DELETE FROM pergunta WHERE id = ?',
      [perguntaId]
    );

    res.json({ mensagem: 'Pergunta excluída com sucesso!' });

  } catch (error) {
    console.error('Erro ao excluir pergunta:', error);
    res.status(500).json({ mensagem: 'Erro interno do servidor' });
  }
});

// ==================== ROTAS DO FÓRUM (RESPOSTAS) ====================

// Rota para buscar respostas de uma pergunta específica
router.get('/resposta/:perguntaId', async (req, res) => {
  const { perguntaId } = req.params;
  try {
    const [rows] = await conexao.promise().query(`
      SELECT r.*, u.nome AS autor, u.profissional, r.fk_Usuario_id as usuario_id
      FROM resposta r 
      LEFT JOIN usuario u ON u.id = r.fk_Usuario_id 
      WHERE r.fk_Pergunta_id = ? 
      ORDER BY r.id ASC`,
      [perguntaId]
    );
    res.status(200).json(rows);
  } catch (erro) {
    console.error('Erro ao buscar respostas:', erro);
    res.status(500).json({ mensagem: 'Erro ao buscar respostas.' });
  }
});

// Rota para criar resposta (apenas profissionais podem responder)
router.post('/resposta', async (req, res) => {
  const { descricao, pergunta_id } = req.body;

  if (!req.session.usuario) {
    return res.status(401).json({ mensagem: 'Usuário não autenticado.' });
  }

  // Verifica se usuário é profissional
  if (!req.session.usuario.profissional) {
    return res.status(403).json({ mensagem: 'Apenas profissionais podem responder perguntas.' });
  }

  const usuario_id = req.session.usuario.id;

  if (!descricao || !pergunta_id) {
    return res.status(400).json({ mensagem: 'Campos obrigatórios faltando.' });
  }

  try {
    await conexao.promise().query(
      'INSERT INTO resposta (descricao, fk_Pergunta_id, fk_Usuario_id) VALUES (?, ?, ?)',
      [descricao, pergunta_id, usuario_id]
    );
    res.status(201).json({ mensagem: 'Resposta cadastrada com sucesso!' });
  } catch (erro) {
    console.error('Erro ao cadastrar resposta:', erro);
    res.status(500).json({ mensagem: 'Erro ao cadastrar resposta.' });
  }
});

// Rota para excluir resposta (apenas o autor pode excluir)
router.delete('/resposta/:id', async (req, res) => {
  try {
    if (!req.session.usuario) {
      return res.status(401).json({ mensagem: 'Usuário não autenticado' });
    }

    const respostaId = req.params.id;
    const usuario_id = req.session.usuario.id;

    // Verifica se resposta existe e se usuário é o autor
    const [respostas] = await conexao.promise().execute(
      'SELECT * FROM resposta WHERE id = ? AND fk_Usuario_id = ?',
      [respostaId, usuario_id]
    );

    if (respostas.length === 0) {
      return res.status(404).json({ mensagem: 'Resposta não encontrada ou você não tem permissão para excluí-la' });
    }

    await conexao.promise().execute(
      'DELETE FROM resposta WHERE id = ?',
      [respostaId]
    );

    res.json({ mensagem: 'Resposta excluída com sucesso!' });

  } catch (error) {
    console.error('Erro ao excluir resposta:', error);
    res.status(500).json({ mensagem: 'Erro interno do servidor' });
  }
});

// ==================== ROTAS ADICIONAIS ====================

// Rota para buscar lista de profissionais
router.get('/profissional', async (req, res) => {
  try {
    const [rows] = await conexao.promise().query(
      'SELECT id, nome, especialidade, cidade, contato FROM profissional ORDER BY nome ASC'
    );
    res.status(200).json(rows);
  } catch (erro) {
    console.error('Erro ao buscar profissionais:', erro);
    res.status(500).json({ mensagem: 'Erro ao buscar profissionais.' });
  }
});

// Rota para mudar senha do usuário
router.post('/mudar-senha', async (req, res) => {
  const { senhaAtual, novaSenha } = req.body;

  if (!req.session.usuario) {
    return res.status(401).json({ mensagem: 'Usuário não autenticado.' });
  }

  if (!senhaAtual || !novaSenha) {
    return res.status(400).json({ mensagem: 'Preencha todos os campos!' });
  }

  if (novaSenha.length < 6) {
    return res.status(400).json({ mensagem: 'A nova senha deve ter pelo menos 6 caracteres.' });
  }

  try {
    const usuarioId = req.session.usuario.id;
    
    // Busca senha atual do usuário
    const [rows] = await conexao.promise().query(
      'SELECT senha FROM usuario WHERE id = ?',
      [usuarioId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ mensagem: 'Usuário não encontrado.' });
    }

    const usuario = rows[0];
    // Verifica se senha atual está correta
    const senhaCorreta = await bcrypt.compare(senhaAtual, usuario.senha);
    
    if (!senhaCorreta) {
      return res.status(401).json({ mensagem: 'Senha atual incorreta.' });
    }

    // Criptografa nova senha
    const hashNovaSenha = await bcrypt.hash(novaSenha, 10);
    
    // Atualiza senha no banco de dados
    await conexao.promise().query(
      'UPDATE usuario SET senha = ? WHERE id = ?',
      [hashNovaSenha, usuarioId]
    );

    res.json({ mensagem: 'Senha alterada com sucesso!' });
    
  } catch (erro) {
    console.error('Erro ao mudar senha:', erro);
    res.status(500).json({ mensagem: 'Erro ao alterar senha.' });
  }
});

// ==================== ROTAS DE ADMINISTRADOR ====================

// Rota para obter estatísticas do sistema (apenas admin)
router.get('/admin/estatisticas', verificarAdmin, async (req, res) => {
  try {
    // Consulta total de usuários
    const [totalUsuarios] = await conexao.promise().query('SELECT COUNT(*) as total FROM usuario');
    // Consulta total de profissionais
    const [totalProfissionais] = await conexao.promise().query('SELECT COUNT(*) as total FROM usuario WHERE profissional = 1');
    // Consulta total de perguntas
    const [totalPerguntas] = await conexao.promise().query('SELECT COUNT(*) as total FROM pergunta');
    // Consulta total de respostas
    const [totalRespostas] = await conexao.promise().query('SELECT COUNT(*) as total FROM resposta');

    res.json({
      totalUsuarios: totalUsuarios[0].total,
      totalProfissionais: totalProfissionais[0].total,
      totalPerguntas: totalPerguntas[0].total,
      totalRespostas: totalRespostas[0].total
    });
  } catch (erro) {
    console.error('Erro ao buscar estatísticas:', erro);
    res.status(500).json({ mensagem: 'Erro ao buscar estatísticas.' });
  }
});

// Rota para listar todos os usuários (apenas admin)
router.get('/admin/usuarios', verificarAdmin, async (req, res) => {
  try {
    // Query básica que funciona com qualquer estrutura de tabela
    const [rows] = await conexao.promise().query(`
      SELECT id, nome, email, 
             COALESCE(profissional, 0) as profissional,
             COALESCE(tipo_usuario, 1) as tipo_usuario,
             'Data não disponível' as data_criacao
      FROM usuario 
      ORDER BY id DESC
    `);
    
    res.status(200).json(rows);
  } catch (erro) {
    console.error('Erro ao buscar usuários:', erro);
    res.status(500).json({ 
      mensagem: 'Erro interno do servidor ao buscar usuários'
    });
  }
});

// Rota para excluir usuário (apenas admin)
router.delete('/admin/usuario/:id', verificarAdmin, async (req, res) => {
  try {
    const usuarioId = req.params.id;
    
    // Impede que admin exclua própria conta
    if (parseInt(usuarioId) === req.session.usuario.id) {
      return res.status(400).json({ mensagem: 'Você não pode excluir sua própria conta!' });
    }

    // Primeiro exclui respostas do usuário
    await conexao.promise().execute('DELETE FROM resposta WHERE fk_Usuario_id = ?', [usuarioId]);
    // Depois exclui perguntas do usuário
    await conexao.promise().execute('DELETE FROM pergunta WHERE fk_Usuario_id = ?', [usuarioId]);
    // Finalmente exclui o usuário
    await conexao.promise().execute('DELETE FROM usuario WHERE id = ?', [usuarioId]);

    res.json({ mensagem: 'Usuário excluído com sucesso!' });
  } catch (error) {
    console.error('Erro ao excluir usuário:', error);
    res.status(500).json({ mensagem: 'Erro interno do servidor' });
  }
});

// Rota para listar todas as perguntas (visão admin)
router.get('/admin/perguntas', verificarAdmin, async (req, res) => {
  try {
    const [rows] = await conexao.promise().query(`
      SELECT p.*, u.nome as autor, u.profissional, u.tipo_usuario
      FROM pergunta p
      LEFT JOIN usuario u ON u.id = p.fk_Usuario_id
      ORDER BY p.id DESC
    `);
    res.status(200).json(rows);
  } catch (erro) {
    console.error('Erro ao buscar perguntas:', erro);
    res.status(500).json({ mensagem: 'Erro ao buscar perguntas.' });
  }
});

// Rota para excluir qualquer pergunta (apenas admin)
router.delete('/admin/pergunta/:id', verificarAdmin, async (req, res) => {
  try {
    const perguntaId = req.params.id;

    // Primeiro exclui respostas associadas à pergunta
    await conexao.promise().execute('DELETE FROM resposta WHERE fk_Pergunta_id = ?', [perguntaId]);
    // Depois exclui a pergunta
    await conexao.promise().execute('DELETE FROM pergunta WHERE id = ?', [perguntaId]);

    res.json({ mensagem: 'Pergunta excluída com sucesso!' });
  } catch (error) {
    console.error('Erro ao excluir pergunta:', error);
    res.status(500).json({ mensagem: 'Erro interno do servidor' });
  }
});

// Exporta o router para uso em outros arquivos
module.exports = router;